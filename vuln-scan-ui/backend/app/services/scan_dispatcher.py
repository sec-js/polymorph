"""
Scan dispatcher — routes scan jobs to the configured backend.

Backends:
  local      : runs a lightweight stub (useful for dev/demo)
  lambda     : sends a message to an SQS queue; AWS Lambda worker picks it up
  cloud_run  : submits a Cloud Run Job execution via the GCP Jobs API
"""
import asyncio
import json
import logging
from datetime import datetime, timezone

from app.config import settings
from app.models.scan import ScanStatus, Severity

logger = logging.getLogger(__name__)


async def dispatch_scan(scan_id: str, record: dict, store: dict) -> None:
    backend = settings.hosting_backend
    logger.info("Dispatching scan %s via %s backend", scan_id, backend)

    if backend == 'lambda':
        await _dispatch_lambda(scan_id, record)
    elif backend == 'cloud_run':
        await _dispatch_cloud_run(scan_id, record)
    else:
        await _dispatch_local(scan_id, record, store)


async def _dispatch_lambda(scan_id: str, record: dict) -> None:
    import boto3
    sqs = boto3.client('sqs', region_name=settings.aws_region)
    sqs.send_message(
        QueueUrl=settings.aws_scan_queue_url,
        MessageBody=json.dumps({
            'scan_id':   scan_id,
            'target':    record['target'],
            'scan_type': record['scan_type'],
            'depth':     record['depth'],
        }),
        MessageGroupId=scan_id,
    )
    logger.info("Queued scan %s to SQS %s", scan_id, settings.aws_scan_queue_url)


async def _dispatch_cloud_run(scan_id: str, record: dict) -> None:
    from google.cloud import run_v2
    client = run_v2.JobsAsyncClient()
    parent = f"projects/{settings.gcp_project_id}/locations/{settings.gcp_region}/jobs/{settings.gcp_scan_job_name}"
    request = run_v2.RunJobRequest(
        name=parent,
        overrides=run_v2.RunJobRequest.Overrides(
            container_overrides=[
                run_v2.RunJobRequest.Overrides.ContainerOverride(
                    env=[
                        run_v2.EnvVar(name='SCAN_ID',    value=scan_id),
                        run_v2.EnvVar(name='SCAN_TARGET', value=record['target']),
                        run_v2.EnvVar(name='SCAN_TYPE',  value=record['scan_type']),
                        run_v2.EnvVar(name='SCAN_DEPTH',  value=record['depth']),
                    ]
                )
            ]
        ),
    )
    await client.run_job(request=request)
    logger.info("Submitted Cloud Run Job execution for scan %s", scan_id)


async def _dispatch_local(scan_id: str, record: dict, store: dict) -> None:
    """Simulates a running scan for development / demo purposes."""
    steps = [
        (10, 'Initializing scanner'),
        (30, 'Enumerating targets'),
        (55, 'Running checks'),
        (80, 'Aggregating findings'),
        (100, 'Generating report'),
    ]

    store[scan_id]['status'] = ScanStatus.running
    start = datetime.now(timezone.utc)

    for progress, step in steps:
        await asyncio.sleep(2)
        store[scan_id]['progress']     = progress
        store[scan_id]['current_step'] = step

    # Stub findings
    findings = [
        {
            'id': 'f1', 'severity': Severity.high, 'title': 'Outdated TLS version (TLS 1.0) detected',
            'description': 'The server accepts TLS 1.0 connections which are vulnerable to POODLE and BEAST attacks.',
            'affected': f'{record["target"]}:443', 'cve_id': 'CVE-2014-3566',
            'remediation': 'Disable TLS 1.0 and 1.1. Enforce TLS 1.2 minimum.',
            'references': ['https://nvd.nist.gov/vuln/detail/CVE-2014-3566'],
        },
        {
            'id': 'f2', 'severity': Severity.medium, 'title': 'Missing HTTP security header: X-Content-Type-Options',
            'description': 'The server does not return the X-Content-Type-Options header, enabling MIME-sniffing attacks.',
            'affected': record['target'], 'cve_id': None,
            'remediation': "Add 'X-Content-Type-Options: nosniff' to all responses.",
            'references': ['https://owasp.org/www-project-secure-headers/'],
        },
    ]

    end = datetime.now(timezone.utc)
    store[scan_id].update({
        'status':       ScanStatus.completed,
        'progress':     100,
        'current_step': 'Done',
        'findings':     findings,
        'findings_summary': {'critical': 0, 'high': 1, 'medium': 1, 'low': 0, 'info': 0},
        'completed_at': end,
        'duration_s':   int((end - start).total_seconds()),
    })
