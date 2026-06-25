# Hosting Options Analysis

## Options Evaluated

### Option A — AWS Lambda + API Gateway (Recommended for current needs)

| Attribute       | Detail |
|-----------------|--------|
| Cost model      | Pay-per-request; ~$0 at low scan volumes |
| Cold starts     | ~500ms Python cold start (mitigated with Provisioned Concurrency for the API) |
| Max runtime     | 15 min — sufficient for light/standard scans; deep scans must be split |
| Auth integration| Native IAM auth via API Gateway + IAM groups |
| Networking      | VPC Lambda for private target scanning |
| IaC             | SAM template at `infrastructure/aws/template.yaml` |

**Architecture:**
```
Browser → CloudFront → S3 (frontend static)
              ↓
           API GW (HttpApi) → Lambda (FastAPI/Mangum) → RDS Aurora Serverless
                                    ↓
                                SQS FIFO → Lambda Worker (scan engine)
                                    ↓
                               S3 (results)
```

**IAM Groups** (see `infrastructure/aws/iam/groups.json`):
- `vuln-scan-admin`   — full API + S3 + IAM sync
- `vuln-scan-scanner` — create + read scans
- `vuln-scan-viewer`  — read-only

---

### Option B — Google Cloud Run (Best for GCP-native orgs)

| Attribute       | Detail |
|-----------------|--------|
| Cost model      | CPU/memory per request; scales to zero |
| Cold starts     | ~1–2s (larger container), mitigated with min-instances=1 |
| Max runtime     | 60 min (Cloud Run Service), unlimited (Cloud Run Jobs) |
| Auth integration| IAP (Identity-Aware Proxy) — enforces Google Workspace login before the app |
| Networking      | VPC Connector for private target scanning |
| IaC             | Cloud Build at `infrastructure/gcp/cloudbuild.yaml` |

**Architecture:**
```
Browser → Cloud Load Balancer + IAP → Cloud Run Service (API)
                                             ↓
                                  Cloud Run Job (worker, on-demand)
                                             ↓
                                    Cloud SQL (PostgreSQL)
                                    Cloud Storage (results)
```

**IAP + Workspace** recommendation:
- Enable IAP on the Cloud Run service.
- Restrict to `domain:yourcompany.com` — all Workspace users must re-authenticate.
- RBAC custom roles (`vulnScanAdmin`, `vulnScanScanner`, `vulnScanViewer`) are IAM-condition scoped.

---

### Option C — Self-hosted Kubernetes (Not recommended initially)

Viable if the team already runs an internal K8s cluster, but adds operational
overhead (ingress, cert-manager, horizontal pod autoscaler, secret management)
that isn't justified for an internal tool at this stage.

---

## Decision Matrix

| Criterion              | Lambda | Cloud Run | K8s |
|------------------------|--------|-----------|-----|
| Ops burden             | Low    | Low       | High |
| Long-running scans     | Med    | High      | High |
| Cost at low volume     | Lowest | Low       | High |
| GCP Workspace SSO      | Manual | Native    | Manual |
| AWS IAM integration    | Native | Manual    | Manual |
| Private network access | VPC λ  | VPC Conn  | Native |

**Recommendation:** Start with Lambda if AWS is the primary cloud (fastest IAM
integration). Use Cloud Run if the org is Google-native (IAP gives free SSO
with Workspace). Both options are supported — the `HOSTING_BACKEND` env var
switches the scan dispatcher at runtime.
