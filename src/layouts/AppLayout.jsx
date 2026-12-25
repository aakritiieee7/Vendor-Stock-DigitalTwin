import { suggestions } from "../lib/twin";
import { useEffect, useState } from "react";
import { NavLink, Outlet, Link, useLocation } from "react-router-dom";
import Logo from "../components/Logo.jsx";
import { api, auth } from "../api/client.js";

const TITLES = {
  "/app": "Overview",
  "/app/twin": "Digital twin",
  "/app/india": "Indian FMCG",
  "/app/benchmark": "Real sales tests",
  "/app/regional": "Weather & Festivals",
  "/app/reorder": "Reorder cards",
  "/app/transfers": "Transfer suggestions",
  "/app/data": "Data upload",
};

export default function AppLayout() {
  const { pathname } = useLocation();
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState("");
  const [approvedOrders, setApprovedOrders] = useState({});
  const [approvedTransfers, setApprovedTransfers] = useState({});

  useEffect(() => {
    let active = true;
    api.plan().then(data => { if (active) setPlan(data); })
      .catch(err => { if (active) setError(err.message); });
    const listener = auth?.onAuthStateChange(event => {
      if (event === "SIGNED_OUT") window.location.replace("/login");
    });
    return () => { active = false; listener?.data.subscription.unsubscribe(); };
  }, []);

  if (error) return <main className="card card-lg stack-sm" role="alert">
    <h2>Couldn’t load your plan</h2><p>{error}</p>
    <button className="btn btn-primary" onClick={() => window.location.reload()}>Retry</button>
    <Link to="/login">Sign in</Link>
  </main>;
  if (!plan) return <main className="card card-lg" role="status">Loading inventory…</main>;
  const { orders } = plan;
  const transfers = suggestions(plan.inventory);
  const pendingOrders = orders.filter((o) => !approvedOrders[o.id]);
  const openTransfers = transfers.filter((t) => !approvedTransfers[t.id]);

  // Shared with every page through useOutletContext()
  const ctx = {
    plan, updatePlan: (data) => {
      setApprovedOrders({});
      setApprovedTransfers({});
      setPlan(data);
    },
    orders, transfers, pendingOrders, openTransfers,
    approvedOrders, approvedTransfers,
    setOrderApproved: (id, value) => setApprovedOrders((s) => ({ ...s, [id]: value })),
    setTransferApproved: (id, value) => setApprovedTransfers((s) => ({ ...s, [id]: value })),
  };

  const nav = [
    { to: "/app", label: "Overview", end: true },
    { to: "/app/twin", label: "Ask Vendor Twin" },
    { to: "/app/india", label: "Indian FMCG" },
    { to: "/app/benchmark", label: "Real sales tests" },
    { to: "/app/regional", label: "Weather & Festivals" },
    { to: "/app/reorder", label: "Reorder cards", badge: pendingOrders.length },
    { to: "/app/transfers", label: "Transfers", badge: openTransfers.length },
    { to: "/app/data", label: "Data upload" },
  ];

  return (
    <div className="app-shell">
      <nav className="sidebar" aria-label="Main">
        <div className="sidebar-brand">
          <Logo subtitle="Distributor console" />
        </div>
        {nav.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
            <span>{item.label}</span>
            {item.badge > 0 && <span className="nav-badge">{item.badge}</span>}
          </NavLink>
        ))}
        <div className="sidebar-foot">
          {pathname === "/app/india" ? "5 Indian regions" : pathname === "/app/benchmark" ? "UK online retailer" : (plan.demo ? "Demo distributor" : "Distributor") + " · " + plan.overview.depots.length + " depots"}
          <br />
          <button className="btn-link signout" onClick={async () => { await auth?.signOut(); window.location.assign("/"); }}>Exit console</button>
        </div>
      </nav>

      <main className="app-main">
        <header className="app-header">
          <div>
            <div className="muted small">{pathname === "/app/india" ? "January 2022 – December 2024" : pathname === "/app/benchmark" ? "December 2010 – December 2011" : "Inventory through " + plan.asOf}</div>
            <h1>{TITLES[pathname] ?? "StockTwin AI"}</h1>
          </div>
          <div className="header-pills">
            <span className="pill pill-amber">{pathname === "/app/india" ? "Experimental" : pathname === "/app/benchmark" ? "UCI · Real sales" : plan.demo ? "Synthetic demo" : "Your upload"}</span>
            <span className="pill">{plan.ml ? "LightGBM · 14 days" : "Sales baseline"}</span>
          </div>
        </header>
        <Outlet context={ctx} />
      </main>
    </div>
  );
}
