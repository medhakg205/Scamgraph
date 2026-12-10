import os
import tempfile

# Must be set before the app is imported.
_tmp = tempfile.mkdtemp()
os.environ["SCAMGRAPH_DB"] = os.path.join(_tmp, "test.db")
os.environ["SCAMGRAPH_SEED"] = "0"
os.environ["SCAMGRAPH_RATE_LIMIT"] = "10000"

import pytest
from fastapi.testclient import TestClient

from app import database, pipeline
from main import app


@pytest.fixture
def client():
    with TestClient(app) as c:
        database.clear_all()
        pipeline.rebuild_all()
        yield c
