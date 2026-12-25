"""Regional context for mapped demo depots. No customer rows leave the API."""
import json
from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path

import holidays
import httpx

AREAS = {
    "Dwarka": ("Delhi", "DL", 28.59, 77.05),
    "Noida": ("Uttar Pradesh", "UP", 28.54, 77.39),
    "Gurugram": ("Haryana", "HR", 28.46, 77.03),
}
CACHE = Path(__file__).resolve().parents[1] / "data/weather.json"
VARIABLES = ["temperature_2m_max", "precipitation_sum", "relative_humidity_2m_mean"]
FACTORS = ["Recent high temperature", "Recent rainfall", "Recent humidity",
           "Local holiday", "Days to holiday", "Days to Diwali"]


def download(start, end):
    response = httpx.get("https://archive-api.open-meteo.com/v1/archive", timeout=12, params={
        "latitude": ",".join(str(v[2]) for v in AREAS.values()),
        "longitude": ",".join(str(v[3]) for v in AREAS.values()),
        "daily": ",".join(VARIABLES), "timezone": "Asia/Kolkata",
        "start_date": str(start), "end_date": str(end)})
    response.raise_for_status()
    payload = response.json()
    if len(payload) != len(AREAS):
        raise ValueError("Incomplete weather response")
    result = {}
    for name, item in zip(AREAS, payload):
        daily = item["daily"]
        result[name] = {d: vals for d,*vals in zip(daily["time"], *(daily[k] for k in VARIABLES))
                        if None not in vals}
    return result


@lru_cache(maxsize=1)
def archive():
    return json.loads(CACHE.read_text()) if CACHE.exists() else {}


@lru_cache(maxsize=8)
def weather(end):
    data = archive()
    if str(end-timedelta(days=7)) in data.get("Dwarka", {}):
        return data
    if date(2000,1,1) < end <= date.today():
        try:
            return download(end-timedelta(days=400), end-timedelta(days=7))
        except (httpx.HTTPError, KeyError, ValueError, TypeError):
            pass
    return {}


@lru_cache(maxsize=64)
def calendar(code, year):
    return dict(holidays.IN(subdiv=code, years=[year,year+1]))


def window(history, last):
    samples = [history.get(str(last-timedelta(days=i))) for i in range(7)]
    if not all(samples):
        return None
    temp, rain, humidity = zip(*samples)
    return [round(sum(temp)/7,1), round(sum(rain),1), round(sum(humidity)/7,1)]


class Regional:
    def __init__(self, end, depots):
        self.end = end
        self.data = weather(end) if set(depots).intersection(AREAS) else {}
        self.memo = {}

    def features(self, depot, day):
        if depot not in AREAS:
            return [float("nan")]*len(FACTORS)
        if (depot,day) not in self.memo:
            # 14-day horizon plus seven days for archive publication.
            values = window(self.data.get(depot, {}), day-timedelta(days=21))
            events = calendar(AREAS[depot][1], day.year)
            upcoming = [((d-day).days, name) for d,name in events.items() if d>=day]
            self.memo[depot,day] = (values or [float("nan")]*3) + [
                int(day in events), min([31]+[n for n,_ in upcoming]),
                min([31]+[n for n,name in upcoming if "Diwali" in name])]
        return self.memo[depot,day]

    def describe(self, depot):
        if depot not in AREAS:
            return None
        state, code, lat, lon = AREAS[depot]
        events = calendar(code,self.end.year)
        last = self.end-timedelta(days=7)
        return dict(state=state, lat=lat, lon=lon, through=str(last),
                    week=window(self.data.get(depot,{}),last),
                    events=[dict(date=str(d), name=name) for d,name in sorted(events.items())
                            if 0 < (d-self.end).days <= 30])


if __name__ == "__main__":
    data = download(date(2024,9,1),date(2025,10,1))
    if any(len(v) != 396 for v in data.values()):
        raise ValueError({k:len(v) for k,v in data.items()})
    CACHE.write_text(json.dumps(data,indent=1))
