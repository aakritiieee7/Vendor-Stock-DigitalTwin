import csv
import io
import zipfile
from datetime import date, datetime

from openpyxl import load_workbook

from .generate import FIELDS

LIMIT = 8 * 1024 * 1024


def records(content, name):
    if name.lower().endswith(".csv"):
        yield from csv.reader(io.StringIO(content.decode("utf-8-sig")), strict=True)
    elif name.lower().endswith(".xlsx"):
        stream = io.BytesIO(content)
        with zipfile.ZipFile(stream) as archive:
            if sum(i.file_size for i in archive.infolist()) > 40 * 1024**2:
                raise ValueError("Excel file expands beyond 40 MB.")
        book = load_workbook(stream, read_only=True, data_only=True)
        try:
            yield from book.active.values
        finally:
            book.close()
    else:
        raise ValueError("Choose a CSV or XLSX file.")


def day(value):
    if isinstance(value, datetime):
        return value.date()
    return date.fromisoformat(str(value))


def parse(content, name):
    rows, seen, locations = [], set(), {}
    geo = {}
    source = records(content, name)
    headers = [str(x).strip().lower().replace(" ", "_") for x in next(source, [])]
    missing = set(FIELDS) - set(headers)
    if missing or len(set(headers)) != len(headers):
        raise ValueError("Check duplicate headers or missing columns " + ", ".join(sorted(missing)))
    for line, values in enumerate(source, 2):
        if line > 50001:
            raise ValueError("Maximum 50,000 rows.")
        if not any(v is not None and v != "" for v in values):
            continue
        row = dict(zip(headers, values))
        def fail(message):
            raise ValueError(f"Row {line} • {message}")
        if len(values) != len(headers):
            fail("Column count does not match header.")
        for field in FIELDS:
            val = row[field]
            try:
                if field in ("date", "batch_expiry"):
                    row[field] = day(val)
                elif field in ("depot", "retailer", "product"):
                    if val is None or not 1 <= len(str(val).strip()) <= 80 or "\x00" in str(val):
                        fail("Missing or invalid name")
                    row[field] = str(val).strip()
                else:
                    number = float(val)
                    minimum = 1 if field in ("unit_cost", "price", "lead_days") else 0
                    if not minimum <= number <= (90 if field == "lead_days" else 1000000):
                        fail("Out of range")
                    if field in ("unit_cost", "price"):
                        row[field] = round(number, 2)
                    elif number.is_integer():
                        row[field] = int(number)
                    else:
                        fail("Expected whole units")
            except (TypeError, ValueError, OverflowError):
                fail(f"Invalid {field}. Check dates, blanks and numeric ranges.")
        for field, limit in (("discount_pct",100), ("actual_lead_days",365), ("promo_days",14), ("population_density",1000000)):
            value = row.get(field)
            if value is None or value == "":
                row[field] = None
                continue
            try:
                number = float(value)
            except (ValueError, TypeError):
                fail(f"Invalid {field}")
            if not 0 <= number <= limit or (field != "discount_pct" and not number.is_integer()):
                fail(f"Invalid {field}")
            if field == "actual_lead_days" and not row["receipts"]:
                fail("Actual lead time requires a receipt.")
            row[field] = int(number) if field != "discount_pct" else round(number,2)
        supplier = str(row.get("supplier_id") or "").strip()
        if len(supplier)>80 or "\x00" in supplier:
            fail("Invalid supplier ID.")
        row["supplier_id"] = supplier or None
        for field in ("ordered_on", "promised_on"):
            try:
                row[field] = day(row[field]) if row.get(field) else None
            except (ValueError, TypeError):
                fail(f"Invalid {field}.")
        if row["ordered_on"] or row["promised_on"]:
            if not supplier or not row["receipts"] or not row["ordered_on"] or not row["promised_on"]:
                fail("Dated deliveries need supplier_id, receipts, ordered_on and promised_on.")
            actual = (row["date"]-row["ordered_on"]).days
            if not 0 <= actual <= 365 or row["promised_on"] < row["ordered_on"]:
                fail("Invalid delivery chronology.")
            if row["actual_lead_days"] not in (None,actual):
                fail("Receipt date conflicts with actual_lead_days.")
            row["actual_lead_days"] = actual
        pin = str(row.get("pin_code") or "").strip()
        if pin and (len(pin)!=6 or not pin.isascii() or not pin.isdigit() or pin.startswith("0")):
            fail("Expected a six-digit Indian PIN code.")
        row["pin_code"] = pin or None
        if row["promo_days"] and not row["discount_pct"]:
            fail("An upcoming offer needs a discount percentage.")
        pair = row["pin_code"], row["population_density"]
        if geo.setdefault(row["retailer"], pair) != pair:
            fail("Keep PIN code and population density consistent per retailer.")
        key = row["date"], row["retailer"], row["product"]
        if key in seen:
            fail("Duplicate retailer/product/date.")
        if locations.setdefault(row["retailer"], row["depot"]) != row["depot"]:
            fail("Retailer belongs to more than one depot.")
        if row["closing_stock"] and row["batch_expiry"] <= row["date"]:
            fail("Remaining stock must expire after the reporting date.")
        seen.add(key)
        rows.append(row)
    if not rows:
        raise ValueError("No sales rows found.")
    return rows
