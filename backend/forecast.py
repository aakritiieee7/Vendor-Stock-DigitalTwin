"""14-day direct forecasts. Even the furthest target sees only known history."""
from collections import defaultdict
from datetime import timedelta
from statistics import median

import lightgbm as lgb
import numpy as np
from .regional import FACTORS

NAMES = ["Depot", "Product", "Retailer", "Weekday", "Weekend", "Month",
         "14-day lag", "28-day lag", "Four-week average", "Same weekday average"]
DAYS = [timedelta(days=i) for i in range(43)]


def recover(history):
    available, demand = {}, {}
    extra = 0
    for row in sorted(history, key=lambda r: r["date"]):
        day, sold = row["date"], row["units_sold"]
        demand[day] = sold
        if row["closing_stock"] is None or row["closing_stock"] > 0:
            available[day] = sold
        else:
            peers = [available[day-DAYS[i]] for i in (7,14,21,28,35,42) if day-DAYS[i] in available]
            if len(peers) >= 2:
                demand[day] = max(sold, median(peers))
                extra += demand[day] - sold
    return demand, extra


def features(ids, series, day):
    past = [series[day-DAYS[i]] for i in range(14,42) if day-DAYS[i] in series]
    if len(past) < 21:
        return None
    same = [series[day-DAYS[i]] for i in (14,21,28,35) if day-DAYS[i] in series]
    return [*ids, day.weekday(), int(day.weekday() >= 5), day.month,
            series.get(day-DAYS[14], np.nan), series.get(day-DAYS[28], np.nan),
            sum(past)/len(past), sum(same)/len(same) if same else np.nan]


def forecast(groups, end, corrected=True, regional=None):
    series, totals, extra = {}, defaultdict(lambda: defaultdict(float)), defaultdict(float)
    counts = defaultdict(lambda: defaultdict(int))
    sizes = defaultdict(int)
    for key, history in sorted(groups.items()):
        pair = key[:2]
        sizes[pair] += 1
        values, added = recover(history)
        if not corrected:
            values = {r["date"]: r["units_sold"] for r in history}
        extra[pair] += added
        series[key] = values
        for day, value in values.items():
            totals[pair][day] += value
            counts[pair][day] += 1
    # Fit depot totals directly so uncertainty bounds are not sums of quantiles.
    for pair, values in totals.items():
        series[(*pair, None)] = {d:v for d,v in values.items() if counts[pair][d] == sizes[pair]}
    train, labels, future, keys = [], [], [], []
    codes = [{}, {}, {None: 0}]
    geography = {}
    by_pair = defaultdict(list)
    pins = {}
    for key, history in sorted(groups.items()):
        pin = history[0].get("pin_code")
        density = history[0].get("population_density")
        if pin or density:
            geography[key] = [pins.setdefault(pin,len(pins)) if pin else np.nan, density or np.nan]
            by_pair[key[:2]].append(geography[key])
    for pair, entries in by_pair.items():
        unique = {v[0] for v in entries}
        densities = [v[1] for v in entries if np.isfinite(v[1])]
        geography[(*pair,None)] = [next(iter(unique)) if len(unique)==1 else np.nan,
                                   sum(densities)/len(densities) if densities else np.nan]
    names = NAMES + (["PIN code","Population density"] if geography else [])
    for key, values in series.items():
        if len(values) < 56 or end not in values:
            continue
        ids = [table.setdefault(name, len(table)) for table,name in zip(codes,key)]
        targets = [features(ids, values, end+DAYS[i]) for i in range(1,15)]
        if None in targets:
            continue
        local = geography.get(key, [np.nan,np.nan]) if geography else []
        for target in targets:
            target.extend(local)
        if regional:
            for i, target in enumerate(targets, 1):
                target.extend(regional.features(key[0], end+DAYS[i]))
        keys.append(key)
        future.extend(targets)
        for day, value in sorted(values.items()):
            x = features(ids, values, day)
            if x is not None:
                x.extend(local)
                if regional:
                    x.extend(regional.features(key[0], day))
                train.append(x)
                labels.append(value)
    if len(train) < 100 or not keys:
        return {}, extra
    data = lgb.Dataset(np.asarray(train, dtype=float), label=labels, categorical_feature=[0,1,2]+([len(NAMES)] if geography else []))
    x = np.asarray(future, dtype=float)
    predictions = []
    for alpha in (.1, .5, .9):
        model = lgb.train(dict(objective="quantile", alpha=alpha, num_threads=2, verbosity=-1,
                               learning_rate=.09, num_leaves=24, seed=73), data, num_boost_round=90)
        predictions.append(model.predict(x, num_threads=2))
        if alpha == .5:
            contributions = model.predict(x, pred_contrib=True, num_threads=2)[:, :-1]
    low, mid, high = np.maximum(0, predictions)
    result = {}
    for i, key in enumerate(keys):
        indices = range(i*14, (i+1)*14)
        drivers = contributions[indices].mean(axis=0)
        result[key] = dict(
            points=[dict(p50=round(float(mid[j]),1),
                         band=[round(float(min(low[j],mid[j])),1), round(float(max(high[j],mid[j])),1)])
                    for j in indices],
            regionalImpact=round(float(sum(drivers[len(names):])), 2),
            drivers=[[(names+FACTORS)[k], round(float(drivers[k]),1)] for k in np.argsort(-abs(drivers))[:3]])
    return result, extra
