import Badge from "./Badge.jsx";

const STATUS = {
  unknown: { tone: "amber", label: "No sales", bar: "var(--marigold)" },
  low: { tone: "red", label: "Running low", bar: "var(--red)" },
  healthy: { tone: "green", label: "Healthy", bar: "var(--teal)" },
  over: { tone: "amber", label: "Overstocked", bar: "var(--marigold)" },
};

export default function DepotCard({ depot }) {
  const s = STATUS[depot.status];
  // 20 days of stock = full bar
  const pct = Math.min(100, Math.round((depot.daysOfStock / 20) * 100));
  return (
    <div className="card depot-card">
      <div className="row-between">
        <strong className="depot-name">{depot.name}</strong>
        <Badge tone={s.tone}>{s.label}</Badge>
      </div>
      <div className="muted small">
        {depot.region} · {depot.retailers} retailers
      </div>
      <div className="depot-days">
        {depot.daysOfStock ?? "—"} days <span className="muted">of stock on average</span>
      </div>
      <div className="bar-track" role="img" aria-label={`${depot.daysOfStock ?? "—"} days of stock`}>
        <div className="bar-fill" style={{ width: `${pct}%`, background: s.bar }} />
      </div>
    </div>
  );
}
