"""Four distinct two-week windows. No future sales or weather as inputs."""
from collections import defaultdict
from datetime import timedelta
from .forecast import forecast
from .regional import Regional
from .generate import FILE
from .ingest import parse


def evaluate():
    rows = parse(FILE.read_bytes(), FILE.name)
    end = max(r["date"] for r in rows)
    scores = defaultdict(lambda: [0,0,0,0])
    for offset in (98,70,42,14):
        cut = end-timedelta(days=offset)
        groups = defaultdict(list)
        for r in rows:
            if r["date"] <= cut:
                groups[r["depot"],r["product"],r["retailer"]].append(r)
        context = Regional(cut, [k[0] for k in groups])
        models = [forecast(groups,cut,False,c)[0] for c in (None,context)]
        for r in rows:
            i = (r["date"]-cut).days-1
            if not 0 <= i < 14 or not r["closing_stock"]:
                continue
            key = r["depot"],r["product"],r["retailer"]
            y = r["units_sold"]
            errors = [abs(m[key]["points"][i]["p50"]-y) for m in models]
            for area in [key[0],str(cut),"All"]:
                scores[area] = [a+b for a,b in zip(scores[area],[1,y,*errors])]
    for area,(n,y,a,b) in scores.items():
        print(area, n, y, round(100*a/y,3), round(100*b/y,3))


if __name__ == "__main__":
    evaluate()
