import json
import unittest
import numpy as np
from .india import features, OUT, REV


class IndianBenchmark(unittest.TestCase):
    def test_no_target_week_inputs(self):
        series = np.arange(70,dtype=float).reshape(10,7)
        before = features(series,9,1,2)
        series[8:] = 1000000
        self.assertEqual(before, features(series,9,1,2))

    def test_report(self):
        report = json.loads(OUT.read_text())
        self.assertEqual(report["revision"],REV)
        self.assertEqual(len(report["windows"]),9)
        for i,w in enumerate(report["windows"]):
            self.assertEqual(len({(r["region"],r["category"]) for r in w["items"]}),100)
            for row in w["items"]:
                self.assertEqual("actual" in row, i<8)
                self.assertGreaterEqual(row["predicted"],0)
