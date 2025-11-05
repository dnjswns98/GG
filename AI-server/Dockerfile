FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim

WORKDIR /app

RUN apt-get update && apt-get install -y \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

COPY ./requirements.txt /app/requirements.txt

RUN uv pip install --system --no-cache -r /app/requirements.txt

COPY . /app/

EXPOSE 8443


CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port 8443 ${SSL_ENABLED:+--ssl-keyfile=/app/certs/key.pem --ssl-certfile=/app/certs/cert.pem}"]