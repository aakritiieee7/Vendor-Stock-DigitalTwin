export function orderQty(order, liftPct = 0, delayDays = 0) {
  const horizon = order.horizon + delayDays;
  const points = order.series.map(point => point.planned ?? point.p50).filter(value => value != null);
  const rate = points.length ? points.reduce((n, point) => n + point, 0) / points.length : order.daily;
  const projected = points.slice(0, horizon).reduce((n, point) => n + point, 0);
  const demand = projected + Math.max(0, horizon - points.length) * rate;
  return Math.max(0, Math.ceil(Number((demand * (1 + liftPct / 100)).toFixed(6))) + (order.impact?.supply?.safetyStock ?? 0) - order.stock);
}
