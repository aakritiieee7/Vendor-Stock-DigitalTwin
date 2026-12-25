import { useState } from "react";
import { Effects } from "../../components/RegionalPanel.jsx";
import { Link, useOutletContext } from "react-router-dom";
import { ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import Badge from "../../components/Badge.jsx";
import { inr, num } from "../../lib/format.js";
import { orderQty } from "../../lib/reorder.js";

export default function ReorderCards() {
  const { orders, approvedOrders, setOrderApproved } = useOutletContext();
  const [selectedId, setSelectedId] = useState(null);
  const [lift, setLift] = useState(0);
  const [delay, setDelay] = useState(0);

  const order = orders.find((o) => o.id === selectedId) ?? orders[0];
  const series = order?.series;

  if (!order) return <p className="muted">No replenishment needed under the current baseline.</p>;

  const qty = orderQty(order);
  const wiQty = orderQty(order, lift, delay);
  const diff = (wiQty - qty) * order.unitCost;
  const isApproved = !!approvedOrders[order.id];
  return (
    <section className="split">
      <div className="order-list">
        <p className="muted small">Demand before transfers. Review marks are temporary and do not place orders.</p>
        {orders.map((o) => {
          const active = o.id === order.id;
          const done = !!approvedOrders[o.id];
          return (
            <button key={o.id} className={`order-item ${active ? "active" : ""}`} onClick={() => setSelectedId(o.id)} aria-pressed={active}>
              <span className="row-between">
                <strong>{o.sku}</strong>
                <Badge tone={done ? "green" : "amber"}>{done ? "Reviewed" : "To review"}</Badge>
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
                {inr(qty * order.unitCost)} cash needed · arrives in {order.lead} days
              </div>
            </div>
            <div className="mini-stats">
              <div><div className="mini-value">{num(order.stock)}</div><div className="muted xsmall">Units on hand</div></div>
              <div><div className="mini-value">{order.daily.toFixed(1)}</div><div className="muted xsmall">Daily sales</div></div>
              <div><div className="mini-value">{num(order.week)}</div><div className="muted xsmall">Next 7 days</div></div>
            </div>
          </div>

          {order.impact && <div className="stack-sm demand-box">
            <div className="row-between wrap"><strong>Demand factors · 14 days</strong>
              <strong>{num(order.impact.standard)} → {num(order.impact.planned)} units</strong></div>
            <Effects impact={order.impact} />
            {order.impact.supply && <div className="small">Safety stock · <strong>{order.impact.supply.safetyStock} extra units</strong> for {order.impact.supply.bufferDays} days of delay · {order.impact.supply.receipts} reported receipts in 90 days</div>}
            <Link to="/app/regional" className="small">View planning assumptions →</Link>
          </div>}
          <div className="chart-box" role="img" aria-label="Fourteen-day demand outlook">
            <ResponsiveContainer width="100%" height={200}>
              <ComposedChart data={series} margin={{ top: 10, right: 10, bottom: 0, left: -10 }}>
                <CartesianGrid stroke="#E3ECEA" vertical={false} />
                <XAxis dataKey="day" scale="point" padding={{ left: 12, right: 12 }} tick={{ fontSize: 12, fill: "#5C7377" }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "#5C7377" }} tickLine={false} axisLine={false} domain={["dataMin - 10", "dataMax + 10"]} />
                <Tooltip />
                {series[0].regional != null && <Line dataKey="regional" name="Regional comparison" dot={false} stroke="#c27523" strokeDasharray="5 4" />}
                <Line type="monotone" dataKey="baseline" name="Sales baseline" stroke="#919DA1" strokeDasharray="4 3" />
                {order.drivers?.length > 0 && <Area dataKey="band" name="P10–P90 estimate" fill="#2A9D8F" stroke="none" fillOpacity={0.18} />}
                {order.drivers?.length > 0 && <Line dataKey="p50" name="Median demand" stroke="#0E4D57" strokeWidth={3} dot={false} />}
                <Line dataKey="planned" name="Adjusted demand" stroke="#7047ae" strokeWidth={3} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="note">
            {order.drivers?.length > 0 ? <>
              <strong>14-day outlook</strong> · Adjusted demand in purple, median demand in teal, estimated P10–P90 range shaded, four-week baseline in grey. {series[0].regional != null && "Orange shows the experimental regional model."}
              <p>Largest model contributions versus the reference prediction, averaged in units per day</p>
              {order.drivers.map(([name, value]) => <div key={name}>{name} · {value > 0 ? "+" : ""}{value.toFixed(1)}</div>)}
            </> : "Limited history. The chart uses the four-week baseline and the purple line includes planning adjustments."}
            <p>Cover {order.lead} days of lead time plus 7 days, less {num(order.stock)} units on hand. Beyond day 14 we use the forecast average.</p>
          </div>
          <button className="btn btn-outline" onClick={() => setOrderApproved(order.id, !isApproved)}>
            {isApproved ? "Undo review" : "Mark reviewed"}
          </button>
        </div>

        <div className="card card-lg stack-md">
          <div className="row-between">
            <h2>What-if simulator</h2>
            <button className="btn-link" onClick={() => { setLift(0); setDelay(0); }}>Reset</button>
          </div>
          <div className="grid-auto-220">
            <label className="slider">
              <span className="row-between"><span>Additional demand lift</span><strong>+{lift}%</strong></span>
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
