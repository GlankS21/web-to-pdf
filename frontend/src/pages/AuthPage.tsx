import React, { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { GoogleLogin } from '@react-oauth/google'
import { useAuthStore } from '../stores/useAuthStore'
import NavBar from '../components/NavBar'
import Footer from '../components/Footer'
import bgImage from '../assets/background.webp'

/* ── constants ────────────────────────────────────────────────── */
const GREEN  = '#1a3c34'
const EASE   = 'cubic-bezier(0.4, 0, 0.2, 1)'
const DUR    = '0.65s'


/* ── Shared sub-components ────────────────────────────────────── */
const inputBase: React.CSSProperties = {
  width: '100%', padding: '11px 14px', fontSize: 14, color: '#111',
  border: '1px solid #d1d5db', borderRadius: 8, outline: 'none',
  background: '#fff', boxSizing: 'border-box', fontFamily: 'inherit',
  transition: 'border-color 0.15s',
}
const fi = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = GREEN)
const fb = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = '#d1d5db')

const Lbl: React.FC<React.PropsWithChildren> = ({ children }) => (
  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#374151', marginBottom: 6 }}>
    {children}
  </label>
)

const Err: React.FC<{ msg: string | null }> = ({ msg }) =>
  msg ? (
    <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#dc2626', marginBottom: 14 }}>
      {msg}
    </div>
  ) : null

const PrimaryBtn: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ children, ...p }) => (
  <button {...p} style={{
    width: '100%', padding: '11px', fontSize: 14, fontWeight: 600, color: '#fff',
    background: GREEN, border: 'none', borderRadius: 8, cursor: 'pointer',
    marginBottom: 14, opacity: p.disabled ? 0.6 : 1,
    transition: 'opacity 0.15s', fontFamily: 'inherit',
  }}>
    {children}
  </button>
)

const Divider = () => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '2px 0 14px' }}>
    <div style={{ flex: 1, height: 1, background: '#e5e7eb' }} />
    <span style={{ fontSize: 12, color: '#9ca3af', whiteSpace: 'nowrap' }}>Or continue with</span>
    <div style={{ flex: 1, height: 1, background: '#e5e7eb' }} />
  </div>
)

const GoogleBtn: React.FC<{ onSuccess: (r: { credential?: string }) => void }> = ({ onSuccess }) => (
  <div style={{ marginBottom: 18 }}>
    <GoogleLogin onSuccess={onSuccess} width="100%" />
  </div>
)

/* ── Image panel (slides on top of form track) ────────────────── */
const ImagePanel: React.FC<{ isSignUp: boolean }> = ({ isSignUp }) => (
  <div style={{
    position: 'absolute', top: 0, bottom: 0, width: '50%',
    left: isSignUp ? '0%' : '50%',
    transition: `left ${DUR} ${EASE}`,
    willChange: 'left',
    background: '#f9fafb',  // matches page bg — image appears as floating card
    padding: '20px',
    zIndex: 10, pointerEvents: 'none',
  }}>
    {/* Rounded image card */}
    <div style={{
      width: '100%', height: '100%', borderRadius: 16, overflow: 'hidden',
      backgroundImage: `url(${bgImage})`,
      backgroundSize: 'cover', backgroundPosition: 'center',
      position: 'relative',
    }}>
      {/* dark gradient overlay */}
      <div style={{
        position: 'absolute', inset: 0,
        background: 'linear-gradient(to top, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.2) 55%, rgba(0,0,0,0.05) 100%)',
      }} />

      {/* decorative white frame */}
      <div style={{
        position: 'absolute', top: '10%', left: '8%', width: '48%', height: '48%',
        border: '1.5px solid rgba(255,255,255,0.55)', borderRadius: 6,
      }} />

      {/* "Welcome" text — signin mode */}
      <div style={{
        position: 'absolute', bottom: 40, left: 40, right: 40, zIndex: 1,
        opacity:    isSignUp ? 0 : 1,
        transform:  isSignUp ? 'translateY(14px)' : 'translateY(0)',
        transition: `opacity 0.3s ${EASE} ${isSignUp ? '0s' : '0.32s'}, transform 0.3s ${EASE} ${isSignUp ? '0s' : '0.32s'}`,
      }}>
        <h2 style={{ fontSize: 28, fontWeight: 700, color: '#fff', marginBottom: 6, lineHeight: 1.25 }}>
          Welcome to<br />WEB CONVERT
        </h2>
        <p style={{ fontSize: 14, color: '#86efac' }}>Transform your website with one click !</p>
      </div>

      {/* "Get Started" text — signup mode */}
      <div style={{
        position: 'absolute', bottom: 40, left: 40, right: 40, zIndex: 1,
        opacity:    isSignUp ? 1 : 0,
        transform:  isSignUp ? 'translateY(0)' : 'translateY(14px)',
        transition: `opacity 0.3s ${EASE} ${isSignUp ? '0.32s' : '0s'}, transform 0.3s ${EASE} ${isSignUp ? '0.32s' : '0s'}`,
      }}>
        <h2 style={{ fontSize: 28, fontWeight: 700, color: '#fff', marginBottom: 6, lineHeight: 1.25 }}>
          Get Started<br />with Us
        </h2>
        <p style={{ fontSize: 14, color: '#86efac' }}>Transform your website with one click !</p>
      </div>
    </div>
  </div>
)

