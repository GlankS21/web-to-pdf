import React, { useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuthStore } from '../stores/useAuthStore'
import { GoogleLogin } from '@react-oauth/google'
import NavBar from '../components/NavBar'
import Footer from '../components/Footer'

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#fff' },
  main: { flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr' },

  // ── Left: form ────────────────────────────────────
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
  rememberRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  checkLabel: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#374151', cursor: 'pointer' },
  forgotLink: { fontSize: 13, color: '#6b7280', textDecoration: 'none' },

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
  terms: { textAlign: 'center', fontSize: 12, color: '#9ca3af', marginTop: 24, lineHeight: 1.6 },
  termsLink: { color: '#6b7280', textDecoration: 'underline' },
  error: {
    background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 8,
    padding: '10px 14px', fontSize: 13, color: '#dc2626', marginBottom: 16,
  },

  // ── Right: image ───────────────────────────────────
  imagePanel: {
    background: 'linear-gradient(135deg, #0f2419 0%, #1a3c34 40%, #2d5a47 70%, #1a3c34 100%)',
    display: 'flex', flexDirection: 'column', justifyContent: 'flex-end',
    padding: '48px', position: 'relative', overflow: 'hidden',
  },
  imagePanelOverlay: {
    position: 'absolute', inset: 0,
    background: 'url("data:image/svg+xml,%3Csvg width=\'400\' height=\'400\' viewBox=\'0 0 400 400\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cellipse cx=\'200\' cy=\'350\' rx=\'300\' ry=\'200\' fill=\'%23ffffff08\'/%3E%3Cellipse cx=\'100\' cy=\'200\' rx=\'150\' ry=\'250\' fill=\'%23ffffff05\'/%3E%3C/svg%3E")',
  },
  panelTitle: { fontSize: 32, fontWeight: 700, color: '#fff', marginBottom: 10, lineHeight: 1.2, position: 'relative' },
  panelSub: { fontSize: 15, color: '#86efac', position: 'relative' },
  googleWrap: { display: 'flex', justifyContent: 'center', marginBottom: 12 },
}

// Google icon SVG
const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
    <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>
    <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
  </svg>
)

const SignInPage: React.FC = () => {
  const { signIn, googleSignIn, loading } = useAuthStore()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', password: '' })
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [useGoogleWidget, setUseGoogleWidget] = useState(false)

  const handleSubmit = async () => {
    if (!form.username || !form.password) return setError('Please fill in all fields')
    setError(null)
    await signIn(form.username, form.password)
    const { user } = useAuthStore.getState()
    if (user) navigate('/')
  }

  const handleGoogleSuccess = async (cred: { credential?: string }) => {
    if (!cred.credential) return
    await googleSignIn(cred.credential)
    const { user } = useAuthStore.getState()
    if (user) navigate('/')
  }

  return (
    <div style={s.page}>
      <NavBar />

      <main style={s.main}>
        {/* ── Form panel ── */}
        <div style={s.formPanel}>
          <div style={s.formInner}>
            <h1 style={s.title}>Login to your account</h1>
            <p style={s.subtitle}>Enter your user name and password below<br />to login to your account</p>

            {error && <div style={s.error}>{error}</div>}

            <div style={s.field}>
              <label style={s.label}>User name</label>
              <input
                style={s.input}
                placeholder="Enter your user name"
                value={form.username}
                onChange={e => setForm(p => ({ ...p, username: e.target.value }))}
                onFocus={e => (e.target.style.borderColor = '#1a3c34')}
                onBlur={e => (e.target.style.borderColor = '#d1d5db')}
                autoComplete="username"
                spellCheck={false}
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
                onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                onFocus={e => (e.target.style.borderColor = '#1a3c34')}
                onBlur={e => (e.target.style.borderColor = '#d1d5db')}
                autoComplete="current-password"
              />
            </div>

            <div style={s.rememberRow}>
              <label style={s.checkLabel}>
                <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />
                Remember Me
              </label>
              <a href="/forgot-password" style={s.forgotLink}
                onMouseEnter={e => (e.currentTarget.style.color = '#111')}
                onMouseLeave={e => (e.currentTarget.style.color = '#6b7280')}
              >
                Forgot Password?
              </a>
            </div>

            <button
              style={{ ...s.btnPrimary, opacity: loading ? 0.6 : 1 }}
              onClick={handleSubmit}
              disabled={loading}
            >
              {loading ? 'Logging in...' : 'Login'}
            </button>

            {/* Google login */}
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
              Don't have any account?{' '}
              <a href="/signup" style={s.footerLink}>Sign up</a>
            </p>

            <p style={s.terms}>
              By clicking continue, you agree to our{' '}
              <a href="#" style={s.termsLink}>Terms of Service</a>{' '}
              and <a href="#" style={s.termsLink}>Privacy Policy</a>.
            </p>
          </div>
        </div>

        {/* ── Image panel ── */}
        <div style={s.imagePanel}>
          <div style={s.imagePanelOverlay} />
          {/* decorative leaf shapes */}
          <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.15 }} viewBox="0 0 600 700" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
            <ellipse cx="300" cy="500" rx="400" ry="350" fill="#4ade80" />
            <ellipse cx="100" cy="300" rx="200" ry="350" fill="#16a34a" />
            <ellipse cx="500" cy="200" rx="180" ry="280" fill="#15803d" />
          </svg>
          <h2 style={s.panelTitle}>Welcome to<br />WEB CONVERT</h2>
          <p style={s.panelSub}>Transform your website with one click !</p>
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default SignInPage
