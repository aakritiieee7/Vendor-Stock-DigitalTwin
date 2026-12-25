import { useState } from "react";
import windows from "../../../data/uci_results.json";
import { api } from "../../api/client";
import { num } from "../../lib/format";

const sum = (rows, key) => rows.reduce((s, r) => s + r[key], 0);
const wape = (rows, key) => (100 * sum(rows,key) / sum(rows,"actual")).toFixed(2) + "%";
const all = windows.flatMap(w => w.items);

export default function Benchmark() {
  const [index, select] = useState(0);
  const current = windows[index];
  return <section className="stack-md regional">
    <div className="card card-lg stack-md">
      <div className="row-between wrap">
        <h2>UK online retail · 12 products</h2>
        <a className="btn btn-outline" href={api.sample}>Download daily sales</a>
      </div>
      <p>We retrained LightGBM every 14 days using only earlier sales. Each of the 13 tests compares predictions with recorded purchases. Lower weighted absolute percentage error (WAPE) is better.</p>
      <div className="grid-auto-200">
        {[["Held-out units",num(sum(all,"actual"))],["Four-week lag WAPE",wape(all,"baseError")],["LightGBM WAPE",wape(all,"error")]].map(([title,value]) =>
          <div className="demand-box" key={title}><div className="muted small">{title}</div><div className="regional-weather">{value}</div></div>)}
      </div>
      <p className="small muted">Source · <a href="https://doi.org/10.24432/C5BW33">D. Chen, UCI Online Retail</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. UK purchases aggregated by day, excluding cancellations and returns. Missing sales days count as zero. Inventory availability is unknown. This benchmark does not validate NCR replenishment.</p>
    </div>
    <div className="card card-lg stack-md">
      <div className="row-between wrap"><h2>Sales replay</h2>
        <select aria-label="Test window" value={index} onChange={e => select(Number(e.target.value))}>
          {windows.map((w,i) => <option value={i} key={w.start}>{w.start} – {w.end}</option>)}
        </select>
      </div>
      <p>Daily WAPE · LightGBM {wape(current.items,"error")} · Four-week lag {wape(current.items,"baseError")}</p>
      <div className="table-wrap"><table className="table">
        <thead><tr><th>14-day totals</th><th>Actual</th><th>Four-week lag</th><th>LightGBM</th><th>Forecast − actual</th></tr></thead>
        <tbody>{current.items.map(r => <tr key={r.sku}><th scope="row">{r.name}</th><td>{num(r.actual)}</td><td>{num(r.base)}</td><td>{num(r.predicted)}</td><td>{num(r.predicted-r.actual)}</td></tr>)}</tbody>
      </table></div>
    </div>
  </section>;
}