/* ── Main page ────────────────────────────────────────────────── */
const AuthPage: React.FC = () => {
  const location = useLocation()
  const navigate  = useNavigate()
  const isSignUp  = location.pathname === '/signup'

  const { signIn, signUp, googleSignIn, loading } = useAuthStore()

  // sign-in state
  const [siForm, setSiForm]         = useState({ username: '', password: '' })
  const [siRemember, setSiRemember] = useState(false)
  const [siError, setSiError]       = useState<string | null>(null)

  // sign-up state
  const [suForm, setSuForm]   = useState({ username: '', email: '', password: '', confirm: '' })
  const [suError, setSuError] = useState<string | null>(null)

  const goSignUp = () => { setSiError(null); navigate('/signup') }
  const goSignIn = () => { setSuError(null); navigate('/signin') }

  const handleSignIn = async () => {
    if (!siForm.username || !siForm.password) return setSiError('Please fill in all fields')
    setSiError(null)
    await signIn(siForm.username, siForm.password)
    if (useAuthStore.getState().user) navigate('/')
  }

  const handleSignUp = async () => {
    if (!suForm.username || !suForm.email || !suForm.password || !suForm.confirm) return setSuError('Please fill in all fields')
    if (suForm.password !== suForm.confirm) return setSuError('Passwords do not match')
    if (suForm.password.length < 6) return setSuError('Password must be at least 6 characters')
    setSuError(null)
    await signUp(suForm.username, suForm.password, suForm.email, '', '')
    // Only navigate on successful sign-up (no user means signup failed)
    if (!useAuthStore.getState().loading && !useAuthStore.getState().user) navigate('/signin')
  }

  const handleGoogle = async (res: { credential?: string }) => {
    if (!res.credential) return
    await googleSignIn(res.credential)
    if (useAuthStore.getState().user) navigate('/')
  }

  // Form slot: each slot is 100% wide within the slider track (200% total).
  // The form content sits only in the half NOT covered by the image panel.
  // signin slot → content in LEFT  50%  (image covers right)
  // signup slot → content in RIGHT 50%  (image covers left)
  const slotStyle = (side: 'left' | 'right'): React.CSSProperties => ({
    width: '50%', height: '100%', flexShrink: 0,
    background: '#fff',
    display: 'flex',
    justifyContent: side === 'left' ? 'flex-start' : 'flex-end',
    alignItems: 'stretch',
  })

  const formInner: React.CSSProperties = {
    width: '50%', minWidth: 320, maxWidth: 480,
    padding: '52px 48px',
    display: 'flex', flexDirection: 'column', justifyContent: 'center',
    overflowY: 'auto',
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#f9fafb' }}>
      <style>{`
        .auth-sw { background:none;border:none;color:${GREEN};font-weight:600;font-size:13px;cursor:pointer;padding:0;font-family:inherit;text-decoration:underline;text-underline-offset:3px; }
        .auth-sw:hover { opacity:.7; }
        .auth-forgot { font-size:13px;color:#6b7280;text-decoration:none;transition:color .15s; }
        .auth-forgot:hover { color:#111; }
        @media(max-width:860px){
          .auth-main { padding:16px !important; }
          .auth-img-panel { display:none !important; }
          .auth-slot { width:100% !important; justify-content:center !important; }
          .auth-form-inner { width:100% !important; max-width:100% !important; }
        }
      `}</style>

      <NavBar />

      <main className="auth-main" style={{ flex: 1, padding: '32px 130px 48px' }}>
        {/* ── clip container ── */}
        <div style={{
          position: 'relative', overflow: 'hidden',
          minHeight: 620, borderRadius: 12,
          background: '#fff',
          boxShadow: '0 1px 16px rgba(0,0,0,0.07)',
        }}>

          {/* ══ Form slider track (200% wide) ══════════════════════ */}
          <div style={{
            display: 'flex', width: '200%', height: '100%',
            transform: isSignUp ? 'translateX(-50%)' : 'translateX(0%)',
            transition: `transform ${DUR} ${EASE}`,
            willChange: 'transform',
          }}>

            {/* ── SIGN-IN slot ── */}
            <div style={slotStyle('left')} className="auth-slot">
              <div style={formInner} className="auth-form-inner">
                <h1 style={{ fontSize: 26, fontWeight: 700, color: '#111', marginBottom: 6, letterSpacing: '-0.02em' }}>
                  Login to your account
                </h1>
                <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 24, lineHeight: 1.5 }}>
                  Enter your user name and password below to login to your account
                </p>

                <Err msg={siError} />

                <div style={{ marginBottom: 14 }}>
                  <Lbl>User name</Lbl>
                  <input style={inputBase} placeholder="Enter your user name"
                    value={siForm.username} onChange={e => setSiForm(p => ({ ...p, username: e.target.value }))}
                    onFocus={fi} onBlur={fb} autoComplete="username" spellCheck={false} />
                </div>

                <div style={{ marginBottom: 10 }}>
                  <Lbl>Password</Lbl>
                  <input style={inputBase} type="password" placeholder="••••••••"
                    value={siForm.password} onChange={e => setSiForm(p => ({ ...p, password: e.target.value }))}
                    onKeyDown={e => e.key === 'Enter' && handleSignIn()}
                    onFocus={fi} onBlur={fb} autoComplete="current-password" />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#374151', cursor: 'pointer' }}>
                    <input type="checkbox" checked={siRemember} onChange={e => setSiRemember(e.target.checked)} />
                    Remember Me
                  </label>
                  <a href="/forgot-password" className="auth-forgot">Forgot Password?</a>
                </div>

                <PrimaryBtn onClick={handleSignIn} disabled={loading}>
                  {loading ? 'Logging in…' : 'Login'}
                </PrimaryBtn>

                <Divider />

                <GoogleBtn onSuccess={handleGoogle} />

                <p style={{ textAlign: 'center', fontSize: 13, color: '#6b7280', marginBottom: 14 }}>
                  Don't have any account?{' '}
                  <button className="auth-sw" onClick={goSignUp}>Sign up</button>
                </p>

                <p style={{ textAlign: 'center', fontSize: 11, color: '#9ca3af', lineHeight: 1.6 }}>
                  By clicking continue, you agree to our{' '}
                  <a href="#" style={{ color: '#6b7280', textDecoration: 'underline' }}>Terms of Service</a>{' '}
                  and <a href="#" style={{ color: '#6b7280', textDecoration: 'underline' }}>Privacy Policy</a>.
                </p>
              </div>
            </div>

            {/* ── SIGN-UP slot ── */}
            <div style={slotStyle('right')} className="auth-slot">
              <div style={formInner} className="auth-form-inner">
                <h1 style={{ fontSize: 26, fontWeight: 700, color: '#111', marginBottom: 6, letterSpacing: '-0.02em' }}>
                  Create an account
                </h1>
                <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 24, lineHeight: 1.5 }}>
                  Enter your information below to create your account
                </p>

                <Err msg={suError} />

                <div style={{ marginBottom: 14 }}>
                  <Lbl>User name</Lbl>
                  <input style={inputBase} placeholder="Enter your user name"
                    value={suForm.username} onChange={e => setSuForm(p => ({ ...p, username: e.target.value }))}
                    onFocus={fi} onBlur={fb} autoComplete="username" spellCheck={false} />
                </div>

                <div style={{ marginBottom: 14 }}>
                  <Lbl>Email</Lbl>
                  <input style={inputBase} type="email" placeholder="Enter your email"
                    value={suForm.email} onChange={e => setSuForm(p => ({ ...p, email: e.target.value }))}
                    onFocus={fi} onBlur={fb} autoComplete="email" />
                </div>

                <div style={{ marginBottom: 14 }}>
                  <Lbl>Password</Lbl>
                  <input style={inputBase} type="password" placeholder="••••••••"
                    value={suForm.password} onChange={e => setSuForm(p => ({ ...p, password: e.target.value }))}
                    onFocus={fi} onBlur={fb} autoComplete="new-password" />
                </div>

                <div style={{ marginBottom: 18 }}>
                  <Lbl>Confirm password</Lbl>
                  <input
                    style={{
                      ...inputBase,
                      borderColor: suForm.confirm && suForm.confirm !== suForm.password ? '#fca5a5' : '#d1d5db',
                    }}
                    type="password" placeholder="••••••••"
                    value={suForm.confirm} onChange={e => setSuForm(p => ({ ...p, confirm: e.target.value }))}
                    onKeyDown={e => e.key === 'Enter' && handleSignUp()}
                    onFocus={fi} onBlur={fb} autoComplete="new-password" />
                </div>

                <PrimaryBtn onClick={handleSignUp} disabled={loading}>
                  {loading ? 'Creating account…' : 'Create Account'}
                </PrimaryBtn>

                <Divider />

                <GoogleBtn onSuccess={handleGoogle} />

                <p style={{ textAlign: 'center', fontSize: 13, color: '#6b7280' }}>
                  Already have an account?{' '}
                  <button className="auth-sw" onClick={goSignIn}>Sign in</button>
                </p>
              </div>
            </div>
          </div>

          {/* ══ Sliding image panel (position:absolute, on top of form track) ══ */}
          <ImagePanel isSignUp={isSignUp} />
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default AuthPage
