import { PLAN } from "../data/sampleData.js";

/**
 * Order quantity for a reorder card.
 * Horizon H = supplier lead time + extra delay + days of cover.
 * Quantity = P50 demand over H (scaled by festival lift) + safety stock.
 * Safety stock = (P90 - P50) over a 10-day base, scaled by sqrt(H / 10).
 * This mirrors the what-if logic in the deck; the real numbers will come from the API.
 */
export function orderQty(order, liftPct = 0, delayDays = 0) {
  const H = PLAN.leadTimeDays + delayDays + PLAN.coverDays;
  const base = order.p50 * (1 + liftPct / 100) * H;
  const safety = (order.p90 - order.p50) * Math.sqrt(H / 10) * 10;
  return base + safety;
}

/** Daily forecast points for the 10-day chart. */
export function forecastSeries(order, days = 10) {
  const labels = ["09 Oct", "10 Oct", "11 Oct", "12 Oct", "13 Oct", "14 Oct", "15 Oct", "16 Oct", "17 Oct", "18 Oct"];
  const centre = 1 + order.ramp * 4.5;
  return Array.from({ length: days }, (_, d) => {
    const f = (1 + order.ramp * d) / centre;
    const p50 = order.p50 * f;
    const p90 = order.p90 * f;
    const low = p50 - (p90 - p50) * 0.6;
    return {
      day: labels[d] ?? `Day ${d + 1}`,
      p50: Math.round(p50),
      band: [Math.round(low), Math.round(p90)],
      salesOnly: Math.round(order.rawDaily),
    };
  });
}
