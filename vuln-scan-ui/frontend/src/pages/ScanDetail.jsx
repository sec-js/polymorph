import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { formatDistanceToNow, format } from 'date-fns'
import { AlertTriangle, CheckCircle2, Clock, RefreshCw, ChevronDown, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import api from '../utils/api'

const SEV_ORDER = ['critical', 'high', 'medium', 'low', 'info']

const statusConfig = {
  queued:    { label: 'Queued',    color: 'text-yellow-700 bg-yellow-50 border-yellow-200' },
  running:   { label: 'Running',   color: 'text-blue-700 bg-blue-50 border-blue-200' },
  completed: { label: 'Completed', color: 'text-green-700 bg-green-50 border-green-200' },
  failed:    { label: 'Failed',    color: 'text-red-700 bg-red-50 border-red-200' },
}

function FindingRow({ finding }) {
  const [open, setOpen] = useState(false)
  const badgeClass = `badge-${finding.severity}`

  return (
    <li className="border-b border-gray-100 last:border-0">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-5 py-3 hover:bg-gray-50 transition-colors text-left"
      >
        {open ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
        <span className={badgeClass}>{finding.severity}</span>
        <span className="flex-1 text-sm font-medium text-gray-800">{finding.title}</span>
        {finding.cve_id && <span className="text-xs text-gray-500 font-mono">{finding.cve_id}</span>}
      </button>
      {open && (
        <div className="px-12 pb-4 space-y-2">
          <p className="text-sm text-gray-700">{finding.description}</p>
          {finding.affected && (
            <p className="text-xs text-gray-500"><span className="font-medium">Affected:</span> {finding.affected}</p>
          )}
          {finding.remediation && (
            <div className="bg-green-50 border border-green-100 rounded p-2">
              <p className="text-xs font-medium text-green-800 mb-0.5">Remediation</p>
              <p className="text-xs text-green-700">{finding.remediation}</p>
            </div>
          )}
          {finding.references?.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {finding.references.map((ref, i) => (
                <a key={i} href={ref} target="_blank" rel="noopener noreferrer"
                   className="text-xs text-brand-600 hover:underline break-all">
                  {ref}
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </li>
  )
}

export default function ScanDetail() {
  const { scanId } = useParams()
  const { data: scan, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['scan', scanId],
    queryFn:  () => api.get(`/scans/${scanId}`).then(r => r.data),
    refetchInterval: data => (data?.status === 'running' || data?.status === 'queued') ? 4000 : false,
  })

  if (isLoading) return <div className="animate-pulse text-gray-400 text-sm">Loading scan…</div>
  if (!scan)    return <div className="text-gray-500 text-sm">Scan not found.</div>

  const sc = statusConfig[scan.status] ?? statusConfig.completed
  const grouped = SEV_ORDER.reduce((acc, sev) => {
    const items = scan.findings?.filter(f => f.severity === sev) ?? []
    if (items.length) acc[sev] = items
    return acc
  }, {})

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 break-all">{scan.target}</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {scan.scan_type} · {scan.depth} depth · started {formatDistanceToNow(new Date(scan.created_at), { addSuffix: true })}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${sc.color}`}>
            {scan.status === 'running' && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}
            {sc.label}
          </span>
          <button onClick={() => refetch()} disabled={isFetching} className="btn-secondary !px-2 !py-1.5">
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Progress bar for running scans */}
      {scan.status === 'running' && (
        <div className="card p-4 flex items-center gap-3">
          <div className="flex-1 bg-gray-200 rounded-full h-2">
            <div
              className="bg-brand-600 h-2 rounded-full transition-all"
              style={{ width: `${scan.progress ?? 0}%` }}
            />
          </div>
          <span className="text-sm text-gray-600 font-mono">{scan.progress ?? 0}%</span>
          <span className="text-xs text-gray-500">{scan.current_step ?? 'Initializing…'}</span>
        </div>
      )}

      {/* Summary cards */}
      {scan.status === 'completed' && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {SEV_ORDER.map(sev => (
            <div key={sev} className="card p-3 text-center">
              <p className="text-2xl font-bold text-gray-900">{scan.findings_summary?.[sev] ?? 0}</p>
              <span className={`badge-${sev} mt-1`}>{sev}</span>
            </div>
          ))}
        </div>
      )}

      {/* Findings */}
      {scan.status === 'completed' && (
        <div className="card">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="font-medium text-gray-800">
              Findings ({scan.findings?.length ?? 0})
            </h2>
          </div>
          {Object.keys(grouped).length === 0 ? (
            <div className="px-5 py-10 text-center">
              <CheckCircle2 className="w-10 h-10 text-green-500 mx-auto mb-2" />
              <p className="text-gray-600 font-medium">No findings detected</p>
              <p className="text-gray-400 text-sm">Target appears clean for this scan profile.</p>
            </div>
          ) : (
            <ul>
              {SEV_ORDER.flatMap(sev => (grouped[sev] ?? []).map(f => (
                <FindingRow key={f.id} finding={f} />
              )))}
            </ul>
          )}
        </div>
      )}

      {/* Metadata */}
      <div className="card p-5 grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
        <div><p className="text-gray-500 text-xs">Scan ID</p><p className="font-mono text-gray-800">{scan.id}</p></div>
        <div><p className="text-gray-500 text-xs">Initiated by</p><p className="text-gray-800">{scan.initiated_by}</p></div>
        <div><p className="text-gray-500 text-xs">Duration</p><p className="text-gray-800">{scan.duration_s != null ? `${scan.duration_s}s` : '—'}</p></div>
        {scan.completed_at && (
          <div><p className="text-gray-500 text-xs">Completed</p><p className="text-gray-800">{format(new Date(scan.completed_at), 'PPpp')}</p></div>
        )}
        {scan.notes && (
          <div className="col-span-2 sm:col-span-3"><p className="text-gray-500 text-xs">Notes</p><p className="text-gray-800">{scan.notes}</p></div>
        )}
      </div>
    </div>
  )
}
