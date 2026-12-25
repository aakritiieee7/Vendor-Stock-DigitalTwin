import { Link } from "react-router-dom";
import Logo from "../components/Logo.jsx";
import { LANDING_STATS } from "../data/sampleData.js";

const FEATURES = [
  {
    title: "Real demand, not just sales",
    text: "A sold-out day shows zero sales even when people wanted the product. We find those days and fill in the missed demand, so you don't under-order again.",
    bg: "#E3F3F0", stroke: "#1D6F65", path: "M3 17l6-6 4 4 8-8 M15 7h6v6",
  },
  {
    title: "Move stock before buying stock",
    text: "If one depot is short and another has extra, we suggest a transfer first, sending the oldest batches so less stock expires.",
    bg: "#FFF3E3", stroke: "#8A520C", path: "M4 8h13l-3-3 M20 16H7l3 3",
  },
  {
    title: "Every order explains itself",
    text: "See the top 3 reasons and the cash needed for each order. Drag the festival-rush and supplier-delay sliders to see what changes.",
    bg: "#E8EEF6", stroke: "#2F4A6B", path: "M4 6h10 M18 6h2 M4 12h4 M12 12h8 M4 18h12 M16 4v4 M10 10v4 M18 16v4",
  },
];

const STEPS = [
  ["Upload your data", "Sales and stock by product, depot and day, with batch expiry dates."],
  ["We clean and forecast", "Stockout days fixed, then demand forecast with festivals and local events."],
  ["Transfers checked first", "Spare stock at other depots is used before any new order."],
  ["You approve", "Nothing is ordered or moved until you say yes."],
];

export default function Landing() {
  return (
    <div className="landing">
      <header className="hero">
        <div className="container topbar">
          <Logo />
          <nav aria-label="Main" className="topnav">
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
            <Link to="/login" className="btn btn-ghost-light">Sign in</Link>
          </nav>
        </div>

        <div className="container hero-body">
          <div className="hero-copy">
            <span className="hero-tag">For FMCG distributors</span>
            <h1>Know what to order before you spend.</h1>
            <p>StockTwin AI forecasts demand for every product at every depot, moves spare stock before you buy more, and explains each order in rupees.</p>
            <div className="row wrap">
              <Link to="/login" className="btn btn-accent">Get started</Link>
              <Link to="/app" className="btn btn-ghost-light">Try the demo</Link>
            </div>
            <span className="hero-hint">Upload a CSV or Excel file. No ERP needed to start.</span>
          </div>

          <div className="hero-card-wrap">
            <div className="hero-card">
              <div className="row-between">
                <span className="eyebrow">Noida depot · Namkeen 200g</span>
                <span className="badge badge-amber">Example</span>
              </div>
              <div className="hero-card-qty">Order 1,693 units</div>
              <div className="muted small">₹71,106 cash needed · covers the 10 days before Diwali</div>
              {[["Diwali 12 days away", 277, 100], ["Festive pattern", 78, 28], ["Chhath (local event)", 40, 15]].map(([l, v, w]) => (
                <div className="driver" key={l}>
                  <span>{l}</span>
                  <div className="driver-track"><div className="driver-fill" style={{ width: `${w}%` }} /></div>
                  <strong className="right">+{v}</strong>
                </div>
              ))}
              <div className="row">
                <span className="fake-btn fake-btn-primary">Approve order</span>
                <span className="fake-btn">Edit quantity</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="band-soft" aria-labelledby="why">
        <div className="container stack-md">
          <h2 id="why" className="section-title">Empty shelves and expired stock both cost money</h2>
          <div className="grid-auto-240">
            {LANDING_STATS.map((s) => (
              <div className="card" key={s.value}>
                <div className="stat-value">{s.value}</div>
                <p className="body">{s.text}</p>
                <p className="muted xsmall source">{s.source}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="features" aria-labelledby="features-h">
        <div className="container stack-md">
          <div className="stack-sm narrow">
            <h2 id="features-h" className="section-title">What makes StockTwin different</h2>
            <p className="lead">Most tools forecast from past sales. Ours fixes the sales history first, then plans the whole depot network.</p>
          </div>
          <div className="grid-auto-280">
            {FEATURES.map((f) => (
              <div className="feature" key={f.title}>
                <div className="feature-icon" style={{ background: f.bg }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                    <path d={f.path} fill="none" stroke={f.stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <h3>{f.title}</h3>
                <p className="body">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="band-soft" aria-labelledby="how-h">
        <div className="container stack-md">
          <h2 id="how-h" className="section-title">How it works</h2>
          <ol className="steps grid-auto-220">
            {STEPS.map(([title, text], i) => (
              <li className="card stack-sm" key={title}>
                <span className={`step-num ${i === 3 ? "step-num-accent" : ""}`}>{i + 1}</span>
                <strong>{title}</strong>
                <span className="body">{text}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="cta-h">
        <div className="container">
          <div className="cta">
            <div className="stack-sm">
              <h2 id="cta-h">See your next reorder plan in minutes</h2>
              <p>Start with the demo, or sign in and upload your own sales file.</p>
            </div>
            <div className="row wrap">
              <Link to="/app" className="btn btn-accent">Try the demo</Link>
              <Link to="/login" className="btn btn-ghost-light">Sign in</Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="footer">
        <div className="container row-between wrap muted small">
          <span>StockTwin AI · Built for the Build to Lead Challenge 2026</span>
          <span>Supply Chain, Logistics &amp; Operations track</span>
        </div>
      </footer>
    </div>
  );
}
