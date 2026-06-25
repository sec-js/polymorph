import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Play, Info } from 'lucide-react'
import api from '../utils/api'

const SCAN_TYPES = [
  { value: 'network',      label: 'Network Scan',       desc: 'Port scanning and service fingerprinting via nmap' },
  { value: 'web_app',      label: 'Web Application',    desc: 'OWASP Top-10 checks via DAST tooling' },
  { value: 'container',    label: 'Container Image',    desc: 'CVE detection in OCI images via Trivy' },
  { value: 'dependency',   label: 'Dependency Audit',   desc: 'SCA scan of package manifests (npm, pip, maven)' },
  { value: 'iac',          label: 'IaC Security',       desc: 'Misconfig detection in Terraform / CloudFormation' },
]

const DEPTH_OPTS = [
  { value: 'light',    label: 'Light',    desc: 'Fast, non-intrusive (~2 min)' },
  { value: 'standard', label: 'Standard', desc: 'Balanced coverage (~10 min)' },
  { value: 'deep',     label: 'Deep',     desc: 'Full coverage, may be intrusive (~30 min)' },
]

export default function NewScan() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    target:    '',
    scan_type: 'web_app',
    depth:     'standard',
    notify_on_complete: true,
    notes:     '',
  })

  const mutation = useMutation({
    mutationFn: data => api.post('/scans', data).then(r => r.data),
    onSuccess: scan => navigate(`/scans/${scan.id}`),
  })

  function set(key, val) { setForm(f => ({ ...f, [key]: val })) }

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">New Vulnerability Scan</h1>

      <form
        onSubmit={e => { e.preventDefault(); mutation.mutate(form) }}
        className="card p-6 space-y-5"
      >
        {/* Target */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Scan Target <span className="text-red-500">*</span>
          </label>
          <input
            required
            type="text"
            value={form.target}
            onChange={e => set('target', e.target.value)}
            placeholder="e.g. 192.168.1.0/24 · https://app.example.com · nginx:alpine"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <p className="mt-1 text-xs text-gray-500">IP range, hostname, URL, container image, or file path</p>
        </div>

        {/* Scan type */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Scan Type</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {SCAN_TYPES.map(t => (
              <label
                key={t.value}
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  form.scan_type === t.value
                    ? 'border-brand-500 bg-brand-50'
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                <input
                  type="radio"
                  name="scan_type"
                  value={t.value}
                  checked={form.scan_type === t.value}
                  onChange={() => set('scan_type', t.value)}
                  className="mt-0.5 accent-brand-600"
                />
                <div>
                  <p className="text-sm font-medium text-gray-800">{t.label}</p>
                  <p className="text-xs text-gray-500">{t.desc}</p>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Depth */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Scan Depth</label>
          <div className="flex gap-2">
            {DEPTH_OPTS.map(d => (
              <label
                key={d.value}
                className={`flex-1 text-center p-2 rounded-lg border cursor-pointer text-sm transition-colors ${
                  form.depth === d.value
                    ? 'border-brand-500 bg-brand-50 text-brand-700 font-medium'
                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                <input
                  type="radio"
                  name="depth"
                  value={d.value}
                  checked={form.depth === d.value}
                  onChange={() => set('depth', d.value)}
                  className="sr-only"
                />
                <p className="font-medium">{d.label}</p>
                <p className="text-xs opacity-70 mt-0.5">{d.desc}</p>
              </label>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Notes (optional)</label>
          <textarea
            rows={3}
            value={form.notes}
            onChange={e => set('notes', e.target.value)}
            placeholder="Context, ticket number, scope exceptions…"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
          />
        </div>

        {/* Notify */}
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={form.notify_on_complete}
            onChange={e => set('notify_on_complete', e.target.checked)}
            className="accent-brand-600"
          />
          <span className="text-sm text-gray-700">Notify me when scan completes</span>
        </label>

        {mutation.isError && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-red-700 text-sm flex gap-2">
            <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
            {mutation.error?.response?.data?.detail ?? 'Failed to start scan. Please try again.'}
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={mutation.isPending} className="btn-primary">
            <Play className="w-4 h-4" />
            {mutation.isPending ? 'Starting…' : 'Start Scan'}
          </button>
          <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
