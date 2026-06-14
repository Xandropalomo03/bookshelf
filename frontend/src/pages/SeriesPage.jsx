import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'
import { BookCard, EditModal } from '../components/BookCard'

export default function SeriesPage() {
  const { seriesName } = useParams()
  const decoded = decodeURIComponent(seriesName)
  const navigate = useNavigate()
  const { user } = useAuth()
  const { dark, toggle } = useTheme()

  const [books, setBooks]       = useState([])
  const [loading, setLoading]   = useState(true)
  const [editBook, setEditBook] = useState(null)

  const fetchBooks = async () => {
    try {
      const r = await axios.get('/api/books')
      setBooks(r.data.filter(b => (b.series?.trim() || 'Overige') === decoded))
    } finally { setLoading(false) }
  }
  useEffect(() => { fetchBooks() }, [decoded])

  const sorted = [...books].sort((a, b) => (a.volume ?? 999999) - (b.volume ?? 999999))

  return (
    <div className="min-h-screen">
      <nav className="sticky top-0 z-40 glass border-b border-parchment-200 dark:border-dark-border">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
          <button onClick={() => navigate('/')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-parchment-100 dark:hover:bg-dark-surface text-slate-700 dark:text-slate-300 text-sm font-medium transition flex-shrink-0">
            ← Bibliotheek
          </button>
          <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white truncate flex-1">
            {decoded}
          </h1>
          <button onClick={toggle}
            className="p-2 rounded-xl hover:bg-parchment-100 dark:hover:bg-dark-surface transition text-lg flex-shrink-0">
            {dark ? '☀️' : '🌙'}
          </button>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {loading ? (
          <div className="text-center py-24 text-slate-400">
            <div className="text-4xl mb-3 animate-pulse">📚</div>
            <p>Laden…</p>
          </div>
        ) : sorted.length === 0 ? (
          <div className="text-center py-24">
            <div className="text-5xl mb-4">📖</div>
            <p className="text-xl font-semibold text-slate-700 dark:text-slate-300">Geen boeken gevonden in deze reeks</p>
          </div>
        ) : (
          <>
            <p className="text-sm text-slate-400 dark:text-dark-muted mb-4">
              {sorted.length} {sorted.length === 1 ? 'volume' : 'volumes'}
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-4">
              {sorted.map(book => (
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
          </>
        )}
      </main>

      {editBook && <EditModal book={editBook} onClose={() => setEditBook(null)} onSaved={fetchBooks} />}
    </div>
  )
}