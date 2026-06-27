import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ThemeProvider } from './contexts/ThemeContext'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import Login from './pages/Login'
import Library from './pages/Library'
import SeriesPage from './pages/SeriesPage'
import StatsPage from './pages/StatsPage'
import Reader from './pages/Reader'
import EpubReader from './pages/EpubReader'

function ProtectedRoute({ children }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/login" replace />
}

function AppRoutes() {
  const { user } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/"                  element={<ProtectedRoute><Library /></ProtectedRoute>} />
      <Route path="/series/:seriesName" element={<ProtectedRoute><SeriesPage /></ProtectedRoute>} />
      <Route path="/stats"             element={<ProtectedRoute><StatsPage /></ProtectedRoute>} />
      <Route path="/read/:bookId"      element={<ProtectedRoute><Reader /></ProtectedRoute>} />
      <Route path="/read-epub/:bookId" element={<ProtectedRoute><EpubReader /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}