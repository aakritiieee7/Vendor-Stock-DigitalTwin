"""Reproducible experimental benchmark. Source provenance is unverified."""
import csv
import hashlib
import json
import sys
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

import httpx
import lightgbm as lgb
import numpy as np

REV = "03736cf6cbff49118fd2a6c2bfff20cb6480f94a"
URL = f"https://huggingface.co/datasets/echosofmoon/IndianFmcg/resolve/{REV}/indian_fmcg_high_quality_dataset.csv"
SHA = "5c6e5654c7e200d96e99ffae2613c4c94e5136be92490060850dc003381719a0"
OUT = Path(__file__).resolve().parents[1] / "data/india_results.json"
WEEK = timedelta(days=7)
END = date(2024,12,31)
START = END + timedelta(days=1) - 153*WEEK


def aggregate(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != SHA:
        raise ValueError("Unexpected source revision")
    buckets = defaultdict(lambda: np.zeros(7))
    with path.open() as stream:
        for r in csv.DictReader(stream):
            day = date.fromisoformat(r["date"])
            if not START <= day <= END:
                continue
            i = (day-START).days//7
            buckets[r["region"],r["category"],i] += np.array([
                1, r["units_sold"], r["stock_available"], r["promotion_flag"],
                r["delivered_qty"], r["delivery_days"], r["price_unit"]], dtype=float)
    pairs = sorted({(r,c) for r,c,i in buckets})
    if len(pairs)!=100:
        raise ValueError("Unexpected grouping")
    panel = np.full((len(pairs),153,7),np.nan)
    for j,(r,c) in enumerate(pairs):
        for i in range(153):
            if (r,c,i) in buckets:
                a = buckets[r,c,i].copy()
                a[2:] /= a[0]
                panel[j,i] = a
    return pairs,panel


def features(series, index, region, category):
    # Two-week direct horizon. The second target can only see index - 2.
    hist = series[index-5:index-1]
    return [region, category, (START+index*WEEK).month, series[index-2,1],
            series[index-4,1], *np.nanmean(hist,axis=0)]


def train(pairs, panel):
    regions = sorted({r for r,c in pairs})
    cats = sorted({c for r,c in pairs})
    samples = [(i,j,features(panel[j],i,regions.index(r),cats.index(c)))
               for j,(r,c) in enumerate(pairs) for i in range(5,155)]
    t, group, x = map(np.asarray,zip(*samples))
    windows = []
    for cut in range(137,154,2):
        training = np.where(t<cut)[0]
        y = panel[group[training],t[training],1]
        ok = np.isfinite(y)
        def fit(matrix):
            ds = lgb.Dataset(matrix[training][ok],label=y[ok],categorical_feature=[0,1])
            model = lgb.train(dict(objective="regression_l1",seed=73,num_threads=2,
                                   learning_rate=.06,num_leaves=15,verbosity=-1),ds,80)
            return model.predict(matrix[(t==cut)|(t==cut+1)],num_threads=2).reshape(-1,2)
        predicted = fit(x)
        sales_only = fit(x[:,:7])
        items = []
        for j,(r,c) in enumerate(pairs):
            prior = panel[j,cut-4:cut]
            base = panel[j,cut-4:cut-2,1]
            actual = panel[j,cut:cut+2,1]
            if not np.isfinite(base).all() or (cut<153 and not np.isfinite(actual).all()):
                continue
            avg = np.nanmean(prior,axis=0)
            item = dict(region=r.replace("India"," India"),category=c,base=int(base.sum()),
                        rolling=round(avg[1]*2),salesOnly=round(float(sales_only[j].sum())),
                        predicted=round(float(predicted[j].sum())),stock=round(avg[2],1),
                        promo=round(avg[3]*100,1),delivered=round(avg[4],1),days=round(avg[5],2))
            if cut<153:
                item["actual"] = int(actual.sum())
            items.append(item)
        windows.append(dict(start=str(START+WEEK*cut),end=str(START+WEEK*(cut+2)-timedelta(days=1)),items=items))
    return dict(revision=REV,first=str(START),last=str(END),rows=int(np.nansum(panel[:,:,0])),windows=windows)


def publish(pairs,panel,report):
    from .main import connect
    from psycopg.types.json import Jsonb
    with connect() as db:
        db.execute(Path(__file__).with_name("india.sql").read_text())
        db.execute("DELETE FROM stocktwin.india_weekly WHERE revision=%s",(REV,))
        with db.cursor() as cur, cur.copy("COPY stocktwin.india_weekly FROM STDIN") as stream:
            for j,(region,category) in enumerate(pairs):
                for i,values in enumerate(panel[j]):
                    if np.isfinite(values[0]):
                        stream.write_row([REV,region,category,START+i*WEEK,int(values[0]),int(values[1]),*values[2:].tolist()])
        db.execute("""INSERT INTO stocktwin.india_runs VALUES (%s,%s)
                      ON CONFLICT (revision) DO UPDATE SET report=excluded.report""",(REV,Jsonb(report)))
        print(db.execute("SELECT count(*),sum(records) FROM stocktwin.india_weekly WHERE revision=%s",(REV,)).fetchone())


if __name__ == "__main__":
    path = Path(".local/indian_fmcg.csv")
    path.parent.mkdir(exist_ok=True)
    if not path.exists():
        response = httpx.get(URL,follow_redirects=True,timeout=90)
        response.raise_for_status()
        path.write_bytes(response.content)
    pairs,panel = aggregate(path)
    report = train(pairs,panel)
    OUT.write_text(json.dumps(report,allow_nan=False))
    items = [x for w in report["windows"][:-1] for x in w["items"]]
    print(report["rows"],len(items),sum(i["actual"] for i in items),
          [round(100*sum(abs(i[k]-i["actual"]) for i in items)/sum(i["actual"] for i in items),2)
           for k in ["base","rolling","salesOnly","predicted"]],flush=True)
    if "--publish" in sys.argv:
        publish(pairs,panel,report)
