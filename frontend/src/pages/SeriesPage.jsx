import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'
import { BookCard, EditModal } from '../components/BookCard'

const SORT_OPTIONS = [
  { value: 'volume',   label: 'Volume' },
  { value: 'progress', label: 'Voortgang %' },
  { value: 'title',    label: 'Titel' },
  { value: 'added',    label: 'Datum toegevoegd' },
]

const FILTER_OPTIONS = [
  { value: 'all',       label: 'Alles' },
  { value: 'unstarted', label: 'Niet gestart' },
  { value: 'reading',   label: 'Bezig' },
  { value: 'finished',  label: 'Uitgelezen' },
]

export default function SeriesPage() {
  const { seriesName } = useParams()
  const decoded  = decodeURIComponent(seriesName)
  const navigate = useNavigate()
  const { user } = useAuth()
  const { dark, toggle } = useTheme()

  const [books, setBooks]         = useState([])
  const [loading, setLoading]     = useState(true)
  const [editBook, setEditBook]   = useState(null)
  const [search, setSearch]       = useState('')
  const [sort, setSort]           = useState('volume')
  const [filter, setFilter]       = useState('all')
  const [selectMode, setSelectMode] = useState(false)
  const [selected, setSelected]   = useState(new Set())
  const [showBulk, setShowBulk]   = useState(false)
  const [bulkSeries, setBulkSeries] = useState(decoded)
  const [dragId, setDragId]       = useState(null)
  const [dragOverId, setDragOverId] = useState(null)
  const [saving, setSaving]       = useState(false)

  const fetchBooks = async () => {
    try {
      const r = await axios.get('/api/books')
      setBooks(r.data.filter(b => (b.series?.trim() || 'Overige') === decoded))
    } finally { setLoading(false) }
  }
  useEffect(() => { fetchBooks() }, [decoded])

  // Sort & filter
  const filtered = books
    .filter(b => !search || b.title.toLowerCase().includes(search.toLowerCase()))
    .filter(b => {
      if (filter === 'unstarted') return !b.current_page || b.current_page <= 1
      if (filter === 'reading')   return (b.current_page || 0) > 1 && !b.finished
      if (filter === 'finished')  return b.finished
      return true
    })
    .sort((a, b) => {
      if (sort === 'volume')   return (a.sort_order || a.volume || 999999) - (b.sort_order || b.volume || 999999)
      if (sort === 'progress') {
        const pa = a.total_pages > 0 ? (a.current_page || 0) / a.total_pages : 0
        const pb = b.total_pages > 0 ? (b.current_page || 0) / b.total_pages : 0
        return pb - pa
      }
      if (sort === 'title') return a.title.localeCompare(b.title)
      if (sort === 'added') return new Date(b.uploaded_at) - new Date(a.uploaded_at)
      return 0
    })

  // Stats
  const total    = books.length
  const finished = books.filter(b => b.finished).length
  const reading  = books.filter(b => (b.current_page || 0) > 1 && !b.finished).length

  // Selection
  const toggleSelect = (id) => {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }
  const toggleSelectMode = () => {
    setSelectMode(v => !v)
    setSelected(new Set())
  }

  // Drag & drop
  const handleDragStart = (e, bookId) => {
    setDragId(bookId)
    e.dataTransfer.effectAllowed = 'move'
  }
  const handleDragOver = (e, bookId) => {
    e.preventDefault()
    setDragOverId(bookId)
  }
  const handleDrop = async (e, targetId) => {
    e.preventDefault()
    if (!dragId || dragId === targetId) { setDragId(null); setDragOverId(null); return }

    const reordered = [...filtered]
    const fromIdx = reordered.findIndex(b => b.id === dragId)
    const toIdx   = reordered.findIndex(b => b.id === targetId)
    const [moved] = reordered.splice(fromIdx, 1)
    reordered.splice(toIdx, 0, moved)

    // Optimistic update
    const newOrderMap = Object.fromEntries(reordered.map((b, i) => [b.id, (i + 1) * 10]))
    setBooks(prev => prev.map(b => ({ ...b, sort_order: newOrderMap[b.id] ?? b.sort_order })))
    setDragId(null); setDragOverId(null)

    try {
      await axios.put('/api/books/reorder', { order: reordered.map(b => b.id) })
    } catch { fetchBooks() }
  }

  // Bulk edit
  const handleBulkSave = async () => {
    if (!bulkSeries.trim()) return
    setSaving(true)
    try {
      await axios.put('/api/books/bulk', { ids: [...selected], series: bulkSeries.trim() })
      setShowBulk(false); setSelectMode(false); setSelected(new Set())
      await fetchBooks()
    } catch {} finally { setSaving(false) }
  }

  // Toggle finished
  const handleToggleFinished = async (bookId) => {
    await axios.put(`/api/progress/${bookId}/finish`)
    fetchBooks()
  }

  return (
    <div className="min-h-screen">
      <nav className="sticky top-0 z-40 glass border-b border-parchment-200 dark:border-dark-border">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-3">
          <button onClick={() => navigate('/')}
            className="px-3 py-2 rounded-xl hover:bg-parchment-100 dark:hover:bg-dark-surface text-slate-700 dark:text-slate-300 text-sm font-medium transition flex-shrink-0">
            ← Bibliotheek
          </button>
          <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white truncate flex-1 min-w-0">
            {decoded}
          </h1>
          <button onClick={toggle}
            className="p-2 rounded-xl hover:bg-parchment-100 dark:hover:bg-dark-surface transition text-lg flex-shrink-0">
            {dark ? '☀️' : '🌙'}
          </button>
          {user?.is_admin && (
            <button onClick={toggleSelectMode}
              className={`px-3 py-2 rounded-xl text-sm font-medium transition flex-shrink-0 ${selectMode ? 'bg-ink-600 text-white' : 'btn-ghost'}`}>
              {selectMode ? `✓ ${selected.size} geselecteerd` : 'Selecteren'}
            </button>
          )}
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Stats strip */}
        <div className="flex items-center gap-4 mb-5 text-sm text-slate-500 dark:text-dark-muted">
          <span>{total} volumes</span>
          {reading  > 0 && <span className="text-ink-500">▶ {reading} bezig</span>}
          {finished > 0 && <span className="text-emerald-500">✓ {finished} uitgelezen</span>}
        </div>

        {/* Controls */}
        <div className="flex flex-wrap gap-3 mb-6">
          <input className="input flex-1 min-w-[160px] max-w-xs py-2"
            placeholder="Zoek in deze reeks…"
            value={search} onChange={e => setSearch(e.target.value)} />

          <select value={sort} onChange={e => setSort(e.target.value)}
            className="input py-2 w-auto cursor-pointer">
            {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>

          <select value={filter} onChange={e => setFilter(e.target.value)}
            className="input py-2 w-auto cursor-pointer">
            {FILTER_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>

          {selectMode && selected.size > 0 && (
            <button onClick={() => setShowBulk(true)} className="btn-primary">
              ✏️ Bulk bewerken ({selected.size})
            </button>
          )}
        </div>

        {sort === 'volume' && user?.is_admin && !selectMode && (
          <p className="text-xs text-slate-400 dark:text-dark-muted mb-4">
            💡 Sleep boeken om de volgorde te wijzigen
          </p>
        )}

        {loading ? (
          <div className="text-center py-24 text-slate-400">
            <div className="text-4xl mb-3 animate-pulse">📚</div><p>Laden…</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-24">
            <div className="text-5xl mb-4">🔍</div>
            <p className="text-xl font-semibold text-slate-700 dark:text-slate-300">
              {search || filter !== 'all' ? 'Geen resultaten' : 'Geen boeken in deze reeks'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-4">
            {filtered.map(book => (
              <div key={book.id}
                draggable={sort === 'volume' && user?.is_admin && !selectMode}
                onDragStart={e => handleDragStart(e, book.id)}
                onDragOver={e => handleDragOver(e, book.id)}
                onDrop={e => handleDrop(e, book.id)}
                onDragEnd={() => { setDragId(null); setDragOverId(null) }}
                className={`transition-all duration-150 ${dragOverId === book.id && dragId !== book.id ? 'scale-105 opacity-80' : ''} ${dragId === book.id ? 'opacity-40' : ''}`}
              >
                {selectMode ? (
                  // Select mode: klikken selecteert
                  <div className="relative cursor-pointer" onClick={() => toggleSelect(book.id)}>
                    <BookCard book={book} isAdmin={false} refreshKey={book.cover_page}
                      onClick={() => toggleSelect(book.id)} onEdit={() => {}} />
                    <div className={`absolute top-2 left-2 w-6 h-6 rounded-full border-2 flex items-center justify-center transition ${selected.has(book.id) ? 'bg-ink-600 border-ink-600' : 'bg-black/40 border-white/50'}`}>
                      {selected.has(book.id) && <span className="text-white text-xs">✓</span>}
                    </div>
                  </div>
                ) : (
                  <div className="relative">
                    <BookCard book={book} isAdmin={user?.is_admin} refreshKey={book.cover_page}
                      onClick={id => navigate(`/read/${id}`)} onEdit={setEditBook} />
                    {/* Uitgelezen toggle */}
                    {user?.is_admin && (
                      <button
                        onClick={e => { e.stopPropagation(); handleToggleFinished(book.id) }}
                        title={book.finished ? 'Markeer als niet uitgelezen' : 'Markeer als uitgelezen'}
                        className={`absolute bottom-7 left-1 w-6 h-6 rounded-full flex items-center justify-center text-xs transition opacity-0 hover:opacity-100 group-hover:opacity-100 ${book.finished ? 'bg-emerald-500 text-white' : 'bg-black/40 text-white/50 hover:bg-emerald-500 hover:text-white'}`}>
                        ✓
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Bulk edit modal */}
      {showBulk && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-sm p-6 shadow-2xl animate-slide-up">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-4">
              Bulk bewerken ({selected.size} boeken)
            </h2>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Series naam
              </label>
              <input className="input" value={bulkSeries} onChange={e => setBulkSeries(e.target.value)}
                placeholder="Nieuwe series naam" />
            </div>
            <div className="flex gap-3 mt-5">
              <button className="btn-ghost flex-1" onClick={() => setShowBulk(false)} disabled={saving}>
                Annuleren
              </button>
              <button className="btn-primary flex-1" onClick={handleBulkSave}
                disabled={!bulkSeries.trim() || saving}>
                {saving ? 'Opslaan…' : 'Opslaan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {editBook && <EditModal book={editBook} onClose={() => setEditBook(null)} onSaved={fetchBooks} />}
    </div>
  )
}