import { useOutletContext } from "react-router-dom";
import { inr, num } from "../../lib/format.js";
import { TRANSFER_COST_PER_UNIT } from "../../data/sampleData.js";


export default function Transfers() {
  const { transfers, approvedTransfers, setTransferApproved } = useOutletContext();
  const totalUnits = transfers.reduce((s, t) => s + t.units, 0);
  const totalAvoided = transfers.reduce((s, t) => s + t.poReplaced, 0);

  const approve = async (id) => {

    setTransferApproved(id, true);
  };

  if (!transfers.length) return <section className="card card-lg">No eligible surplus is available for transfer.</section>;

  return (
    <section className="stack-md">
      <div className="banner">
        <p>Default 14-day simulation. Donors retain safety stock and two weeks of demand. Earliest eligible expiries move first. Review marks are temporary and never dispatch stock.</p>
        <div className="row gap-lg">
          <div><div className="banner-value">{num(totalUnits)}</div><div className="banner-label">units to move</div></div>
          <div><div className="banner-value">{inr(totalAvoided)}</div><div className="banner-label">purchase equivalent</div></div>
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
              <div><div className="mini-value text-green">{inr(t.poReplaced)}</div><div className="muted xsmall">purchase equivalent</div></div>
            </div>
            <div className="row">
              {done ? (
                <span className="done-chip">Reviewed</span>
              ) : (
                <>
                  <button className="btn btn-primary" onClick={() => approve(t.id)}>Mark reviewed</button>

                </>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}
