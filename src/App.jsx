import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Auth from './pages/Auth'
import Chat from './pages/Chat'

function App() {
  const { user, loading } = useAuth()
  if (loading) return (
    <div className="loader-wrap">
      <div className="spinner"></div>
    </div>
  )
  return (
    <Routes>
      <Route path="/auth" element={!user ? <Auth /> : <Navigate to="/" />} />
      <Route path="/*" element={user ? <Chat /> : <Navigate to="/auth" />} />
    </Routes>
  )
}

export default App
