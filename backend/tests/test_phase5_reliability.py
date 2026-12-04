"""
Phase 5 tests: structured JSON logging, /ready probe, optional /metrics.
"""
import json
import logging

from app.core import config
from app.core.logging_config import JsonFormatter
from app.core.middleware import request_id_ctx
from tests.test_api import client, requires_db


def test_json_formatter_includes_request_id():
    fmt = JsonFormatter()
    tok = request_id_ctx.set("req-xyz-789")
    try:
        rec = logging.LogRecord("test", logging.INFO, __file__, 1, "hello sunehri", (), None)
        parsed = json.loads(fmt.format(rec))
        assert parsed["request_id"] == "req-xyz-789"
        assert parsed["message"] == "hello sunehri"
        assert parsed["level"] == "INFO"
    finally:
        request_id_ctx.reset(tok)


@requires_db
def test_readiness_endpoint():
    r = client.get("/api/v1/ready")
    assert r.status_code in (200, 503)
    body = r.json()
    assert "checks" in body
    assert "database" in body["checks"]
    assert "redis" in body["checks"]


def test_metrics_flag(monkeypatch):
    monkeypatch.setattr(config.settings, "ENABLE_METRICS", False)
    assert client.get("/metrics").status_code == 404

    monkeypatch.setattr(config.settings, "ENABLE_METRICS", True)
    r = client.get("/metrics")
    assert r.status_code == 200
    assert "sunehri_uptime_seconds" in r.text
