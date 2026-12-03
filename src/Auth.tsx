
import { useState } from 'react'
import { supabase } from './supabase'
import './styles/Auth.css'

type AuthProps = {
  onLogin: () => void
  initialMode?: 'login' | 'signup'
}
function Auth({ onLogin, initialMode = 'signup' }: AuthProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const handleAuth = async () => {
    setMessage('')
    setLoading(true)

    try {
      if (mode === 'signup') {
        if (!name.trim()) {
          setMessage('Please enter your full name.')
          setLoading(false)
          return
        }

        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name },
          },
        })

        if (error) throw error

        setMessage('Account created. Check your email for confirmation.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })

        if (error) throw error
        onLogin()
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Something went wrong.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <img
          src={`${import.meta.env.BASE_URL}kibs-business-manager.png`}  
            alt="Kibs Business Manager Logo"
            style={{
              width: '110px',
              height: '110px',
              objectFit: 'contain',
              borderRadius: '18px',
              marginBottom: '12px',
            }}
          />

          <h1>Kibs Business Manager</h1>
          <p>Manage your business with confidence.</p>
        </div>

        <h2>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h2>

        {mode === 'signup' && (
          <input
            type="text"
            placeholder="Full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}

        <input
          type="email"
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <div className="auth-password-wrapper">
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <button
            type="button"
            className="auth-eye-button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            title={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? '🙈' : '👁️'}
          </button>
        </div>

        <button onClick={handleAuth} disabled={loading}>
          {loading
            ? 'Please wait...'
            : mode === 'signup'
              ? 'Create Account'
              : 'Login'}
        </button>

        {message && <p className="auth-message">{message}</p>}

        <p className="auth-switch">
          {mode === 'signup' ? 'Already have an account?' : 'New to Kibs?'}
          <button
            className="auth-toggle"
            onClick={() => {
              setMode(mode === 'signup' ? 'login' : 'signup')
              setMessage('')
            }}
          >
            {mode === 'signup' ? 'Login' : 'Create account'}
          </button>
        </p>
      </div>
    </div>
  )
}

export default Auth
