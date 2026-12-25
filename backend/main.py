import json
import os
from pathlib import Path
from typing import Optional
from uuid import UUID

import httpx
import psycopg
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from psycopg.types.json import Jsonb

from .generate import FIELDS, FILE, OPTIONAL, SUPPLIER
from .ingest import LIMIT, parse
from .plan import build

load_dotenv()
app = FastAPI(title="StockTwin")
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("FRONTEND_URL", "").split(","),
                   allow_methods=["GET", "POST"], allow_headers=["Authorization", "Content-Type"])


def connect():
    if not os.getenv("DATABASE_URL"):
        raise HTTPException(503, "Supabase database connection is not configured.")
    return psycopg.connect(os.environ["DATABASE_URL"], sslmode="require",
                           connect_timeout=10, prepare_threshold=None)


def owner(authorization: Optional[str] = Header(None)):
    if not authorization:
        return None
    url = os.getenv("SUPABASE_URL") or os.getenv("VITE_SUPABASE_URL")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv("VITE_SUPABASE_PUBLISHABLE_KEY")
    if not url or not key:
        raise HTTPException(503, "Supabase Auth is not configured.")
    try:
        response = httpx.get(url.rstrip("/") + "/auth/v1/user", timeout=8,
                             headers={"apikey": key, "Authorization": authorization})
    except httpx.HTTPError:
        raise HTTPException(503, "Supabase Auth is unavailable.")
    if response.status_code != 200:
        raise HTTPException(401, "Session expired. Please sign in again.")
    return UUID(response.json()["id"])


def save(db, user, rows, plan):
    result = db.execute(
        "INSERT INTO stocktwin.datasets(owner_id,snapshot) VALUES (%s,%s) RETURNING id",
        (user, Jsonb(plan)))
    dataset_id = result.fetchone()[0]
    with db.cursor() as cursor:
        columns = FIELDS + OPTIONAL + SUPPLIER
        with cursor.copy("COPY stocktwin.daily (dataset_id," + ",".join(columns) + ") FROM STDIN") as stream:
            for row in rows:
                stream.write_row([dataset_id] + [row.get(k) for k in columns])
    return dict(plan, id=dataset_id, demo=user is None)


def initialize():
    with connect() as db:
        db.execute("SELECT pg_advisory_xact_lock(7382149)")
        db.execute(Path(__file__).with_name("schema.sql").read_text())
        db.execute(Path(__file__).with_name("india.sql").read_text())
        report = json.loads(FILE.with_name("india_results.json").read_text())
        db.execute("INSERT INTO stocktwin.india_runs VALUES (%s,%s) ON CONFLICT DO NOTHING",
                   (report["revision"],Jsonb(report)))
        if not db.execute("SELECT 1 FROM stocktwin.uci_daily LIMIT 1").fetchone():
            with db.cursor() as cursor, cursor.copy("COPY stocktwin.uci_daily FROM STDIN WITH (FORMAT csv, HEADER true)") as stream:
                stream.write(FILE.with_name("uci_daily.csv").read_bytes())
        demo = db.execute("SELECT id, snapshot->>'version' FROM stocktwin.datasets WHERE owner_id IS NULL").fetchone()
        if demo and demo[1] in (None, "2", "3", "4"):
            # Only enrich the public seed. Never change private upload history.
            db.execute("CREATE TEMP TABLE demo_enrichment (LIKE stocktwin.daily) ON COMMIT DROP")
            columns = FIELDS + OPTIONAL + SUPPLIER
            with db.cursor() as cursor:
                with cursor.copy("COPY demo_enrichment (dataset_id," + ",".join(columns) + ") FROM STDIN") as stream:
                    for row in parse(FILE.read_bytes(), FILE.name):
                        stream.write_row([demo[0]]+[row.get(k) for k in columns])
            db.execute("""UPDATE stocktwin.daily d SET discount_pct=e.discount_pct,
                actual_lead_days=e.actual_lead_days, pin_code=e.pin_code,
                population_density=e.population_density, promo_days=e.promo_days
                FROM demo_enrichment e WHERE d.dataset_id=e.dataset_id AND d.retailer=e.retailer
                AND d.product=e.product AND d.date=e.date""")
        if demo and demo[1] in (None, "2", "3", "4", "5"):
            from psycopg.rows import dict_row
            with db.cursor(row_factory=dict_row) as cursor:
                cursor.execute("SELECT * FROM stocktwin.daily WHERE dataset_id=%s ORDER BY retailer,product,date", (demo[0],))
                rows = cursor.fetchall()
            for row in rows:
                for key in ("unit_cost", "price"):
                    row[key] = float(row[key])
            db.execute("UPDATE stocktwin.datasets SET snapshot=%s WHERE id=%s", (Jsonb(build(rows)), demo[0]))
        if not demo:
            rows = parse(FILE.read_bytes(), FILE.name)
            save(db, None, rows, build(rows))


