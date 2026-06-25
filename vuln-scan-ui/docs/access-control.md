# Access Control Design

## Overview

Access control is implemented in two complementary layers:

1. **Application RBAC** — enforced in the FastAPI backend via JWT claims + permission gates
2. **Cloud IAM** — enforced at the infrastructure perimeter (API Gateway / IAP)

Both layers use the same three roles, ensuring defense-in-depth.

---

## Roles & Permissions

| Permission       | Admin | Scanner | Viewer |
|------------------|-------|---------|--------|
| `scans:create`   | ✓     | ✓       |        |
| `scans:read`     | ✓     | ✓       | ✓      |
| `scans:delete`   | ✓     |         |        |
| `users:manage`   | ✓     |         |        |
| `roles:manage`   | ✓     |         |        |
| `settings:write` | ✓     |         |        |

---

## Application RBAC

Implemented in `backend/app/middleware/rbac.py`.

Every protected endpoint uses a FastAPI `Depends()` injection:

```python
# Any authenticated user with scans:read
@router.get('/{scan_id}')
async def get_scan(user = Depends(require_permission('scans:read'))):
    ...

# Admin or scanner only
@router.post('')
async def create_scan(user = Depends(require_permission('scans:create'))):
    ...
```

The JWT token carries `sub`, `email`, `role`, `exp`.  The role is resolved to
a permission set at request time — no database round-trip required.

---

## AWS IAM Groups

Three IAM groups in `infrastructure/aws/iam/groups.json`:

- **vuln-scan-admin** — attached to `VulnScanAdminPolicy` (invoke all API routes + S3 full)
- **vuln-scan-scanner** — `VulnScanScannerPolicy` (invoke GET+POST /scans routes)
- **vuln-scan-viewer** — `VulnScanViewerPolicy` (invoke GET /scans routes only)

Role changes in the UI call `backend/app/services/iam_sync.py`, which:
1. Removes the user from all `vuln-scan-*` groups
2. Adds them to the group matching their new role

The `IAM_SYNC_ENABLED` env var gates this behaviour (off by default in local dev).

---

## GCP IAM (Cloud Run + IAP)

Three custom roles in `infrastructure/gcp/iam_bindings.yaml`:

- `vulnScanAdmin` — `run.routes.invoke` + `secretmanager.versions.access`
- `vulnScanScanner` — `run.routes.invoke`
- `vulnScanViewer` — `run.routes.invoke` (IAP enforces read-only at app layer)

**Identity-Aware Proxy (IAP):**
- Restricts access to `@yourcompany.com` Google Workspace accounts before the request reaches the app.
- Eliminates the need for a VPN for internal-only access.
- IAP passes `X-Goog-Authenticated-User-Email` header; the backend verifies and maps to a local user record.

---

## Token Lifecycle

```
User logs in → POST /auth/login (email + password)
             → JWT signed with HS256, 8h expiry
             → Stored in localStorage (consider httpOnly cookie for prod)
             → Refreshed silently before expiry (TODO: implement refresh token)
```

For production, replace the stub user store with a proper identity provider
(Okta, Google OIDC, AWS Cognito) and use RS256 asymmetric signing so the
API Lambda doesn't hold the signing key.

---

## Recommended Hardening (Post-MVP)

1. **Rotate `SECRET_KEY`** via AWS Secrets Manager / GCP Secret Manager rotation.
2. **Switch to OIDC** (Google Workspace or Okta) — remove password auth entirely for internal tools.
3. **Implement refresh tokens** with short-lived access tokens (15 min) + httpOnly cookies.
4. **Audit log** every `scans:create` and `roles:manage` action to CloudTrail / Cloud Audit Logs.
5. **Break-glass procedure** — a separate `vuln-scan-emergency` IAM user with MFA, logged access.
