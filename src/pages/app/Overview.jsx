import { RegionalSummary } from "../../components/RegionalPanel.jsx";
import { useNavigate, useOutletContext } from "react-router-dom";
import StatCard from "../../components/StatCard.jsx";
import DepotCard from "../../components/DepotCard.jsx";
import Badge from "../../components/Badge.jsx";

import { inr, num } from "../../lib/format.js";
import { orderQty } from "../../lib/reorder.js";

export default function Overview() {
  const navigate = useNavigate();
  const { pendingOrders, openTransfers, plan } = useOutletContext();
  const data = plan.overview;
  const pendingValue = pendingOrders.reduce((s, o) => s + orderQty(o) * o.unitCost, 0);

  return (
    <section className="stack-lg">
      <button className="twin-shortcut" onClick={() => navigate("/app/twin")}>
        <img src="/vendor-twin.png" alt=""/><span><strong>Ask Vendor Twin</strong><br/>Try a demand spike or supplier delay by voice</span><strong>Simulate →</strong>
      </button>
      <RegionalSummary depots={data.depots} />
      <div className="grid-auto-200">
        <StatCard label="Depot SKUs at risk (7 days)" value={data.kpis.stockoutRisk.value} note={data.kpis.stockoutRisk.note} tone="red" />
        <StatCard label="Stock near expiry (30 days)" value={data.kpis.nearExpiry.value} note={data.kpis.nearExpiry.note} tone="amber" />
        <StatCard label="Reorders before transfers" value={pendingOrders.length} note={`${inr(pendingValue)} in total`} />
        <StatCard label="Transfer suggestions" value={openTransfers.length} note="14-day simulation" tone="green" />
      </div>

      <div className="stack-sm">
        <h2>Depots</h2>
        <div className="grid-auto-240">
          {data.depots.map((d) => (
            <DepotCard key={d.name} depot={d} />
          ))}
        </div>
      </div>



      <div className="stack-sm">
        <div className="row-between wrap">
          <h2>Products that need attention</h2>
          <button className="btn btn-primary" onClick={() => navigate("/app/reorder")}>
            Review reorder cards
          </button>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Depot</th>
                <th scope="col">Days of stock</th>
                <th scope="col">Next 7 days</th>
                <th scope="col">Status</th>
                <th scope="col">Suggested step</th>
              </tr>
            </thead>
            <tbody>
              {!data.attention.length && <tr><td colSpan={6}>No projected shortages in the next week.</td></tr>}
              {data.attention.map((r) => (
                <tr key={r.product + r.depot}>
                  <th scope="row">{r.product}</th>
                  <td>{r.depot}</td>
                  <td className={`strong text-${r.tone === "blue" ? "" : r.tone}`}>{r.days.toFixed(1)}</td>
                  <td>{num(r.next7)} units</td>
                  <td><Badge tone={r.tone}>{r.status}</Badge></td>
                  <td>{r.step}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
