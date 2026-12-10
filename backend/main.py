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

# Open CORS for the hackathon so the web app and the extension can both call us.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
register_error_handlers(app)

app.include_router(reports.router)
app.include_router(graph.router)
app.include_router(check.router)


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok", "reports": database.count_reports()}
