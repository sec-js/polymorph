import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { ArrowRight, Search, Filter } from 'lucide-react'
import api from '../utils/api'

const STATUS_OPTS = ['', 'running', 'completed', 'failed', 'queued']
const TYPE_OPTS   = ['', 'network', 'web_app', 'container', 'dependency', 'iac']

const statusDot = {
  running:   'bg-blue-500 animate-pulse',
  completed: 'bg-green-500',
  failed:    'bg-red-500',
  queued:    'bg-yellow-400',
}

export default function History() {
  const [search, setSearch]   = useState('')
  const [status, setStatus]   = useState('')
  const [type, setType]       = useState('')
  const [page, setPage]       = useState(1)

  const { data, isLoading } = useQuery({
    queryKey: ['scans', search, status, type, page],
    queryFn: () => api.get('/scans', { params: { search, status, scan_type: type, page, limit: 20 } }).then(r => r.data),
    keepPreviousData: true,
  })

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-gray-900">Scan History</h1>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
            placeholder="Search by target…"
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
        <select
          value={status}
          onChange={e => { setStatus(e.target.value); setPage(1) }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          <option value="">All statuses</option>
          {STATUS_OPTS.slice(1).map(s => <option key={s} value={s} className="capitalize">{s}</option>)}
        </select>
        <select
          value={type}
          onChange={e => { setType(e.target.value); setPage(1) }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          <option value="">All types</option>
          {TYPE_OPTS.slice(1).map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50 text-left">
              <th className="px-4 py-3 font-medium text-gray-600">Target</th>
              <th className="px-4 py-3 font-medium text-gray-600">Type</th>
              <th className="px-4 py-3 font-medium text-gray-600">Status</th>
              <th className="px-4 py-3 font-medium text-gray-600">Findings</th>
              <th className="px-4 py-3 font-medium text-gray-600">Started</th>
              <th className="px-4 py-3 font-medium text-gray-600">By</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400">Loading…</td></tr>
            )}
            {!isLoading && data?.items?.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400">No scans match your filters.</td></tr>
            )}
            {data?.items?.map(scan => (
              <tr key={scan.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 font-mono text-xs text-gray-800 max-w-xs truncate">{scan.target}</td>
                <td className="px-4 py-3 text-gray-600">{scan.scan_type}</td>
                <td className="px-4 py-3">
                  <span className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${statusDot[scan.status] ?? 'bg-gray-300'}`} />
                    <span className="capitalize text-gray-700">{scan.status}</span>
                  </span>
                </td>
                <td className="px-4 py-3">
                  {scan.findings_summary?.critical > 0 && <span className="badge-critical mr-1">{scan.findings_summary.critical}C</span>}
                  {scan.findings_summary?.high     > 0 && <span className="badge-high mr-1">{scan.findings_summary.high}H</span>}
                  {scan.findings_summary?.medium   > 0 && <span className="badge-medium">{scan.findings_summary.medium}M</span>}
                </td>
                <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                  {formatDistanceToNow(new Date(scan.created_at), { addSuffix: true })}
                </td>
                <td className="px-4 py-3 text-gray-500 truncate max-w-[120px]">{scan.initiated_by}</td>
                <td className="px-4 py-3">
                  <Link to={`/scans/${scan.id}`} className="text-brand-600 hover:text-brand-700">
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Pagination */}
        {data?.total_pages > 1 && (
          <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between text-sm text-gray-600">
            <span>Page {page} of {data.total_pages}</span>
            <div className="flex gap-2">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn-secondary !px-3 !py-1.5 text-xs">Previous</button>
              <button disabled={page === data.total_pages} onClick={() => setPage(p => p + 1)} className="btn-secondary !px-3 !py-1.5 text-xs">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
