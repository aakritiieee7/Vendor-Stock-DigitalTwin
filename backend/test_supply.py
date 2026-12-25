import unittest
from datetime import date
from .effects import adjust
from .supply import offers, reliability
from .ingest import parse
from .test_stage1 import HEADER, ROW


class SupplyTests(unittest.TestCase):
    def test_active_offer(self):
        promo = offers([dict(retailer="A",promo_days=2,discount_pct=20),dict(retailer="B")],{"A":1,"B":3})
        points = [dict(baseline=100) for _ in range(14)]
        impact = adjust("Item", None, date(2025,10,8),points,promo)
        self.assertEqual(impact["planned"],1405)
        self.assertEqual(points[2]["planned"],100)
        self.assertEqual(offers([dict(retailer="A",discount_pct=20)],{"A":1}),[])

    def test_delay(self):
        rows = [dict(lead_days=3,actual_lead_days=v) for v in [2,2,3,5,5]]
        self.assertEqual(reliability(rows)["bufferDays"],2)
        self.assertEqual(reliability(rows)["onTime"],60)
        self.assertEqual(reliability(rows[:4])["bufferDays"],0)

    def test_location(self):
        for value in ["ABC", "000000","1100"]:
            with self.assertRaises(ValueError):
                parse((HEADER.strip()+",pin_code\n"+ROW.strip()+","+value).encode(),"a.csv")

    def test_receipt_dates(self):
        header = HEADER.strip()+",supplier_id,ordered_on,promised_on\n"
        data = ROW.strip()+",S1,2025-10-01,2025-10-07\n"
        rows = parse((header+data).encode(), "receipts.csv")
        self.assertEqual(rows[0]["actual_lead_days"],7)
        self.assertEqual(reliability(rows*5)["bufferDays"],1)
        with self.assertRaises(ValueError):
            parse((header+data.replace("10-01","10-09")).encode(),"bad.csv")
