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

export default function Reader() {
  const { bookId }  = useParams()
  const navigate    = useNavigate()
  const { user, updatePreferences } = useAuth()
  const { dark, toggle: toggleTheme } = useTheme()

  const [numPages, setNumPages]       = useState(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageInput, setPageInput]     = useState('1')
  const [scrollMode, setScrollMode]   = useState(user?.preferences?.scrollMode ?? false)
  const [showUI, setShowUI]           = useState(true)
  const [pageWidth, setPageWidth]     = useState(800)
  const [bookInfo, setBookInfo]       = useState(null)

  const containerRef  = useRef()
  const uiTimerRef    = useRef()
  const scrollRefs    = useRef([])
  const touchStartX   = useRef(null)
  const touchStartY   = useRef(null)

  // ── Stabiel file object — NOOIT inline aanmaken, anders herlaadt de PDF ──
  const pdfFile = useMemo(() => ({
    url: `/api/books/${bookId}/file`,
    httpHeaders: { Authorization: `Bearer ${localStorage.getItem('token')}` },
  }), [bookId])

  // Laad boekinfo + voortgang
  useEffect(() => {
    axios.get(`/api/books/${bookId}`).then(r => setBookInfo(r.data)).catch(() => {})
    axios.get(`/api/progress/${bookId}`).then(r => {
      const pg = r.data.current_page || 1
      setCurrentPage(pg)
      setPageInput(String(pg))
    }).catch(() => {})
  }, [bookId])

  // Container breedte
  useEffect(() => {
    const update = () => {
      if (containerRef.current)
        setPageWidth(Math.min(containerRef.current.offsetWidth - 32, 1000))
    }
    update()
    const ro = new ResizeObserver(update)
    if (containerRef.current) ro.observe(containerRef.current)
    return () => ro.disconnect()
  }, [])

  // Voortgang opslaan (debounced 1.5s)
  const saveProgress = useDebounce(
    useCallback((page, total) => {
      axios.post(`/api/progress/${bookId}`, { current_page: page, total_pages: total || 0 })
        .catch(() => {})
    }, [bookId]),
    1500
  )

  useEffect(() => {
    if (numPages) {
      saveProgress(currentPage, numPages)
      setPageInput(String(currentPage))
    }
  }, [currentPage, numPages])

  // Auto-verberg UI
  const resetUI = useCallback(() => {
    setShowUI(true)
    clearTimeout(uiTimerRef.current)
    uiTimerRef.current = setTimeout(() => setShowUI(false), 4000)
  }, [])
  useEffect(() => { resetUI(); return () => clearTimeout(uiTimerRef.current) }, [])

  // Toetsenbord navigatie
  useEffect(() => {
    const handler = (e) => {
      if (scrollMode) return
      if (['ArrowRight', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault(); setCurrentPage(p => Math.min(p + 1, numPages || p))
      }
      if (['ArrowLeft', 'ArrowUp'].includes(e.key)) {
        e.preventDefault(); setCurrentPage(p => Math.max(p - 1, 1))
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [scrollMode, numPages])

  // Swipe gestures voor mobiel/tablet
  const handleTouchStart = useCallback((e) => {
    touchStartX.current = e.touches[0].clientX
    touchStartY.current = e.touches[0].clientY
    resetUI()
  }, [resetUI])

  const handleTouchEnd = useCallback((e) => {
    if (touchStartX.current === null || scrollMode) return
    const dx = touchStartX.current - e.changedTouches[0].clientX
    const dy = Math.abs(touchStartY.current - e.changedTouches[0].clientY)
    // Alleen horizontale swipe (niet bij scrollen)
    if (Math.abs(dx) > 50 && Math.abs(dx) > dy) {
      if (dx > 0) setCurrentPage(p => Math.min(p + 1, numPages || p))  // links = volgende
      else        setCurrentPage(p => Math.max(p - 1, 1))               // rechts = vorige
    }
    touchStartX.current = null
    touchStartY.current = null
  }, [scrollMode, numPages])

  // IntersectionObserver voor scroll mode
  useEffect(() => {
    if (!scrollMode || !numPages) return
    const obs = new IntersectionObserver(
      entries => {
        const vis = entries
          .filter(e => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        if (vis[0]) {
          const idx = Number(vis[0].target.dataset.page)
          if (idx) setCurrentPage(idx)
        }
      },
      { threshold: 0.5 }
    )
    scrollRefs.current.forEach(el => el && obs.observe(el))
    return () => obs.disconnect()
  }, [scrollMode, numPages])

  const go = useCallback((d) => {
    setCurrentPage(p => Math.min(Math.max(p + d, 1), numPages || p))
  }, [numPages])

  const toggleScroll = () => {
    const next = !scrollMode
    setScrollMode(next)
    updatePreferences({ scrollMode: next })
  }

  const onLoadSuccess = useCallback(({ numPages: n }) => {
    setNumPages(n)
    if (scrollMode && currentPage > 1) {
      setTimeout(() => {
        scrollRefs.current[currentPage - 1]?.scrollIntoView({ behavior: 'instant' })
      }, 300)
    }
  }, [scrollMode, currentPage])

  const pct = numPages ? Math.round((currentPage / numPages) * 100) : 0

  return (
    <div
      className="h-screen bg-slate-800 dark:bg-dark-void flex flex-col overflow-hidden select-none"
      onMouseMove={resetUI}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      ref={containerRef}
    >
      {/* ── Top bar ── */}
      <div className={`absolute top-0 left-0 right-0 z-50 pointer-events-none transition-all duration-300 ${showUI ? 'opacity-100' : 'opacity-0'}`}>
        <div className="pointer-events-auto bg-gradient-to-b from-black/85 via-black/50 to-transparent px-4 pt-3 pb-12">
          <div className="flex items-center gap-3 max-w-5xl mx-auto">
            <button onClick={() => navigate('/')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition flex-shrink-0">
              ← Bibliotheek
            </button>

            {bookInfo && (
              <p className="text-white/60 text-sm truncate flex-1 min-w-0 hidden sm:block">
                {bookInfo.title}
              </p>
            )}

            {/* Pagina input */}
            <div className="flex items-center gap-1.5 bg-white/10 rounded-xl px-3 py-1.5 flex-shrink-0 ml-auto sm:ml-0">
              <input
                type="number" min={1} max={numPages || 1}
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

            {/* Voortgangsbalk */}
            <div className="flex-1 max-w-xs hidden sm:flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-white/20 rounded-full overflow-hidden">
                <div className="h-full bg-ink-400 rounded-full transition-all duration-300"
                  style={{ width: `${pct}%` }} />
              </div>
              <span className="text-white/50 text-xs flex-shrink-0">{pct}%</span>
            </div>

            <button onClick={toggleScroll}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex-shrink-0 ${
                scrollMode ? 'bg-ink-600 text-white' : 'bg-white/10 text-white/70 hover:bg-white/20'
              }`}>
              {scrollMode ? '📜 Scroll' : '📄 Pagina\'s'}
            </button>

            <button onClick={toggleTheme}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition flex-shrink-0">
              {dark ? '☀️' : '🌙'}
            </button>
          </div>
        </div>
      </div>

      {/* ── PDF Viewer ── */}
      <div className="flex-1 overflow-auto" onClick={resetUI}>
        <Document
          file={pdfFile}
          onLoadSuccess={onLoadSuccess}
          loading={
            // Alleen tonen bij eerste load, niet bij pagina wissels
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
          className={`flex flex-col items-center ${
            scrollMode ? 'gap-3 py-16' : 'justify-center min-h-full py-16'
          }`}
        >
          {scrollMode ? (
            Array.from({ length: numPages || 0 }, (_, i) => (
              <div key={i} data-page={i + 1} ref={el => { scrollRefs.current[i] = el }}>
                <Page
                  pageNumber={i + 1}
                  width={pageWidth}
                  renderTextLayer={false}
                  renderAnnotationLayer={false}
                  className="shadow-2xl"
                />
              </div>
            ))
          ) : (
            numPages ? (
              <Page
                key={currentPage}
                pageNumber={currentPage}
                width={pageWidth}
                renderTextLayer={false}
                renderAnnotationLayer={false}
                className="shadow-2xl"
                loading=""
              />
            ) : null
          )}
        </Document>
      </div>

      {/* ── Klik/tap zones links & rechts (pagina modus) ── */}
      {!scrollMode && (
        <>
          <button
            className="absolute left-0 top-16 bottom-16 w-1/4 z-30 flex items-center justify-start pl-3"
            onClick={() => go(-1)}
            disabled={currentPage <= 1}
          >
            <div className={`transition-opacity duration-300 ${showUI ? 'opacity-100' : 'opacity-0'}`}>
              <div className="w-10 h-10 rounded-full bg-black/30 flex items-center justify-center text-white/60 text-2xl">‹</div>
            </div>
          </button>
          <button
            className="absolute right-0 top-16 bottom-16 w-1/4 z-30 flex items-center justify-end pr-3"
            onClick={() => go(1)}
            disabled={currentPage >= (numPages || 1)}
          >
            <div className={`transition-opacity duration-300 ${showUI ? 'opacity-100' : 'opacity-0'}`}>
              <div className="w-10 h-10 rounded-full bg-black/30 flex items-center justify-center text-white/60 text-2xl">›</div>
            </div>
          </button>
        </>
      )}

      {/* ── Bottom nav (pagina modus) ── */}
      {!scrollMode && (
        <div className={`absolute bottom-0 left-0 right-0 z-50 pointer-events-none transition-all duration-300 ${showUI ? 'opacity-100' : 'opacity-0'}`}>
          <div className="pointer-events-auto bg-gradient-to-t from-black/85 via-black/50 to-transparent pt-12 pb-5 px-4">
            <div className="flex items-center justify-center gap-4 max-w-sm mx-auto">
              <button onClick={() => go(-1)} disabled={currentPage <= 1}
                className="flex-1 py-3 rounded-2xl bg-white/10 hover:bg-white/20 active:bg-white/30 text-white font-semibold transition disabled:opacity-30 text-sm">
                ← Vorige
              </button>
              <span className="text-white/50 text-sm flex-shrink-0 min-w-[90px] text-center">
                {currentPage} / {numPages ?? '…'}
              </span>
              <button onClick={() => go(1)} disabled={currentPage >= (numPages || 1)}
                className="flex-1 py-3 rounded-2xl bg-ink-600 hover:bg-ink-700 active:bg-ink-800 text-white font-semibold transition disabled:opacity-30 text-sm">
                Volgende →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}