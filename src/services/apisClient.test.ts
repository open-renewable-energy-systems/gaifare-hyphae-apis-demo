import { getLog, getDeals, getUnitIds, getStatus } from './apisClient';

const MOCK_BASE_URL = 'http://localhost:4382';

const mockNode = {
  emu: {
    rsoc: 70,
    pvc_charge_power: 1500,
    pvc_charge_current: 4.2,
    pvc_charge_voltage: 357,
    ups_output_power: 800,
    ups_output_current: 7.8,
    ups_output_voltage: 102.8,
    ups_input_voltage: 102.7,
    battery_voltage: 52,
    battery_current: -0.56,
    battery_rsoc: 33,
    charge_discharge_power: 29,
    dischargeable_time: { hour: 5, minute: 30 },
  },
  dcdc: {
    meter: { wg: 200, wb: -12, vg: 15, vb: 52, ig: 0.01, ib: -0.22, tmp: 27 },
    powermeter: { p1: 0, p2: 1558, i1: 9.49, kwh1: 624, kwh2: 496, v1: 206 },
    status: { statusName: 'Waiting', operationMode: 'Waiting', runningState: 'off' },
  },
  oesunit: { id: 'E001', display: 'E001', on: true },
  time: '2014/12/20-22:39:48',
};

const mockDeal = {
  dealId: 'deal-001',
  negotiationId: 'neg-001',
  requestUnitId: 'E001',
  acceptUnitId: 'E002',
  chargeUnitId: 'E001',
  dischargeUnitId: 'E002',
  type: 'charge' as const,
  dealAmountWh: 500,
  dealGridCurrentA: 2.5,
  requestAmountWh: 500,
  acceptAmountWh: 500,
  pointPerWh: 10,
  requestPointPerWh: 10,
  acceptPontPerWh: 10,
  requestDateTime: '2014/12/20-22:39:48',
  acceptDateTime: '2014/12/20-22:39:50',
  createDateTime: '2014/12/20-22:39:48',
  activateDateTime: '2014/12/20-22:39:52',
};

function mockFetch(body: unknown, status = 200): void {
  global.fetch = jest.fn().mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response);
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('getLog', () => {
  it('fetches /get/log and returns parsed response', async () => {
    const mockResponse = { E001: mockNode };
    mockFetch(mockResponse);
    const result = await getLog();
    expect(result).toEqual(mockResponse);
    expect(global.fetch).toHaveBeenCalledWith(
      `${MOCK_BASE_URL}/get/log`,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('throws on non-ok HTTP status', async () => {
    mockFetch({}, 503);
    await expect(getLog()).rejects.toThrow('APIS /get/log returned 503');
  });
});

describe('getDeals', () => {
  it('fetches /deals and returns parsed response', async () => {
    const mockResponse = [mockDeal];
    mockFetch(mockResponse);
    const result = await getDeals();
    expect(result).toEqual(mockResponse);
    expect(global.fetch).toHaveBeenCalledWith(
      `${MOCK_BASE_URL}/deals`,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('returns empty array for empty deals', async () => {
    mockFetch([]);
    const result = await getDeals();
    expect(result).toEqual([]);
  });
});

describe('getUnitIds', () => {
  it('fetches /unitIds and returns array of IDs', async () => {
    mockFetch(['E001', 'E002', 'E003']);
    const result = await getUnitIds();
    expect(result).toEqual(['E001', 'E002', 'E003']);
  });
});

describe('getStatus', () => {
  it('fetches /getStatus and returns status object', async () => {
    const mockStatus = { global: { mode: 'autonomous' } };
    mockFetch(mockStatus);
    const result = await getStatus();
    expect(result).toEqual(mockStatus);
  });
});
