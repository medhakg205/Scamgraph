from fastapi import APIRouter

from app import pipeline
from app.models import Graph

router = APIRouter(tags=["graph"])


@router.get("/graph", response_model=Graph)
def get_graph():
    return pipeline.get_graph()
