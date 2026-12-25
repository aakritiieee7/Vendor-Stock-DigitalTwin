"""UCI Online Retail, D. Chen, CC BY 4.0, https://doi.org/10.24432/C5BW33."""
import csv
import json
import sys
from collections import Counter, defaultdict
from datetime import date, timedelta
from io import BytesIO
from zipfile import ZipFile

from openpyxl import load_workbook
from .forecast import forecast
from .generate import FILE

SAMPLE = FILE.with_name("uci_daily.csv")
REPORT = FILE.with_name("uci_results.json")
START = date(2010,12,1)
FIRST = date(2011,6,1)
END = date(2011,12,8)  # Exclude partial final day.
DAY = timedelta(days=1)


def extract(path):
    with ZipFile(path) as archive:
        book = load_workbook(BytesIO(archive.read("Online Retail.xlsx")),read_only=True)
    counts, totals, names = Counter(), Counter(), {}
    for invoice, code, desc, qty, when, price, _, country in book.active.iter_rows(min_row=2,values_only=True):
        if (country != "United Kingdom" or not str(code)[:5].isdigit() or not desc
                or qty <= 0 or price <= 0 or str(invoice).upper().startswith("C")):
            continue
        d = when.date()
        if d < FIRST:
            counts[str(code)] += 1
            names[str(code)] = desc
        totals[str(code), d] += qty
    book.close()
    with SAMPLE.open("w",newline="") as f:
        writer = csv.writer(f,lineterminator="\n")
        writer.writerow(["date","sku","product","units"])
        for code,_ in counts.most_common(12):
            for i in range((END-START).days+1):
                d = START+DAY*i
                writer.writerow([d,code,names[code],totals[code,d]])


def run():
    sales, names = defaultdict(dict), {}
    with SAMPLE.open() as f:
        for r in csv.DictReader(f):
            sales[r["sku"]][date.fromisoformat(r["date"])] = int(r["units"])
            names[r["sku"]] = r["product"]
    windows = []
    start = FIRST
    while start+13*DAY <= END:
        groups = {("UK",code,"online"):[dict(date=d,units_sold=v,closing_stock=None) for d,v in hist.items() if d<start]
                  for code,hist in sales.items()}
        model,_ = forecast(groups,start-DAY,False)
        details = []
        for code, hist in sales.items():
            points = model["UK",code,"online"]["points"]
            days = [start+i*DAY for i in range(14)]
            actual = [hist[d] for d in days]
            baseline = [hist[d-28*DAY] for d in days]
            predicted = [v["p50"] for v in points]
            details.append(dict(sku=code,name=names[code],actual=sum(actual),base=sum(baseline),
                                predicted=round(sum(predicted),1),
                                error=round(sum(abs(a-b) for a,b in zip(actual,predicted)),1),
                                baseError=sum(abs(a-b) for a,b in zip(actual,baseline))))
        windows.append(dict(start=str(start),end=str(days[-1]),items=details))
        start += 14*DAY
    REPORT.write_text(json.dumps(windows, indent=2))
    items = [r for win in windows for r in win["items"]]
    units = sum(r["actual"] for r in items)
    print(len(windows),units, [round(100*sum(r[k] for r in items)/units,2) for k in ("baseError","error")])


if __name__ == "__main__":
    if len(sys.argv)>1:
        extract(sys.argv[1])
    run()
