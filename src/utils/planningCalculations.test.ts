import { calculateRecommendations, getHomeBaseLoadKw, getTotalEVLoadKw, getTotalLoadKw } from './planningCalculations';
import { SystemPlanningConfig } from '../types/systemPlanning';

const baseConfig: SystemPlanningConfig = {
  evCount: 1,
  evConfigs: [{ type: 'economy' }, { type: 'economy' }, { type: 'economy' }],
  homeSize: 'medium',
  customHomeLoadKw: 3.5,
  currentSolarKw: 8,
  batteryStorageKwh: 13.5,
};

describe('getHomeBaseLoadKw', () => {
  it('returns preset load for small', () => {
    expect(getHomeBaseLoadKw({ ...baseConfig, homeSize: 'small' })).toBe(2.0);
  });

  it('returns preset load for medium', () => {
    expect(getHomeBaseLoadKw({ ...baseConfig, homeSize: 'medium' })).toBe(3.5);
  });

  it('returns preset load for large', () => {
    expect(getHomeBaseLoadKw({ ...baseConfig, homeSize: 'large' })).toBe(5.0);
  });

  it('returns customHomeLoadKw when homeSize is custom', () => {
    expect(getHomeBaseLoadKw({ ...baseConfig, homeSize: 'custom', customHomeLoadKw: 4.2 })).toBe(4.2);
  });

  it('clamps custom load to 0 minimum', () => {
    expect(getHomeBaseLoadKw({ ...baseConfig, homeSize: 'custom', customHomeLoadKw: -1 })).toBe(0);
  });
});

describe('getTotalEVLoadKw', () => {
  it('returns 0 with no EVs', () => {
    expect(getTotalEVLoadKw({ ...baseConfig, evCount: 0 })).toBe(0);
  });

  it('returns economy rate for 1 economy EV', () => {
    expect(getTotalEVLoadKw({ ...baseConfig, evCount: 1, evConfigs: [{ type: 'economy' }, { type: 'economy' }, { type: 'economy' }] })).toBe(7.2);
  });

  it('sums multiple EVs correctly', () => {
    const config: SystemPlanningConfig = {
      ...baseConfig,
      evCount: 2,
      evConfigs: [{ type: 'economy' }, { type: 'truck' }, { type: 'economy' }],
    };
    expect(getTotalEVLoadKw(config)).toBeCloseTo(7.2 + 19.2);
  });

  it('only counts up to evCount EVs', () => {
    const config: SystemPlanningConfig = {
      ...baseConfig,
      evCount: 1,
      evConfigs: [{ type: 'economy' }, { type: 'truck' }, { type: 'economy' }],
    };
    expect(getTotalEVLoadKw(config)).toBe(7.2);
  });
});

describe('getTotalLoadKw', () => {
  it('sums home and EV load', () => {
    expect(getTotalLoadKw(baseConfig)).toBeCloseTo(3.5 + 7.2);
  });

  it('returns home load only when no EVs', () => {
    expect(getTotalLoadKw({ ...baseConfig, evCount: 0 })).toBe(3.5);
  });
});

describe('calculateRecommendations', () => {
  it('returns all zeros and optimal for zero load', () => {
    const result = calculateRecommendations({ ...baseConfig, evCount: 0, homeSize: 'custom', customHomeLoadKw: 0 });
    expect(result.totalLoadKw).toBe(0);
    expect(result.isAlreadyOptimal).toBe(true);
    expect(result.additionalPanelsNeeded).toBe(0);
    expect(result.simplePaybackYears).toBeNull();
  });

  it('marks system as optimal when coverage >= 90%', () => {
    // 8 kW solar * 5 hr * 365 = 14600 kWh/year + wind ~7370 kWh/year = ~21970 kWh
    // load = 3.5 kW home + 0 EV = 3.5 * 8760 = 30660 — NOT optimal
    // Use tiny load to guarantee optimal
    const result = calculateRecommendations({
      ...baseConfig,
      evCount: 0,
      homeSize: 'custom',
      customHomeLoadKw: 0.5,
      currentSolarKw: 8,
    });
    expect(result.isAlreadyOptimal).toBe(true);
    expect(result.additionalPanelsNeeded).toBe(0);
  });

  it('recommends additional panels when coverage < 90%', () => {
    const result = calculateRecommendations({
      ...baseConfig,
      evCount: 2,
      evConfigs: [{ type: 'truck' }, { type: 'truck' }, { type: 'economy' }],
      homeSize: 'large',
      currentSolarKw: 0,
      batteryStorageKwh: 0,
    });
    expect(result.isAlreadyOptimal).toBe(false);
    expect(result.additionalPanelsNeeded).toBeGreaterThan(0);
    expect(result.recommendedSolarKw).toBeGreaterThan(0);
  });

  it('calculates positive annual savings when panels needed', () => {
    const result = calculateRecommendations({
      ...baseConfig,
      evCount: 3,
      evConfigs: [{ type: 'truck' }, { type: 'truck' }, { type: 'truck' }],
      currentSolarKw: 0,
    });
    expect(result.estimatedAnnualSavings).toBeGreaterThan(0);
    expect(result.estimatedCo2ReductionLbs).toBeGreaterThan(0);
  });

  it('recommends battery when load requires more than current', () => {
    const result = calculateRecommendations({
      ...baseConfig,
      evCount: 3,
      evConfigs: [{ type: 'truck' }, { type: 'truck' }, { type: 'truck' }],
      batteryStorageKwh: 0,
    });
    expect(result.additionalBatteryKwh).toBeGreaterThan(0);
  });

  it('reports no additional battery when current exceeds recommendation', () => {
    const result = calculateRecommendations({
      ...baseConfig,
      evCount: 0,
      homeSize: 'small',
      batteryStorageKwh: 200,
    });
    expect(result.additionalBatteryKwh).toBe(0);
  });

  it('payback is null when system is already optimal', () => {
    const result = calculateRecommendations({
      ...baseConfig,
      evCount: 0,
      homeSize: 'custom',
      customHomeLoadKw: 0.1,
      currentSolarKw: 20,
    });
    expect(result.simplePaybackYears).toBeNull();
  });

  it('renewable coverage is capped at 100%', () => {
    const result = calculateRecommendations({
      ...baseConfig,
      evCount: 0,
      homeSize: 'custom',
      customHomeLoadKw: 0.1,
      currentSolarKw: 50,
    });
    expect(result.currentRenewableCoveragePercent).toBeLessThanOrEqual(100);
  });
});
