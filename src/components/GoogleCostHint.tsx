import { useEffect, useState } from 'react';
import { CircleDollarSign } from 'lucide-react';
import { CoordinatePoint, TravelMode } from '../types';
import { estimateGoogleCost, formatUsd, GoogleCostEstimate } from '../services/googleCostEstimate';
import { GOOGLE_PRICING } from '../config/googlePricing';

interface GoogleCostHintProps {
  points: CoordinatePoint[];
  profile: TravelMode;
  loop: boolean;
  /** Changes whenever the cache may have changed (e.g. after a solve), to estimate again. */
  refreshKey?: unknown;
}

const plural = (count: number, word: string) => count.toLocaleString('en-US') + ' ' + word + (count === 1 ? '' : 's');

/** Google billing estimate for the next Optimise, shown above the button. */
export const GoogleCostHint = ({ points, profile, loop, refreshKey }: GoogleCostHintProps) => {
  const [estimate, setEstimate] = useState<GoogleCostEstimate>();

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      estimateGoogleCost(points, profile, loop)
        .then((value) => {
          if (!cancelled) setEstimate(value);
        })
        .catch(() => {
          if (!cancelled) setEstimate(undefined);
        });
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [points, profile, loop, refreshKey]);

  if (!estimate || points.length < 2) return null;
  const { matrixElements, matrixRequests, cachedPairs, totalPairs, maxRouteRequests, matrixCost, maxRoutesCost, maxTotalCost } = estimate;
  const { routeMatrix, computeRoutes } = GOOGLE_PRICING;

  const summary =
    matrixElements > 0
      ? plural(matrixElements, 'matrix element') + ' + up to ' + plural(maxRouteRequests, 'route')
      : 'Distances cached · up to ' + plural(maxRouteRequests, 'route');

  return (
    <details className="cost-hint">
      <summary>
        <CircleDollarSign size={14} aria-hidden="true" />
        <span>
          Google: {summary} · <strong>≈ {formatUsd(maxTotalCost)}</strong>
        </span>
      </summary>
      <div className="cost-hint__body">
        <p>
          <strong>Distances</strong> ({routeMatrix.name}): {plural(matrixElements, 'element')} in {plural(matrixRequests, 'request')}
          {' '}≈ {formatUsd(matrixCost)}. {cachedPairs.toLocaleString('en-US')} of {totalPairs.toLocaleString('en-US')} pairs of stops are
          already cached. Google bills every origin × destination of a request, a stop to itself included.
        </p>
        <p>
          <strong>Itinerary</strong> ({computeRoutes.name}): up to {plural(maxRouteRequests, 'request')}, one per leg ≈ {formatUsd(maxRoutesCost)}.
          Legs fetched in the last 10 minutes are free.
        </p>
        <p>
          Free each month: {routeMatrix.freePerMonth.toLocaleString('en-US')} matrix elements and{' '}
          {computeRoutes.freePerMonth.toLocaleString('en-US')} routes; the amounts above apply once those are used up
          (${routeMatrix.pricePer1000} per 1,000, list price checked {GOOGLE_PRICING.checkedOn}, before tax). Google's terms
          forbid storing distances, so they stay cached in this tab only: reloading the page bills them again.
        </p>
      </div>
    </details>
  );
};
