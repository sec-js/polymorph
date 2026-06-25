"""
IAM sync service.

On every role change this service updates:
  - AWS IAM group membership  (vuln-scan-{role} groups)
  - GCP IAM project bindings  (custom role vulnScan{Role})

The sync is fire-and-forget: failures are logged but do NOT roll back the
local DB role change.  A background reconciliation job (see infra/aws/reconcile/)
periodically re-syncs to handle transient cloud API failures.
"""
import logging
from app.config import settings

logger = logging.getLogger(__name__)

_IAM_GROUPS = {
    'admin':   'vuln-scan-admin',
    'scanner': 'vuln-scan-scanner',
    'viewer':  'vuln-scan-viewer',
}

_GCP_ROLES = {
    'admin':   'roles/vulnScanAdmin',
    'scanner': 'roles/vulnScanScanner',
    'viewer':  'roles/vulnScanViewer',
}

_ALL_ROLES = list(_IAM_GROUPS.keys())


async def sync_user_role(email: str, new_role: str) -> None:
    if not settings.iam_sync_enabled:
        logger.debug("IAM sync disabled — skipping for %s -> %s", email, new_role)
        return

    try:
        await _sync_aws_iam(email, new_role)
    except Exception:
        logger.exception("AWS IAM sync failed for %s", email)

    try:
        await _sync_gcp_iam(email, new_role)
    except Exception:
        logger.exception("GCP IAM sync failed for %s", email)


async def _sync_aws_iam(email: str, new_role: str) -> None:
    import boto3
    iam = boto3.client('iam', region_name=settings.aws_region)

    # Remove from all vuln-scan groups, then add to the new one
    for role, group in _IAM_GROUPS.items():
        try:
            iam.remove_user_from_group(GroupName=group, UserName=email)
        except iam.exceptions.NoSuchEntityException:
            pass

    if new_role in _IAM_GROUPS:
        iam.add_user_to_group(GroupName=_IAM_GROUPS[new_role], UserName=email)
        logger.info("AWS IAM: added %s to group %s", email, _IAM_GROUPS[new_role])


async def _sync_gcp_iam(email: str, new_role: str) -> None:
    from google.cloud import resourcemanager_v3
    from google.iam.v1 import iam_policy_pb2

    client  = resourcemanager_v3.ProjectsClient()
    project = f'projects/{settings.gcp_project_id}'
    member  = f'user:{email}'

    policy = client.get_iam_policy(request={'resource': project})

    # Remove from all vuln-scan roles
    for binding in policy.bindings:
        if binding.role in _GCP_ROLES.values() and member in binding.members:
            binding.members.remove(member)

    # Add to new role
    target_role = _GCP_ROLES.get(new_role)
    if target_role:
        existing = next((b for b in policy.bindings if b.role == target_role), None)
        if existing:
            existing.members.append(member)
        else:
            policy.bindings.add(role=target_role, members=[member])

    client.set_iam_policy(request={'resource': project, 'policy': policy})
    logger.info("GCP IAM: bound %s to %s", email, target_role)
