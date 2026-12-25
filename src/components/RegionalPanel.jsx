import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { num } from "../lib/format.js";

const formatDay = iso => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

const signed = x => (x > 0 ? "+" : "") + num(x);

export function RegionalSummary({ depots }) {
  const d = depots.find(item => item.context);
  const event = d?.context.events[0];
  return <Link className="regional-summary" to="/app/regional">
    <div><strong>Weather &amp; Festivals</strong>
      <div className="small">{d ? [d.name, d.context.week && d.context.week[0] + "°C average high", event && event.name + " · " + formatDay(event.date)].filter(Boolean).join(" · ") : "Check regional coverage"}</div>
    </div>
    <strong>See demand changes →</strong>
  </Link>;
}

export function Effects({ impact }) {
  if (!impact?.effects) return null;
  if (!impact.effects.length) return <span className="muted small">No matching adjustments</span>;
  return <div className="stack-xs">{impact.effects.map(e =>
    <div className="effect-row" key={e.label}>
      <span>{e.label}<small>{formatDay(e.start)} – {formatDay(e.stop)}</small></span>
      <strong className={e.pct > 0 ? "text-green" : "text-red"}>{e.pct > 0 ? "+" : ""}{e.pct}% · {signed(e.units)} units</strong>
    </div>)}</div>;
}

export default function RegionalPanel() {
  const { plan } = useOutletContext();
  const depots = plan.overview.depots;
  const [name, select] = useState("");
  const depot = depots.find(d => d.name === name) || depots[0];
  const { context, signals, comparison } = depot;
  if (!signals || !comparison[0]?.effects) return <p>Refresh the dashboard to load the latest plan. Older private uploads may need to be uploaded again.</p>;
  return (
    <section className="card card-lg stack-md regional">
      <div className="row-between wrap">
        <h2>Local conditions</h2>
        <select aria-label="Regional depot" value={depot.name} onChange={e => select(e.target.value)}>
          {depots.map(d => <option key={d.name}>{d.name}</option>)}
        </select>
      </div>
      {depot.places && <div className="stack-sm">
        <strong>Local demand · last 28 days</strong>
        <div className="grid-auto-240">{depot.places.map(p => <div className="demand-box" key={p.pin}>
          <strong>PIN {p.pin} · {num(p.units)} units sold</strong>
          <div className="small muted">{p.shops} retailers · {p.density ? num(p.density) + " people/km²" : "Density unavailable"}</div>
        </div>)}</div>
        <p className="small muted">{plan.demo ? "Illustrative PIN assignments with 2011 district density proxies. Discounts and receipt delays are simulated." : "Location fields come from your upload."} PIN and density are model inputs when available.</p>
      </div>}
      {context ? <>
        <div className="grid-auto-240">
          <div className="stack-sm">
            <strong>{depot.name} · {context.state}</strong>
            {context.week ? <>
              <span className="muted small">7 days ending {context.through}</span>
              <div className="regional-weather">{context.week[0]}°C <small>average high</small></div>
              <span>{context.week[1]} mm precipitation · {context.week[2]}% humidity</span>
              <a className="small" href="https://open-meteo.com/en/docs/historical-weather-api" target="_blank" rel="noreferrer">Weather data by Open-Meteo ↗</a>
            </> : <span>Weather unavailable for this period</span>}
          </div>
          <div className="stack-sm">
            <strong>State calendar · next 30 days</strong>
            {context.events.map(e => <div className="row-between" key={e.date}><span>{e.name}</span><strong>{formatDay(e.date)}</strong></div>)}
            {!context.events.length && <span>No listed holidays</span>}
            <span className="muted small">Calendar dates are planning estimates.</span>
          </div>
        </div>
      </> : <p>No weather mapping for this depot. Other supplied factors still apply.</p>}
        <h2>How demand changes · next 14 days</h2>
        <p className="muted small">Planning assumptions apply to the original daily forecast on the dates shown. Weather assumes recent conditions persist. Festival effects start 10 days before the event and end on the day itself. Each 10% discount assumes a 5% lift, capped at 25% and weighted by participating stores’ recent sales. These estimates feed reorder quantities.</p>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Product</th><th>Base units</th><th>Factors and dates</th><th>Planned units</th><th>Net change</th></tr></thead>
          <tbody>{comparison.map(c => <tr key={c.product}><th scope="row">{c.product}</th><td>{num(c.standard)}</td>
            <td><Effects impact={c} /></td><td><strong>{num(c.planned)}</strong></td>
            <td>{signed(c.planned - c.standard)}</td></tr>)}</tbody>
        </table></div>
        <details><summary>Compare with experimental regional ML</summary>
          <p className="small muted">This separate model uses weather and holidays directly. It is excluded from the plan to avoid counting the same drivers twice.</p>
          {comparison.map(c => <div className="row-between" key={c.product}>{c.product}<strong>{c.regional == null ? "Insufficient history" : num(c.regional) + " units"}</strong></div>)}
        </details>
      <h2>Delivery reliability · last 90 days</h2>
      <p className="small muted">With at least five receipts per product, the 90th percentile of delivery delay determines extra days of safety stock.</p>
      {comparison.map(c => c.supply && <div key={c.product} className="row-between wrap">
        <strong>{c.product}</strong><span>{c.supply.receipts ? c.supply.onTime + "% on time · " + c.supply.receipts + " receipts" : "No delivery data"} · {c.supply.safetyStock} buffer units
          {c.supply.suppliers?.map(s => <small key={s.id} style={{display:"block"}}>Supplier {s.id} · {s.onTime}% on time across {s.receipts} receipts</small>)}</span>
      </div>)}
      <div className="muted small">Last 28 days · {signals.discount == null ? "Discounts unavailable" : signals.discount + "% average reported discount"} · {signals.receipts ? signals.late + " of " + signals.receipts + " reported receipts late" : "Delivery history unavailable"}</div>
    </section>
  );
}
