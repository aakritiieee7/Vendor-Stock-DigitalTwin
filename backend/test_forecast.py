import unittest
from datetime import date
from .forecast import DAYS, features, recover


class ForecastTests(unittest.TestCase):
    def test_censored_and_observed_zeros(self):
        end = date(2025, 10, 8)
        history = [dict(date=end-DAYS[n], units_sold=v, closing_stock=s)
                   for n,v,s in [(21,10,2),(14,12,3),(7,0,0),(0,0,5)]]
        values, extra = recover(history)
        self.assertEqual(extra, 11)
        self.assertEqual(values[end], 0)
        self.assertEqual(values[end-DAYS[7]], 11)
        self.assertEqual(history[2]["units_sold"], 0)

    def test_horizon_has_no_future_sales(self):
        end = date(2025, 10, 8)
        data = {end-DAYS[i]: 12 for i in range(42)}
        before = features([1,2,3], data, end)
        for i in range(14):
            data[end-DAYS[i]] = 999
        self.assertEqual(before, features([1,2,3], data, end))
