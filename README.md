# StockTwin AI: frontend

React + Vite + Recharts frontend for StockTwin AI (Build to Lead Challenge 2026, Supply Chain, Logistics & Operations track).
Right now it runs on **sample data**, so it works without a backend.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5173

| Page | Route |
|---|---|
| Landing page | `/` |
| Sign in | `/login` |
| Overview | `/app` |
| Reorder cards + what-if simulator | `/app/reorder` |
| Transfer suggestions | `/app/transfers` |
| Data upload | `/app/data` |

`npm run build` makes a production build in `dist/` (deploys as-is to Vercel or Netlify).
On Vercel or Netlify, add a rewrite of all routes to `/index.html` so refreshing `/app/reorder` works.

## Folder structure

```
src/
  api/client.js          all data calls; sample data today, FastAPI later
  data/sampleData.js     demo numbers (depots, orders, transfers, checks)
  lib/reorder.js         order quantity + what-if formula, chart series
  lib/format.js          ₹ and number formatting (en-IN)
  components/            Logo, Badge, StatCard, DepotCard
  layouts/AppLayout.jsx  sidebar + header; shares approval state with pages
  pages/Landing.jsx, Login.jsx
  pages/app/Overview.jsx, ReorderCards.jsx, Transfers.jsx, DataUpload.jsx
  styles.css             all styles and colour tokens
```

## Connecting the FastAPI backend

1. Create `.env` with `VITE_USE_API=true`.
2. Run FastAPI on port 8000. `vite.config.js` proxies `/api/*` to it.
3. Make these endpoints return the same shapes as `src/data/sampleData.js`:

| Method | Endpoint | Returns / body |
|---|---|---|
| GET | `/api/overview` | `{ kpis, depots, attention }` |
| GET | `/api/orders` | list of `ORDERS` items (`id, sku, depot, p50, p90, rawDaily, unitCost, ramp, drivers, note`) |
| GET | `/api/transfers` | list of `TRANSFERS` items |
| GET | `/api/data/checks` | list of `DATA_CHECKS` items |
| POST | `/api/orders/{id}/approve` | body `{ qty }` |
| POST | `/api/transfers/{id}/approve` | empty body |
| POST | `/api/data/upload` | multipart `file` (CSV / XLSX) |

## Not wired up yet

- Sign in accepts anything and opens the dashboard (no auth yet).
- "Edit quantity", "Skip", "Forgot password?" and "Request access" are placeholders.
- The what-if formula in `lib/reorder.js` is a simple version for the demo; the backend should send the real P50/P90 numbers.

The landing-page statistics are from real sources: IHL Group 2026 Inventory Distortion Study, and Gruen, Corsten & Bharadwaj, *Retail Out-of-Stocks: A Worldwide Examination* (GMA, 2002).
