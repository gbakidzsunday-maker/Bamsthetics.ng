/** Weights are stored in grams. Shipping is priced from the order's total weight. */
export const DEFAULT_PRODUCT_WEIGHT_GRAMS = 500;

export function formatWeight(grams: number): string {
  if (!Number.isFinite(grams) || grams <= 0) return '—';
  if (grams < 1000) return `${Math.round(grams)} g`;
  const kg = grams / 1000;
  return `${Number.isInteger(kg) ? kg : kg.toFixed(2)} kg`;
}
