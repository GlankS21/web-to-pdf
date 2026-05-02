import React, { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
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
  error: {
    background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 8,
    padding: '10px 14px', fontSize: 13, color: '#dc2626', marginBottom: 16,
  },
  backLink: { display: 'block', textAlign: 'center', fontSize: 13, color: '#6b7280', textDecoration: 'none' },
}

const ResetPasswordPage: React.FC = () => {
  const { resetPassword, loading } = useAuthStore()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''

  const [form, setForm] = useState({ password: '', confirm: '' })
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    if (!form.password || !form.confirm) return setError('Пожалуйста, заполните все поля')
    if (form.password.length < 6) return setError('Пароль должен содержать минимум 6 символов')
    if (form.password !== form.confirm) return setError('Пароли не совпадают')
    if (!token) return setError('Недействительный или отсутствующий токен сброса')
    setError(null)
    const ok = await resetPassword(token, form.password)
    if (ok) navigate('/signin')
  }

  const focus = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = '#1a3c34')
  const blur = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = '#d1d5db')

  return (
    <div style={s.page}>
      <NavBar />
      <main style={s.main}>
        <div style={s.card}>
          <h1 style={s.title}>Сброс пароля</h1>
          <p style={s.subtitle}>Введите новый пароль ниже.</p>

          {!token && <div style={s.error}>Недействительный или отсутствующий токен сброса. Запросите новую ссылку.</div>}
          {error && <div style={s.error}>{error}</div>}

          {token && (
            <>
              <label style={s.label}>Новый пароль</label>
              <input
                style={s.input}
                type="password"
                placeholder="••••••••"
                value={form.password}
                onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                onFocus={focus} onBlur={blur}
                autoComplete="new-password"
              />
              <label style={s.label}>Подтвердите пароль</label>
              <input
                style={s.input}
                type="password"
                placeholder="••••••••"
                value={form.confirm}
                onChange={e => setForm(p => ({ ...p, confirm: e.target.value }))}
                onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                onFocus={focus} onBlur={blur}
                autoComplete="new-password"
              />
              <button
                style={{ ...s.btn, opacity: loading ? 0.6 : 1 }}
                onClick={handleSubmit}
                disabled={loading}
              >
                {loading ? 'Сброс...' : 'Сбросить пароль'}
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

export default ResetPasswordPage