@app.exception_handler(psycopg.Error)
def unavailable(request, exc):
    return JSONResponse(status_code=503, content={"detail": "Database unavailable. Check the Supabase connection and schema."})


@app.get("/health")
def health():
    with connect() as db:
        if not db.execute("SELECT 1 FROM stocktwin.datasets WHERE owner_id IS NULL").fetchone():
            raise HTTPException(503, "Demo dataset not initialized.")
    return {"status": "ok"}


@app.get("/api/benchmark/india")
def india_report():
    from .india import REV
    with connect() as db:
        result = db.execute("SELECT report FROM stocktwin.india_runs WHERE revision=%s",(REV,)).fetchone()
    if not result:
        raise HTTPException(503, "Indian FMCG benchmark needs initialization.")
    return result[0]


@app.get("/api/benchmark/sample")
def benchmark_sample():
    return FileResponse(FILE.with_name("uci_daily.csv"), filename="UCI-Online-Retail-StockTwin.csv")


@app.get("/api/template")
def template():
    return FileResponse(FILE, filename="stocktwin-synthetic.csv")


@app.get("/api/plan")
def current(user=Depends(owner)):
    with connect() as db:
        row = db.execute("""
            SELECT id, owner_id, snapshot FROM stocktwin.datasets
            WHERE owner_id IS NULL OR owner_id = %s
            ORDER BY (owner_id IS NOT NULL) DESC, id DESC LIMIT 1
        """, (user,)).fetchone()
    if not row:
        raise HTTPException(503, "Database needs initialization.")
    return JSONResponse(dict(row[2], id=row[0], demo=row[1] is None), headers={"Cache-Control": "private, no-store"})


@app.post("/api/data/upload", status_code=201)
def upload(file: UploadFile, user=Depends(owner)):
    if user is None:
        raise HTTPException(401, "Sign in before uploading.")
    content = file.file.read(LIMIT + 1)
    if len(content) > LIMIT:
        raise HTTPException(413, "Maximum upload size is 8 MB.")
    try:
        rows = parse(content, file.filename or "")
        plan = build(rows)
    except ValueError as exc:
        raise HTTPException(422, str(exc))
    except Exception:
        raise HTTPException(422, "Unreadable file. Use the CSV template or an Excel workbook.")
    with connect() as db:
        return save(db, user, rows, plan)


if __name__ == "__main__":
    initialize()


from . import assistant
from fastapi import Request


def local_demo(request):
    return (os.getenv("ASSISTANT_LOCAL_DEMO") == "1" and not os.getenv("RENDER")
            and request.client is not None and request.client.host in ("127.0.0.1","::1")
            and request.headers.get("origin","") in ("","http://127.0.0.1:5173","http://localhost:5173"))


@app.get("/api/assistant/status")
def assistant_status(request: Request, user=Depends(owner)):
    return {"provider":assistant.provider(), "configured":bool(assistant.key()),"allowed":bool(user or local_demo(request))}


@app.post("/api/assistant/chat")
def assistant_chat(turn: assistant.Chat, request: Request, user=Depends(owner)):
    if not user and not local_demo(request):
        raise HTTPException(401,"Sign in to chat with Vendor Twin.")
    return assistant.chat(turn)
