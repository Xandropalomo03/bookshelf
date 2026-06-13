import { useState, useEffect } from 'react'
import axios from 'axios'

export default function AdminPanel({ onClose }) {
  const [users, setUsers]     = useState([])
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')
  const [success, setSuccess] = useState('')

  const fetchUsers = () => axios.get('/api/users').then(r => setUsers(r.data))
  useEffect(() => { fetchUsers() }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    setError(''); setSuccess(''); setLoading(true)
    try {
      await axios.post('/api/users', { username, password, is_admin: isAdmin })
      setSuccess(`Gebruiker "${username}" aangemaakt!`)
      setUsername(''); setPassword(''); setIsAdmin(false)
      fetchUsers()
    } catch (err) {
      setError(err.response?.data?.detail || 'Aanmaken mislukt')
    } finally { setLoading(false) }
  }

  const handleDelete = async (id, name) => {
    if (!confirm(`Gebruiker "${name}" verwijderen?`)) return
    await axios.delete(`/api/users/${id}`)
    fetchUsers()
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="card w-full max-w-lg p-6 shadow-2xl max-h-[90vh] overflow-y-auto animate-slide-up">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Gebruikers beheren</h2>
          <button onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-parchment-100 dark:hover:bg-dark-surface flex items-center justify-center text-slate-500 transition">
            ✕
          </button>
        </div>

        <div className="mb-6">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-dark-muted mb-2">Huidige gebruikers</h3>
          <div className="space-y-2">
            {users.map(u => (
              <div key={u.id} className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-parchment-50 dark:bg-dark-surface border border-parchment-200 dark:border-dark-border">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-ink-100 dark:bg-ink-900/40 text-ink-700 dark:text-ink-300 font-bold text-xs flex items-center justify-center">
                    {u.username[0].toUpperCase()}
                  </div>
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{u.username}</span>
                  {u.is_admin && (
                    <span className="text-xs bg-ink-100 dark:bg-ink-900/40 text-ink-700 dark:text-ink-300 px-2 py-0.5 rounded-md font-medium">Admin</span>
                  )}
                </div>
                <button onClick={() => handleDelete(u.id, u.username)}
                  className="text-xs text-red-400 hover:text-red-600 dark:hover:text-red-300 transition px-2 py-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20">
                  Verwijder
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-dark-muted mb-2">Gebruiker toevoegen</h3>
          <form onSubmit={handleCreate} className="space-y-3">
            <input className="input" placeholder="Gebruikersnaam" value={username} onChange={e => setUsername(e.target.value)} required />
            <input className="input" type="password" placeholder="Wachtwoord" value={password} onChange={e => setPassword(e.target.value)} required />
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isAdmin} onChange={e => setIsAdmin(e.target.checked)} className="w-4 h-4 rounded accent-ink-600" />
              <span className="text-sm text-slate-700 dark:text-slate-300">Admin rechten geven</span>
            </label>
            {error   && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-950/20 px-3 py-2 rounded-xl">{error}</p>}
            {success && <p className="text-sm text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 px-3 py-2 rounded-xl">{success}</p>}
            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? 'Aanmaken…' : 'Gebruiker aanmaken'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
