// Thin data layer. Today every function returns sample data.
// To connect the FastAPI backend, set VITE_USE_API=true in a .env file
// and make the endpoints below return the same shapes.

import { KPIS, DEPOTS, ATTENTION, ORDERS, TRANSFERS, DATA_CHECKS } from "../data/sampleData.js";

const USE_API = import.meta.env.VITE_USE_API === "true";

async function get(path, fallback) {
  if (!USE_API) return fallback;
  const res = await fetch(`/api${path}`);
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
  return res.json();
}

async function post(path, body) {
  if (!USE_API) return { ok: true };
  const res = await fetch(`/api${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST ${path} failed: ${res.status}`);
  return res.json();
}

export const api = {
  overview: () => get("/overview", { kpis: KPIS, depots: DEPOTS, attention: ATTENTION }),
  orders: () => get("/orders", ORDERS),
  transfers: () => get("/transfers", TRANSFERS),
  dataChecks: () => get("/data/checks", DATA_CHECKS),
  approveOrder: (id, qty) => post(`/orders/${id}/approve`, { qty }),
  approveTransfer: (id) => post(`/transfers/${id}/approve`, {}),
  uploadSales: async (file) => {
    if (!USE_API) return { ok: true, name: file.name };
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/data/upload", { method: "POST", body: form });
    if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
    return res.json();
  },
};
