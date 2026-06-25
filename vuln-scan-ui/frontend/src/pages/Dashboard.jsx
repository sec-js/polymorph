import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Clock, Activity, ArrowRight, Plus } from 'lucide-react'
import api from '../utils/api'
import { formatDistanceToNow } from 'date-fns'

function StatCard({ label, value, sub, icon: Icon, color }) {
  return (
    <div className="card p-5 flex items-start gap-4">
      <div className={`p-2 rounded-lg ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-sm font-medium text-gray-700">{label}</p>
        {sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}
      </div>
    </div>
  )
}

const severityBadge = {
  critical: 'badge-critical',
  high:     'badge-high',
  medium:   'badge-medium',
  low:      'badge-low',
}

const statusDot = {
  running:   'bg-blue-500 animate-pulse',
  completed: 'bg-green-500',
  failed:    'bg-red-500',
  queued:    'bg-yellow-400',
}

export default function Dashboard() {
  const { data: stats }  = useQuery({ queryKey: ['stats'],  queryFn: () => api.get('/scans/stats').then(r => r.data) })
  const { data: recent } = useQuery({ queryKey: ['recent'], queryFn: () => api.get('/scans?limit=5').then(r => r.data) })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900">Dashboard</h1>
        <Link to="/scans/new" className="btn-primary">
          <Plus className="w-4 h-4" />
          New Scan
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Scans"      value={stats?.total ?? '—'}    icon={Activity}      color="bg-brand-50 text-brand-600" />
        <StatCard label="Critical Findings" value={stats?.critical ?? '—'} icon={AlertTriangle}  color="bg-red-50 text-red-600"   sub="across all scans" />
        <StatCard label="Scans This Week"  value={stats?.this_week ?? '—'} icon={Clock}         color="bg-yellow-50 text-yellow-600" />
        <StatCard label="Resolved"         value={stats?.resolved ?? '—'}  icon={CheckCircle2}  color="bg-green-50 text-green-600" sub="findings closed" />
      </div>

      {/* Recent scans */}
      <div className="card">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-medium text-gray-800">Recent Scans</h2>
          <Link to="/history" className="text-sm text-brand-600 hover:text-brand-700 flex items-center gap-1">
            View all <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <ul className="divide-y divide-gray-100">
          {recent?.items?.length === 0 && (
            <li className="px-5 py-8 text-center text-gray-400 text-sm">
              No scans yet. <Link to="/scans/new" className="text-brand-600 hover:underline">Start your first scan.</Link>
            </li>
          )}
          {recent?.items?.map(scan => (
            <li key={scan.id} className="px-5 py-3 hover:bg-gray-50 transition-colors">
              <Link to={`/scans/${scan.id}`} className="flex items-center gap-3">
                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${statusDot[scan.status] ?? 'bg-gray-300'}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{scan.target}</p>
                  <p className="text-xs text-gray-500">{scan.scan_type} · {formatDistanceToNow(new Date(scan.created_at), { addSuffix: true })}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {scan.findings_summary && Object.entries(scan.findings_summary).map(([sev, count]) =>
                    count > 0 ? (
                      <span key={sev} className={severityBadge[sev]}>{count} {sev}</span>
                    ) : null
                  )}
                  <ArrowRight className="w-4 h-4 text-gray-400" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
