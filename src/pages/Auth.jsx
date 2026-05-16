import { useState } from 'react'
import { useAuth } from '../context/AuthContext'

export default function Auth() {
  const { login, register } = useAuth()
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handle = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }))

  const submit = async e => {
    e.preventDefault(); setError(''); setLoading(true)
    try {
      if (mode === 'login') await login(form.email, form.password)
      else await register(form.name, form.email, form.password)
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong')
    } finally { setLoading(false) }
  }

  return (
    <div className="auth-bg">
      <div className="auth-blobs"><div className="blob b1"/><div className="blob b2"/><div className="blob b3"/></div>
      <div className="auth-card glass">
        <div className="auth-logo"><i className="fas fa-comments"/><span>ChatSphere</span></div>
        <h2>{mode === 'login' ? 'Welcome back' : 'Create account'}</h2>
        <p className="auth-sub">{mode === 'login' ? 'Sign in to continue chatting' : 'Join ChatSphere today'}</p>
        {error && <div className="alert-error"><i className="fas fa-exclamation-circle"/>{error}</div>}
        <form onSubmit={submit}>
          {mode === 'register' && (
            <div className="field">
              <label>Full Name</label>
              <div className="input-wrap"><i className="fas fa-user"/><input name="name" value={form.name} onChange={handle} placeholder="Your name" required /></div>
            </div>
          )}
          <div className="field">
            <label>Email</label>
            <div className="input-wrap"><i className="fas fa-envelope"/><input name="email" type="email" value={form.email} onChange={handle} placeholder="you@example.com" required /></div>
          </div>
          <div className="field">
            <label>Password</label>
            <div className="input-wrap"><i className="fas fa-lock"/><input name="password" type="password" value={form.password} onChange={handle} placeholder="••••••••" required /></div>
          </div>
          <button className="btn-primary btn-full" type="submit" disabled={loading}>
            {loading ? <><i className="fas fa-spinner fa-spin"/> Please wait...</> : <>{mode === 'login' ? 'Sign In' : 'Create Account'} <i className="fas fa-arrow-right"/></>}
          </button>
        </form>
        <p className="auth-switch">
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <span onClick={() => { setMode(m => m === 'login' ? 'register' : 'login'); setError('') }}>
            {mode === 'login' ? 'Sign up' : 'Sign in'}
          </span>
        </p>
      </div>
    </div>
  )
}
