from datetime import datetime, timezone
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status, BackgroundTasks

from app.middleware.rbac import get_current_user, require_permission
from app.models.scan import (
    ScanCreate, ScanResponse, ScanListItem, PaginatedScans,
    ScanStatus, ScanStats, FindingsSummary,
)
from app.services.scan_dispatcher import dispatch_scan

router = APIRouter()

# ---------------------------------------------------------------------------
# In-memory store — replace with async DB layer in production
# ---------------------------------------------------------------------------
_SCANS: dict[str, dict] = {}


def _to_list_item(s: dict) -> ScanListItem:
    return ScanListItem(
        id=s['id'], target=s['target'], scan_type=s['scan_type'],
        depth=s['depth'], status=s['status'],
        findings_summary=FindingsSummary(**s.get('findings_summary', {})),
        initiated_by=s['initiated_by'], created_at=s['created_at'],
    )


def _to_response(s: dict) -> ScanResponse:
    return ScanResponse(**{
        k: v for k, v in s.items()
        if k in ScanResponse.model_fields
    })


@router.post('', response_model=ScanResponse, status_code=status.HTTP_201_CREATED)
async def create_scan(
    body: ScanCreate,
    background_tasks: BackgroundTasks,
    user: dict = Depends(require_permission('scans:create')),
):
    scan_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)

    record = {
        'id':               scan_id,
        'target':           body.target,
        'scan_type':        body.scan_type,
        'depth':            body.depth,
        'status':           ScanStatus.queued,
        'progress':         0,
        'current_step':     'Queued',
        'findings':         [],
        'findings_summary': {},
        'initiated_by':     user.get('email', 'unknown'),
        'notes':            body.notes,
        'created_at':       now,
        'completed_at':     None,
        'duration_s':       None,
    }
    _SCANS[scan_id] = record

    background_tasks.add_task(dispatch_scan, scan_id, record, _SCANS)

    return _to_response(record)


@router.get('', response_model=PaginatedScans)
async def list_scans(
    search:    Optional[str] = Query(None),
    scan_type: Optional[str] = Query(None),
    status_:   Optional[str] = Query(None, alias='status'),
    page:      int = Query(1, ge=1),
    limit:     int = Query(20, ge=1, le=100),
    user: dict = Depends(require_permission('scans:read')),
):
    items = list(_SCANS.values())

    if search:
        items = [s for s in items if search.lower() in s['target'].lower()]
    if scan_type:
        items = [s for s in items if s['scan_type'] == scan_type]
    if status_:
        items = [s for s in items if s['status'] == status_]

    items.sort(key=lambda s: s['created_at'], reverse=True)

    total = len(items)
    start = (page - 1) * limit
    page_items = items[start:start + limit]

    return PaginatedScans(
        items=[_to_list_item(s) for s in page_items],
        total=total,
        page=page,
        total_pages=max(1, (total + limit - 1) // limit),
    )


@router.get('/stats', response_model=ScanStats)
async def get_stats(user: dict = Depends(require_permission('scans:read'))):
    from datetime import timedelta
    week_ago = datetime.now(timezone.utc) - timedelta(days=7)

    scans = list(_SCANS.values())
    critical = sum(s.get('findings_summary', {}).get('critical', 0) for s in scans)
    this_week = sum(1 for s in scans if s['created_at'] >= week_ago)
    resolved = sum(1 for s in scans if s['status'] == ScanStatus.completed)

    return ScanStats(total=len(scans), critical=critical, this_week=this_week, resolved=resolved)


@router.get('/{scan_id}', response_model=ScanResponse)
async def get_scan(
    scan_id: str,
    user: dict = Depends(require_permission('scans:read')),
):
    scan = _SCANS.get(scan_id)
    if not scan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Scan not found')
    return _to_response(scan)


@router.delete('/{scan_id}', status_code=status.HTTP_204_NO_CONTENT)
async def delete_scan(
    scan_id: str,
    user: dict = Depends(require_permission('scans:delete')),
):
    if scan_id not in _SCANS:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Scan not found')
    del _SCANS[scan_id]
