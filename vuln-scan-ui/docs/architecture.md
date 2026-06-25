# Architecture Overview

## System Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│  Browser (Stakeholder)                                          │
│  React SPA · Vite · TailwindCSS                                 │
│  Pages: Dashboard, New Scan, Scan Detail, History, Access Ctrl  │
└───────────────────────┬─────────────────────────────────────────┘
                        │ HTTPS / Bearer JWT
          ┌─────────────▼─────────────┐
          │    API Gateway / IAP       │  ← perimeter auth (IAM group / IAP)
          └─────────────┬─────────────┘
                        │
          ┌─────────────▼─────────────┐
          │  FastAPI Backend (Python)  │
          │  /api/v1/auth             │
          │  /api/v1/scans            │
          │  /api/v1/users            │
          │                           │
          │  RBAC middleware          │  ← application-layer auth
          │  IAM sync service         │
          └──────┬────────────────────┘
                 │ dispatch_scan()
       ┌─────────▼──────────┐
       │  Scan Dispatcher    │
       │  (strategy pattern) │
       └──┬──────────┬───────┘
          │          │
   Lambda/SQS    Cloud Run Jobs
   (AWS path)    (GCP path)
          │          │
          └────┬─────┘
               │
       ┌───────▼───────┐
       │  Scan Worker   │
       │  (scan engine) │
       │  - nmap        │
       │  - OWASP ZAP   │
       │  - Trivy       │
       │  - Checkov     │
       └───────┬────────┘
               │ results JSON
       ┌───────▼────────┐
       │  Storage        │
       │  S3 / GCS       │
       └────────────────┘
```

## Key Design Decisions

### 1. Pluggable Hosting Backend
The `HOSTING_BACKEND` env var selects between `local`, `lambda`, and `cloud_run`
at startup.  The `scan_dispatcher` service uses a simple strategy dispatch so no
routing logic leaks into the scan API.

### 2. Synchronous API, Async Scans
`POST /scans` returns immediately with `status: queued`.  The frontend polls
`GET /scans/{id}` every 4s while the scan is running (using React Query's
`refetchInterval`).  This avoids WebSocket complexity at this stage.

### 3. RBAC at Two Levels
Cloud perimeter (IAM group / IAP) blocks unauthenticated requests before they
reach the application.  Application-level RBAC (JWT + permission gates) ensures
the correct role restrictions regardless of how the API is accessed.

### 4. IAM Sync as a Side-Effect
Role changes in the UI call `iam_sync` as a background side-effect.  Failures
are logged but don't block the UI update — a nightly reconciliation job (to be
added) re-syncs drift.

## Component Map

| Path | Purpose |
|------|---------|
| `frontend/src/pages/` | Route-level React pages |
| `frontend/src/hooks/useAuth.jsx` | Auth context + token management |
| `frontend/src/utils/api.js` | Axios instance with JWT interceptor |
| `backend/app/routers/` | FastAPI route handlers |
| `backend/app/middleware/rbac.py` | JWT decode + permission gates |
| `backend/app/services/scan_dispatcher.py` | Routes scans to Lambda / Cloud Run / local |
| `backend/app/services/iam_sync.py` | Propagates role changes to AWS IAM + GCP IAM |
| `infrastructure/aws/template.yaml` | SAM template for Lambda deployment |
| `infrastructure/gcp/cloudbuild.yaml` | Cloud Build pipeline for Cloud Run |
| `infrastructure/aws/iam/groups.json` | IAM group + policy definitions |
| `infrastructure/gcp/iam_bindings.yaml` | GCP custom role + binding definitions |
