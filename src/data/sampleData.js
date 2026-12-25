// Sample data for the demo. Replace with real API responses (see src/api/client.js).

export const PLAN = {
  label: "Plan for 09–18 Oct 2025 · Diwali in 12 days",
  updated: "Data updated today, 7:30 AM",
  leadTimeDays: 3,
  coverDays: 7, // days of cover after the order arrives
};

export const KPIS = {
  stockoutRisk: { value: 9, note: "6 of them at Dwarka" },
  nearExpiry: { value: "₹1.8L", note: "Mostly at Gurugram" },
};

export const DEPOTS = [
  { name: "Dwarka", region: "Delhi · west", retailers: 140, daysOfStock: 2.4, status: "low" },
  { name: "Noida", region: "Uttar Pradesh · east", retailers: 180, daysOfStock: 6.1, status: "healthy" },
  { name: "Gurugram", region: "Haryana · south-west", retailers: 110, daysOfStock: 34.8, status: "over" },
];

export const ATTENTION = [
  { product: "Cola 600ml", depot: "Dwarka", days: 1.1, next7: 980, status: "Stockout soon", tone: "red", step: "Transfer" },
  { product: "Namkeen 200g", depot: "Noida", days: 2.0, next7: 989, status: "Festival rush", tone: "red", step: "Order" },
  { product: "Water 1L", depot: "Dwarka", days: 1.6, next7: 1120, status: "Stockout soon", tone: "red", step: "Transfer" },
  { product: "Potato chips", depot: "Gurugram", days: 41.0, next7: 476, status: "Expires in 30 days", tone: "amber", step: "Move out" },
  { product: "Instant noodles", depot: "Noida", days: 3.4, next7: 924, status: "Reorder point", tone: "blue", step: "Order" },
];

// p50 / p90 = forecast units per day; rawDaily = what a sales-only model predicts;
// ramp = daily growth over the 10-day window (festival build-up).
export const ORDERS = [
  {
    id: "noida-namkeen", sku: "Namkeen 200g", depot: "Noida", p50: 141.3, p90: 169.3, rawDaily: 107.5, unitCost: 42, ramp: 0.06,
    drivers: [["Diwali 12 days away", 277], ["Packaged-foods festive pattern", 78], ["Chhath (local UP event)", 40]],
    note: "History corrected: last Diwali’s Namkeen sales at this depot were under-recorded because of 7 stockout days.",
  },
  {
    id: "noida-noodles", sku: "Instant noodles", depot: "Noida", p50: 132, p90: 158, rawDaily: 118, unitCost: 12, ramp: 0.02,
    drivers: [["Weekend peak (Fri–Sun)", 64], ["Supplier late on last 3 orders", 52], ["Diwali 12 days away", 41]],
    note: "Supplier has been 1–2 days late recently, so safety stock covers a longer lead time.",
  },
  {
    id: "gurugram-soap", sku: "Bath soap", depot: "Gurugram", p50: 52, p90: 63, rawDaily: 49, unitCost: 30, ramp: 0.02,
    drivers: [["Diwali gift packs", 48], ["Steady weekly pattern", 21], ["Month-start buying", 12]],
    note: "Long shelf life, so a slightly larger order carries no expiry risk.",
  },
  {
    id: "dwarka-handwash", sku: "Handwash 200ml", depot: "Dwarka", p50: 36, p90: 44, rawDaily: 30, unitCost: 75, ramp: 0.03,
    drivers: [["Diwali cleaning season", 37], ["2 stockout days last month filled in", 22], ["Weekend peak (Fri–Sun)", 9]],
    note: "History corrected: 2 days last month showed zero sales because the shelf was empty.",
  },
];

export const TRANSFERS = [
  { id: "t1", sku: "Cola 600ml", from: "Gurugram", to: "Dwarka", units: 921, batch: "Oldest batch first · expires in 34 days", poReplaced: 29472 },
  { id: "t2", sku: "Water 1L", from: "Gurugram", to: "Dwarka", units: 1434, batch: "Oldest batch first · expires in 41 days", poReplaced: 20076 },
  { id: "t3", sku: "Potato chips", from: "Gurugram", to: "Noida", units: 600, batch: "Batch expires in 30 days at Gurugram; sells in 9 at Noida", poReplaced: 10200 },
];
export const TRANSFER_COST_PER_UNIT = 0.6;

export const DATA_CHECKS = [
  { tone: "ok", title: "Two years of daily sales", text: "for 36 products across 3 depots." },
  { tone: "warn", title: "214 stockout days found.", text: "Missed demand on those days will be estimated from nearby depots and past weeks." },
  { tone: "ok", title: "Festival calendar loaded:", text: "Diwali, Holi, Chhath (UP), Raksha Bandhan." },
  { tone: "ok", title: "Batch expiry dates", text: "found for 31 of 36 products." },
];

// Real, sourced figures used on the landing page.
export const LANDING_STATS = [
  { value: "$1.7 trillion", text: "lost by retail every year to stockouts and overstock, 6.2% of global retail sales.", source: "IHL Group, 2026" },
  { value: "47%", text: "of stockouts are caused by poor ordering and forecasting.", source: "GMA worldwide out-of-stock study, 2002" },
  { value: "40%", text: "of shoppers go to another store (31%) or buy nothing (9%) when an item is missing.", source: "GMA worldwide out-of-stock study, 2002" },
];
