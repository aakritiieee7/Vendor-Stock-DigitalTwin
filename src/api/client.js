import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const auth = url && key ? createClient(url, key).auth : null;
const base = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

async function request(path, body) {
  const session = (await auth?.getSession())?.data.session;
  const headers = session ? { Authorization: `Bearer ${session.access_token}` } : {};
  if (typeof body === "string") headers["Content-Type"] = "application/json";
  const res = await fetch(base + "/api" + path, { method: body ? "POST" : "GET", headers, body, cache: "no-store" });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.detail || "Cannot reach StockTwin API. Check the backend URL.");
  return data;
}

export const api = {
  assistantStatus: () => request("/assistant/status"),
  chat: payload => request("/assistant/chat",JSON.stringify(payload)),
  india: () => request("/benchmark/india"),
  plan: () => request("/plan"),
  sample: base + "/api/benchmark/sample",
  template: base + "/api/template",
  uploadSales(file) {
    const form = new FormData();
    form.append("file", file);
    return request("/data/upload", form);
  },
};
