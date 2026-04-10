import React, { useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuthStore } from '../stores/useAuthStore'
import { GoogleLogin } from '@react-oauth/google'
import NavBar from '../components/NavBar'
import Footer from '../components/Footer'

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#fff' },
  main: { flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr' },

  // ── Left: image ─────────────────────────────────
  imagePanel: {
    background: 'linear-gradient(135deg, #0f2419 0%, #1a3c34 40%, #2d5a47 70%, #1a3c34 100%)',
    display: 'flex', flexDirection: 'column', justifyContent: 'flex-end',
    padding: '48px', position: 'relative', overflow: 'hidden',
  },
  panelTitle: { fontSize: 32, fontWeight: 700, color: '#fff', marginBottom: 10, lineHeight: 1.2, position: 'relative' },
  panelSub: { fontSize: 15, color: '#86efac', position: 'relative' },

  // ── Right: form ─────────────────────────────────
  formPanel: {
    display: 'flex', flexDirection: 'column', justifyContent: 'center',
    alignItems: 'center', padding: '60px 48px',
  },
  formInner: { width: '100%', maxWidth: 420 },
  title: { fontSize: 28, fontWeight: 700, color: '#111', marginBottom: 6, letterSpacing: '-0.02em' },
  subtitle: { fontSize: 14, color: '#6b7280', marginBottom: 32, lineHeight: 1.5 },

  label: { display: 'block', fontSize: 13, fontWeight: 500, color: '#374151', marginBottom: 6 },
  input: {
    width: '100%', padding: '10px 14px', fontSize: 14, color: '#111',
    border: '1px solid #d1d5db', borderRadius: 8, outline: 'none',
    transition: 'border-color 0.15s', background: '#fff',
    boxSizing: 'border-box',
  },
  field: { marginBottom: 18 },

  btnPrimary: {
    width: '100%', padding: '11px', fontSize: 14, fontWeight: 600,
    color: '#fff', background: '#1a3c34', border: 'none', borderRadius: 8,
    cursor: 'pointer', marginBottom: 12, transition: 'opacity 0.15s',
  },
  btnGoogle: {
    width: '100%', padding: '11px', fontSize: 14, fontWeight: 500,
    color: '#374151', background: '#fff', border: '1px solid #d1d5db',
    borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center',
    justifyContent: 'center', gap: 10, marginBottom: 20, transition: 'background 0.15s',
  },
  footerText: { textAlign: 'center', fontSize: 13, color: '#6b7280' },
  footerLink: { color: '#111', fontWeight: 600, textDecoration: 'none' },
  error: {
    background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 8,
    padding: '10px 14px', fontSize: 13, color: '#dc2626', marginBottom: 16,
  },
  googleWrap: { display: 'flex', justifyContent: 'center', marginBottom: 12 },
}

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
    <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>
    <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
  </svg>
)

const SignUpPage: React.FC = () => {
  const { signUp, googleSignIn, loading } = useAuthStore()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState<string | null>(null)
  const [useGoogleWidget, setUseGoogleWidget] = useState(false)

  const handleSubmit = async () => {
    if (!form.username || !form.email || !form.password || !form.confirm) return setError('Please fill in all fields')
    if (form.password !== form.confirm) return setError('Passwords do not match')
    if (form.password.length < 6) return setError('Password must be at least 6 characters')
    setError(null)
    await signUp(form.username, form.password, form.email, '', '')
    const { loading: l } = useAuthStore.getState()
    if (!l) navigate('/signin')
  }

  const handleGoogleSuccess = async (cred: { credential?: string }) => {
    if (!cred.credential) return
    await googleSignIn(cred.credential)
    const { user } = useAuthStore.getState()
    if (user) navigate('/')
  }

  const focus = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = '#1a3c34')
  const blur = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = '#d1d5db')

  return (
    <div style={s.page}>
      <NavBar />

      <main style={s.main}>
        {/* ── Image panel (left) ── */}
        <div style={s.imagePanel}>
          <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.15 }} viewBox="0 0 600 700" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
            <ellipse cx="300" cy="500" rx="400" ry="350" fill="#4ade80" />
            <ellipse cx="100" cy="300" rx="200" ry="350" fill="#16a34a" />
            <ellipse cx="500" cy="200" rx="180" ry="280" fill="#15803d" />
          </svg>
          <h2 style={s.panelTitle}>Get Started<br />with Us</h2>
          <p style={s.panelSub}>Transform your website with one click !</p>
        </div>

        {/* ── Form panel (right) ── */}
        <div style={s.formPanel}>
          <div style={s.formInner}>
            <h1 style={s.title}>Create an account</h1>
            <p style={s.subtitle}>Enter your information below to create your account</p>

            {error && <div style={s.error}>{error}</div>}

            <div style={s.field}>
              <label style={s.label}>User name</label>
              <input
                style={s.input}
                placeholder="Enter your user name"
                value={form.username}
                onChange={e => setForm(p => ({ ...p, username: e.target.value }))}
                onFocus={focus} onBlur={blur}
                autoComplete="username" spellCheck={false}
              />
            </div>

            <div style={s.field}>
              <label style={s.label}>Email</label>
              <input
                style={s.input}
                type="email"
                placeholder="Enter your email"
                value={form.email}
                onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                onFocus={focus} onBlur={blur}
                autoComplete="email"
              />
            </div>

            <div style={s.field}>
              <label style={s.label}>Password</label>
              <input
                style={s.input}
                type="password"
                placeholder="••••••••"
                value={form.password}
                onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                onFocus={focus} onBlur={blur}
                autoComplete="new-password"
              />
            </div>

            <div style={s.field}>
              <label style={s.label}>Confirm password</label>
              <input
                style={{
                  ...s.input,
                  borderColor: form.confirm && form.confirm !== form.password ? '#fca5a5' : '#d1d5db',
                }}
                type="password"
                placeholder="••••••••"
                value={form.confirm}
                onChange={e => setForm(p => ({ ...p, confirm: e.target.value }))}
                onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                onFocus={focus} onBlur={blur}
                autoComplete="new-password"
              />
            </div>

            <button
              style={{ ...s.btnPrimary, opacity: loading ? 0.6 : 1 }}
              onClick={handleSubmit}
              disabled={loading}
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </button>

            {useGoogleWidget ? (
              <div style={s.googleWrap}>
                <GoogleLogin onSuccess={handleGoogleSuccess} onError={() => setUseGoogleWidget(false)} />
              </div>
            ) : (
              <button
                style={s.btnGoogle}
                onClick={() => setUseGoogleWidget(true)}
                onMouseEnter={e => (e.currentTarget.style.background = '#f9fafb')}
                onMouseLeave={e => (e.currentTarget.style.background = '#fff')}
              >
                <GoogleIcon />
                Sign up with Google
              </button>
            )}

            <p style={s.footerText}>
              Aready have an account?{' '}
              <a href="/signin" style={s.footerLink}>Sign in</a>
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default SignUpPage
