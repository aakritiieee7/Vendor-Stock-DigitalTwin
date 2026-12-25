import { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import Badge from "../../components/Badge.jsx";
import { inr, num } from "../../lib/format.js";
import { orderQty, forecastSeries } from "../../lib/reorder.js";
import { PLAN } from "../../data/sampleData.js";
import { api } from "../../api/client.js";

export default function ReorderCards() {
  const { orders, approvedOrders, setOrderApproved } = useOutletContext();
  const [selectedId, setSelectedId] = useState(null);
  const [lift, setLift] = useState(0);
  const [delay, setDelay] = useState(0);

  const order = orders.find((o) => o.id === selectedId) ?? orders[0];
  const series = useMemo(() => (order ? forecastSeries(order) : []), [order]);

  if (!order) return <p className="muted">Loading…</p>;

  const qty = orderQty(order);
  const wiQty = orderQty(order, lift, delay);
  const diff = (wiQty - qty) * order.unitCost;
  const isApproved = !!approvedOrders[order.id];
  const maxDriver = Math.max(...order.drivers.map((d) => d[1]));

  const approve = async () => {
    await api.approveOrder(order.id, Math.round(qty));
    setOrderApproved(order.id, true);
  };

  return (
    <section className="split">
      <div className="order-list">
        <p className="muted small">Transfers are checked first. Orders appear only where no depot has spare stock.</p>
        {orders.map((o) => {
          const active = o.id === order.id;
          const done = !!approvedOrders[o.id];
          return (
            <button key={o.id} className={`order-item ${active ? "active" : ""}`} onClick={() => setSelectedId(o.id)} aria-pressed={active}>
              <span className="row-between">
                <strong>{o.sku}</strong>
                <Badge tone={done ? "green" : "amber"}>{done ? "Approved" : "To review"}</Badge>
              </span>
              <span className="muted small">
                {o.depot} depot · {num(orderQty(o))} units
              </span>
            </button>
          );
        })}
      </div>

      <div className="stack-md grow">
        <div className="card card-lg stack-md">
          <div className="row-between wrap">
            <div>
              <div className="eyebrow">{order.depot} depot · {order.sku}</div>
              <div className="big-number">{num(qty)} units</div>
              <div className="muted">
                {inr(qty * order.unitCost)} cash needed · arrives in {PLAN.leadTimeDays} days
              </div>
            </div>
            <div className="mini-stats">
              <div><div className="mini-value">{num(order.p50 * 10)}</div><div className="muted xsmall">P50 demand, 10 days</div></div>
              <div><div className="mini-value">{num(order.p90 * 10)}</div><div className="muted xsmall">P90 demand, 10 days</div></div>
              <div><div className="mini-value text-red">{num(order.rawDaily * 10)}</div><div className="muted xsmall">Sales-only forecast</div></div>
            </div>
          </div>

          <div className="chart-box" role="img" aria-label="Forecast for the next 10 days with a P50 to P90 band, above the sales-only forecast">
            <ResponsiveContainer width="100%" height={200}>
              <ComposedChart data={series} margin={{ top: 10, right: 10, bottom: 0, left: -10 }}>
                <CartesianGrid stroke="#E3ECEA" vertical={false} />
                <XAxis dataKey="day" scale="point" padding={{ left: 12, right: 12 }} tick={{ fontSize: 12, fill: "#5C7377" }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "#5C7377" }} tickLine={false} axisLine={false} domain={["dataMin - 10", "dataMax + 10"]} />
                <Tooltip />
                <Area type="monotone" dataKey="band" name="P50–P90 band" stroke="none" fill="#2A9D8F" fillOpacity={0.18} />
                <Line type="monotone" dataKey="p50" name="P50 forecast" stroke="#2A9D8F" strokeWidth={3} dot={false} />
                <Line type="monotone" dataKey="salesOnly" name="Sales-only forecast" stroke="#D9534F" strokeWidth={2.5} strokeDasharray="7 6" dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="legend">
            <span><span className="legend-swatch" />P50–P90 band (StockTwin)</span>
            <span><span className="legend-dash" />Forecast from raw sales only</span>
          </div>

          <div className="stack-sm">
            <div className="eyebrow">Why this quantity · top 3 reasons</div>
            {order.drivers.map(([label, value]) => (
              <div className="driver" key={label}>
                <span>{label}</span>
                <div className="driver-track">
                  <div className="driver-fill" style={{ width: `${Math.round((value / maxDriver) * 100)}%` }} />
                </div>
                <strong className="right">+{value}</strong>
              </div>
            ))}
          </div>

          <div className="note">{order.note}</div>

          <div className="row wrap">
            {isApproved ? (
              <>
                <span className="done-chip">Approved · PO sent for review</span>
                <button className="btn btn-outline" onClick={() => setOrderApproved(order.id, false)}>Undo</button>
              </>
            ) : (
              <>
                <button className="btn btn-primary" onClick={approve}>Approve order</button>
                <button className="btn btn-outline">Edit quantity</button>
              </>
            )}
            <span className="muted small">Nothing is ordered until you approve.</span>
          </div>
        </div>

        <div className="card card-lg stack-md">
          <div className="row-between">
            <h2>What-if simulator</h2>
            <button className="btn-link" onClick={() => { setLift(0); setDelay(0); }}>Reset</button>
          </div>
          <div className="grid-auto-220">
            <label className="slider">
              <span className="row-between"><span>Festival rush</span><strong>+{lift}%</strong></span>
              <input type="range" min="0" max="50" step="5" value={lift} onChange={(e) => setLift(Number(e.target.value))} />
            </label>
            <label className="slider">
              <span className="row-between"><span>Supplier delay</span><strong>+{delay} days</strong></span>
              <input type="range" min="0" max="6" step="1" value={delay} onChange={(e) => setDelay(Number(e.target.value))} />
            </label>
          </div>
          <div className="grid-auto-200">
            <div className="compare">
              <div className="muted small">Current plan</div>
              <div className="compare-value">{num(qty)} units</div>
              <div className="muted small">{inr(qty * order.unitCost)}</div>
            </div>
            <div className="compare compare-new">
              <div className="small text-green">With this scenario</div>
              <div className="compare-value">{num(wiQty)} units</div>
              <div className="small text-green">
                {inr(wiQty * order.unitCost)} · {diff >= 0 ? "+" : "−"}{inr(Math.abs(diff))} vs plan
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
