# ThreatPulse

End-to-end threat intelligence demo: **React (Vite)** frontend, **FastAPI** API, **MongoDB**, **Redis** (caching), and **Celery** (async ingest workers + beat).

## Quick start (Docker)

From this directory:

```bash
docker compose up --build
```

- **UI:** http://localhost:8080  
- **API docs:** http://localhost:8000/docs  
- **MongoDB:** localhost:27017  
- **Redis:** localhost:6379  

Register a user on the UI, then explore search, severity/type filters, manual “Add threat”, and **Run Celery ingest** (queues a worker task; beat also runs mock ingest every 10 minutes).

## Local development (no Docker for Node)

1. Start infra only:

   ```bash
   docker compose up mongo redis
   ```

2. **Backend** (new terminal), from `backend/`:

   ```bash
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   set MONGODB_URI=mongodb://127.0.0.1:27017
   set REDIS_URL=redis://127.0.0.1:6379/0
   set CELERY_BROKER_URL=redis://127.0.0.1:6379/1
   set CELERY_RESULT_BACKEND=redis://127.0.0.1:6379/2
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```

3. **Celery worker** (optional, from `backend/` with same env):

   ```bash
   celery -A celery_app.celery_app worker --loglevel=info -Q threatpulse
   ```

4. **Frontend** (new terminal), from `frontend/`:

   ```bash
   npm install
   npm run dev
   ```

   Open http://localhost:5173 — Vite proxies `/api` to `http://127.0.0.1:8000`.

### Windows note

If the project lives under a path that contains `&`, some global `npm` shims can break. This repo’s `package.json` scripts invoke Vite via `node ./node_modules/vite/bin/vite.js` to avoid that.

## Architecture

- JWT auth (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`).
- Threats CRUD + MongoDB full-text search + severity/type filters (`/api/threats`).
- Redis caches list responses (default TTL 60s).
- Celery task `threatpulse.ingest_mock_feeds` inserts deduplicated mock CVE/actor/dark-web items; trigger via `/api/ingest/trigger` or Celery Beat.
