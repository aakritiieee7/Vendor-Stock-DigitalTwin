export default function Logo({ subtitle }) {
  return (
    <span className="logo">
      <span className="logo-mark" aria-hidden="true">ST</span>
      <span className="logo-text">
        <span className="logo-name">StockTwin AI</span>
        {subtitle && <span className="logo-sub">{subtitle}</span>}
      </span>
    </span>
  );
}
