from collections import defaultdict
from math import ceil


def delay(row):
    if row.get("promised_on"):
        return (row["date"]-row["promised_on"]).days
    return row["actual_lead_days"]-row["lead_days"]


def reliability(rows):
    """Buffer only positive delays above promised lead time."""
    delays = sorted(delay(r) for r in rows if r.get("actual_lead_days") is not None)
    n = len(delays)
    days = max(0,delays[ceil(.9*n)-1]) if n>=5 else 0
    return dict(receipts=n, bufferDays=days,
                onTime=round(100*sum(d<=0 for d in delays)/n,1) if n else None)


def offers(balances, weights):
    """Apply a five percent volume lift per ten percent discount, capped at 25%."""
    grouped = defaultdict(float)
    total = sum(weights.values())
    for r in balances:
        if r.get("promo_days"):
            share = weights[r["retailer"]]/total if total else 1/len(balances)
            grouped[float(r["discount_pct"]),r["promo_days"]] += share
    return [(f"Offer · {discount:g}% off", round(min(25,discount*.5)*share,2),1,days)
            for (discount,days),share in sorted(grouped.items()) if share]
