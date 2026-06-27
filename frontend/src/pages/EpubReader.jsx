import { useEffect, useRef, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useTheme } from '../contexts/ThemeContext'

export default function EpubReader() {
  const { bookId } = useParams()
  const navigate   = useNavigate()
  const { dark, toggle: toggleTheme } = useTheme()

  const viewerRef    = useRef()
  const bookRef      = useRef()
  const renditionRef = useRef()

  const [progress, setProgress]   = useState(0)
  const [bookInfo, setBookInfo]   = useState(null)
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState(false)
  const [showUI, setShowUI]       = useState(true)
  const uiTimer = useRef()

  const resetUI = useCallback(() => {
    setShowUI(true)
    clearTimeout(uiTimer.current)
    uiTimer.current = setTimeout(() => setShowUI(false), 4000)
  }, [])

  useEffect(() => {
    axios.get(`/api/books/${bookId}`).then(r => setBookInfo(r.data)).catch(() => {})

    let cancelled = false
    const token = localStorage.getItem('token')

    // Dynamic import to avoid SSR issues
    import('epubjs').then(({ default: Epub }) => {
      if (cancelled) return
      try {
        bookRef.current = Epub(`/api/books/${bookId}/file`, {
          requestHeaders: { Authorization: `Bearer ${token}` },
        })

        renditionRef.current = bookRef.current.renderTo(viewerRef.current, {
          width: '100%',
          height: '100%',
          flow: 'paginated',
        })

        // Themes
        renditionRef.current.themes.register('dark', {
          body: { background: '#1a1a2e', color: '#e2e8f0' },
        })
        renditionRef.current.themes.register('light', {
          body: { background: '#fdfaf4', color: '#1e293b' },
        })
        renditionRef.current.themes.select(dark ? 'dark' : 'light')

        // Load saved position
        axios.get(`/api/progress/${bookId}`).then(r => {
          if (cancelled) return
          if (r.data.epub_cfi) {
            renditionRef.current.display(r.data.epub_cfi).then(() => setLoading(false))
          } else {
            renditionRef.current.display().then(() => setLoading(false))
          }
        }).catch(() => {
          renditionRef.current.display().then(() => setLoading(false))
        })

        bookRef.current.ready.then(() => {
          bookRef.current.locations.generate(1000)
        })

        renditionRef.current.on('relocated', (location) => {
          const pct = Math.round((location.start.percentage || 0) * 100)
          setProgress(pct)
          const cfi = location.start.cfi
          axios.post(`/api/progress/${bookId}`, {
            current_page: pct,
            total_pages: 100,
            epub_cfi: cfi,
          }).catch(() => {})
        })

        renditionRef.current.on('keyup', (e) => {
          if (e.key === 'ArrowRight') renditionRef.current?.next()
          if (e.key === 'ArrowLeft')  renditionRef.current?.prev()
        })

      } catch {
        if (!cancelled) setError(true)
      }
    }).catch(() => { if (!cancelled) setError(true) })

    resetUI()
    return () => {
      cancelled = true
      clearTimeout(uiTimer.current)
      try { bookRef.current?.destroy() } catch {}
    }
  }, [bookId])

  // Sync theme
  useEffect(() => {
    renditionRef.current?.themes.select(dark ? 'dark' : 'light')
  }, [dark])

  const prev = () => renditionRef.current?.prev()
  const next = () => renditionRef.current?.next()

  return (
    <div className="h-screen flex flex-col bg-parchment-100 dark:bg-dark-void"
      onMouseMove={resetUI} onClick={resetUI}>

      {/* Top bar */}
      <div className={`flex-shrink-0 transition-all duration-300 ${showUI ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <div className="flex items-center gap-3 px-4 h-12 bg-slate-900/80 text-white text-sm"
          onClick={e => e.stopPropagation()}>
          <button onClick={() => navigate('/')}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition flex-shrink-0">
            ← Bibliotheek
          </button>
          {bookInfo && <p className="text-white/60 text-xs truncate flex-1">{bookInfo.title}</p>}
          <div className="flex items-center gap-2 flex-1 max-w-xs">
            <div className="flex-1 h-1 bg-white/20 rounded-full overflow-hidden">
              <div className="h-full bg-ink-400 transition-all" style={{ width: `${progress}%` }} />
            </div>
            <span className="text-white/50 text-xs">{progress}%</span>
          </div>
          <button onClick={toggleTheme}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition flex-shrink-0">
            {dark ? '☀️' : '🌙'}
          </button>
        </div>
      </div>

      {/* EPUB viewer */}
      <div className="flex-1 relative overflow-hidden">
        {loading && !error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 z-10">
            <div className="text-4xl mb-3 animate-pulse">📖</div>
            <p className="text-sm">EPUB laden…</p>
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-red-400 z-10">
            <p className="text-4xl mb-3">⚠️</p>
            <p className="text-sm">EPUB kon niet geladen worden</p>
          </div>
        )}
        <div ref={viewerRef} className="w-full h-full" />
      </div>

      {/* Bottom nav */}
      <div className={`flex-shrink-0 transition-all duration-300 ${showUI ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <div className="flex justify-center gap-4 px-4 py-3 bg-slate-900/80"
          onClick={e => e.stopPropagation()}>
          <button onClick={prev}
            className="px-8 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-semibold transition text-sm">
            ← Vorige
          </button>
          <button onClick={next}
            className="px-8 py-2.5 rounded-2xl bg-ink-600 hover:bg-ink-700 text-white font-semibold transition text-sm">
            Volgende →
          </button>
        </div>
      </div>
    </div>
  )
}