import { useEffect, useState } from "react";
import { BarChart, Bar, ResponsiveContainer, Tooltip, Legend, XAxis, YAxis, CartesianGrid } from "recharts";
import { api } from "../../api/client";
import { num } from "../../lib/format";

const sum = (rows, key) => rows.reduce((a,r) => a + r[key], 0);
const score = (rows, key) => (100 * rows.reduce((a,r) => a + Math.abs(r[key] - r.actual),0) / sum(rows,"actual")).toFixed(2) + "%";
const models = [["base","Four-week lag"],["rolling","Rolling average"],["salesOnly","Sales history ML"],["predicted","Full model"]];

export default function India() {
  const [data,setData] = useState(null);
  const [error,setError] = useState("");
  const [region,setRegion] = useState("All regions");
  const [category,setCategory] = useState("All categories");
  const [index,setIndex] = useState(7);
  useEffect(() => {
    let active = true;
    api.india().then(d => { if(active) setData(d); }).catch(e => { if(active) setError(e.message); });
    return () => { active = false; };
  }, []);
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p role="status">Loading Indian FMCG tests…</p>;
  const { windows } = data;
  const options = key => [...new Set(windows[0].items.map(r => r[key]))];
  const filter = w => w.items.filter(r => (region==="All regions" || r.region===region) &&
    (category==="All categories" || r.category===category));
  const past = windows.slice(0,-1);
  const scored = past.flatMap(filter);
  const chart = past.map(w => ({start:w.start.slice(5), Recorded:sum(filter(w),"actual"), Forecast:sum(filter(w),"predicted")}));
  const items = filter(windows[index]);
  return <section className="stack-md regional">
    <div className="card card-lg stack-md">
      <div className="row-between wrap"><h2>Indian FMCG · forecast tests</h2>
        <a href="https://huggingface.co/datasets/echosofmoon/IndianFmcg" target="_blank" rel="noreferrer">Dataset source ↗</a>
      </div>
      <p>{num(data.rows)} rows · 5 regions · 20 categories · {data.first} to {data.last}</p>
      <div className="note">Unverified origin. SKUs span multiple brands, so we forecast by region and category. This experiment runs separately from depot orders.</div>
      <div className="row wrap">
        <select aria-label="Region" value={region} onChange={e => setRegion(e.target.value)}>
          {["All regions",...options("region")].map(r => <option key={r}>{r}</option>)}
        </select>
        <select aria-label="Category" value={category} onChange={e => setCategory(e.target.value)}>
          {["All categories",...options("category")].map(r => <option key={r}>{r}</option>)}
        </select>
      </div>
      <div className="grid-auto-200">{models.map(([key,label]) => <div key={key} className="demand-box">
        <div className="muted small">{label} · WAPE</div><div className="regional-weather">{score(scored,key)}</div>
      </div>)}</div>
      <p className="small muted">Lower error is better. We retrain every 14 days using earlier weeks only. Both ML models use region, category, month, record counts and sales. The full model adds historical stock, promotions, delivery volumes, delivery days and prices.</p>
      <h2>Recorded vs forecast units · 2024</h2>
      <div style={{height:260,minWidth:0}}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chart}><CartesianGrid vertical={false} stroke="#e1ebe9" />
            <XAxis dataKey="start" /><YAxis width={75} /><Tooltip /><Legend />
            <Bar dataKey="Recorded" fill="#13695f" radius={[4,4,0,0]} />
            <Bar dataKey="Forecast" fill="#e7a94c" radius={[4,4,0,0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <span className="muted small">Each bar covers two weeks starting on the date shown (MM-DD). WAPE uses individual region and category errors before aggregation.</span>
    </div>
    <div className="card card-lg stack-md">
      <div className="row-between wrap"><h2>Period breakdown</h2>
        <select aria-label="Period" value={index} onChange={e=>setIndex(Number(e.target.value))}>
          {windows.map((w,i) => <option key={w.start} value={i}>{w.start} – {w.end}{i===past.length ? " · Forecast only" : ""}</option>)}
        </select>
      </div>
      <p className="small muted">Stock, promoted share, delivered quantity and delivery time are averages from the four preceding weeks. The file lacks supplier IDs and promised dates, so delivery times cannot establish lateness.</p>
      <div className="table-wrap"><table className="table"><thead><tr>
        {["Region","Category","Recorded","Full forecast","Avg stock","Promoted","Avg delivered","Days"].map(k=><th key={k}>{k}</th>)}
      </tr></thead><tbody>{items.map(r=><tr key={r.region+r.category}>
        <td>{r.region}</td><th scope="row">{r.category}</th><td>{r.actual==null?"—":num(r.actual)}</td>
        <td>{num(r.predicted)}</td><td>{r.stock}</td><td>{r.promo}%</td><td>{r.delivered}</td><td>{r.days}</td>
      </tr>)}</tbody></table></div>
    </div>
  </section>;
}
