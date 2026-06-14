import { useState, useEffect } from 'react'
import axios from 'axios'

export const GRADIENTS = [
  ['#7c3aed','#a78bfa','#4c1d95'],
  ['#0369a1','#38bdf8','#082f49'],
  ['#b45309','#fbbf24','#78350f'],
  ['#be185d','#f472b6','#831843'],
  ['#065f46','#34d399','#022c22'],
  ['#1d4ed8','#60a5fa','#1e3a8a'],
  ['#7e22ce','#c084fc','#4a044e'],
  ['#b91c1c','#f87171','#7f1d1d'],
  ['#0f766e','#2dd4bf','#042f2e'],
]

export function coverColors(series, id) {
  let h = 0
  const s = series || String(id)
  for (let i = 0; i < s.length; i++) h = s.charCodeAt(i) + ((h << 5) - h)
  return GRADIENTS[Math.abs(h) % GRADIENTS.length]
}

// Haalt een beveiligde afbeelding op via axios (met Authorization header)
// en maakt er een object-URL van zodat een <img> deze kan tonen.
export function useAuthedImage(url) {
  const [src, setSrc]     = useState(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!url) { setSrc(null); setError(true); return }
    let objectUrl
    let cancelled = false
    setSrc(null)
    setError(false)

    axios.get(url, { responseType: 'blob' })
      .then(res => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(res.data)
        setSrc(objectUrl)
      })
      .catch(() => { if (!cancelled) setError(true) })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [url])

  return { src, error }
}

export function BookCover({ book, refreshKey }) {
  const url = `/api/books/${book.id}/cover${refreshKey != null ? `?v=${refreshKey}` : ''}`
  const { src, error } = useAuthedImage(url)
  const [c1, c2, c3] = coverColors(book.series, book.id)
  const pct = book.total_pages > 0
    ? Math.round(((book.current_page || 1) / book.total_pages) * 100) : 0

  return (
    <div className="aspect-[2/3] rounded-xl relative overflow-hidden shadow-lg"
      style={{ background: `linear-gradient(160deg,${c1} 0%,${c2} 60%,${c3} 100%)` }}>

      {!error && (
        <img
          src={src || undefined}
          alt={book.title}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${src ? 'opacity-100' : 'opacity-0'}`}
        />
      )}

      {(error || !src) && (
        <>
          <div className="absolute inset-0 opacity-10"
            style={{ backgroundImage: 'repeating-linear-gradient(45deg,transparent,transparent 8px,rgba(255,255,255,.15) 8px,rgba(255,255,255,.15) 9px)' }} />
          <div className="absolute left-0 top-0 bottom-0 w-2 bg-black/20" />
          <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center">
            {book.series && (
              <p className="text-white/60 text-[10px] font-semibold uppercase tracking-widest mb-2 w-full truncate px-1">
                {book.series}
              </p>
            )}
            {book.volume != null && (
              <p className="text-white font-display font-bold text-5xl leading-none drop-shadow-lg">{book.volume}</p>
            )}
          </div>
        </>
      )}

      {pct > 0 && (
        <div className="book-progress-bar">
          <div className="book-progress-bar-fill" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  )
}