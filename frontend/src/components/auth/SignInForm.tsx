import React, { useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuthStore } from '../../stores/useAuthStore'
import { FormLabel, FormInput, ErrorAlert, PrimaryButton, AuthDivider, GoogleAuthButton,} from './AuthFormElements'

const SignInForm: React.FC = () => {
  const navigate = useNavigate()
  const { signIn, googleSignIn, loading } = useAuthStore()

  const [form, setForm] = useState({ username: '', password: '' })
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSignIn = async () => {
    if (!form.username || !form.password) return setError('Пожалуйста, заполните все поля')
    setError(null)
    await signIn(form.username, form.password)
    if (useAuthStore.getState().user) navigate('/')
  }

  const handleGoogle = async (res: { credential?: string }) => {
    if (!res.credential) return
    await googleSignIn(res.credential)
    if (useAuthStore.getState().user) navigate('/')
  }

  return (
    <div className="auth-form">
      <h3 className="auth-heading">Вход в аккаунт</h3>
      <p className="auth-sub">
        Введите имя пользователя и пароль, чтобы войти
      </p>

      <ErrorAlert message={error} />

      <div>
        <FormLabel>Имя пользователя</FormLabel>
        <FormInput placeholder="Введите имя пользователя" value={form.username} 
          onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))} 
          autoComplete="username" spellCheck={false}
        />
      </div>

      <div>
        <FormLabel>Пароль</FormLabel>
        <FormInput type="password" placeholder="••••••••" value={form.password}
          onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
          onKeyDown={(e) => e.key === 'Enter' && handleSignIn()}
          autoComplete="current-password"
        />
      </div>

      <div className="auth-row">
        <p className="auth-remember">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}/> Запомнить меня
        </p>
        <a href="/forgot-password" className="auth-forgot"> Забыли пароль? </a>
      </div>

      <PrimaryButton onClick={handleSignIn} disabled={loading}>
        {loading ? 'Вход…' : 'Войти'}
      </PrimaryButton>

      <AuthDivider />
      <GoogleAuthButton onSuccess={handleGoogle} />

      <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--gray-text)', marginBottom: 14 }}>
        Нет аккаунта?{' '}
        <button className="auth-switch"
          onClick={() => {
            setError(null)
            navigate('/signup')
          }}
        >
          Зарегистрироваться
        </button>
      </p>

      <p className="auth-legal">
        Нажимая «Продолжить», вы соглашаетесь с нашими{' '} <a href="#">Условиями использования</a>{' '} и <a href="#">Политикой конфиденциальности</a>.
      </p>
    </div>
  )
}

export default SignInForm
