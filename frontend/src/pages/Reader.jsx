import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Document, Page, pdfjs } from 'react-pdf'
import axios from 'axios'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

function useDebounce(fn, delay) {
  const t = useRef()
  return useCallback((...args) => {
    clearTimeout(t.current)
    t.current = setTimeout(() => fn(...args), delay)
  }, [fn, delay])
}

const FILTERS = [
  { id: 'normal', label: '☀️ Normaal',  style: {} },
  { id: 'sepia',  label: '📜 Sepia',    style: { filter: 'sepia(0.7) brightness(0.88)' } },
  { id: 'dark',   label: '🌑 Donker',   style: { filter: 'invert(1) hue-rotate(180deg)' } },
]

export default function Reader() {
  const { bookId }  = useParams()
  const navigate    = useNavigate()
  const { user, updatePreferences } = useAuth()
  const { dark, toggle: toggleTheme } = useTheme()

  const prefs = user?.preferences || {}

  const [numPages, setNumPages]     = useState(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageInput, setPageInput]   = useState('1')
  const [scrollMode, setScrollMode] = useState(prefs.scrollMode ?? false)
  const [zoom, setZoom]             = useState(prefs.readerZoom ?? 1)
  const [filter, setFilter]         = useState(prefs.readerFilter ?? 'normal')
  const [showUI, setShowUI]         = useState(true)
  const [baseWidth, setBaseWidth]   = useState(800)
  const [bookInfo, setBookInfo]     = useState(null)

  // Panels
  const [showChapters, setShowChapters] = useState(false)
  const [showNotes, setShowNotes]       = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [chapters, setChapters]         = useState([])
  const [notes, setNotes]               = useState([])
  const [noteText, setNoteText]         = useState('')
  const [savingNote, setSavingNote]     = useState(false)

  const containerRef = useRef()
  const uiTimerRef   = useRef()
  const scrollRefs   = useRef([])
  const touchStartX  = useRef(null)
  const touchStartY  = useRef(null)

  const pageWidth = baseWidth * zoom

  const pdfFile = useMemo(() => ({
    url: `/api/books/${bookId}/file`,
    httpHeaders: { Authorization: `Bearer ${localStorage.getItem('token')}` },
  }), [bookId])

  // Laad boekinfo + redirect EPUB
  useEffect(() => {
    axios.get(`/api/books/${bookId}`).then(r => {
      setBookInfo(r.data)
      if (r.data.file_type === 'epub' || r.data.filename?.endsWith('.epub')) {
        navigate(`/read-epub/${bookId}`, { replace: true })
      }
    }).catch(() => {})

    axios.get(`/api/progress/${bookId}`).then(r => {
      const pg = r.data.current_page || 1
      setCurrentPage(pg); setPageInput(String(pg))
    }).catch(() => {})

    axios.get(`/api/books/${bookId}/chapters`).then(r => setChapters(r.data)).catch(() => {})
    axios.get(`/api/notes/${bookId}`).then(r => setNotes(r.data)).catch(() => {})
  }, [bookId])

  // Container breedte
  useEffect(() => {
    const update = () => {
      if (containerRef.current)
        setBaseWidth(Math.min(containerRef.current.offsetWidth - 32, 1000))
    }
    update()
    const ro = new ResizeObserver(update)
    if (containerRef.current) ro.observe(containerRef.current)
    return () => ro.disconnect()
  }, [])

  // Voortgang opslaan
  const saveProgress = useDebounce(
    useCallback((page, total) => {
      axios.post(`/api/progress/${bookId}`, { current_page: page, total_pages: total || 0 }).catch(() => {})
    }, [bookId]), 1500
  )

  useEffect(() => {
    if (numPages) { saveProgress(currentPage, numPages); setPageInput(String(currentPage)) }
  }, [currentPage, numPages])

  // Preferences opslaan
  const savePrefs = useDebounce(
    useCallback((z, f, s) => updatePreferences({ readerZoom: z, readerFilter: f, scrollMode: s }), []),
    800
  )
  useEffect(() => { savePrefs(zoom, filter, scrollMode) }, [zoom, filter, scrollMode])

  // UI auto-hide
  const resetUI = useCallback(() => {
    setShowUI(true)
    clearTimeout(uiTimerRef.current)
    uiTimerRef.current = setTimeout(() => setShowUI(false), 4000)
  }, [])
  useEffect(() => { resetUI(); return () => clearTimeout(uiTimerRef.current) }, [])

  // Keyboard
  useEffect(() => {
    const handler = (e) => {
      if (scrollMode || showNotes || showChapters || showSettings) return
      if (['ArrowRight', 'ArrowDown', ' '].includes(e.key)) { e.preventDefault(); go(1) }
      if (['ArrowLeft', 'ArrowUp'].includes(e.key)) { e.preventDefault(); go(-1) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [scrollMode, numPages, showNotes, showChapters, showSettings])

  // Touch swipe
  const handleTouchStart = useCallback((e) => {
    touchStartX.current = e.touches[0].clientX
    touchStartY.current = e.touches[0].clientY
    resetUI()
  }, [resetUI])

  const handleTouchEnd = useCallback((e) => {
    if (touchStartX.current === null || scrollMode) return
    const dx = touchStartX.current - e.changedTouches[0].clientX
    const dy = Math.abs(touchStartY.current - e.changedTouches[0].clientY)
    if (Math.abs(dx) > 50 && Math.abs(dx) > dy) {
      dx > 0 ? go(1) : go(-1)
    }
    touchStartX.current = null
  }, [scrollMode, numPages])

  // Scroll mode intersection
  useEffect(() => {
    if (!scrollMode || !numPages) return
    const obs = new IntersectionObserver(
      entries => {
        const vis = entries.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        if (vis[0]) { const idx = Number(vis[0].target.dataset.page); if (idx) setCurrentPage(idx) }
      },
      { threshold: 0.5 }
    )
    scrollRefs.current.forEach(el => el && obs.observe(el))
    return () => obs.disconnect()
  }, [scrollMode, numPages])

  const go = useCallback((d) => {
    setCurrentPage(p => Math.min(Math.max(p + d, 1), numPages || p))
  }, [numPages])

  const toggleScroll = () => setScrollMode(v => !v)

  const onLoadSuccess = useCallback(({ numPages: n }) => {
    setNumPages(n)
    if (scrollMode && currentPage > 1) {
      setTimeout(() => scrollRefs.current[currentPage - 1]?.scrollIntoView({ behavior: 'instant' }), 300)
    }
  }, [scrollMode, currentPage])

  // Huidige chapter
  const currentChapter = useMemo(() => {
    if (!chapters.length) return null
    let ch = chapters[0]
    for (const c of chapters) {
      if (c.page <= currentPage) ch = c
      else break
    }
    return ch
  }, [chapters, currentPage])

  // Notes voor huidige pagina
  const pageNotes = notes.filter(n => n.page === currentPage)

  const addNote = async () => {
    if (!noteText.trim()) return
    setSavingNote(true)
    try {
      const r = await axios.post(`/api/notes/${bookId}`, { page: currentPage, text: noteText.trim() })
      setNotes(prev => [...prev, { ...r.data, created_at: new Date().toISOString() }])
      setNoteText('')
    } catch {} finally { setSavingNote(false) }
  }

  const deleteNote = async (noteId) => {
    await axios.delete(`/api/notes/${noteId}`)
    setNotes(prev => prev.filter(n => n.id !== noteId))
  }

  const pct = numPages ? Math.round((currentPage / numPages) * 100) : 0
  const currentFilter = FILTERS.find(f => f.id === filter) || FILTERS[0]

  return (
    <div
      className="h-screen bg-slate-800 dark:bg-dark-void flex overflow-hidden select-none relative"
      onMouseMove={resetUI}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      ref={containerRef}
      onClick={() => { setShowSettings(false); resetUI() }}
    >
      {/* ── Chapters sidebar ── */}
      <div className={`absolute left-0 top-0 bottom-0 z-40 w-72 bg-slate-900/95 backdrop-blur border-r border-white/10 flex flex-col transition-transform duration-300 ${showChapters ? 'translate-x-0' : '-translate-x-full'}`}
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <span className="text-white font-semibold text-sm">Inhoudsopgave</span>
          <button onClick={() => setShowChapters(false)} className="text-white/50 hover:text-white transition">✕</button>
        </div>
        <div className="flex-1 overflow-y-auto py-2">
          {chapters.length === 0 ? (
            <p className="text-white/40 text-sm px-4 py-6 text-center">Geen hoofdstukken gevonden in deze PDF</p>
          ) : chapters.map((ch, i) => (
            <button key={i}
              onClick={() => { setCurrentPage(ch.page); if (!scrollMode) setShowChapters(false) }}
              className={`w-full text-left px-4 py-2.5 text-sm transition hover:bg-white/10 ${
                ch === currentChapter ? 'text-ink-300 bg-white/5 font-medium' : 'text-white/70'
              }`}
              style={{ paddingLeft: `${(ch.level * 12) + 16}px` }}
            >
              {ch === currentChapter && <span className="text-ink-400 mr-1.5">▸</span>}
              {ch.title}
              <span className="float-right text-white/30 text-xs">{ch.page}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Notes sidebar ── */}
      <div className={`absolute right-0 top-0 bottom-0 z-40 w-80 bg-slate-900/95 backdrop-blur border-l border-white/10 flex flex-col transition-transform duration-300 ${showNotes ? 'translate-x-0' : 'translate-x-full'}`}
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <span className="text-white font-semibold text-sm">Notities — pagina {currentPage}</span>
          <button onClick={() => setShowNotes(false)} className="text-white/50 hover:text-white transition">✕</button>
        </div>

        {/* Notitie toevoegen */}
        <div className="px-4 py-3 border-b border-white/10">
          <textarea
            value={noteText}
            onChange={e => setNoteText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && e.ctrlKey) addNote() }}
            placeholder="Notitie voor pagina {currentPage}… (Ctrl+Enter)"
            rows={3}
            className="w-full bg-white/10 text-white placeholder:text-white/30 text-sm rounded-xl px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-ink-500/50"
          />
          <button onClick={addNote} disabled={!noteText.trim() || savingNote}
            className="mt-2 w-full py-2 rounded-xl bg-ink-600 hover:bg-ink-700 text-white text-sm font-medium transition disabled:opacity-40">
            + Notitie opslaan
          </button>
        </div>

        {/* Alle notities */}
        <div className="flex-1 overflow-y-auto py-3 space-y-2 px-3">
          {notes.length === 0 ? (
            <p className="text-white/40 text-sm text-center py-8">Nog geen notities</p>
          ) : (
            Object.entries(
              notes.reduce((acc, n) => { (acc[n.page] = acc[n.page] || []).push(n); return acc }, {})
            ).sort(([a], [b]) => Number(a) - Number(b)).map(([page, pageNotes]) => (
              <div key={page}>
                <button onClick={() => setCurrentPage(Number(page))}
                  className={`text-xs font-semibold mb-1 px-1 transition ${Number(page) === currentPage ? 'text-ink-300' : 'text-white/40 hover:text-white/70'}`}>
                  Pagina {page}
                </button>
                {pageNotes.map(n => (
                  <div key={n.id} className="bg-white/5 rounded-xl p-3 mb-1.5 group">
                    <p className="text-white/80 text-sm leading-relaxed">{n.text}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-white/30 text-xs">{new Date(n.created_at).toLocaleDateString('nl-BE')}</span>
                      <button onClick={() => deleteNote(n.id)}
                        className="text-white/20 hover:text-red-400 text-xs transition opacity-0 group-hover:opacity-100">
                        Verwijder
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      </div>

      {/* ── Top bar ── */}
      <div className={`absolute top-0 left-0 right-0 z-50 pointer-events-none transition-all duration-300 ${showUI ? 'opacity-100' : 'opacity-0'}`}>
        <div className="pointer-events-auto bg-gradient-to-b from-black/85 via-black/50 to-transparent px-4 pt-3 pb-12"
          onClick={e => e.stopPropagation()}>
          <div className="flex items-center gap-2 max-w-5xl mx-auto flex-wrap">
            <button onClick={() => navigate('/')}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition flex-shrink-0">
              ← Bibliotheek
            </button>

            {bookInfo && (
              <div className="text-white/60 text-xs min-w-0 hidden sm:block flex-shrink-0 max-w-[200px]">
                <p className="truncate">{bookInfo.title}</p>
                {currentChapter && (
                  <p className="text-white/40 truncate">{currentChapter.title}</p>
                )}
              </div>
            )}

            {/* Page input */}
            <div className="flex items-center gap-1.5 bg-white/10 rounded-xl px-3 py-1.5 flex-shrink-0 ml-auto sm:ml-0">
              <input type="number" min={1} max={numPages || 1}
                value={pageInput}
                onChange={e => setPageInput(e.target.value)}
                onBlur={() => {
                  const p = Math.min(Math.max(1, parseInt(pageInput) || 1), numPages || 1)
                  setCurrentPage(p); setPageInput(String(p))
                }}
                onKeyDown={e => e.key === 'Enter' && e.target.blur()}
                onClick={e => e.stopPropagation()}
                className="w-12 bg-transparent text-white text-sm text-center focus:outline-none"
              />
              <span className="text-white/40 text-sm">/</span>
              <span className="text-white/70 text-sm">{numPages ?? '…'}</span>
            </div>

            {/* Progress bar */}
            <div className="flex-1 max-w-xs hidden sm:flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-white/20 rounded-full overflow-hidden">
                <div className="h-full bg-ink-400 rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
              </div>
              <span className="text-white/50 text-xs">{pct}%</span>
            </div>

            {/* Chapters button */}
            {chapters.length > 0 && (
              <button onClick={() => { setShowChapters(v => !v); setShowNotes(false) }}
                className={`p-2 rounded-xl transition flex-shrink-0 text-sm ${showChapters ? 'bg-ink-600 text-white' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
                title="Inhoudsopgave">
                📑
              </button>
            )}

            {/* Notes button */}
            <button onClick={() => { setShowNotes(v => !v); setShowChapters(false) }}
              className={`p-2 rounded-xl transition flex-shrink-0 relative ${showNotes ? 'bg-ink-600 text-white' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
              title="Notities">
              📝
              {notes.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-ink-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                  {notes.length}
                </span>
              )}
            </button>

            {/* Scroll mode */}
            <button onClick={toggleScroll}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex-shrink-0 ${scrollMode ? 'bg-ink-600 text-white' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}>
              {scrollMode ? '📜 Scroll' : '📄 Pagina\'s'}
            </button>

            {/* Settings */}
            <div className="relative flex-shrink-0">
              <button onClick={e => { e.stopPropagation(); setShowSettings(v => !v) }}
                className={`p-2 rounded-xl transition ${showSettings ? 'bg-ink-600 text-white' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
                title="Instellingen">
                ⚙️
              </button>
              {showSettings && (
                <div className="absolute right-0 top-11 bg-slate-900 border border-white/10 rounded-2xl p-4 w-64 shadow-2xl z-50"
                  onClick={e => e.stopPropagation()}>
                  {/* Zoom */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-white/70 text-xs font-semibold uppercase tracking-wider">Zoom</span>
                      <span className="text-white text-xs">{Math.round(zoom * 100)}%</span>
                    </div>
                    <input type="range" min={50} max={150} step={5}
                      value={Math.round(zoom * 100)}
                      onChange={e => setZoom(Number(e.target.value) / 100)}
                      className="w-full accent-violet-500 h-1.5 cursor-pointer"
                    />
                    <div className="flex justify-between text-white/30 text-[10px] mt-1">
                      <span>50%</span><span>100%</span><span>150%</span>
                    </div>
                  </div>
                  {/* Filter */}
                  <div>
                    <p className="text-white/70 text-xs font-semibold uppercase tracking-wider mb-2">Nachtmodus</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {FILTERS.map(f => (
                        <button key={f.id} onClick={() => setFilter(f.id)}
                          className={`py-2 px-1 rounded-xl text-xs text-center transition ${filter === f.id ? 'bg-ink-600 text-white' : 'bg-white/10 text-white/60 hover:bg-white/20'}`}>
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Theme */}
            <button onClick={toggleTheme}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition flex-shrink-0">
              {dark ? '☀️' : '🌙'}
            </button>
          </div>
        </div>
      </div>

      {/* ── PDF viewer ── */}
      <div className="flex-1 overflow-auto" onClick={resetUI}>
        <Document
          file={pdfFile}
          onLoadSuccess={onLoadSuccess}
          loading={
            <div className="flex flex-col items-center justify-center h-full pt-24 text-white/40">
              <div className="text-4xl mb-3 animate-pulse">📄</div>
              <p className="text-sm">Boek laden…</p>
            </div>
          }
          error={
            <div className="flex flex-col items-center justify-center h-full pt-24 text-red-400">
              <p className="text-4xl mb-3">⚠️</p>
              <p className="text-sm">PDF kon niet geladen worden</p>
            </div>
          }
          className={`flex flex-col items-center ${scrollMode ? 'gap-3 py-16' : 'justify-center min-h-full py-16'}`}
        >
          {scrollMode ? (
            Array.from({ length: numPages || 0 }, (_, i) => (
              <div key={i} data-page={i + 1} ref={el => { scrollRefs.current[i] = el }}
                style={currentFilter.style} className="relative">
                <Page pageNumber={i + 1} width={pageWidth}
                  renderTextLayer={false} renderAnnotationLayer={false} className="shadow-2xl" />
                {notes.filter(n => n.page === i + 1).length > 0 && (
                  <div className="absolute top-2 right-2 bg-ink-600 text-white text-xs px-2 py-1 rounded-lg">
                    📝 {notes.filter(n => n.page === i + 1).length}
                  </div>
                )}
              </div>
            ))
          ) : numPages ? (
            <div style={currentFilter.style} className="relative">
              <Page key={currentPage} pageNumber={currentPage} width={pageWidth}
                renderTextLayer={false} renderAnnotationLayer={false} className="shadow-2xl" loading="" />
              {pageNotes.length > 0 && (
                <div className="absolute top-2 right-2 bg-ink-600 text-white text-xs px-2 py-1 rounded-lg cursor-pointer"
                  onClick={e => { e.stopPropagation(); setShowNotes(true) }}>
                  📝 {pageNotes.length}
                </div>
              )}
            </div>
          ) : null}
        </Document>
      </div>

      {/* ── Tap zones (pagina modus) ── */}
      {!scrollMode && (
        <>
          <button className="absolute left-0 top-16 bottom-16 w-1/4 z-30 flex items-center justify-start pl-3"
            onClick={() => go(-1)} disabled={currentPage <= 1}>
            <div className={`transition-opacity duration-300 ${showUI ? 'opacity-100' : 'opacity-0'}`}>
              <div className="w-10 h-10 rounded-full bg-black/30 flex items-center justify-center text-white/60 text-2xl">‹</div>
            </div>
          </button>
          <button className="absolute right-0 top-16 bottom-16 w-1/4 z-30 flex items-center justify-end pr-3"
            onClick={() => go(1)} disabled={currentPage >= (numPages || 1)}>
            <div className={`transition-opacity duration-300 ${showUI ? 'opacity-100' : 'opacity-0'}`}>
              <div className="w-10 h-10 rounded-full bg-black/30 flex items-center justify-center text-white/60 text-2xl">›</div>
            </div>
          </button>
        </>
      )}

      {/* ── Bottom nav ── */}
      {!scrollMode && (
        <div className={`absolute bottom-0 left-0 right-0 z-50 pointer-events-none transition-all duration-300 ${showUI ? 'opacity-100' : 'opacity-0'}`}>
          <div className="pointer-events-auto bg-gradient-to-t from-black/85 via-black/50 to-transparent pt-12 pb-5 px-4"
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-center gap-4 max-w-sm mx-auto">
              <button onClick={() => go(-1)} disabled={currentPage <= 1}
                className="flex-1 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-semibold transition disabled:opacity-30 text-sm">
                ← Vorige
              </button>
              <span className="text-white/50 text-sm flex-shrink-0 min-w-[90px] text-center">
                {currentPage} / {numPages ?? '…'}
              </span>
              <button onClick={() => go(1)} disabled={currentPage >= (numPages || 1)}
                className="flex-1 py-3 rounded-2xl bg-ink-600 hover:bg-ink-700 text-white font-semibold transition disabled:opacity-30 text-sm">
                Volgende →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}