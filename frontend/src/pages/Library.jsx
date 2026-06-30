import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'
import AdminPanel from '../components/AdminPanel'
import { BookCover } from '../components/Cover'
import { BookCard, EditModal } from '../components/BookCard'

// ── Wachtwoord modal ────────────────────────────────────────────────
function ChangePasswordModal({ onClose }) {
  const [current, setCurrent] = useState('')
  const [next, setNext]       = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')
  const [success, setSuccess] = useState(false)

  const handleSave = async () => {
    if (next !== confirm) { setError('Wachtwoorden komen niet overeen'); return }
    if (next.length < 4)  { setError('Nieuw wachtwoord min 4 tekens'); return }
    setLoading(true); setError('')
    try {
      await axios.put('/api/users/me/password', { current_password: current, new_password: next })
      setSuccess(true)
      setTimeout(onClose, 1500)
    } catch (err) {
      setError(err.response?.data?.detail || 'Wijzigen mislukt')
    } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="card w-full max-w-sm p-6 shadow-2xl animate-slide-up">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-5">Wachtwoord wijzigen</h2>
        {success ? (
          <div className="text-center py-4">
            <div className="text-4xl mb-2">✅</div>
            <p className="text-emerald-600 dark:text-emerald-400 font-medium">Wachtwoord gewijzigd!</p>
          </div>
        ) : (
          <div className="space-y-3">
            <input className="input" type="password" placeholder="Huidig wachtwoord"
              value={current} onChange={e => setCurrent(e.target.value)} />
            <input className="input" type="password" placeholder="Nieuw wachtwoord"
              value={next} onChange={e => setNext(e.target.value)} />
            <input className="input" type="password" placeholder="Bevestig nieuw wachtwoord"
              value={confirm} onChange={e => setConfirm(e.target.value)} />
            {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-950/20 px-3 py-2 rounded-xl">{error}</p>}
            <div className="flex gap-3 pt-2">
              <button className="btn-ghost flex-1" onClick={onClose} disabled={loading}>Annuleren</button>
              <button className="btn-primary flex-1" onClick={handleSave}
                disabled={!current || !next || !confirm || loading}>
                {loading ? 'Opslaan…' : 'Opslaan'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Restore backup modal ────────────────────────────────────────────
function RestoreBackupModal({ onClose }) {
  const [file, setFile]               = useState(null)
  const [confirmText, setConfirmText] = useState('')
  const [uploading, setUploading]     = useState(false)
  const [error, setError]             = useState('')
  const [done, setDone]               = useState(false)

  const handleRestore = async () => {
    if (!file || confirmText !== 'RESTORE') return
    setUploading(true); setError('')
    const form = new FormData()
    form.append('file', file)
    try {
      await axios.post('/api/backup/restore', form)
      setDone(true)
    } catch (err) {
      setError(err.response?.data?.detail || 'Herstellen mislukt')
      setUploading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="card w-full max-w-sm p-6 shadow-2xl animate-slide-up">
        {done ? (
          <div className="text-center py-4">
            <div className="text-4xl mb-2 animate-pulse">🔄</div>
            <p className="font-semibold text-slate-900 dark:text-white mb-1">Backup wordt hersteld</p>
            <p className="text-sm text-dark-muted">
              De server herstart automatisch. Ververs deze pagina over 15 seconden.
            </p>
          </div>
        ) : (
          <>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-2">Backup herstellen</h2>
            <p className="text-sm text-red-400 bg-red-950/20 border border-red-900/40 rounded-xl px-3 py-2.5 mb-4">
              ⚠️ Dit overschrijft <strong>alle huidige data</strong> — gebruikers, boeken, voortgang en notities.
              Dit kan niet ongedaan gemaakt worden.
            </p>

            <input
              type="file" accept=".zip"
              onChange={e => setFile(e.target.files[0] || null)}
              className="input mb-3"
            />

            <label className="block text-xs font-semibold uppercase tracking-widest text-dark-muted mb-1.5">
              Typ <span className="text-red-400">RESTORE</span> om te bevestigen
            </label>
            <input
              className="input mb-4"
              value={confirmText}
              onChange={e => setConfirmText(e.target.value)}
              placeholder="RESTORE"
            />

            {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-950/20 px-3 py-2 rounded-xl mb-3">{error}</p>}

            <div className="flex gap-3">
              <button className="btn-ghost flex-1" onClick={onClose} disabled={uploading}>Annuleren</button>
              <button
                className="flex-1 px-4 py-2.5 rounded-xl font-semibold text-sm bg-red-600 hover:bg-red-700 text-white transition disabled:opacity-40"
                onClick={handleRestore}
                disabled={!file || confirmText !== 'RESTORE' || uploading}
              >
                {uploading ? 'Herstellen…' : 'Herstel backup'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

// ── Upload modal ────────────────────────────────────────────────────
const STATUS = { WAITING: 'waiting', UPLOADING: 'uploading', DONE: 'done', ERROR: 'error' }

function UploadModal({ onClose, onUploaded }) {
  const [entries, setEntries]           = useState([])
  const [sharedSeries, setSharedSeries] = useState('')
  const [dragOver, setDragOver]         = useState(false)
  const [uploading, setUploading]       = useState(false)

  const addFiles = (files) => {
    const pdfs = Array.from(files).filter(f => f.name.toLowerCase().endsWith('.pdf'))
    if (!pdfs.length) return
    setEntries(prev => {
      const existing = new Set(prev.map(e => e.file.name))
      return [
        ...prev,
        ...pdfs
          .filter(f => !existing.has(f.name))
          .map(f => ({
            file: f, title: f.name.replace(/\.pdf$/i, ''),
            series: sharedSeries, volume: '',
            status: STATUS.WAITING, pct: 0, error: '',
          })),
      ]
    })
  }

  const removeEntry = (idx) => setEntries(prev => prev.filter((_, i) => i !== idx))
  const updateEntry = (idx, field, value) =>
    setEntries(prev => prev.map((e, i) => i === idx ? { ...e, [field]: value } : e))
  const applySharedSeries = (val) => {
    setSharedSeries(val)
    setEntries(prev => prev.map(e => ({ ...e, series: val })))
  }

  const handleUploadAll = async () => {
    if (!entries.length) return
    setUploading(true)
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i]
      if (entry.status === STATUS.DONE) continue
      setEntries(prev => prev.map((e, idx) =>
        idx === i ? { ...e, status: STATUS.UPLOADING, pct: 0 } : e
      ))
      const form = new FormData()
      form.append('file', entry.file)
      form.append('title', entry.title.trim() || entry.file.name)
      form.append('series', entry.series.trim())
      form.append('volume', entry.volume.toString().trim())
      try {
        await axios.post('/api/books/upload', form, {
          onUploadProgress: e => {
            const pct = Math.round((e.loaded / e.total) * 100)
            setEntries(prev => prev.map((en, idx) => idx === i ? { ...en, pct } : en))
          },
        })
        setEntries(prev => prev.map((e, idx) =>
          idx === i ? { ...e, status: STATUS.DONE, pct: 100 } : e
        ))
      } catch (err) {
        const msg = err.response?.data?.detail || 'Upload mislukt'
        setEntries(prev => prev.map((e, idx) =>
          idx === i ? { ...e, status: STATUS.ERROR, error: msg } : e
        ))
      }
    }
    setUploading(false)
    onUploaded()
  }

  const allDone      = entries.length > 0 && entries.every(e => e.status === STATUS.DONE)
  const hasErrors    = entries.some(e => e.status === STATUS.ERROR)
  const pendingCount = entries.filter(e => e.status !== STATUS.DONE).length

  const statusIcon = (s) => {
    if (s === STATUS.DONE)      return <span className="text-emerald-500 text-lg">✓</span>
    if (s === STATUS.ERROR)     return <span className="text-red-400 text-lg">✕</span>
    if (s === STATUS.UPLOADING) return <span className="text-ink-400 text-sm animate-pulse">↑</span>
    return <span className="text-dark-border text-lg">○</span>
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="card w-full max-w-2xl shadow-2xl animate-slide-up flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-6 pb-4 flex-shrink-0">
          <div>
            <h2 className="font-display text-2xl font-medium text-slate-900 dark:text-white">Boeken uploaden</h2>
            {entries.length > 0 && (
              <p className="text-sm text-dark-muted mt-0.5">
                {entries.length} bestand{entries.length !== 1 ? 'en' : ''} geselecteerd
              </p>
            )}
          </div>
          <button onClick={onClose} disabled={uploading}
            className="w-8 h-8 rounded-lg hover:bg-dark-surface flex items-center justify-center text-dark-muted transition disabled:opacity-40">
            ✕
          </button>
        </div>

        <div className="px-6 flex-shrink-0">
          <div
            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
              dragOver
                ? 'border-ink-500 bg-ink-500/5'
                : 'border-dark-border hover:border-ink-600'
            }`}
            onDragOver={e => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={e => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files) }}
            onClick={() => document.getElementById('multi-pdf-input').click()}
          >
            <input id="multi-pdf-input" type="file" accept=".pdf" multiple className="hidden"
              onChange={e => addFiles(e.target.files)} />
            <div className="text-3xl mb-1 opacity-30">📄</div>
            <p className="text-sm text-dark-muted">
              Sleep meerdere PDFs hier of{' '}
              <span className="text-ink-500 font-medium">klik om te bladeren</span>
            </p>
          </div>
        </div>

        {entries.length > 0 && (
          <>
            <div className="px-6 pt-4 flex-shrink-0">
              <label className="block text-xs font-semibold uppercase tracking-widest text-dark-muted mb-1.5">
                Series (wordt op alle boeken toegepast)
              </label>
              <input className="input" placeholder="bv. Mushoku Tensei"
                value={sharedSeries} onChange={e => applySharedSeries(e.target.value)} />
            </div>
            <div className="flex-1 overflow-y-auto px-6 pt-4 pb-2 space-y-2 min-h-0">
              {entries.map((entry, idx) => (
                <div key={entry.file.name}
                  className={`rounded-xl border p-3 transition-all ${
                    entry.status === STATUS.DONE
                      ? 'border-emerald-700/40 bg-emerald-950/20'
                      : entry.status === STATUS.ERROR
                      ? 'border-red-700/40 bg-red-950/20'
                      : 'border-dark-border bg-dark-surface/50'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-6 flex items-center justify-center pt-2">
                      {statusIcon(entry.status)}
                    </div>
                    <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input className="input col-span-1 sm:col-span-2 py-2 text-xs" placeholder="Titel"
                        value={entry.title} onChange={e => updateEntry(idx, 'title', e.target.value)}
                        disabled={entry.status === STATUS.UPLOADING || entry.status === STATUS.DONE} />
                      <input className="input py-2 text-xs" type="number" placeholder="Volume nr."
                        value={entry.volume} onChange={e => updateEntry(idx, 'volume', e.target.value)}
                        disabled={entry.status === STATUS.UPLOADING || entry.status === STATUS.DONE} />
                    </div>
                    {entry.status !== STATUS.UPLOADING && entry.status !== STATUS.DONE && (
                      <button onClick={() => removeEntry(idx)}
                        className="flex-shrink-0 w-6 h-6 flex items-center justify-center text-dark-muted hover:text-red-400 transition mt-2">
                        ✕
                      </button>
                    )}
                  </div>
                  {entry.status === STATUS.UPLOADING && (
                    <div className="mt-2 ml-9">
                      <div className="h-1 bg-dark-border rounded-full overflow-hidden">
                        <div className="h-full bg-ink-500 transition-all duration-200"
                          style={{ width: `${entry.pct}%` }} />
                      </div>
                    </div>
                  )}
                  {entry.status === STATUS.ERROR && (
                    <p className="text-xs text-red-400 mt-1.5 ml-9">{entry.error}</p>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        <div className="p-6 pt-4 flex-shrink-0 border-t border-dark-border">
          {allDone ? (
            <button onClick={onClose} className="btn-primary w-full">✓ Klaar — venster sluiten</button>
          ) : (
            <div className="flex gap-3">
              <button className="btn-ghost flex-1" onClick={onClose} disabled={uploading}>Annuleren</button>
              <button className="btn-primary flex-1" onClick={handleUploadAll}
                disabled={!entries.length || uploading}>
                {uploading
                  ? `Uploaden… (${entries.filter(e => e.status === STATUS.DONE).length}/${entries.length})`
                  : hasErrors ? `Opnieuw proberen (${pendingCount})`
                  : `${entries.length} boek${entries.length !== 1 ? 'en' : ''} uploaden`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Series folder card ──────────────────────────────────────────────
function SeriesFolderCard({ series, books, onClick }) {
  const sorted  = [...books].sort((a, b) => (a.volume ?? 0) - (b.volume ?? 0))
  const repBook = [...books].filter(b => b.last_read)
    .sort((a, b) => new Date(b.last_read) - new Date(a.last_read))[0] || sorted[0]

  const totalPages   = books.reduce((s, b) => s + (b.total_pages || 0), 0)
  const currentPages = books.reduce((s, b) => s + Math.min(b.current_page || 0, b.total_pages || 0), 0)
  const pct = totalPages > 0 ? Math.round((currentPages / totalPages) * 100) : 0
  const finishedCount = books.filter(b => b.finished).length

  return (
    <div className="series-glow-card cursor-pointer animate-fade-in" onClick={() => onClick(series)}>
      <div className="relative">
        {books.length > 2 && (
          <div className="absolute inset-0 translate-x-2.5 translate-y-2 rotate-2 rounded-xl"
            style={{ background: '#2a2440' }} />
        )}
        {books.length > 1 && (
          <div className="absolute inset-0 translate-x-1.5 translate-y-1 rotate-1 rounded-xl"
            style={{ background: '#231f32' }} />
        )}

        <div className="series-glow-inner relative rounded-xl overflow-hidden"
          style={{ aspectRatio: '2/3' }}>
          <BookCover book={repBook} />

          <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity duration-200 bg-black/50">
            <span className="bg-black/70 rounded-lg px-3 py-1.5 text-white text-xs font-semibold">Openen</span>
          </div>

          <div className="absolute top-2 left-2 text-[11px] font-bold px-2 py-1 rounded-lg"
            style={{ background: 'rgba(13,11,23,0.75)', backdropFilter: 'blur(4px)', color: '#ede9ff' }}>
            {books.length} {books.length === 1 ? 'vol.' : 'vols.'}
          </div>

          {finishedCount > 0 && finishedCount === books.length && (
            <div className="absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-md"
              style={{ background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.3)', color: '#34d399' }}>
              ✓ Klaar
            </div>
          )}
        </div>
      </div>

      <div className="mt-2.5 px-0.5">
        <p className="font-display font-medium text-slate-800 dark:text-slate-100 truncate text-[15px]">
          {series}
        </p>
        {totalPages > 0 ? (
          <div className="flex items-center gap-2 mt-1">
            <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: '#2a2440' }}>
              <div className="h-full rounded-full transition-all"
                style={{ width: `${pct}%`, background: 'linear-gradient(to right, #e8a045, #f5c27a)' }} />
            </div>
            <span className="text-[11px]" style={{ color: '#7a7499' }}>{pct}%</span>
          </div>
        ) : (
          <p className="text-[11px] mt-1" style={{ color: '#7a7499' }}>
            {finishedCount > 0 ? `${finishedCount}/${books.length} uitgelezen` : 'Nog niet begonnen'}
          </p>
        )}
      </div>
    </div>
  )
}

// ── Library hoofdpagina ─────────────────────────────────────────────
export default function Library() {
  const [books, setBooks]               = useState([])
  const [loading, setLoading]           = useState(true)
  const [search, setSearch]             = useState('')
  const [showUpload, setShowUpload]     = useState(false)
  const [showAdmin, setShowAdmin]       = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showRestore, setShowRestore]   = useState(false)
  const [menuOpen, setMenuOpen]         = useState(false)
  const [editBook, setEditBook]         = useState(null)

  const canvasRef = useRef()
  const { user, logout } = useAuth()
  const { dark, toggle } = useTheme()
  const navigate = useNavigate()

  // Ambient particle animatie
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animId
    let particles = []

    const resize = () => {
      canvas.width  = window.innerWidth
      canvas.height = window.innerHeight
    }
    const makeParticle = () => ({
      x:  Math.random() * canvas.width,
      y:  Math.random() * canvas.height,
      r:  Math.random() * 1.2 + 0.4,
      vx: (Math.random() - 0.5) * 0.14,
      vy: -(Math.random() * 0.2 + 0.05),
      o:  Math.random() * 0.18 + 0.04,
    })

    resize()
    particles = Array.from({ length: 55 }, makeParticle)

    const step = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      for (const p of particles) {
        p.x += p.vx; p.y += p.vy
        if (p.y < -4)              { p.y = canvas.height + 4; p.x = Math.random() * canvas.width }
        if (p.x < -4)              p.x = canvas.width + 4
        if (p.x > canvas.width + 4) p.x = -4
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(232,160,69,${p.o})`
        ctx.fill()
      }
      animId = requestAnimationFrame(step)
    }

    step()
    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
    }
  }, [])

  const fetchBooks = async () => {
    try { const r = await axios.get('/api/books'); setBooks(r.data) }
    finally { setLoading(false) }
  }
  useEffect(() => { fetchBooks() }, [])

  // Backup downloaden
  const handleBackupDownload = async () => {
    try {
      const r = await axios.get('/api/backup/export', { responseType: 'blob' })
      const url = URL.createObjectURL(r.data)
      const a = document.createElement('a')
      const disposition = r.headers['content-disposition'] || ''
      const match = disposition.match(/filename="?([^"]+)"?/)
      a.href = url
      a.download = match ? match[1] : 'bookshelf_backup.zip'
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      alert('Backup downloaden mislukt')
    }
    setMenuOpen(false)
  }

  // Groepeer per series
  const grouped = books.reduce((acc, b) => {
    const k = b.series?.trim() || 'Overige'
    if (!acc[k]) acc[k] = []
    acc[k].push(b)
    return acc
  }, {})
  const seriesNames = Object.keys(grouped).sort((a, b) => {
    if (a === 'Overige') return 1
    if (b === 'Overige') return -1
    return a.localeCompare(b)
  })

  const q = search.trim().toLowerCase()
  const searchResults = q
    ? books.filter(b => b.title.toLowerCase().includes(q) || (b.series || '').toLowerCase().includes(q))
    : []

  const lastRead = [...books]
    .filter(b => b.last_read)
    .sort((a, b) => new Date(b.last_read) - new Date(a.last_read))[0]

  // Snelle stats uit boeken
  const totalBooks  = books.length
  const finished    = books.filter(b => b.finished).length
  const reading     = books.filter(b => (b.current_page || 0) > 1 && !b.finished).length

  const heroPct = lastRead?.total_pages > 0
    ? Math.round(((lastRead.current_page || 1) / lastRead.total_pages) * 100)
    : 0

  return (
    <div className="min-h-screen relative">
      {/* Ambient particles — fixed achtergrond */}
      <canvas
        ref={canvasRef}
        className="fixed inset-0 pointer-events-none z-0"
        style={{ opacity: dark ? 0.35 : 0.12 }}
      />

      {/* ── Navbar ── */}
      <nav className="sticky top-0 z-40 glass border-b border-parchment-200 dark:border-dark-border">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
          {/* Logo */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-xl">📚</span>
            <span className="font-display font-medium text-xl text-slate-900 dark:text-white hidden sm:block tracking-tight">
              Bookshelf
            </span>
          </div>

          {/* Zoekbalk */}
          <div className="flex-1 max-w-md mx-auto">
            <input
              className="input py-2"
              placeholder="Zoek series of titel…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          {/* Rechts */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button onClick={toggle}
              className="p-2 rounded-xl hover:bg-parchment-100 dark:hover:bg-dark-surface transition text-lg"
              title="Thema wisselen">
              {dark ? '☀️' : '🌙'}
            </button>
            <button onClick={() => navigate('/stats')}
              className="p-2 rounded-xl hover:bg-parchment-100 dark:hover:bg-dark-surface transition text-lg"
              title="Statistieken">
              📊
            </button>
            {user?.is_admin && (
              <button onClick={() => setShowUpload(true)}
                className="btn-primary hidden sm:flex items-center gap-1.5 ml-1">
                <span>+</span> Upload
              </button>
            )}

            {/* Avatar menu */}
            <div className="relative ml-1">
              <button
                onClick={() => setMenuOpen(v => !v)}
                className="w-9 h-9 rounded-xl font-bold text-sm flex items-center justify-center transition"
                style={{
                  background: 'rgba(232,160,69,0.12)',
                  border: '1px solid rgba(232,160,69,0.35)',
                  color: '#e8a045',
                }}
              >
                {user?.username?.[0]?.toUpperCase()}
              </button>

              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-11 z-50 card shadow-2xl min-w-[200px] py-1 animate-slide-up">
                    <div className="px-4 py-2.5 border-b border-dark-border">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white">{user?.username}</p>
                      {user?.is_admin && (
                        <p className="text-xs mt-0.5" style={{ color: '#e8a045' }}>Administrator</p>
                      )}
                    </div>
                    {user?.is_admin && (
                      <>
                        <button
                          className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-dark-surface transition"
                          onClick={() => { setShowAdmin(true); setMenuOpen(false) }}>
                          👥 Gebruikers beheren
                        </button>
                        <button
                          className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-dark-surface transition"
                          onClick={handleBackupDownload}>
                          💾 Backup downloaden
                        </button>
                        <button
                          className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-dark-surface transition"
                          onClick={() => { setShowRestore(true); setMenuOpen(false) }}>
                          ♻️ Backup herstellen
                        </button>
                        <button
                          className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-dark-surface transition sm:hidden"
                          onClick={() => { setShowUpload(true); setMenuOpen(false) }}>
                          📤 Boeken uploaden
                        </button>
                      </>
                    )}
                    <button
                      className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-dark-surface transition"
                      onClick={() => { setShowPassword(true); setMenuOpen(false) }}>
                      🔑 Wachtwoord wijzigen
                    </button>
                    <button
                      className="w-full text-left px-4 py-2.5 text-sm text-red-400 hover:bg-red-950/20 transition"
                      onClick={logout}>
                      Uitloggen
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* ── Inhoud ── */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 py-8">

        {/* ── Hero: Doorgaan met lezen ── */}
        {lastRead && !q && (
          <div
            className="relative overflow-hidden rounded-2xl mb-8 animate-fade-in"
            style={{
              background: '#1c1829',
              border: '1px solid #2a2440',
            }}
          >
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: 'radial-gradient(ellipse 55% 80% at 18% 50%, rgba(232,160,69,0.13) 0%, transparent 65%)',
              }}
            />

            <div className="relative flex items-center gap-6 sm:gap-10 p-6 sm:p-8">
              <div className="relative flex-shrink-0">
                <div
                  style={{
                    position: 'absolute',
                    width: '170px', height: '210px',
                    top: '50%', left: '50%',
                    transform: 'translate(-50%, -50%)',
                    background: 'radial-gradient(ellipse at 50% 55%, rgba(232,160,69,0.28) 0%, rgba(232,160,69,0.06) 50%, transparent 70%)',
                    borderRadius: '50%',
                    animation: 'lampPulse 4s ease-in-out infinite',
                    pointerEvents: 'none',
                  }}
                />
                <div
                  className="relative z-10 rounded-xl overflow-hidden shadow-2xl"
                  style={{ width: '96px', height: '144px' }}
                >
                  <BookCover book={lastRead} />
                </div>
              </div>

              <div className="flex-1 min-w-0">
                <div
                  className="flex items-center gap-2 mb-2"
                  style={{ color: '#e8a045', fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}
                >
                  <span style={{ width: '20px', height: '1px', background: '#e8a045', display: 'inline-block' }} />
                  Doorgaan met lezen
                </div>

                <h2
                  className="font-display truncate"
                  style={{ fontSize: '1.75rem', fontWeight: 500, color: '#ede9ff', lineHeight: 1.15, marginBottom: '0.2rem' }}
                >
                  {lastRead.series || lastRead.title}
                </h2>
                <p style={{ fontSize: '0.875rem', color: '#7a7499', marginBottom: '1.25rem' }} className="truncate">
                  {lastRead.title}
                </p>

                {lastRead.total_pages > 0 && (
                  <div style={{ marginBottom: '1.25rem' }}>
                    <div className="flex justify-between" style={{ fontSize: '0.75rem', marginBottom: '0.45rem' }}>
                      <span style={{ color: '#7a7499' }}>
                        Pagina {lastRead.current_page || 1} van {lastRead.total_pages}
                      </span>
                      <span style={{ color: '#f5c27a', fontWeight: 600 }}>{heroPct}%</span>
                    </div>
                    <div style={{ height: '3px', background: '#2a2440', borderRadius: '99px', overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${heroPct}%`,
                          background: 'linear-gradient(to right, #e8a045, #f5c27a)',
                          borderRadius: '99px',
                          animation: 'heroBarGrow 0.8s ease-out',
                        }}
                      />
                    </div>
                  </div>
                )}

                <button
                  onClick={() => navigate(`/read/${lastRead.id}`)}
                  className="inline-flex items-center gap-2 font-semibold rounded-xl transition-all"
                  style={{
                    background: '#e8a045', color: '#0d0b17',
                    padding: '0.55rem 1.3rem', fontSize: '0.875rem',
                    border: 'none', cursor: 'pointer',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = '#f5c27a'; e.currentTarget.style.transform = 'translateY(-1px)' }}
                  onMouseLeave={e => { e.currentTarget.style.background = '#e8a045'; e.currentTarget.style.transform = 'none' }}
                >
                  Ga verder
                  <span style={{ transition: 'transform 0.2s' }}>→</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Stats strip ── */}
        {!q && totalBooks > 0 && (
          <div className="flex flex-wrap gap-3 mb-8 animate-fade-in">
            {[
              { val: totalBooks,  lbl: 'volumes totaal' },
              { val: reading,     lbl: 'bezig met lezen' },
              { val: finished,    lbl: 'uitgelezen' },
              { val: seriesNames.length, lbl: seriesNames.length === 1 ? 'reeks' : 'reeksen' },
            ].map(({ val, lbl }) => (
              <div
                key={lbl}
                className="flex items-center gap-2.5 rounded-xl px-4 py-2.5"
                style={{ background: '#1c1829', border: '1px solid #2a2440' }}
              >
                <span style={{ fontSize: '1rem', fontWeight: 600, color: '#ede9ff' }}>{val}</span>
                <span style={{ fontSize: '0.7rem', color: '#7a7499', letterSpacing: '0.04em' }}>{lbl}</span>
              </div>
            ))}
          </div>
        )}

        {/* ── Bibliotheek inhoud ── */}
        {loading ? (
          <div className="text-center py-24" style={{ color: '#7a7499' }}>
            <div className="text-4xl mb-3 animate-pulse">📚</div>
            <p>Bibliotheek laden…</p>
          </div>

        ) : books.length === 0 ? (
          <div className="text-center py-24">
            <div className="text-5xl mb-4">📖</div>
            <p className="text-xl font-semibold text-slate-700 dark:text-slate-300">Bibliotheek is leeg</p>
            {user?.is_admin && (
              <button className="btn-primary mt-5" onClick={() => setShowUpload(true)}>
                Upload je eerste boek
              </button>
            )}
          </div>

        ) : q ? (
          searchResults.length === 0 ? (
            <div className="text-center py-24">
              <div className="text-5xl mb-4">🔍</div>
              <p className="text-xl font-semibold text-slate-700 dark:text-slate-300">
                Geen resultaten voor &ldquo;{search}&rdquo;
              </p>
            </div>
          ) : (
            <section className="animate-fade-in">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-0.5 h-5 rounded-full" style={{ background: '#e8a045' }} />
                <h2 className="font-display font-medium text-xl text-slate-900 dark:text-white">
                  Zoekresultaten
                </h2>
                <span style={{ fontSize: '0.8rem', color: '#7a7499' }}>{searchResults.length} gevonden</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-4">
                {searchResults.map(book => (
                  <BookCard
                    key={book.id} book={book}
                    isAdmin={user?.is_admin} refreshKey={book.cover_page}
                    onClick={id => navigate(`/read/${id}`)}
                    onEdit={setEditBook}
                  />
                ))}
              </div>
            </section>
          )

        ) : (
          <section className="animate-fade-in">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-0.5 h-5 rounded-full" style={{ background: '#e8a045' }} />
              <h2 className="font-display font-medium text-xl text-slate-900 dark:text-white">
                Jouw reeksen
              </h2>
              <span style={{ fontSize: '0.8rem', color: '#7a7499' }}>
                {seriesNames.length} {seriesNames.length === 1 ? 'reeks' : 'reeksen'}
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-4">
              {seriesNames.map(series => (
                <SeriesFolderCard
                  key={series}
                  series={series}
                  books={grouped[series]}
                  onClick={series => navigate(`/series/${encodeURIComponent(series)}`)}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Modals */}
      {showUpload   && <UploadModal onClose={() => setShowUpload(false)} onUploaded={fetchBooks} />}
      {showAdmin    && <AdminPanel  onClose={() => setShowAdmin(false)} />}
      {showPassword && <ChangePasswordModal onClose={() => setShowPassword(false)} />}
      {showRestore  && <RestoreBackupModal onClose={() => setShowRestore(false)} />}
      {editBook     && <EditModal book={editBook} onClose={() => setEditBook(null)} onSaved={fetchBooks} />}
    </div>
  )
}