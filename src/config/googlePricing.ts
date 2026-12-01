/**
 * Google Maps Platform list prices for the Routes API calls the app makes, used for the cost
 * estimate shown before optimising a transit route. Update these numbers when Google changes them.
 *
 * Source: https://developers.google.com/maps/billing-and-pricing/pricing (checked 2026-12-01).
 * - Transit matrices and per-leg routes use no Pro or Enterprise feature (no traffic-aware
 *   routing, no waypoints, no tolls), so they are billed as Essentials.
 * - Compute Route Matrix is billed per element: origins x destinations of each request.
 * - Compute Routes is billed per request.
 * - Each Essentials SKU has a free monthly allowance, then a price per 1,000 that drops with volume;
 *   the first paid tier is used here (up to 100,000 a month).
 */

export interface GoogleSkuPrice {
  /** SKU name as it appears on the Google Cloud bill. */
  name: string;
  /** Free units per month for this SKU. */
  freePerMonth: number;
  /** USD per 1,000 units after the free allowance. */
  pricePer1000: number;
}

export const GOOGLE_PRICING = {
  checkedOn: '2026-12-01',
  sourceUrl: 'https://developers.google.com/maps/billing-and-pricing/pricing',
  currency: 'USD',
  routeMatrix: {
    name: 'Routes: Compute Route Matrix Essentials',
    freePerMonth: 10_000,
    pricePer1000: 5,
  } satisfies GoogleSkuPrice,
  computeRoutes: {
    name: 'Routes: Compute Routes Essentials',
    freePerMonth: 10_000,
    pricePer1000: 5,
  } satisfies GoogleSkuPrice,
};

export const skuCost = (sku: GoogleSkuPrice, units: number) => (units * sku.pricePer1000) / 1000;
