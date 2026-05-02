import React, { useState } from 'react'
import { useAuthStore } from '../stores/useAuthStore'
import NavBar from '../components/NavBar'
import Footer from '../components/Footer'

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#fff' },
  main: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px 20px' },
  card: {
    width: '100%', maxWidth: 440,
    border: '1px solid #e5e7eb', borderRadius: 12,
    padding: '48px 40px', background: '#fff',
    boxShadow: '0 1px 8px rgba(0,0,0,0.06)',
  },
  title: { fontSize: 24, fontWeight: 700, color: '#111', marginBottom: 6, letterSpacing: '-0.02em' },
  subtitle: { fontSize: 14, color: '#6b7280', marginBottom: 32, lineHeight: 1.5 },
  label: { display: 'block', fontSize: 13, fontWeight: 500, color: '#374151', marginBottom: 6 },
  input: {
    width: '100%', padding: '10px 14px', fontSize: 14, color: '#111',
    border: '1px solid #d1d5db', borderRadius: 8, outline: 'none',
    transition: 'border-color 0.15s', background: '#fff', boxSizing: 'border-box', marginBottom: 20,
  },
  btn: {
    width: '100%', padding: '11px', fontSize: 14, fontWeight: 600,
    color: '#fff', background: '#1a3c34', border: 'none', borderRadius: 8,
    cursor: 'pointer', transition: 'opacity 0.15s', marginBottom: 20,
  },
  success: {
    background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 8,
    padding: '14px', fontSize: 13, color: '#15803d', marginBottom: 20, lineHeight: 1.6,
  },
  backLink: { display: 'block', textAlign: 'center', fontSize: 13, color: '#6b7280', textDecoration: 'none' },
}

const ForgotPasswordPage: React.FC = () => {
  const { forgotPassword, loading } = useAuthStore()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)

  const handleSubmit = async () => {
    if (!email) return
    await forgotPassword(email)
    setSent(true)
  }

  return (
    <div style={s.page}>
      <NavBar />
      <main style={s.main}>
        <div style={s.card}>
          <h1 style={s.title}>Забыли пароль?</h1>
          <p style={s.subtitle}>Введите email, и мы отправим ссылку для сброса пароля.</p>

          {sent && (
            <div style={s.success}>
              ✓ Если этот email зарегистрирован, ссылка для сброса уже отправлена.<br />
              Проверьте входящие (и папку «Спам»).
            </div>
          )}

          {!sent && (
            <>
              <label style={s.label}>Email</label>
              <input
                style={s.input}
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                onFocus={e => (e.target.style.borderColor = '#1a3c34')}
                onBlur={e => (e.target.style.borderColor = '#d1d5db')}
                autoComplete="email"
              />
              <button
                style={{ ...s.btn, opacity: loading || !email ? 0.6 : 1 }}
                onClick={handleSubmit}
                disabled={loading || !email}
              >
                {loading ? 'Отправка...' : 'Отправить ссылку для сброса'}
              </button>
            </>
          )}

          <a href="/signin" style={s.backLink}
            onMouseEnter={e => (e.currentTarget.style.color = '#111')}
            onMouseLeave={e => (e.currentTarget.style.color = '#6b7280')}
          >
            ← Вернуться ко входу
          </a>
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default ForgotPasswordPage
