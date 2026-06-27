import { useState } from 'react'
import axios from 'axios'
import { BookCover, useAuthedImage } from './Cover'

export function EditModal({ book, onClose, onSaved }) {
  const [title, setTitle]         = useState(book.title)
  const [series, setSeries]       = useState(book.series || '')
  const [volume, setVolume]       = useState(book.volume ?? '')
  const [coverPage, setCoverPage] = useState(book.cover_page || 1)
  const [saving, setSaving]       = useState(false)
  const [error, setError]         = useState('')

  const previewUrl = `/api/books/${book.id}/cover?page=${coverPage || 1}`
  const { src: previewSrc, error: previewError } = useAuthedImage(previewUrl)

  const handleSave = async () => {
    if (!title.trim()) return
    setSaving(true); setError('')
    try {
      await axios.put(`/api/books/${book.id}`, {
        title: title.trim(),
        series: series.trim(),
        volume: volume !== '' ? parseInt(volume) : null,
        cover_page: coverPage ? parseInt(coverPage) : 1,
      })
      onSaved(); onClose()
    } catch (err) {
      setError(err.response?.data?.detail || 'Opslaan mislukt')
    } finally { setSaving(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="card w-full max-w-md p-6 shadow-2xl animate-slide-up">
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-5">Boek bewerken</h2>
        <div className="flex gap-4">
          <div className="w-28 flex-shrink-0">
            <div className="aspect-[2/3] rounded-lg overflow-hidden shadow bg-slate-200 dark:bg-dark-surface relative">
              {!previewError && previewSrc && (
                <img src={previewSrc} alt="" className="w-full h-full object-cover" />
              )}
              {(previewError || !previewSrc) && (
                <div className="w-full h-full flex items-center justify-center text-[11px] text-slate-400 text-center px-1">
                  {previewError ? 'Geen preview' : 'Laden…'}
                </div>
              )}
            </div>
            <div className="mt-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Cover pagina</label>
              <input className="input py-1.5 text-sm" type="number" min={1}
                max={book.total_pages || undefined} value={coverPage}
                onChange={e => setCoverPage(e.target.value)} />
              {book.total_pages > 0 && (
                <p className="text-[11px] text-slate-400 mt-1">van {book.total_pages}</p>
              )}
            </div>
          </div>
          <div className="flex-1 space-y-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Titel</label>
              <input className="input" value={title} onChange={e => setTitle(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Series</label>
              <input className="input" value={series} onChange={e => setSeries(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Volumenummer</label>
              <input className="input" type="number" value={volume} onChange={e => setVolume(e.target.value)} />
            </div>
          </div>
        </div>
        {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-950/20 px-3 py-2 rounded-xl mt-3">{error}</p>}
        <div className="flex gap-3 mt-6">
          <button className="btn-ghost flex-1" onClick={onClose} disabled={saving}>Annuleren</button>
          <button className="btn-primary flex-1" onClick={handleSave} disabled={!title.trim() || saving}>
            {saving ? 'Opslaan…' : 'Opslaan'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function BookCard({ book, onClick, onEdit, isAdmin, refreshKey }) {
  const pct     = book.total_pages > 0 ? Math.round(((book.current_page || 1) / book.total_pages) * 100) : 0
  const started = (book.current_page || 0) > 1

  return (
    <div className="group cursor-pointer animate-fade-in">
      <div className="relative transition-all duration-200 group-hover:-translate-y-1.5 group-hover:shadow-2xl"
        onClick={() => onClick(book.id)}>
        <BookCover book={book} refreshKey={refreshKey} />

        {/* Hover overlay */}
        <div className="absolute inset-0 rounded-xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200 bg-black/10">
          <span className="bg-black/70 rounded-lg px-3 py-1.5 text-white text-xs font-semibold">
            {started ? '▶ Doorgaan' : '▶ Lezen'}
          </span>
        </div>

        {/* Finished badge */}
        {book.finished ? (
          <div className="absolute top-2 left-2 bg-emerald-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
            ✓ Uitgelezen
          </div>
        ) : null}

        {/* Edit button (admin) */}
        {isAdmin && (
          <button
            onClick={e => { e.stopPropagation(); onEdit(book) }}
            className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/50 hover:bg-black/70 text-white text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200 z-10"
            title="Bewerken">
            ✎
          </button>
        )}
      </div>

      <div className="mt-2 px-0.5">
        <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 line-clamp-2 leading-tight">
          {book.title}
        </p>
        <div className="flex items-center gap-2 mt-1">
          {book.total_pages > 0 ? (
            <>
              <div className="flex-1 h-1 bg-slate-200 dark:bg-dark-border rounded-full overflow-hidden">
                <div className={`h-full rounded-full transition-all ${book.finished ? 'bg-emerald-500' : 'bg-ink-500'}`}
                  style={{ width: `${book.finished ? 100 : pct}%` }} />
              </div>
              <span className="text-[11px] text-slate-400 dark:text-dark-muted">
                {book.finished ? '100%' : started ? `${pct}%` : 'Nieuw'}
              </span>
            </>
          ) : (
            <span className="text-[11px] text-slate-400 dark:text-dark-muted">
              {book.finished ? '✓ Uitgelezen' : 'Nog niet begonnen'}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}