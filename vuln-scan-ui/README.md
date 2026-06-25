# VulnScan Portal — Internal Vulnerability Scan UI

Internal web portal that allows stakeholders to trigger on-demand vulnerability
scans, view results, and manage access.

## Quick Start (local dev)

```bash
cd vuln-scan-ui
docker compose up
```

- Frontend: http://localhost:5173
- API docs:  http://localhost:8000/api/docs

Default credentials (dev only):
| Email | Password | Role |
|-------|----------|------|
| admin@example.com   | secret | admin   |
| scanner@example.com | secret | scanner |

## Structure

```
vuln-scan-ui/
├── frontend/          React + Vite + TailwindCSS
├── backend/           Python FastAPI
│   └── app/
│       ├── routers/   REST endpoints (auth, scans, users)
│       ├── middleware/ RBAC (require_permission, require_role)
│       ├── models/    Pydantic schemas
│       └── services/  scan_dispatcher · iam_sync
├── infrastructure/
│   ├── aws/           SAM template + IAM group policies
│   └── gcp/           Cloud Build pipeline + IAM bindings
└── docs/
    ├── architecture.md
    ├── hosting-options.md
    └── access-control.md
```

## Hosting

The `HOSTING_BACKEND` env var selects the scan execution backend:

| Value       | Description |
|-------------|-------------|
| `local`     | Stub runner for dev/demo |
| `lambda`    | Sends scan job to SQS; AWS Lambda worker processes it |
| `cloud_run` | Submits a Cloud Run Job execution |

See [docs/hosting-options.md](docs/hosting-options.md) for the full analysis.

## Access Control

Three RBAC roles map 1-to-1 with cloud IAM groups:

| Role    | AWS IAM Group       | GCP Custom Role    | Permissions |
|---------|--------------------|--------------------|-------------|
| admin   | vuln-scan-admin    | vulnScanAdmin      | Full access |
| scanner | vuln-scan-scanner  | vulnScanScanner    | Create + view scans |
| viewer  | vuln-scan-viewer   | vulnScanViewer     | View scans only |

See [docs/access-control.md](docs/access-control.md) for details.

## Deploy

**AWS Lambda (SAM):**
```bash
cd infrastructure/aws
sam build && sam deploy --guided
```

**GCP Cloud Run:**
```bash
gcloud builds submit --config infrastructure/gcp/cloudbuild.yaml \
  --substitutions _REGION=us-central1,_ENV=production
```
