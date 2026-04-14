import React, { useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuthStore } from '../../stores/useAuthStore'
import FormLabel from './FormLabel'
import FormInput from './FormInput'
import ErrorAlert from './ErrorAlert'
import PrimaryButton from './PrimaryButton'
import AuthDivider from './AuthDivider'
import GoogleAuthButton from './GoogleAuthButton'

const SignUpForm: React.FC = () => {
  const navigate = useNavigate()
  const { signUp, googleSignIn, loading } = useAuthStore()

  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    confirm: '',
  })
  const [error, setError] = useState<string | null>(null)

  const handleSignUp = async () => {
    if (!form.username || !form.email || !form.password || !form.confirm)
      return setError('Please fill in all fields')
    if (form.password !== form.confirm) return setError('Passwords do not match')
    if (form.password.length < 6)
      return setError('Password must be at least 6 characters')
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
      <h1 className="auth-heading">Create an account</h1>
      <p className="auth-sub">
        Enter your information below to create your account
      </p>

      <ErrorAlert message={error} />

      <div style={{ marginBottom: 14 }}>
        <FormLabel>User name</FormLabel>
        <FormInput
          placeholder="Enter your user name"
          value={form.username}
          onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
          autoComplete="username"
          spellCheck={false}
        />
      </div>

      <div style={{ marginBottom: 14 }}>
        <FormLabel>Email</FormLabel>
        <FormInput
          type="email"
          placeholder="Enter your email"
          value={form.email}
          onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
          autoComplete="email"
        />
      </div>

      <div style={{ marginBottom: 14 }}>
        <FormLabel>Password</FormLabel>
        <FormInput
          type="password"
          placeholder="••••••••"
          value={form.password}
          onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
          autoComplete="new-password"
        />
      </div>

      <div style={{ marginBottom: 18 }}>
        <FormLabel>Confirm password</FormLabel>
        <FormInput
          type="password"
          placeholder="••••••••"
          value={form.confirm}
          onChange={(e) => setForm((p) => ({ ...p, confirm: e.target.value }))}
          onKeyDown={(e) => e.key === 'Enter' && handleSignUp()}
          autoComplete="new-password"
          hasError={form.confirm ? form.confirm !== form.password : false}
        />
      </div>

      <PrimaryButton onClick={handleSignUp} disabled={loading}>
        {loading ? 'Creating account…' : 'Create Account'}
      </PrimaryButton>

      <AuthDivider />

      <GoogleAuthButton onSuccess={handleGoogle} />

      <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--c-text-muted)' }}>
        Already have an account?{' '}
        <button
          className="auth-switch"
          onClick={() => {
            setError(null)
            navigate('/signin')
          }}
        >
          Sign in
        </button>
      </p>
    </div>
  )
}

export default SignUpForm
