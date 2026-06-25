from __future__ import annotations
from datetime import datetime
from typing import Optional
from enum import Enum
from pydantic import BaseModel, Field
import uuid


class ScanStatus(str, Enum):
    queued    = 'queued'
    running   = 'running'
    completed = 'completed'
    failed    = 'failed'


class ScanType(str, Enum):
    network    = 'network'
    web_app    = 'web_app'
    container  = 'container'
    dependency = 'dependency'
    iac        = 'iac'


class ScanDepth(str, Enum):
    light    = 'light'
    standard = 'standard'
    deep     = 'deep'


class Severity(str, Enum):
    critical = 'critical'
    high     = 'high'
    medium   = 'medium'
    low      = 'low'
    info     = 'info'


class Finding(BaseModel):
    id:           str = Field(default_factory=lambda: str(uuid.uuid4()))
    severity:     Severity
    title:        str
    description:  str
    affected:     Optional[str] = None
    cve_id:       Optional[str] = None
    remediation:  Optional[str] = None
    references:   list[str] = []


class FindingsSummary(BaseModel):
    critical: int = 0
    high:     int = 0
    medium:   int = 0
    low:      int = 0
    info:     int = 0


class ScanCreate(BaseModel):
    target:             str
    scan_type:          ScanType = ScanType.web_app
    depth:              ScanDepth = ScanDepth.standard
    notify_on_complete: bool = True
    notes:              Optional[str] = None


class ScanResponse(BaseModel):
    id:               str
    target:           str
    scan_type:        ScanType
    depth:            ScanDepth
    status:           ScanStatus
    progress:         int = 0
    current_step:     Optional[str] = None
    findings:         list[Finding] = []
    findings_summary: FindingsSummary = FindingsSummary()
    initiated_by:     str
    notes:            Optional[str] = None
    created_at:       datetime
    completed_at:     Optional[datetime] = None
    duration_s:       Optional[int] = None


class ScanListItem(BaseModel):
    id:               str
    target:           str
    scan_type:        ScanType
    depth:            ScanDepth
    status:           ScanStatus
    findings_summary: FindingsSummary
    initiated_by:     str
    created_at:       datetime


class PaginatedScans(BaseModel):
    items:       list[ScanListItem]
    total:       int
    page:        int
    total_pages: int


class ScanStats(BaseModel):
    total:     int
    critical:  int
    this_week: int
    resolved:  int
