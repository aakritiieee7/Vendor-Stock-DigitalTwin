"""Generate a reproducible, fictional NCR retail panel with stock flows."""
import csv
from datetime import date, timedelta
from pathlib import Path
from random import Random

FILE = Path(__file__).resolve().parents[1] / "data" / "ncr.csv"
FIELDS = "date depot retailer product units_sold closing_stock receipts batch_expiry lead_days unit_cost price".split()
OPTIONAL = ["discount_pct","actual_lead_days","pin_code","population_density","promo_days"]
SUPPLIER = ["supplier_id", "ordered_on", "promised_on"]
# Illustrative store allocations with district-level Census 2011 proxies.
GEO = {"Dwarka": (["110075","110078"],5446), "Noida": (["201301","201303"],1286),
       "Gurugram": (["122001","122002"],1241)}
PRODUCTS = [
    ("Cola 600ml", 32, 40, 18, 3), ("Water 1L", 14, 20, 24, 2),
    ("Namkeen 200g", 42, 50, 12, 4), ("Instant noodles", 12, 15, 21, 3),
    ("Bath soap", 30, 38, 7, 5), ("Handwash 200ml", 75, 95, 4, 5),
]


def generate():
    rng = Random(73)
    end = date(2025, 10, 8)
    with FILE.open("w", newline="") as f:
        out = csv.writer(f, lineterminator="\n")
        out.writerow(FIELDS + OPTIONAL)
        for depot, cover in [("Dwarka", 5), ("Noida", 12), ("Gurugram", 24)]:
            for shop in range(1, 5):
                scale = rng.uniform(.65, 1.45)
                for product, cost, price, rate, lead in PRODUCTS:
                    base = rate * scale * rng.uniform(.85, 1.15)
                    stock = round(base * cover)
                    expiry = end + timedelta(days=22 if depot == "Gurugram" and rate == 12 else rng.randint(60, 240))
                    for left in reversed(range(365)):
                        day = end - timedelta(days=left)
                        factor = 1.25 if day.weekday() >= 5 else 1
                        if rate >= 18 and day.month in (4, 5, 6):
                            factor *= 1.35
                        if rate == 12 and day.month == 10 and (day.year == 2025 or day.day >= 18):
                            factor *= 1.65
                        demand = max(0, round(rng.gauss(base * factor, base * .24)))
                        # Weekly receipts with a missed delivery and a late supply shock.
                        receipt = 0
                        if left % 7 == 3 and left != 80 and not (depot == "Dwarka" and left == 3 and rate == 18):
                            receipt = max(0, round(base * (cover + 3)) - stock)
                        stock += receipt
                        sold = min(demand, stock)
                        stock -= sold
                        pins, density = GEO[depot]
                        offer = left == 0 and rate in (12,18)
                        actual = lead + (2 if (left//7 + shop + rate) % 5 == 0 else 0) if receipt else None
                        out.writerow([day, depot, f"{depot}-{shop}", product, sold, stock,
                                      receipt, expiry - timedelta(days=left // 35 * 35), lead, cost, price,
                                      10 if offer else 0, actual, pins[shop%2], density, 5 if offer else 0])


if __name__ == "__main__":
    generate()
