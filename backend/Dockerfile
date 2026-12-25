FROM python:3.12-slim

WORKDIR /app

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend ./backend
COPY data/extracted/twiggy_genie_v1 ./data/extracted/twiggy_genie_v1

ENV PYTHONUNBUFFERED=1
ENV DATASET_DIR=/app/data/extracted/twiggy_genie_v1

EXPOSE 8000

CMD ["sh", "-c", "cd backend && uvicorn app.main:asgi_app --host 0.0.0.0 --port ${PORT:-8000}"]
