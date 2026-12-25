import unittest
from datetime import date, timedelta
from unittest.mock import patch

from .regional import AREAS, Regional, archive
from .ingest import parse
from .plan import build
from .test_stage1 import HEADER, ROW


class RegionalTests(unittest.TestCase):
    def test_calendar_and_weather_cutoff(self):
        end = date(2025, 10, 8)
        ctx = Regional(end, AREAS)
        self.assertEqual(ctx.describe("Noida")["state"], "Uttar Pradesh")
        self.assertIsNone(ctx.describe("Unmapped"))
        self.assertEqual(ctx.features("Dwarka", end+timedelta(days=14))[:3],
                         ctx.describe("Dwarka")["week"])
        self.assertEqual(len(archive()["Gurugram"]),396)
        self.assertTrue(any("Diwali" in e["name"] for e in ctx.describe("Noida")["events"]))

    def test_unavailable_weather(self):
        with patch("backend.regional.weather", return_value={}):
            ctx = Regional(date(2025,10,8), AREAS)
            self.assertIsNone(ctx.describe("Dwarka")["week"])
            self.assertTrue(ctx.describe("Dwarka")["events"])

    def test_optional_metrics(self):
        csv = HEADER.strip()+",discount_pct,actual_lead_days\n"+ROW.strip()+",12.5,6\n"
        signals = build(parse(csv.encode(), "test.csv"))["overview"]["depots"][0]["signals"]
        self.assertEqual(signals,dict(discount=12.5, late=1, receipts=1))
        with self.assertRaises(ValueError):
            parse(csv.replace("12.5", "120").encode(), "test.csv")

    def test_planning_adjustments(self):
        from .effects import adjust
        end = date(2025,10,8)
        context = Regional(end, AREAS).describe("Noida")
        for sku in ("Cola 600ml", "Water 1L", "Other"):
            series = [dict(baseline=90,p50=100) for _ in range(14)]
            impact = adjust(sku,context,end,series)
            self.assertEqual(impact["planned"],impact["standard"]+sum(e["units"] for e in impact["effects"]))
            self.assertEqual(series[0]["p50"],100)
            if sku == "Cola 600ml":
                self.assertEqual(series[0]["planned"],109)
                self.assertEqual(series[1]["planned"],119)
                self.assertEqual(series[12]["planned"],109)
            elif sku == "Other":
                self.assertEqual(impact["planned"],1400)
                self.assertEqual(impact["effects"],[])
