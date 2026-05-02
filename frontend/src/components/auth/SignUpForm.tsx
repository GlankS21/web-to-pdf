import React, { useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuthStore } from '../../stores/useAuthStore'
import { FormLabel, FormInput, ErrorAlert, PrimaryButton, AuthDivider, GoogleAuthButton,} from './AuthFormElements'

const SignUpForm: React.FC = () => {
  const navigate = useNavigate()
  const { signUp, googleSignIn, loading } = useAuthStore()

  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '',})
  const [error, setError] = useState<string | null>(null)

  const handleSignUp = async () => {
    if (!form.username || !form.email || !form.password || !form.confirm)
      return setError('Пожалуйста, заполните все поля')
    if (form.password !== form.confirm) return setError('Пароли не совпадают')
    if (form.password.length < 6)
      return setError('Пароль должен содержать минимум 6 символов')
    setError(null)
    await signUp(form.username, form.password, form.email, '', '')
    if (!useAuthStore.getState().loading && !useAuthStore.getState().user)
      navigate('/signin')
  }

  const handleGoogle = async (res: { credential?: string }) => {
    if (!res.credential) return
    await googleSignIn(res.credential)
    if (useAuthStore.getState().user) navigate('/')
  }

  return (
    <div className="auth-form">
      <h3 className="auth-heading">Создание аккаунта</h3>
      <p className="auth-sub"> Введите данные ниже, чтобы создать аккаунт</p>

      <ErrorAlert message={error} />
      <div>
        <FormLabel>Имя пользователя</FormLabel>
        <FormInput placeholder="Введите имя пользователя" value={form.username}
          onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
          autoComplete="username"
          spellCheck={false}
        />
      </div>

      <div>
        <FormLabel>Email</FormLabel>
        <FormInput type="email" placeholder="Введите email" value={form.email}
          onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
          autoComplete="email"
        />
      </div>

      <div>
        <FormLabel>Пароль</FormLabel>
        <FormInput type="password" placeholder="••••••••" value={form.password}
          onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
          autoComplete="new-password"
        />
      </div>

      <div>
        <FormLabel>Подтвердите пароль</FormLabel>
        <FormInput type="password" placeholder="••••••••" value={form.confirm}
          onChange={(e) => setForm((p) => ({ ...p, confirm: e.target.value }))}
          onKeyDown={(e) => e.key === 'Enter' && handleSignUp()}
          autoComplete="new-password"
          hasError={form.confirm ? form.confirm !== form.password : false}
        />
      </div>

      <PrimaryButton onClick={handleSignUp} disabled={loading}>
        {loading ? 'Создание аккаунта…' : 'Создать аккаунт'}
      </PrimaryButton>

      <AuthDivider />

      <GoogleAuthButton onSuccess={handleGoogle} />

      <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--gray-text)' }}>
        Уже есть аккаунт?{' '}
        <button className="auth-switch"
          onClick={() => {
            setError(null)
            navigate('/signin')
          }}
        >
          Войти
        </button>
      </p>
    </div>
  )
}

export default SignUpForm
