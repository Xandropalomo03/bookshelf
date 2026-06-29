import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)
  const { login }  = useAuth()
  const { dark, toggle } = useTheme()
  const navigate   = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      await login(username, password)
      navigate('/')
    } catch {
      setError('Verkeerde gebruikersnaam of wachtwoord')
    } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen bg-parchment-50 dark:bg-dark-void flex items-center justify-center p-4 relative overflow-hidden">
      {/* Subtiele achtergrondgloed — dezelfde sfeer als de bibliotheek */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 60% 50% at 50% 60%, rgba(232,160,69,0.07) 0%, transparent 70%)',
        }}
      />

      <div className="w-full max-w-sm relative z-10">
        {/* Logo */}
        <div className="text-center mb-10">
          <div className="text-5xl mb-4 select-none">📚</div>
          <h1 className="font-display text-4xl font-medium text-slate-900 dark:text-white tracking-tight">
            Bookshelf
          </h1>
          <p className="text-slate-400 dark:text-dark-muted mt-1 text-sm">Jouw persoonlijke bibliotheek</p>
        </div>

        {/* Card */}
        <div
          className="rounded-2xl p-7 shadow-2xl"
          style={{
            background: 'var(--card-bg, white)',
            border: '1px solid var(--card-border, #f5eacc)',
          }}
        >
          <style>{`
            :root { --card-bg: white; --card-border: #f5eacc; }
            .dark { --card-bg: #231f32; --card-border: #2a2440; }
          `}</style>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-widest text-slate-400 dark:text-dark-muted mb-2">
                Gebruikersnaam
              </label>
              <input
                className="input"
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="jouw gebruikersnaam"
                autoFocus
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-widest text-slate-400 dark:text-dark-muted mb-2">
                Wachtwoord
              </label>
              <input
                className="input"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="jouw wachtwoord"
                required
              />
            </div>

            {error && (
              <div className="text-sm text-red-500 dark:text-red-400 bg-red-50 dark:bg-red-950/20 px-4 py-3 rounded-xl animate-fade-in">
                {error}
              </div>
            )}

            <button type="submit" className="btn-primary w-full py-3 text-base mt-1" disabled={loading}>
              {loading ? 'Inloggen…' : 'Inloggen'}
            </button>
          </form>
        </div>

        <button
          onClick={toggle}
          className="mt-6 mx-auto flex items-center gap-2 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition"
        >
          <span>{dark ? '☀️' : '🌙'}</span>
          <span>{dark ? 'Lichte modus' : 'Donkere modus'}</span>
        </button>
      </div>
    </div>
  )
}