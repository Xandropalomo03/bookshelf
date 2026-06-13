import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)
  const { login } = useAuth()
  const { dark, toggle } = useTheme()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      await login(username, password)
      navigate('/')
    } catch {
      setError('Verkeerde gebruikersnaam of wachtwoord')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-parchment-50 dark:bg-dark-void flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-6xl mb-4 select-none">📚</div>
          <h1 className="font-display text-4xl font-bold text-slate-900 dark:text-white">Bookshelf</h1>
          <p className="text-slate-500 dark:text-dark-muted mt-1 text-sm">Your personal library</p>
        </div>

        <div className="card p-6 shadow-xl shadow-slate-200/50 dark:shadow-black/40">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-1.5">
                Gebruikersnaam
              </label>
              <input className="input" type="text" value={username}
                onChange={e => setUsername(e.target.value)} placeholder="jouw gebruikersnaam" autoFocus required />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-1.5">
                Wachtwoord
              </label>
              <input className="input" type="password" value={password}
                onChange={e => setPassword(e.target.value)} placeholder="jouw wachtwoord" required />
            </div>
            {error && (
              <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 px-4 py-3 rounded-xl animate-fade-in">
                {error}
              </div>
            )}
            <button type="submit" className="btn-primary w-full mt-2" disabled={loading}>
              {loading ? 'Inloggen…' : 'Inloggen'}
            </button>
          </form>
        </div>

        <button onClick={toggle}
          className="mt-6 mx-auto flex items-center gap-2 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition">
          <span>{dark ? '☀️' : '🌙'}</span>
          <span>{dark ? 'Lichte modus' : 'Donkere modus'}</span>
        </button>
      </div>
    </div>
  )
}
