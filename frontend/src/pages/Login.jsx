import { useState } from 'react'
import Icon from '../components/Icon.jsx'
import Logo from '../components/Logo.jsx'
import { useAuth, homeFor } from '../lib/auth.jsx'

export default function Login({ onNavigate }) {
  const { login, loading } = useAuth()
  const [role, setRole] = useState('officer')
  const [username, setUsername] = useState('officer@demo.in')
  const [password, setPassword] = useState('officer123')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  const roleAccount = (next) => {
    setRole(next)
    setUsername(`${next}@demo.in`)
    setPassword(`${next}123`)
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    try {
      const user = await login(username, password)
      onNavigate(homeFor(user.role))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="login-page">
      <div className="login-landscape" aria-hidden="true">
        <div className="field-lines"></div>
        <div className="login-compass"><Icon name="compass" size={36} /></div>
      </div>
      <header className="login-header"><Logo light /><div className="pilot-badge">Pilot: Sangrur + Tarn Taran</div></header>
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-card-heading">
          <span className="eyebrow">Residue intelligence for Punjab</span>
          <h1 id="login-title">Good decisions start here.</h1>
        </div>
        <div className="role-tabs" role="tablist" aria-label="Demo role">
          {['officer', 'farmer', 'buyer'].map(item => (
            <button type="button" role="tab" aria-selected={role === item} className={role === item ? 'active' : ''} key={item} onClick={() => roleAccount(item)}>
              {item === 'officer' ? 'Officer' : item === 'farmer' ? 'Farmer' : 'Buyer'}
            </button>
          ))}
        </div>
        <form onSubmit={submit}>
          <label>Email
            <input value={username} onChange={e => setUsername(e.target.value)} type="email" autoComplete="username" required />
          </label>
          <label>Password
            <div className="password-field">
              <input value={password} onChange={e => setPassword(e.target.value)} type={showPassword ? 'text' : 'password'} autoComplete="current-password" required />
              <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button>
            </div>
          </label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="primary-button login-button" type="submit" disabled={loading}>{loading ? 'Signing in…' : 'Log in'} <Icon name="arrow" /></button>
        </form>
        <div className="login-divider"><span>or continue with</span></div>
        <div className="social-actions">
          <button type="button">Sign in with OTP</button>
          <button type="button"><span className="google-g">G</span> Google</button>
        </div>
        <div className="language-links" aria-label="Language">
          <button>ਪੰਜਾਬੀ</button><button>हिन्दी</button><button className="active">English</button>
        </div>
      </section>
      <footer className="login-footer">
        <span><strong>3</strong> pilot districts</span>
        <span><strong>10–20</strong> harvest days</span>
        <span><strong>1</strong> shared decision</span>
      </footer>
    </div>
  )
}
