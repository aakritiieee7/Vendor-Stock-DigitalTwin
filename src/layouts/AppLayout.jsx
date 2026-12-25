import { useEffect, useState } from "react";
import { NavLink, Outlet, Link, useLocation } from "react-router-dom";
import Logo from "../components/Logo.jsx";
import { PLAN } from "../data/sampleData.js";
import { api } from "../api/client.js";

const TITLES = {
  "/app": "Overview",
  "/app/reorder": "Reorder cards",
  "/app/transfers": "Transfer suggestions",
  "/app/data": "Data upload",
};

export default function AppLayout() {
  const { pathname } = useLocation();
  const [orders, setOrders] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [approvedOrders, setApprovedOrders] = useState({});
  const [approvedTransfers, setApprovedTransfers] = useState({});

  useEffect(() => {
    api.orders().then(setOrders);
    api.transfers().then(setTransfers);
  }, []);

  const pendingOrders = orders.filter((o) => !approvedOrders[o.id]);
  const openTransfers = transfers.filter((t) => !approvedTransfers[t.id]);

  // Shared with every page through useOutletContext()
  const ctx = {
    orders, transfers, pendingOrders, openTransfers,
    approvedOrders, approvedTransfers,
    setOrderApproved: (id, value) => setApprovedOrders((s) => ({ ...s, [id]: value })),
    setTransferApproved: (id, value) => setApprovedTransfers((s) => ({ ...s, [id]: value })),
  };

  const nav = [
    { to: "/app", label: "Overview", end: true },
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
          Demo distributor
          <br />3 depots · Delhi NCR
          <br />
          <Link to="/" className="signout">Sign out</Link>
        </div>
      </nav>

      <main className="app-main">
        <header className="app-header">
          <div>
            <div className="muted small">{PLAN.label}</div>
            <h1>{TITLES[pathname] ?? "StockTwin AI"}</h1>
          </div>
          <div className="header-pills">
            <span className="pill pill-amber">Sample data</span>
            <span className="pill">{PLAN.updated}</span>
          </div>
        </header>
        <Outlet context={ctx} />
      </main>
    </div>
  );
}
