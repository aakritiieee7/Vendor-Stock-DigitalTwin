# StockTwin AI | Hackathon build plan

Baseline [7ed0e30](https://github.com/aakritiieee7/Vendor-Stock-DigitalTwin/commit/7ed0e3069ee641cf60345db0ab86fd785384b75b) builds with npm ci and npm run build. Vite warns about a 640 kB JS bundle. No automated test suite was present. This assessment comes from source review and a production build.

## Scope decision

The Build to Lead proposal (pp. 3–8) calls for retailer forecasts, constrained inventory simulation and a working voice interaction. The StockTwin deck (slides 3–6) focuses on depot replenishment, missed demand, transfers and explainable orders. Use one retailer-level dataset linked to depots and aggregate demand for purchasing. Keep stock at each physical location distinct. Both documents describe proposed work. Neither establishes verified pilot results or an official judging rubric.

Suggested demo scope is two depots (Dwarka and Gurugram), four retailers, three products and a 14-day horizon. Use labelled synthetic history until real data is available. Include a festival, a supplier delay, a stockout and a near-expiry surplus. Keep voice in the MVP. Defer ERP integration, a 3D avatar, additional regions and live weather.

## What works today

| Area | Evidence | Remaining gap |
| --- | --- | --- |
| React/Vite interface | src/App.jsx and src/pages | Landing, login, overview, upload, transfers and reorder views exist. Login is a demo flow. |
| Data access | src/api/client.js and src/data/sampleData.js | Sample responses by default. VITE_USE_API switches to HTTP. No server, database or training pipeline in this repo. |
| Upload | src/pages/app/DataUpload.jsx | File selection exists. Mock upload returns success and Run forecast navigates to overview. Checks need to reflect the uploaded file. |
| Reorder | src/lib/reorder.js and src/pages/app/ReorderCards.jsx | Sliders calculate demand plus a buffer locally. Chart dates and ramp are synthetic. Quantity ignores inventory and inbound supply. Approval submits base qty even when wiQty changes. |
| Decisions | src/layouts/AppLayout.jsx and src/pages/app/Transfers.jsx | Suggested transfers are fixtures. Approval state lives in React. Undo needs a server operation. No shared simulator or conversational tools. |

## Build sequence

### 1. Make one upload drive the app

- Add FastAPI, PostgreSQL migrations and a repeatable demo seed. Define retailer-to-depot mapping, SKU, dated sales, availability, inventory batches, expiry, confirmed receipts, costs, selling prices, lead times, budget and capacity. Publish a CSV template first, then accept equivalent Excel sheets.
- Implement upload and checks against the existing client. Return dataset IDs, missing dates, duplicate keys, invalid quantities and row errors. Distinguish missing stock from zero stock. Add a forecast run endpoint and refresh all views by run ID. Show loading, failure and empty states.
- **Pass when** a bad file gives row-level feedback and changing one valid sales series changes its baseline forecast after reload with the API enabled. Never silently fall back to fixtures.

### 2. Forecast demand and expose uncertainty

- Start with the deck's four-week lag benchmark. Flag unavailable days using stock evidence. Estimate missed sales from earlier in-stock weekdays and comparable nearby stores. Preserve raw sales and mark estimates. Use locality/category fallbacks for new stores.
- Fit shared LightGBM quantiles P10/P50/P90 using past-only lags, rolling sales, weekday, locality and festival features. Roll retailer forecasts into depot plans, calibrating uncertainty at depot level. Return dated series, raw comparison and three model drivers using SHAP. Separate forecast drivers from order arithmetic.
- **Pass when** a known stockout differs from an in-stock zero, changing a local event affects the relevant forecast, and chronological holdout scores are available for baseline and model. Never score estimated lost sales as observed truth.

### 3. Simulate inventory and recommend transfers first

- Simulate daily receipts, expiry, transfers, demand served, shortages and closing balances by batch. Compare current policy, purchase only and transfer first using identical demand. Protect donor safety stock and account for transit time, usable shelf life and transfer cost. Use earliest expiry first among eligible batches.
- Calculate net purchases after usable stock, confirmed inbound and proposed transfers. Respect arrival dates, budget and storage. Start with transparent rules, then use OR-Tools if competing SKUs need joint allocation. Show unmet demand when constraints bind.
- **Pass when** a 100-unit net gap with 40 eligible units arriving on time leaves 60 to buy under sufficient budget. A late batch leaves 100. Verify stock conservation, no negative stock, no duplicate allocation and no spending beyond budget.

### 4. Connect scenarios and approvals

- Replace local chart and quantity calculations with versioned server scenarios. Compare baseline and selected plan for festival lift, delay and budget. Show units, spend, fill rate, expiry exposure and reasons. Recompute after edits or rejected transfers.
- Display the exact quantity and cost being approved. Save scenario ID, edited quantity, user, timestamp and status. Reject stale decisions and duplicate submissions. Record reversals. Keep simulation read-only and require explicit confirmation for each decision. Add authentication and distributor-level access controls before shared use.
- **Pass when** the selected scenario quantity survives approval and refresh, a repeated click creates one record, and rejecting a transfer updates the purchase requirement. No external purchasing in the demo.

### 5. Add a focused voice and text workflow

- Map spoken or typed questions to validated SKU, area, horizon and constraints. Call the same forecast and simulation APIs as the sliders. Clarify ambiguous names, show the transcript and use only returned numbers in answers. Keep approval outside the assistant.
- **Pass when** asking “What if I increase the budget by ₹10,000?” preserves the previous product and location, updates the comparison and gives the same result as manual input. Provide typed fallback if microphone access fails.

### 6. Prove the demo and package it

- Replay held-out dates with identical initial inventory and supply assumptions. Report WAPE (sum of absolute errors divided by total actual demand where nonzero), stockout days, units served divided by units requested, expiry write-offs in ₹ and average inventory value at comparable service levels. Separate festival periods and compare raw versus corrected sales. Time voice versus manual scenario changes.
- Document dates, sample size, source, assumptions and limitations. Label synthetic results in the UI and pitch. Treat the proposal's targets as hypotheses. Add automated tests for prior stage checks, setup instructions, a reset command and a deployed smoke test.
- **Pass when** a teammate can reset the demo, upload, inspect hidden demand, explain a transfer, change budget by voice, approve the revised plan and reload it without manual database edits.

## First milestone

Build stages 1, 3 and 4 for one SKU using the simple benchmark from stage 2 before tuning ML. This tests the entire decision flow early. Then finish model evaluation, voice and demo packaging. If time tightens, reduce SKU count and keep the same end-to-end workflow.
