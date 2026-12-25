import { useOutletContext } from "react-router-dom";
import { inr, num } from "../../lib/format.js";
import { TRANSFER_COST_PER_UNIT } from "../../data/sampleData.js";
import { api } from "../../api/client.js";

export default function Transfers() {
  const { transfers, approvedTransfers, setTransferApproved } = useOutletContext();
  const totalUnits = transfers.reduce((s, t) => s + t.units, 0);
  const totalAvoided = transfers.reduce((s, t) => s + t.poReplaced, 0);

  const approve = async (id) => {
    await api.approveTransfer(id);
    setTransferApproved(id, true);
  };

  return (
    <section className="stack-md">
      <div className="banner">
        <p>Before any new order, StockTwin checks other depots for spare stock that will not expire in transit. The oldest batches move first (FEFO).</p>
        <div className="row gap-lg">
          <div><div className="banner-value">{num(totalUnits)}</div><div className="banner-label">units to move</div></div>
          <div><div className="banner-value">{inr(totalAvoided)}</div><div className="banner-label">new orders avoided</div></div>
        </div>
      </div>

      {transfers.map((t) => {
        const done = !!approvedTransfers[t.id];
        return (
          <div className="card transfer" key={t.id}>
            <div className="transfer-route">
              <strong className="transfer-sku">{t.sku}</strong>
              <div className="row">
                <span className="badge badge-amber lg">{t.from}</span>
                <svg width="28" height="14" viewBox="0 0 28 14" aria-hidden="true">
                  <path d="M1 7 H24 M18 1 L26 7 L18 13" fill="none" stroke="#2A9D8F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="badge badge-red lg">{t.to}</span>
              </div>
              <span className="muted small">{t.batch}</span>
            </div>
            <div className="transfer-stats">
              <div><div className="mini-value">{num(t.units)} units</div><div className="muted xsmall">arrives tomorrow</div></div>
              <div><div className="mini-value">{inr(t.units * TRANSFER_COST_PER_UNIT)}</div><div className="muted xsmall">transfer cost</div></div>
              <div><div className="mini-value text-green">{inr(t.poReplaced)}</div><div className="muted xsmall">new order it replaces</div></div>
            </div>
            <div className="row">
              {done ? (
                <span className="done-chip">Transfer approved</span>
              ) : (
                <>
                  <button className="btn btn-primary" onClick={() => approve(t.id)}>Approve transfer</button>
                  <button className="btn btn-outline">Skip</button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}
