import io
import unittest
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient
from openpyxl import Workbook

from . import main
from .generate import FIELDS, FILE
from .ingest import parse
from .plan import build

HEADER = ",".join(FIELDS) + "\n"
ROW = "2025-10-08,Dwarka,Shop A,Soap,10,2,5,2025-10-30,3,30,39\n"


class StageOne(unittest.TestCase):
    def test_seed(self):
        rows = parse(FILE.read_bytes(), FILE.name)
        self.assertEqual(len(rows), 26280)
        plan = build(rows)
        self.assertEqual(len(plan["overview"]["depots"]), 3)
        self.assertTrue(plan["orders"])
        self.assertEqual(plan["checks"][1]["tone"], "ok")
        previous = {}
        for r in rows:
            key = r["retailer"], r["product"]
            if key in previous:
                self.assertEqual(previous[key] + r["receipts"] - r["units_sold"], r["closing_stock"])
            previous[key] = r["closing_stock"]

    def test_excel_and_csv(self):
        book = Workbook()
        book.active.append(FIELDS)
        book.active.append(ROW.strip().split(","))
        stream = io.BytesIO()
        book.save(stream)
        rows = parse(stream.getvalue(), "sample.xlsx")
        self.assertEqual(rows, parse((HEADER + ROW).encode(), "sample.csv"))
        plan = build(rows)
        # 5% humidity for seven days plus 8% Diwali lift on days 2–7.
        self.assertEqual(plan["orders"][0]["week"], round(70 + 70*.05 + 60*.08))
        self.assertEqual(plan["overview"]["kpis"]["nearExpiry"]["value"], "₹60")
        rows[0]["units_sold"] = 20
        self.assertEqual(build(rows)["orders"][0]["week"], round(140 + 140*.05 + 120*.08))

    def test_auth_and_validation(self):
        client = TestClient(main.app)
        def upload(data):
            return client.post("/api/data/upload", files={"file": ("a.csv", data)})
        self.assertEqual(upload(HEADER + ROW).status_code, 401)
        main.app.dependency_overrides[main.owner] = lambda: uuid4()
        self.addCleanup(main.app.dependency_overrides.clear)
        with patch.object(main, "connect") as connect:
            for bad in [ROW + ROW, ROW.replace(",2,", ",-1,"), ROW.replace(",2,", ",,")]:
                response = upload(HEADER + bad)
                self.assertEqual(response.status_code, 422)
                self.assertIn("Row", response.json()["detail"])
            connect.assert_not_called()
            response = upload(HEADER + ROW)
            self.assertEqual(response.status_code, 201)
            self.assertFalse(response.json()["demo"])

    def test_missing_dates(self):
        rows = parse((HEADER + ROW + ROW.replace("10-08", "10-06")).encode(), "demo.csv")
        self.assertEqual(build(rows)["checks"][1]["title"], "1 missing days")
