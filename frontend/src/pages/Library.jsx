import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'
import AdminPanel from '../components/AdminPanel'
import { BookCover } from '../components/Cover'
import { BookCard, EditModal } from '../components/BookCard'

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
              <button className="btn-primary flex-1" onClick={handleSave} disabled={!current || !next || !confirm || loading}>
                {loading ? 'Opslaan…' : 'Opslaan'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

const STATUS = { WAITING: 'waiting', UPLOADING: 'uploading', DONE: 'done', ERROR: 'error' }

function UploadModal({ onClose, onUploaded }) {
  const [entries, setEntries]         = useState([])
  const [sharedSeries, setSharedSeries] = useState('')
  const [dragOver, setDragOver]       = useState(false)
  const [uploading, setUploading]     = useState(false)

  const addFiles = (files) => {
    const pdfs = Array.from(files).filter(f => f.name.toLowerCase().endsWith('.pdf'))
    if (!pdfs.length) return
    setEntries(prev => {
      const existing = new Set(prev.map(e => e.file.name))
      const newEntries = pdfs
        .filter(f => !existing.has(f.name))
        .map(f => ({
          file: f,
          title: f.name.replace(/\.pdf$/i, ''),
          series: sharedSeries,
          volume: '',
          status: STATUS.WAITING,
          pct: 0,
          error: '',
        }))
      return [...prev, ...newEntries]
    })
  }

  const removeEntry = (idx) =>
    setEntries(prev => prev.filter((_, i) => i !== idx))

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

  const statusIcon = (status) => {
    if (status === STATUS.DONE)      return <span className="text-emerald-500 text-lg">✓</span>
    if (status === STATUS.ERROR)     return <span className="text-red-400 text-lg">✕</span>
    if (status === STATUS.UPLOADING) return <span className="text-ink-400 text-sm animate-pulse">↑</span>
    return <span className="text-slate-300 dark:text-dark-border text-lg">○</span>
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="card w-full max-w-2xl shadow-2xl animate-slide-up flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-6 pb-4 flex-shrink-0">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Boeken uploaden</h2>
            {entries.length > 0 && (
              <p className="text-sm text-slate-500 dark:text-dark-muted mt-0.5">
                {entries.length} bestand{entries.length !== 1 ? 'en' : ''} geselecteerd
              </p>
            )}
          </div>
          <button onClick={onClose} disabled={uploading}
            className="w-8 h-8 rounded-lg hover:bg-parchment-100 dark:hover:bg-dark-surface flex items-center justify-center text-slate-500 transition disabled:opacity-40">
            ✕
          </button>
        </div>

        <div className="px-6 flex-shrink-0">
          <div
            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
              dragOver
                ? 'border-ink-500 bg-ink-50 dark:bg-ink-900/20'
                : 'border-parchment-300 dark:border-dark-border hover:border-ink-400'
            }`}
            onDragOver={e => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={e => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files) }}
            onClick={() => document.getElementById('multi-pdf-input').click()}
          >
            <input id="multi-pdf-input" type="file" accept=".pdf" multiple className="hidden"
              onChange={e => addFiles(e.target.files)} />
            <div className="text-3xl mb-1 opacity-40">📄</div>
            <p className="text-sm text-slate-500 dark:text-dark-muted">
              Sleep meerdere PDFs hier of <span className="text-ink-600 dark:text-ink-400 font-medium">klik om te bladeren</span>
            </p>
          </div>
        </div>

        {entries.length > 0 && (
          <>
            <div className="px-6 pt-4 flex-shrink-0">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-dark-muted mb-1.5">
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
                      ? 'border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/50 dark:bg-emerald-950/20'
                      : entry.status === STATUS.ERROR
                      ? 'border-red-200 dark:border-red-800/50 bg-red-50/50 dark:bg-red-950/20'
                      : 'border-parchment-200 dark:border-dark-border bg-parchment-50/50 dark:bg-dark-surface/50'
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
                        className="flex-shrink-0 w-6 h-6 flex items-center justify-center text-slate-300 hover:text-red-400 dark:text-dark-muted dark:hover:text-red-400 transition mt-2">
                        ✕
                      </button>
                    )}
                  </div>
                  {entry.status === STATUS.UPLOADING && (
                    <div className="mt-2 ml-9">
                      <div className="h-1 bg-parchment-200 dark:bg-dark-border rounded-full overflow-hidden">
                        <div className="h-full bg-ink-500 transition-all duration-200" style={{ width: `${entry.pct}%` }} />
                      </div>
                    </div>
                  )}
                  {entry.status === STATUS.ERROR && (
                    <p className="text-xs text-red-500 dark:text-red-400 mt-1.5 ml-9">{entry.error}</p>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        <div className="p-6 pt-4 flex-shrink-0 border-t border-parchment-100 dark:border-dark-border">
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

function SeriesFolderCard({ series, books, onClick }) {
  const sorted = [...books].sort((a, b) => (a.volume ?? 0) - (b.volume ?? 0))
  const repBook = [...books].filter(b => b.last_read)
    .sort((a, b) => new Date(b.last_read) - new Date(a.last_read))[0] || sorted[0]

  const totalPagesAll   = books.reduce((s, b) => s + (b.total_pages || 0), 0)
  const currentPagesAll = books.reduce((s, b) => s + Math.min(b.current_page || 0, b.total_pages || 0), 0)
  const pct = totalPagesAll > 0 ? Math.round((currentPagesAll / totalPagesAll) * 100) : 0
  const finishedCount = books.filter(b => b.total_pages > 0 && (b.current_page || 0) >= b.total_pages).length

  return (
    <div className="group cursor-pointer animate-fade-in" onClick={() => onClick(series)}>
      <div className="relative">
        {books.length > 1 && (
          <>
            <div className="absolute inset-0 translate-x-2 translate-y-2 rotate-2 rounded-xl bg-slate-300/70 dark:bg-dark-border/70" />
            <div className="absolute inset-0 translate-x-1 translate-y-1 rotate-1 rounded-xl bg-slate-300/90 dark:bg-dark-border/90" />
          </>
        )}
        <div className="relative transition-all duration-200 group-hover:-translate-y-1.5 group-hover:shadow-2xl">
          <BookCover book={repBook} />
          <div className="absolute inset-0 rounded-xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200 bg-black/10">
            <span className="bg-black/70 rounded-lg px-3 py-1.5 text-white text-xs font-semibold">Openen</span>
          </div>
          <div className="absolute top-2 left-2 bg-black/60 backdrop-blur-sm text-white text-[11px] font-bold px-2 py-1 rounded-lg">
            {books.length} {books.length === 1 ? 'boek' : 'boeken'}
          </div>
        </div>
      </div>
      <div className="mt-2 px-0.5">
        <p className="font-display font-bold text-slate-800 dark:text-slate-100 truncate">{series}</p>
        {totalPagesAll > 0 ? (
          <div className="flex items-center gap-2 mt-1">
            <div className="flex-1 h-1 bg-slate-200 dark:bg-dark-border rounded-full overflow-hidden">
              <div className="h-full bg-ink-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-[11px] text-slate-400 dark:text-dark-muted">{pct}%</span>
          </div>
        ) : (
          <p className="text-[11px] text-slate-400 dark:text-dark-muted mt-1">
            {finishedCount > 0 ? `${finishedCount}/${books.length} uitgelezen` : 'Nog niet begonnen'}
          </p>
        )}
      </div>
    </div>
  )
}

export default function Library() {
  const [books, setBooks]           = useState([])
  const [loading, setLoading]       = useState(true)
  const [search, setSearch]         = useState('')
  const [showUpload, setShowUpload] = useState(false)
  const [showAdmin, setShowAdmin]   = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [menuOpen, setMenuOpen]     = useState(false)
  const [editBook, setEditBook]     = useState(null)
  const { user, logout } = useAuth()
  const { dark, toggle } = useTheme()
  const navigate = useNavigate()

  const fetchBooks = async () => {
    try { const r = await axios.get('/api/books'); setBooks(r.data) }
    finally { setLoading(false) }
  }
  useEffect(() => { fetchBooks() }, [])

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

  const lastRead = [...books].filter(b => b.last_read)
    .sort((a, b) => new Date(b.last_read) - new Date(a.last_read))[0]

  const goToSeries = (series) => navigate(`/series/${encodeURIComponent(series)}`)

  return (
    <div className="min-h-screen">
      <nav className="sticky top-0 z-40 glass border-b border-parchment-200 dark:border-dark-border">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-2xl">📚</span>
            <span className="font-display font-bold text-xl text-slate-900 dark:text-white hidden sm:block">Bookshelf</span>
          </div>
          <div className="flex-1 max-w-md mx-auto">
            <input className="input py-2" placeholder="Zoek series of titel…"
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button onClick={toggle}
              className="p-2 rounded-xl hover:bg-parchment-100 dark:hover:bg-dark-surface transition text-lg">
              {dark ? '☀️' : '🌙'}
            </button>
            <button onClick={() => navigate('/stats')}
              className="p-2 rounded-xl hover:bg-parchment-100 dark:hover:bg-dark-surface transition text-lg" title="Statistieken">
              📊
            </button>
            {user?.is_admin && (
              <button onClick={() => setShowUpload(true)} className="btn-primary hidden sm:flex items-center gap-1.5">
                <span>+</span> Upload
              </button>
            )}
            <div className="relative">
              <button onClick={() => setMenuOpen(v => !v)}
                className="w-9 h-9 rounded-xl bg-ink-100 dark:bg-ink-900/40 text-ink-700 dark:text-ink-300 font-bold text-sm flex items-center justify-center hover:bg-ink-200 dark:hover:bg-ink-800/60 transition">
                {user?.username?.[0]?.toUpperCase()}
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-11 z-50 card shadow-xl min-w-[190px] py-1 animate-slide-up">
                    <div className="px-4 py-2.5 border-b border-parchment-100 dark:border-dark-border">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white">{user?.username}</p>
                      {user?.is_admin && <p className="text-xs text-ink-600 dark:text-ink-400 mt-0.5">Administrator</p>}
                    </div>
                    {user?.is_admin && (
                      <>
                        <button className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-parchment-50 dark:hover:bg-dark-surface transition"
                          onClick={() => { setShowAdmin(true); setMenuOpen(false) }}>
                          👥 Gebruikers beheren
                        </button>
                        <button className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-parchment-50 dark:hover:bg-dark-surface transition sm:hidden"
                          onClick={() => { setShowUpload(true); setMenuOpen(false) }}>
                          📤 Boeken uploaden
                        </button>
                      </>
                    )}
                    <button className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-parchment-50 dark:hover:bg-dark-surface transition"
                      onClick={() => { setShowPassword(true); setMenuOpen(false) }}>
                      🔑 Wachtwoord wijzigen
                    </button>
                    <button className="w-full text-left px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 transition"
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

      <main className="max-w-7xl mx-auto px-4 py-8">
        {lastRead && !search && (
          <div className="card p-4 mb-8 flex items-center gap-4 cursor-pointer hover:shadow-md transition group animate-fade-in"
            onClick={() => navigate(`/read/${lastRead.id}`)}>
            <div className="w-12 h-16 flex-shrink-0 rounded-lg overflow-hidden shadow">
              <BookCover book={lastRead} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-600 dark:text-ink-400 mb-0.5">Doorgaan met lezen</p>
              <p className="font-semibold text-slate-900 dark:text-white truncate">{lastRead.title}</p>
              <p className="text-xs text-slate-500 dark:text-dark-muted mt-0.5">
                Pagina {lastRead.current_page || 1}{lastRead.total_pages > 0 ? ` van ${lastRead.total_pages}` : ''}
              </p>
            </div>
            <span className="text-xl text-slate-400 group-hover:translate-x-1 transition-transform">→</span>
          </div>
        )}

        {loading ? (
          <div className="text-center py-24 text-slate-400">
            <div className="text-4xl mb-3 animate-pulse">📚</div>
            <p>Bibliotheek laden…</p>
          </div>
        ) : books.length === 0 ? (
          <div className="text-center py-24">
            <div className="text-5xl mb-4">📖</div>
            <p className="text-xl font-semibold text-slate-700 dark:text-slate-300">Bibliotheek is leeg</p>
            {user?.is_admin && (
              <button className="btn-primary mt-4" onClick={() => setShowUpload(true)}>Upload je eerste boek</button>
            )}
          </div>
        ) : q ? (
          searchResults.length === 0 ? (
            <div className="text-center py-24">
              <div className="text-5xl mb-4">🔍</div>
              <p className="text-xl font-semibold text-slate-700 dark:text-slate-300">Geen resultaten voor "{search}"</p>
            </div>
          ) : (
            <section className="animate-fade-in">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-1 h-6 bg-ink-600 rounded-full" />
                <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">Zoekresultaten</h2>
                <span className="text-sm text-slate-400 dark:text-dark-muted">{searchResults.length} gevonden</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-4">
                {searchResults.map(book => (
                  <BookCard
                    key={book.id}
                    book={book}
                    isAdmin={user?.is_admin}
                    refreshKey={book.cover_page}
                    onClick={id => navigate(`/read/${id}`)}
                    onEdit={setEditBook}
                  />
                ))}
              </div>
            </section>
          )
        ) : (
          <section className="animate-fade-in">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-1 h-6 bg-ink-600 rounded-full" />
              <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">Jouw series</h2>
              <span className="text-sm text-slate-400 dark:text-dark-muted">
                {seriesNames.length} {seriesNames.length === 1 ? 'reeks' : 'reeksen'}
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-4">
              {seriesNames.map(series => (
                <SeriesFolderCard
                  key={series}
                  series={series}
                  books={grouped[series]}
                  onClick={goToSeries}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      {showUpload   && <UploadModal onClose={() => setShowUpload(false)} onUploaded={fetchBooks} />}
      {showAdmin    && <AdminPanel onClose={() => setShowAdmin(false)} />}
      {showPassword && <ChangePasswordModal onClose={() => setShowPassword(false)} />}
      {editBook     && <EditModal book={editBook} onClose={() => setEditBook(null)} onSaved={fetchBooks} />}
    </div>
  )
}