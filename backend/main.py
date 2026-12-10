"""ScamGraph backend. Run with:  uvicorn main:app --reload --port 8000 --no-access-log"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import database, pipeline
from app.errors import register_error_handlers
from app.routes import check, graph, reports

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(_: FastAPI):
    database.init_db()
    if pipeline.seed_if_empty() == 0:
        pipeline.rebuild_all()  # restore graph cache from saved reports
    yield


app = FastAPI(title="ScamGraph API", version="0.1.0", lifespan=lifespan)

# The extension uses its API host permission; browser CORS is limited to Vite.
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type", "Idempotency-Key"])
register_error_handlers(app)

app.include_router(reports.router)
app.include_router(graph.router)
app.include_router(check.router)


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok", "reports": database.count_reports()}
