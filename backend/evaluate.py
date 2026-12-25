"""One fixed-origin holdout, evaluated on uncensored sales only."""
from collections import defaultdict
from .forecast import forecast, DAYS
from .generate import FILE
from .ingest import parse


def evaluate():
    rows = parse(FILE.read_bytes(), FILE.name)
    cutoff = max(r["date"] for r in rows) - DAYS[14]
    groups, raw = defaultdict(list), {}
    for r in rows:
        key = r["depot"], r["product"], r["retailer"]
        if r["date"] <= cutoff:
            groups[key].append(r)
            raw[key,r["date"]] = r["units_sold"]
    pred, _ = forecast(groups, cutoff)
    plain, _ = forecast(groups, cutoff, False)
    scores = defaultdict(lambda: [0]*7)
    for r in rows:
        day = r["date"]
        if day <= cutoff or not r["closing_stock"]:
            continue
        key = r["depot"], r["product"], r["retailer"]
        i = (day-cutoff).days-1
        point = pred[key]["points"][i]
        y = r["units_sold"]
        errors = [abs(y-v) for v in (raw[key,day-DAYS[28]],plain[key]["points"][i]["p50"],point["p50"])]
        for area in [key[0],"All"]:
            vals = [1,y,*errors,int(point["band"][0]<=y<=point["band"][1]),int(y<=point["band"][1])]
            scores[area] = [a+b for a,b in zip(scores[area], vals)]
    print("Through",cutoff,"| area, rows, units, baseline/raw/corrected WAPE %, band coverage %, P90 coverage %")
    for area,(n,y,a,b,c,d,e) in scores.items():
        print(area,n,y,*[round(100*v/y,2) for v in (a,b,c)],round(100*d/n,2),round(100*e/n,2))


if __name__ == "__main__":
    evaluate()
