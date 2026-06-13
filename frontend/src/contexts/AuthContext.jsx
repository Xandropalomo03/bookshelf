import { createContext, useContext, useState, useEffect } from 'react'
import axios from 'axios'

const AuthContext = createContext(null)

const savedToken = localStorage.getItem('token')
if (savedToken) axios.defaults.headers.common['Authorization'] = `Bearer ${savedToken}`

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) { setLoading(false); return }
    axios.get('/api/auth/me')
      .then(r => setUser(r.data))
      .catch(() => {
        localStorage.removeItem('token')
        delete axios.defaults.headers.common['Authorization']
      })
      .finally(() => setLoading(false))
  }, [])

  const login = async (username, password) => {
    const form = new FormData()
    form.append('username', username)
    form.append('password', password)
    const r = await axios.post('/api/auth/login', form)
    localStorage.setItem('token', r.data.access_token)
    axios.defaults.headers.common['Authorization'] = `Bearer ${r.data.access_token}`
    const me = await axios.get('/api/auth/me')
    setUser(me.data)
    return me.data
  }

  const logout = () => {
    localStorage.removeItem('token')
    delete axios.defaults.headers.common['Authorization']
    setUser(null)
  }

  const updatePreferences = async (prefs) => {
    const r = await axios.put('/api/users/me/preferences', { preferences: prefs })
    setUser(u => ({ ...u, preferences: r.data.preferences }))
    return r.data.preferences
  }

  if (loading) return (
    <div className="min-h-screen bg-parchment-50 dark:bg-dark-void flex items-center justify-center">
      <div className="text-4xl animate-pulse">📚</div>
    </div>
  )

  return (
    <AuthContext.Provider value={{ user, login, logout, updatePreferences }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
