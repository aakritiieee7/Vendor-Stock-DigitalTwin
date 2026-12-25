import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { api, auth } from "../../api/client.js";

export default function DataUpload() {
  const { plan, updatePlan } = useOutletContext();
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [fileName, setFileName] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    auth?.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
  }, []);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setError(false);
    setBusy(true);
    setFileName(file.name);
    setStatus("Uploading…");
    try {
      const result = await api.uploadSales(file);
      updatePlan(result);
      setStatus("Saved. Dashboard and baseline updated.");
    } catch (err) {
      setError(true);
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="split">
      <div className="card card-lg stack-md grow">
        <h2>Upload sales and stock</h2>
        <label className="dropzone">
          <svg width="36" height="36" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 16V4 M7 9l5-5 5 5 M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" fill="none" stroke="#0E4D57" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <strong>Choose a CSV or Excel file</strong>
          <span className="muted small">One row per product, retailer and day · 8 MB max</span>
          <input disabled={busy || !signedIn} type="file" accept=".csv,.xlsx" onChange={onFile} />
          {fileName && <span className="small">{fileName}</span>}
          {status && <span className={error ? "small text-red" : "small text-green"} role="status">{status}</span>}
        </label>
        <p className="muted">
          Upload a complete history. Each upload creates a new plan for your account.
          Use ISO dates and whole units. Every series must include the same final day. Optional columns include pin_code, population_density (people/km²), actual_lead_days on receipts, and discount_pct (0–100). Set promo_days (1–14) on the last date to apply the discount from tomorrow.
        </p>
        <p className="muted small">For supplier history, use the receipt date as date. Add supplier_id, ordered_on and promised_on to receipt rows. Use anonymous IDs and omit personal details.</p>
        <a href="/distributor-template.csv" download className="btn btn-primary">Download blank distributor template</a>
        <a href={api.template} className="btn btn-outline">Download example CSV</a>
        {!signedIn && <Link to="/login">Sign in to save uploads</Link>}
      </div>

      <div className="card card-lg stack-sm grow">
        <h2>Data checks</h2>
        {plan.checks.map((c) => (
          <div className="check" key={c.title}>
            <span className={`dot dot-${c.tone}`} aria-hidden="true" />
            <span><strong>{c.title}</strong> {c.text}</span>
          </div>
        ))}
        <div className="note">
          LightGBM uses past sales, weekday, month, retailer, product and depot. Short histories use a four-week sales baseline or the recent average.
        </div>
        <Link className="btn btn-primary self-start" to="/app">View updated plan</Link>
      </div>
    </section>
  );
}
