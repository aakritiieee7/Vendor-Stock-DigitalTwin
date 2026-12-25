from collections import defaultdict
from datetime import timedelta
from math import ceil
from statistics import mean
from .forecast import forecast
from .supply import reliability, offers, delay
from .effects import adjust
from .regional import Regional, AREAS


def build(rows):
    end = max(r["date"] for r in rows)
    start = min(r["date"] for r in rows)
    groups = defaultdict(list)
    for r in rows:
        groups[r["depot"], r["product"], r["retailer"]].append(r)
    daily = defaultdict(lambda: defaultdict(int))
    latest = defaultdict(list)
    gaps = expiry = empty = 0
    shops = defaultdict(set)
    for (depot, sku, shop), history in groups.items():
        last = max(history, key=lambda r: r["date"])
        if last["date"] != end:
            raise ValueError(f"{shop} / {sku} needs a closing balance for {end}.")
        shops[depot].add(shop)
        gaps += (end - min(r["date"] for r in history)).days + 1 - len(history)
        latest[depot, sku].append(last)
        if (last["batch_expiry"] - end).days <= 30:
            expiry += last["closing_stock"] * last["unit_cost"]
        for r in history:
            empty += r["closing_stock"] == 0
            if (end - r["date"]).days < 28:
                daily[depot, sku][r["date"]] += r["units_sold"]

    forecasts, estimates = forecast(groups, end, corrected=False)
    context = Regional(end, shops)
    alternative = forecast(groups, end, False, context)[0] if forecasts and set(shops).intersection(AREAS) else {}
    comparisons = defaultdict(list)
    discounts, delays = defaultdict(list), defaultdict(list)
    locality = defaultdict(lambda: defaultdict(lambda: dict(units=0,shops=set())))
    receipts = defaultdict(list)
    weights = defaultdict(lambda: defaultdict(int))
    for row in rows:
        pair = row["depot"],row["product"]
        if (end - row["date"]).days < 90:
            receipts[pair].append(row)
        if (end - row["date"]).days < 28:
            weights[pair][row["retailer"]] += row["units_sold"]
            place = locality[row["depot"]][row.get("pin_code") or "Unknown"]
            place["shops"].add(row["retailer"])
            place["units"] += row["units_sold"]
            place["density"] = row.get("population_density")
            if row.get("discount_pct") is not None:
                discounts[row["depot"]].append(float(row["discount_pct"]))
            if row.get("actual_lead_days") is not None:
                delays[row["depot"]].append(delay(row))
    missed = defaultdict(float)
    for (depot, sku), units in estimates.items():
        missed[depot] += units
    orders, attention, depots, inventory = [], [], [], []
    totals = defaultdict(lambda: [0, 0])
    for (depot, sku), balances in sorted(latest.items()):
        by_day = daily[depot, sku]
        stock = sum(r["closing_stock"] for r in balances)
        lead = max(r["lead_days"] for r in balances)
        cost = mean(r["unit_cost"] for r in balances)
        avg = mean(by_day.values())
        totals[depot][0] += stock
        totals[depot][1] += avg
        series = []
        model = forecasts.get((depot,sku,None))
        alt = alternative.get((depot,sku,None)) if depot in AREAS else None
        for i in range(1, 15):
            target = end + timedelta(days=i)
            estimate = by_day.get(target - timedelta(days=28), avg)
            series.append(dict(day=target.strftime("%d %b"), baseline=round(estimate, 1)))
            if model:
                series[-1].update(model["points"][i-1])
            if alt:
                series[-1]["regional"] = alt["points"][i-1]["p50"]
        impact = adjust(sku, context.describe(depot), end, series, offers(balances,weights[depot,sku]))
        supply = reliability(receipts[depot,sku])
        suppliers = defaultdict(list)
        for receipt in receipts[depot,sku]:
            if receipt.get("supplier_id") and receipt.get("actual_lead_days") is not None:
                suppliers[receipt["supplier_id"]].append(receipt)
        supply["suppliers"] = [dict(id=name, **reliability(lines)) for name,lines in sorted(suppliers.items())]
        impact["supply"] = supply
        if alt:
            impact["regional"] = round(sum(p["p50"] for p in alt["points"]))
        comparisons[depot].append(impact)
        week = round(sum(d["planned"] for d in series[:7]))
        horizon = lead + 7
        rate = mean(d["planned"] for d in series)
        demand = sum(d["planned"] for d in series[:horizon]) + max(0,horizon-14)*rate
        supply["safetyStock"] = ceil(round(supply["bufferDays"]*rate,6))
        demand += supply["safetyStock"]
        inventory.append(dict(depot=depot, sku=sku, stock=stock, lead=lead, unitCost=cost,
                              safety=supply["safetyStock"], impact=impact,
                              demand=[d["planned"] for d in series],
                              lots=[dict(qty=r["closing_stock"], expires=(r["batch_expiry"]-end).days,
                                         date=str(r["batch_expiry"])) for r in balances if r["closing_stock"]]))
        if stock < week:
            attention.append(dict(product=sku, depot=depot, days=stock / avg if avg else 0,
                                  next7=week, status="Below 7-day need", tone="red", step="Review"))
        if ceil(round(demand, 6)) > stock:
            orders.append(dict(id=str(len(orders)), sku=sku, depot=depot, series=series,
                               stock=stock, lead=lead, unitCost=cost, daily=avg,
                               impact=impact, week=week, horizon=horizon, drivers=model["drivers"] if model else []))
    for depot, (stock, rate) in totals.items():
        days = round(stock / rate, 1) if rate else None
        status = "unknown" if days is None else "low" if days < 7 else "over" if days > 20 else "healthy"
        signals = dict(discount=round(mean(discounts[depot]),1) if discounts[depot] else None,
                       late=sum(x>0 for x in delays[depot]), receipts=len(delays[depot]))
        places = [dict(pin=pin, density=v["density"], units=v["units"], shops=len(v["shops"]))
                  for pin,v in sorted(locality[depot].items())]
        depots.append(dict(name=depot, places=places, context=context.describe(depot), signals=signals,
                           comparison=comparisons[depot], region=f"{stock:,} units", retailers=len(shops[depot]),
                           daysOfStock=days, status=status))
    checks = [
        dict(tone="ok", title=f"{len(rows):,} records", text=f"{start} to {end} · {len(groups)} retailer/product pairs"),
        dict(tone="warn" if gaps else "ok", title=f"{gaps:,} missing days", text="Gaps within each series. Missing observations are not filled with zeros."),
        dict(tone="warn" if empty else "ok", title=f"{empty:,} zero closing balances", text="Possible stockouts. Estimates below are excluded from model fitting."),
    ]
    for depot, amount in sorted(missed.items()):
        checks.append(dict(tone="ok", title=f"{depot} · {amount:,.0f} potential missed units",
                           text="Full history estimate using previous in-stock sales on the same weekday."))
    kpis = dict(stockoutRisk=dict(value=len(attention), note="Depot and product pairs"),
                nearExpiry=dict(value=f"₹{expiry:,.0f}", note="At purchase cost"))
    return dict(asOf=str(end), version=6, inventory=inventory, ml=any(k[2] is None for k in forecasts),
                forecasts=[dict(depot=d, product=p, retailer=r, **result)
                           for (d,p,r), result in forecasts.items()], checks=checks, orders=orders, transfers=[],
                overview=dict(depots=depots, attention=attention, kpis=kpis))
