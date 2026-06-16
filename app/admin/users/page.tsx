'use client'
import { useEffect, useState } from 'react'

interface UserRecord {
  id: string
  name: string
  email: string
  role: string
  createdAt: string
}

export default function UserManagementPage() {
  const [users, setUsers] = useState<UserRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingUser, setEditingUser] = useState<Partial<UserRecord> | null>(null)
  const [formData, setFormData] = useState({ name: '', email: '', role: 'EXECUTIVE' })
  const [successData, setSuccessData] = useState<{ email: string; tempPassword: string } | null>(null)

  useEffect(() => {
    fetchUsers()
  }, [])

  const fetchUsers = async () => {
    const res = await fetch('/api/admin/users')
    const data = await res.json()
    setUsers(data)
    setLoading(false)
  }

  const handleEdit = (user: UserRecord) => {
    setEditingUser(user)
    setFormData({ name: user.name, email: user.email, role: user.role })
    setShowModal(true)
  }

  const handleCreate = () => {
    setEditingUser(null)
    setFormData({ name: '', email: '', role: 'EXECUTIVE' })
    setShowModal(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const url = '/api/admin/users'
    const method = 'POST'
    const payload = editingUser ? { ...formData, id: editingUser.id } : formData

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })

    if (res.ok) {
      const result = await res.json()
      setShowModal(false)
      fetchUsers()
      if (!editingUser && result.tempPassword) {
        setSuccessData({ email: result.email, tempPassword: result.tempPassword })
      }
    } else {
      const err = await res.json()
      alert(err.error || 'Failed to save user')
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-subtitle">Manage your lead generation team and their access levels</p>
        </div>
        <button className="btn btn-primary" onClick={handleCreate}>+ Add Team Member</button>
      </div>

      <div className="page-body">
        <div className="card">
          <div className="card-body">
            <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Joined</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={5} className="text-center py-8">Loading users...</td></tr>
                ) : users.map(u => (
                  <tr key={u.id}>
                    <td>
                      <div className="profile-block">
                        <div className="sidebar-avatar" style={{ width: '32px', height: '32px', fontSize: '11px' }}>
                          {u.name.split(' ').map(n=>n[0]).join('')}
                        </div>
                        <div className="profile-info">
                          <span className="profile-name">{u.name}</span>
                          <span className="profile-sub">{u.role}</span>
                        </div>
                      </div>
                    </td>
                    <td className="font-mono text-sm">{u.email}</td>
                    <td>
                      <span className={`badge ${u.role === 'ADMIN' ? 'badge-done' : u.role === 'SUPERVISOR' ? 'badge-pending' : 'badge-processing'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="text-muted text-sm">{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => handleEdit(u)}>Edit</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '450px' }}>
            <div className="modal-header">
              <h2 className="modal-title">{editingUser ? 'Edit User' : 'Add Team Member'}</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body space-y-4">
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input 
                    className="form-input" 
                    required 
                    value={formData.name}
                    onChange={e => setFormData({...formData, name: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input 
                    className="form-input" 
                    type="email" 
                    required 
                    value={formData.email}
                    onChange={e => setFormData({...formData, email: e.target.value})}
                  />
                </div>
                {!editingUser && (
                  <div className="form-group" style={{ background: 'rgba(0,0,0,0.2)', padding: '12px', borderRadius: '8px', border: '1px dashed var(--border-color)' }}>
                    <p style={{ fontSize: '13px', margin: 0, color: 'var(--text-muted)' }}>
                      💡 A temporary password will be automatically generated and provided for the initial login.
                    </p>
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Access Role</label>
                  <select 
                    className="form-select"
                    value={formData.role}
                    onChange={e => setFormData({...formData, role: e.target.value})}
                  >
                    <option value="EXECUTIVE">Lead Executive</option>
                    <option value="SUPERVISOR">Supervisor</option>
                    <option value="ADMIN">Administrator</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">
                  {editingUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {successData && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '450px' }}>
            <div className="modal-header" style={{ borderBottom: 'none' }}>
              <div style={{ fontSize: '32px', textAlign: 'center', width: '100%', marginBottom: '10px' }}>✅</div>
              <button className="modal-close" onClick={() => setSuccessData(null)}>×</button>
            </div>
            <div className="modal-body text-center" style={{ padding: '0 40px 40px 40px' }}>
              <h2 className="modal-title" style={{ marginBottom: '12px' }}>User Invitation Sent!</h2>
              <p className="text-muted" style={{ lineHeight: '1.6', marginBottom: '24px' }}>
                The account for <strong>{successData.email}</strong> has been created. <br/>
                An onboarding email containing their temporary password has been sent successfully.
              </p>
              
              <button className="btn btn-primary w-full" style={{ justifyContent: 'center' }} onClick={() => setSuccessData(null)}>OK, Got it</button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .modal-overlay {
          position: fixed;
          top: 0; left: 0; right: 0; bottom: 0;
          background: rgba(0,0,0,0.7);
          backdrop-filter: blur(4px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
        }
        .modal-content {
          background: var(--card-bg);
          border: 1px solid var(--border-color);
          border-radius: 12px;
          width: 90%;
          box-shadow: 0 20px 25px -5px rgba(0,0,0,0.3);
        }
        .modal-header {
          padding: 20px;
          border-bottom: 1px solid var(--border-color);
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .modal-title { font-size: 18px; font-weight: 600; }
        .modal-close { background: none; border: none; font-size: 24px; color: var(--text-muted); cursor: pointer; }
        .modal-body { padding: 20px; }
        .modal-footer { padding: 20px; border-top: 1px solid var(--border-color); display: flex; justify-content: flex-end; gap: 12px; }
        .space-y-4 > * + * { margin-top: 16px; }
      `}</style>
    </>
  )
}
