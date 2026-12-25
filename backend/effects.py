"""Explicit demo assumptions, independent of learned LightGBM contributions."""
from datetime import date, timedelta

# Percentage points per product family, relative to the unadjusted forecast.
HEAT = {"cola": 12, "water": 15, "noodles": -4}
RAIN = {"noodles": 8, "cola": -3, "water": -2}
HUMID = {"soap": 5, "handwash": 4}
FESTIVALS = {
    "Diwali": {"namkeen": 25, "cola": 10, "soap": 8, "handwash": 12, "water": 4},
    "Chhath": {"water": 10, "namkeen": 8},
    "Holi": {"namkeen": 18, "cola": 12, "water": 10, "soap": 8},
    "Eid": {"namkeen": 15, "cola": 8},
}


def adjust(sku, context, end, series, promotions=()):
    """Attach a planning value per day. Preserve raw model quantiles."""
    rules = []
    def add(label, rates, start=1, stop=14):
        pct = next((v for k,v in rates.items() if k in sku.casefold().split()), 0)
        if pct and start <= stop:
            rules.append((label, pct, start, stop))

    if context and context["week"]:
        high, rain, humidity = context["week"]
        if high >= 32:
            add(f"Heat · {high:g}°C avg high", HEAT)
        if rain >= 10:
            add(f"Rain · {rain:g} mm/week", RAIN)
        if humidity >= 60:
            add(f"Humidity · {humidity:g}%", HUMID)
    for event in (context or {}).get("events", []):
        when = date.fromisoformat(event["date"])
        offset = (when-end).days
        for name, rates in FESTIVALS.items():
            if name.casefold() in event["name"].casefold().replace("-"," ").split():
                add(f"{event['name']} · {when:%d %b}", rates, max(1,offset-10), min(14,offset))

    rules.extend(promotions)
    base = [p.get("p50", p["baseline"]) for p in series]
    values = base.copy()
    effects = []
    for label,pct,start,stop in rules:
        before = round(sum(values))
        for i in range(start-1,stop):
            values[i] += base[i]*pct/100
        effects.append(dict(label=label, pct=pct, units=round(sum(values))-before,
                            start=str(end+timedelta(days=start)), stop=str(end+timedelta(days=stop))))
    for p, value in zip(series, values):
        p["planned"] = round(value, 5)
    return dict(product=sku, standard=round(sum(base)), planned=round(sum(values)), effects=effects)
