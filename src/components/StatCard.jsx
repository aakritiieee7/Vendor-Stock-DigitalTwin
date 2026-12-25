export default function StatCard({ label, value, note, tone }) {
  return (
    <div className="card stat-card">
      <div className="muted small">{label}</div>
      <div className={`stat-value ${tone ? `text-${tone}` : ""}`}>{value}</div>
      {note && <div className="muted small">{note}</div>}
    </div>
  );
}
