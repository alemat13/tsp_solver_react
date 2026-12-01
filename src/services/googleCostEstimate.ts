import { CoordinatePoint, TravelMode } from '../types';
import { GOOGLE_PRICING, skuCost } from '../config/googlePricing';
import { googleMatrixCache } from './apiCache';
import { readCachedMatrix } from './matrixCache';
import { transitMatrixRequests } from './googleMapsService';

/**
 * What optimising the current stops would cost on Google, given what is cached right now.
 *
 * The matrix part is exact: it plans the very requests `fetchMatrix` would send, after the
 * in-memory cache (Google distances are never stored on disk, so a page reload empties it).
 * The route part is an upper bound: one Compute Routes request per leg of the result, minus the
 * legs fetched in the last 10 minutes, which depend on the order the solver will find.
 */
export interface GoogleCostEstimate {
  /** Ordered pairs of distinct stops. */
  totalPairs: number;
  /** Of those, pairs already in the session cache. */
  cachedPairs: number;
  /** Route matrix requests and billed elements (origins x destinations, including a stop to itself). */
  matrixRequests: number;
  matrixElements: number;
  /** At most this many Compute Routes requests for the itinerary (one per leg). */
  maxRouteRequests: number;
  /** USD at the first paid tier, i.e. once the free monthly allowance is used up. */
  matrixCost: number;
  maxRoutesCost: number;
  maxTotalCost: number;
}

export const estimateGoogleCost = async (points: CoordinatePoint[], profile: TravelMode, loop: boolean): Promise<GoogleCostEstimate> => {
  const size = points.length;
  const { blocks, missingPairs } = await readCachedMatrix(googleMatrixCache, profile, points);
  const requests = transitMatrixRequests(blocks);
  const matrixElements = requests.reduce((sum, { sources, destinations }) => sum + sources.length * destinations.length, 0);
  const maxRouteRequests = size < 2 ? 0 : loop ? size : size - 1;
  const matrixCost = skuCost(GOOGLE_PRICING.routeMatrix, matrixElements);
  const maxRoutesCost = skuCost(GOOGLE_PRICING.computeRoutes, maxRouteRequests);
  return {
    totalPairs: size * (size - 1),
    cachedPairs: size * (size - 1) - missingPairs,
    matrixRequests: requests.length,
    matrixElements,
    maxRouteRequests,
    matrixCost,
    maxRoutesCost,
    maxTotalCost: matrixCost + maxRoutesCost,
  };
};

export const formatUsd = (amount: number) => {
  if (amount === 0) return '$0';
  if (amount < 0.01) return '< $0.01';
  return '$' + amount.toFixed(2);
};
