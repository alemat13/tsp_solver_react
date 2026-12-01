import { vi } from 'vitest';
import { estimateGoogleCost, formatUsd } from '../googleCostEstimate';
import { fetchMatrix } from '../googleMapsService';
import { googleMatrixCache } from '../apiCache';
import { CoordinatePoint } from '../../types';

globalThis.fetch = vi.fn();
const mockFetch = () => globalThis.fetch as unknown as ReturnType<typeof vi.fn>;

const makePoints = (count: number, offset = 0): CoordinatePoint[] =>
  Array.from({ length: count }, (_, i) => ({ id: 'p' + (i + offset), label: 'P' + (i + offset), latitude: 45 + (i + offset) / 100, longitude: 4 }));

/** Answers every matrix request with a route for each pair, and counts the billed elements. */
const answerMatrices = () => {
  let elements = 0;
  mockFetch().mockImplementation(async (_url: string, init: { body: string }) => {
    const body = JSON.parse(init.body);
    const payload = [];
    for (let o = 0; o < body.origins.length; o += 1) {
      for (let d = 0; d < body.destinations.length; d += 1) {
        elements += 1;
        payload.push({ originIndex: o, destinationIndex: d, distanceMeters: 100, duration: '60s', condition: 'ROUTE_EXISTS' });
      }
    }
    return { ok: true, json: async () => payload };
  });
  return () => elements;
};

describe('Google cost estimate', () => {
  beforeEach(() => {
    mockFetch().mockReset();
    googleMatrixCache.resetMemory();
  });

  test('a fresh matrix bills n x n elements, and the itinerary one request per leg', async () => {
    const estimate = await estimateGoogleCost(makePoints(12), 'transit', false);
    expect(estimate.matrixElements).toBe(144);
    expect(estimate.matrixRequests).toBe(4); // 10 x 10 tiles
    expect(estimate.cachedPairs).toBe(0);
    expect(estimate.totalPairs).toBe(132);
    expect(estimate.maxRouteRequests).toBe(11);
    expect(estimate.matrixCost).toBeCloseTo(0.72);
    expect(estimate.maxRoutesCost).toBeCloseTo(0.055);
    expect(mockFetch()).not.toHaveBeenCalled();
  });

  test('a round trip has one more leg', async () => {
    const estimate = await estimateGoogleCost(makePoints(5), 'transit', true);
    expect(estimate.maxRouteRequests).toBe(5);
  });

  test('matches the elements fetchMatrix actually requests, after the cache', async () => {
    const count = answerMatrices();
    const first = makePoints(8);
    await fetchMatrix({ apiKey: 'k', profile: 'transit', points: first });
    expect(count()).toBe(64);

    const cachedAll = await estimateGoogleCost(first, 'transit', false);
    expect(cachedAll.matrixElements).toBe(0);
    expect(cachedAll.cachedPairs).toBe(56);

    // Two new stops: only their rows and columns are left to request.
    const more = [...first, ...makePoints(2, 8)];
    const estimate = await estimateGoogleCost(more, 'transit', false);
    expect(estimate.cachedPairs).toBe(56);
    const before = count();
    await fetchMatrix({ apiKey: 'k', profile: 'transit', points: more });
    expect(count() - before).toBe(estimate.matrixElements);
    expect(estimate.matrixElements).toBeLessThan(100);
  });

  test('formats amounts', () => {
    expect(formatUsd(0)).toBe('$0');
    expect(formatUsd(0.004)).toBe('< $0.01');
    expect(formatUsd(1.234)).toBe('$1.23');
  });
});
