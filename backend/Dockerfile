# ── Stage 1: Builder ────────────────────────────────────────────────────────
FROM python:3.12-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential libpq-dev libgeos-dev && \
    rm -rf /var/lib/apt/lists/*

RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

WORKDIR /build
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r backend/requirements.txt

COPY pyproject.toml README.md ./
COPY src ./src
COPY ml ./ml
RUN pip install --no-cache-dir --no-deps .

# ── Stage 2: Runtime ────────────────────────────────────────────────────────
FROM python:3.12-slim AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 libgeos-c1v5 libgomp1 && \
    rm -rf /var/lib/apt/lists/*

RUN groupadd --gid 10001 sunehri && \
    useradd --uid 10001 --gid 10001 --create-home --shell /bin/bash sunehri

COPY --from=builder /opt/venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/workspace/backend \
    SUNEHRI_BASE_DIR=/workspace

WORKDIR /workspace

COPY --chown=sunehri:sunehri pyproject.toml README.md ./
COPY --chown=sunehri:sunehri src ./src
COPY --chown=sunehri:sunehri ml ./ml
COPY --chown=sunehri:sunehri backend ./backend
COPY --chown=sunehri:sunehri data_pipeline/output ./data_pipeline/output
COPY --chown=sunehri:sunehri data_pipeline/part3_inputs ./data_pipeline/part3_inputs
COPY --chown=sunehri:sunehri data_pipeline/part3_output ./data_pipeline/part3_output

WORKDIR /workspace/backend
USER sunehri

EXPOSE 8000

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
