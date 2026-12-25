"""Exercise the real database and API inside a rolled-back transaction.

Only test identities are injected. No Supabase users or credentials are created.
"""
import io
from contextlib import nullcontext
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient
from openpyxl import Workbook

from . import main
from .generate import FILE, FIELDS


def check():
    client = TestClient(main.app)
    sample = client.get("/api/template")
    assert sample.status_code == 200 and sample.content == FILE.read_bytes()
    assert client.post("/api/data/upload", files={"file": ("test.csv", sample.content)}).status_code == 401
    assert client.get("/api/plan", headers={"Authorization": "Bearer invalid"}).status_code == 401
    with main.connect() as db, db.transaction(force_rollback=True), \
            patch.object(main, "connect", side_effect=lambda: nullcontext(db)):
        assert client.get("/health").status_code == 200
        demo = client.get("/api/plan").json()
        assert demo["demo"] and len(demo["overview"]["depots"]) == 3
        count = db.execute("SELECT count(*) FROM stocktwin.daily WHERE dataset_id=%s", (demo["id"],)).fetchone()[0]
        assert count == len(sample.content.splitlines()) - 1
        print(f"Public demo passed with {count} rows.")
        first, second = uuid4(), uuid4()
        try:
            main.app.dependency_overrides[main.owner] = lambda: first
            res = client.post("/api/data/upload", files={"file": ("test.csv", sample.content)})
            assert res.status_code == 201 and not res.json()["demo"]
            assert client.get("/api/plan").json() == res.json()
            assert res.json()["overview"] == demo["overview"]
            book = Workbook()
            book.active.append(FIELDS)
            book.active.append(["2025-10-08", "Test depot", "Test shop", "Soap", 10, 2, 5,
                                "2025-10-30", 3, 30, 39])
            stream = io.BytesIO()
            book.save(stream)
            res = client.post("/api/data/upload", files={"file": ("test.xlsx", stream.getvalue())})
            assert res.status_code == 201 and res.json()["orders"][0]["week"] == 70
            invalid = client.post("/api/data/upload", files={"file": ("bad.csv", b"missing,columns")})
            assert invalid.status_code == 422
            assert client.get("/api/plan").json() == res.json()
            main.app.dependency_overrides[main.owner] = lambda: second
            assert client.get("/api/plan").json() == demo
            print("CSV, Excel, invalid input, reload and cross-account checks passed.")
        finally:
            main.app.dependency_overrides.pop(main.owner, None)
    print("Test transaction rolled back.")


if __name__ == "__main__":
    check()
