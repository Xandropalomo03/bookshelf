import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { useTheme } from '../contexts/ThemeContext'

const DAY_LABELS = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za']

function StatCard({ label, value, icon }) {
  return (
    <div className="card p-4 flex items-center gap-3">
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
        style={{ background: 'rgba(232,160,69,0.12)' }}
      >
        {icon}
      </div>
      <div>
        <p className="text-2xl font-display font-medium text-slate-900 dark:text-white leading-none">{value}</p>
        <p className="text-xs text-slate-400 dark:text-dark-muted mt-1">{label}</p>
      </div>
    </div>
  )
}

export default function StatsPage() {
  const navigate = useNavigate()
  const { dark, toggle } = useTheme()
  const [summary, setSummary]     = useState(null)
  const [daily, setDaily]         = useState([])
  const [perSeries, setPerSeries] = useState([])
  const [loading, setLoading]     = useState(true)

  useEffect(() => {
    Promise.all([
      axios.get('/api/stats/summary'),
      axios.get('/api/stats/daily?days=30'),
      axios.get('/api/stats/per-series'),
    ]).then(([s, d, ps]) => {
      setSummary(s.data)
      setDaily(d.data.map(r => ({ ...r, label: DAY_LABELS[new Date(r.date).getDay()] })))
      setPerSeries(ps.data)
    }).finally(() => setLoading(false))
  }, [])

  // Nieuw amber-thema palet, consistent met Library/Login
  const gridColor   = dark ? '#2a2440' : '#f5eacc'
  const axisColor   = dark ? '#7a7499' : '#94a3b8'
  const tooltipBg    = dark ? '#1c1829' : '#fff'
  const tooltipBorder = dark ? '#2a2440' : '#f5eacc'

  return (
    <div className="min-h-screen">
      <nav className="sticky top-0 z-40 glass border-b border-parchment-200 dark:border-dark-border">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center gap-4">
          <button onClick={() => navigate('/')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-parchment-100 dark:hover:bg-dark-surface text-slate-700 dark:text-slate-300 text-sm font-medium transition flex-shrink-0">
            ← Bibliotheek
          </button>
          <h1 className="font-display font-medium text-xl text-slate-900 dark:text-white flex-1">📊 Statistieken</h1>
          <button onClick={toggle}
            className="p-2 rounded-xl hover:bg-parchment-100 dark:hover:bg-dark-surface transition text-lg flex-shrink-0">
            {dark ? '☀️' : '🌙'}
          </button>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {loading ? (
          <div className="text-center py-24 text-slate-400">
            <div className="text-4xl mb-3 animate-pulse">📊</div>
            <p>Statistieken laden…</p>
          </div>
        ) : (
          <div className="space-y-8 animate-fade-in">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard label="Pagina's vandaag" value={summary.pages_today} icon="📖" />
              <StatCard label="Pagina's deze week" value={summary.pages_this_week} icon="🗓️" />
              <StatCard label="Leesreeks" value={`${summary.current_streak}d`} icon="🔥" />
              <StatCard label="Totaal gelezen" value={summary.total_pages_read} icon="📚" />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <StatCard label="Boeken in bibliotheek" value={summary.total_books} icon="🗂️" />
              <StatCard label="Gestart" value={summary.books_started} icon="▶️" />
              <StatCard label="Uitgelezen" value={summary.books_finished} icon="✅" />
            </div>

            <div className="card p-5">
              <h2 className="font-display font-medium text-lg text-slate-900 dark:text-white mb-4">
                Pagina's per dag — laatste 30 dagen
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={daily}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }}
                      axisLine={false} tickLine={false} interval={2} />
                    <YAxis tick={{ fontSize: 11, fill: axisColor }}
                      axisLine={false} tickLine={false} width={28} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        background: tooltipBg,
                        border: `1px solid ${tooltipBorder}`,
                        borderRadius: 12, fontSize: 12,
                        color: dark ? '#ede9ff' : '#1e293b',
                      }}
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.date}
                      formatter={(value) => [`${value} pagina's`, '']}
                    />
                    <Bar dataKey="pages" radius={[4, 4, 0, 0]} fill="#e8a045" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {perSeries.length > 0 && (
              <div className="card p-5">
                <h2 className="font-display font-medium text-lg text-slate-900 dark:text-white mb-4">
                  Voortgang per reeks
                </h2>
                <div className="space-y-3">
                  {perSeries.map(s => (
                    <div key={s.series}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{s.series}</span>
                        <span className="text-xs text-slate-400 dark:text-dark-muted">
                          {s.finished}/{s.books} uitgelezen · {s.pct}%
                        </span>
                      </div>
                      <div className="h-2 bg-parchment-200 dark:bg-dark-border rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${s.pct}%`, background: 'linear-gradient(to right, #e8a045, #f5c27a)' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  )
}