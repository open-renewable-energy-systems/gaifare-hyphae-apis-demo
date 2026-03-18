import { mapAPISToEnergyData } from './useAPISData';
import type { APISLogResponse, APISDealsResponse } from '../services/apisClient';

const makeNode = (overrides: Partial<{
  rsoc: number;
  pvcChargePower: number;
  upsOutputPower: number;
  wg: number;
}> = {}) => ({
  emu: {
    rsoc: overrides.rsoc ?? 70,
    pvc_charge_power: overrides.pvcChargePower ?? 2000,
    pvc_charge_current: 5.6,
    pvc_charge_voltage: 357,
    ups_output_power: overrides.upsOutputPower ?? 1000,
    ups_output_current: 9.7,
    ups_output_voltage: 102.8,
    ups_input_voltage: 102.7,
    battery_voltage: 52,
    battery_current: -0.56,
    battery_rsoc: 33,
    charge_discharge_power: 29,
    dischargeable_time: { hour: 5, minute: 30 },
  },
  dcdc: {
    meter: {
      wg: overrides.wg ?? 300,
      wb: -12,
      vg: 15,
      vb: 52,
      ig: 0.01,
      ib: -0.22,
      tmp: 27,
    },
    powermeter: { p1: 0, p2: 1558, i1: 9.49, kwh1: 624, kwh2: 496, v1: 206 },
    status: { statusName: 'Waiting', operationMode: 'Waiting', runningState: 'off' },
  },
  oesunit: { id: 'E001', display: 'E001', on: true },
  time: '2014/12/20-22:39:48',
});

const makeDeal = (currentA: number) => ({
  dealId: 'deal-001',
  negotiationId: 'neg-001',
  requestUnitId: 'E001',
  acceptUnitId: 'E002',
  chargeUnitId: 'E001',
  dischargeUnitId: 'E002',
  type: 'charge' as const,
  dealAmountWh: 500,
  dealGridCurrentA: currentA,
  requestAmountWh: 500,
  acceptAmountWh: 500,
  pointPerWh: 10,
  requestPointPerWh: 10,
  acceptPontPerWh: 10,
  requestDateTime: '2014/12/20-22:39:48',
  acceptDateTime: '2014/12/20-22:39:50',
  createDateTime: '2014/12/20-22:39:48',
  activateDateTime: '2014/12/20-22:39:52',
});

describe('mapAPISToEnergyData', () => {
  it('returns initial defaults when log is empty', () => {
    const result = mapAPISToEnergyData({}, []);
    expect(result.solarGeneration).toBe(4.2);
    expect(result.batteryLevel).toBe(75);
  });

  it('uses planningBaseEVKw when no active deals', () => {
    const log: APISLogResponse = { E001: makeNode() };
    const result = mapAPISToEnergyData(log, [], 7.2, 0);
    expect(result.evCharging).toBeCloseTo(7.2, 5);
  });

  it('prefers deal current over planningBaseEVKw when deals are active', () => {
    const log: APISLogResponse = { E001: makeNode() };
    const deals: APISDealsResponse = [makeDeal(2.0)]; // 2A * 350V = 700W = 0.7kW
    const result = mapAPISToEnergyData(log, deals, 7.2, 0);
    expect(result.evCharging).toBeCloseTo(0.7, 5);
  });

  it('uses planningBaseHomeKw when nodes report 0 home consumption', () => {
    const log: APISLogResponse = { E001: makeNode({ upsOutputPower: 0 }) };
    const result = mapAPISToEnergyData(log, [], 0, 3.5);
    expect(result.homeConsumption).toBeCloseTo(3.5, 5);
  });

  it('converts solar pvc_charge_power W to kW', () => {
    const log: APISLogResponse = { E001: makeNode({ pvcChargePower: 3500 }) };
    const result = mapAPISToEnergyData(log, []);
    expect(result.solarGeneration).toBeCloseTo(3.5, 5);
  });

  it('averages rsoc across multiple nodes', () => {
    const log: APISLogResponse = {
      E001: makeNode({ rsoc: 80 }),
      E002: makeNode({ rsoc: 60 }),
    };
    const result = mapAPISToEnergyData(log, []);
    expect(result.batteryLevel).toBeCloseTo(70, 5);
  });

  it('converts ups_output_power W to kW for home consumption', () => {
    const log: APISLogResponse = { E001: makeNode({ upsOutputPower: 2500 }) };
    const result = mapAPISToEnergyData(log, []);
    expect(result.homeConsumption).toBeCloseTo(2.5, 5);
  });

  it('sets gridExport when dcdc.meter.wg is negative', () => {
    const log: APISLogResponse = { E001: makeNode({ wg: -1200 }) };
    const result = mapAPISToEnergyData(log, []);
    expect(result.gridExport).toBeCloseTo(1.2, 5);
  });

  it('sets gridExport to 0 when wg is positive (import)', () => {
    const log: APISLogResponse = { E001: makeNode({ wg: 500 }) };
    const result = mapAPISToEnergyData(log, []);
    expect(result.gridExport).toBe(0);
  });

  it('computes ev charging from deal current * nominal voltage', () => {
    const log: APISLogResponse = { E001: makeNode() };
    const deals: APISDealsResponse = [makeDeal(2.0)]; // 2A * 350V = 700W = 0.7 kW
    const result = mapAPISToEnergyData(log, deals);
    expect(result.evCharging).toBeCloseTo(0.7, 5);
  });

  it('sums ev charging across multiple deals', () => {
    const log: APISLogResponse = { E001: makeNode() };
    const deals: APISDealsResponse = [makeDeal(1.0), makeDeal(1.0)]; // 2 * 350W = 700W = 0.7 kW
    const result = mapAPISToEnergyData(log, deals);
    expect(result.evCharging).toBeCloseTo(0.7, 5);
  });

  it('keeps windGeneration at baseline 2.8 kW (APIS has no wind channel)', () => {
    const log: APISLogResponse = { E001: makeNode() };
    const result = mapAPISToEnergyData(log, []);
    expect(result.windGeneration).toBe(2.8);
  });

  it('clamps batteryLevel to [0, 100]', () => {
    const log: APISLogResponse = { E001: makeNode({ rsoc: 150 }) };
    const result = mapAPISToEnergyData(log, []);
    expect(result.batteryLevel).toBe(100);
  });

  it('sets weatherCondition to sunny when solar > 2kW', () => {
    const log: APISLogResponse = { E001: makeNode({ pvcChargePower: 3000 }) };
    const result = mapAPISToEnergyData(log, []);
    expect(result.weatherCondition).toBe('sunny');
  });

  it('sets weatherCondition to night when solar is 0', () => {
    const log: APISLogResponse = { E001: makeNode({ pvcChargePower: 0 }) };
    const result = mapAPISToEnergyData(log, []);
    expect(result.weatherCondition).toBe('night');
  });
});
