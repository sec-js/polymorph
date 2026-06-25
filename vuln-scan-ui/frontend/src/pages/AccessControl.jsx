import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2, ShieldCheck, Users, Key, Info } from 'lucide-react'
import api from '../utils/api'

const ROLES = [
  {
    id: 'admin',
    label: 'Admin',
    color: 'bg-purple-100 text-purple-800',
    perms: ['scans:create', 'scans:read', 'scans:delete', 'users:manage', 'roles:manage', 'settings:write'],
  },
  {
    id: 'scanner',
    label: 'Scanner',
    color: 'bg-brand-100 text-brand-800',
    perms: ['scans:create', 'scans:read'],
  },
  {
    id: 'viewer',
    label: 'Viewer',
    color: 'bg-gray-100 text-gray-700',
    perms: ['scans:read'],
  },
]

function RoleCard({ role }) {
  return (
    <div className="card p-4 space-y-2">
      <div className="flex items-center gap-2">
        <span className={`text-xs font-medium px-2 py-0.5 rounded ${role.color}`}>{role.label}</span>
      </div>
      <ul className="space-y-1">
        {role.perms.map(p => (
          <li key={p} className="flex items-center gap-2 text-xs text-gray-600">
            <Key className="w-3 h-3 text-gray-400" />
            <span className="font-mono">{p}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function InviteModal({ onClose }) {
  const qc = useQueryClient()
  const [email, setEmail]   = useState('')
  const [role, setRole]     = useState('viewer')

  const mutation = useMutation({
    mutationFn: () => api.post('/users/invite', { email, role }).then(r => r.data),
    onSuccess: () => { qc.invalidateQueries(['users']); onClose() },
  })

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-sm p-6 space-y-4">
        <h2 className="font-semibold text-gray-900">Invite User</h2>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
          <input
            type="email" required value={email} onChange={e => setEmail(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            placeholder="user@company.com"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
          <select value={role} onChange={e => setRole(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500">
            {ROLES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </div>
        {mutation.isError && (
          <p className="text-red-600 text-xs">{mutation.error?.response?.data?.detail ?? 'Failed to invite user.'}</p>
        )}
        <div className="flex gap-2 justify-end">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={() => mutation.mutate()} disabled={!email || mutation.isPending} className="btn-primary">
            {mutation.isPending ? 'Inviting…' : 'Send Invite'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AccessControl() {
  const qc = useQueryClient()
  const [showInvite, setShowInvite] = useState(false)

  const { data: users } = useQuery({
    queryKey: ['users'],
    queryFn:  () => api.get('/users').then(r => r.data),
  })

  const changeRole = useMutation({
    mutationFn: ({ userId, role }) => api.patch(`/users/${userId}/role`, { role }).then(r => r.data),
    onSuccess: () => qc.invalidateQueries(['users']),
  })

  const removeUser = useMutation({
    mutationFn: userId => api.delete(`/users/${userId}`).then(r => r.data),
    onSuccess: () => qc.invalidateQueries(['users']),
  })

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-brand-600" />
          Access Control
        </h1>
        <button onClick={() => setShowInvite(true)} className="btn-primary">
          <Plus className="w-4 h-4" />
          Invite User
        </button>
      </div>

      {/* RBAC info banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex gap-3">
        <Info className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-blue-700">
          <p className="font-medium">Role-Based Access Control (RBAC)</p>
          <p className="mt-0.5">
            Roles map 1-to-1 with IAM groups in your cloud provider. Changes here propagate to AWS IAM groups
            (vuln-scan-admin, vuln-scan-scanner, vuln-scan-viewer) and GCP IAM bindings within 5 minutes
            via the access-sync Lambda.
          </p>
        </div>
      </div>

      {/* Roles */}
      <div>
        <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
          <Key className="w-4 h-4" /> Role Definitions
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {ROLES.map(r => <RoleCard key={r.id} role={r} />)}
        </div>
      </div>

      {/* User list */}
      <div>
        <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
          <Users className="w-4 h-4" /> Users
        </h2>
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left">
                <th className="px-4 py-3 font-medium text-gray-600">User</th>
                <th className="px-4 py-3 font-medium text-gray-600">Role</th>
                <th className="px-4 py-3 font-medium text-gray-600">IAM Group</th>
                <th className="px-4 py-3 font-medium text-gray-600">Last Active</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users?.map(u => (
                <tr key={u.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">{u.name}</p>
                    <p className="text-xs text-gray-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      onChange={e => changeRole.mutate({ userId: u.id, role: e.target.value })}
                      className="border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-brand-500"
                    >
                      {ROLES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-600">vuln-scan-{u.role}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{u.last_active ?? 'Never'}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => removeUser.mutate(u.id)}
                      className="text-gray-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showInvite && <InviteModal onClose={() => setShowInvite(false)} />}
    </div>
  )
}
