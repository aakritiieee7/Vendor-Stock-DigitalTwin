import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client.js";

export default function DataUpload() {
  const navigate = useNavigate();
  const [checks, setChecks] = useState([]);
  const [fileName, setFileName] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    api.dataChecks().then(setChecks);
  }, []);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setStatus("Uploading…");
    try {
      await api.uploadSales(file);
      setStatus("Uploaded. Checks will refresh when the backend is connected.");
    } catch (err) {
      setStatus(err.message);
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
          <strong>Drop a CSV or Excel file, or browse</strong>
          <span className="muted small">One row per product, depot and day</span>
          <input type="file" accept=".csv,.xlsx" onChange={onFile} />
          {fileName && <span className="small">{fileName}</span>}
          {status && <span className="small text-green" role="status">{status}</span>}
        </label>
        <p className="muted">
          <strong className="ink">Columns we need:</strong> date, depot, product, units sold, closing stock, batch expiry date.{" "}
          <strong className="ink">Optional:</strong> supplier lead time, unit cost, price.
        </p>
      </div>

      <div className="card card-lg stack-sm grow">
        <h2>Data checks</h2>
        {checks.map((c) => (
          <div className="check" key={c.title}>
            <span className={`dot dot-${c.tone}`} aria-hidden="true" />
            <span><strong>{c.title}</strong> {c.text}</span>
          </div>
        ))}
        <div className="note">
          <strong>Fallback in use:</strong> 2 new products have under 30 days of history, so they use category and region averages with extra safety stock until more data comes in.
        </div>
        <button className="btn btn-primary self-start" onClick={() => navigate("/app")}>Run forecast</button>
      </div>
    </section>
  );
}
