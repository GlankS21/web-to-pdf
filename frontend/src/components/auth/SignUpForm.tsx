import React, { useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuthStore } from '../../stores/useAuthStore'
import { theme } from '../../styles/theme'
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
    <div
      style={{
        width: '50%',
        minWidth: 320,
        maxWidth: 480,
        padding: `${theme.spacing.xxl * 2 + 4}px ${theme.spacing.xxl}px`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        overflowY: 'auto',
      }}
    >
      <h1
        style={{
          fontSize: theme.font.size.h1,
          fontWeight: theme.font.weight.bold,
          color: theme.colors.text,
          marginBottom: theme.spacing.xs,
          letterSpacing: '-0.02em',
        }}
      >
        Create an account
      </h1>
      <p
        style={{
          fontSize: theme.font.size.sm,
          color: theme.colors.textMuted,
          marginBottom: theme.spacing.xl,
          lineHeight: 1.5,
        }}
      >
        Enter your information below to create your account
      </p>

      <ErrorAlert message={error} />

      <div style={{ marginBottom: theme.spacing.md }}>
        <FormLabel>User name</FormLabel>
        <FormInput
          placeholder="Enter your user name"
          value={form.username}
          onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
          autoComplete="username"
          spellCheck={false}
        />
      </div>

      <div style={{ marginBottom: theme.spacing.md }}>
        <FormLabel>Email</FormLabel>
        <FormInput
          type="email"
          placeholder="Enter your email"
          value={form.email}
          onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
          autoComplete="email"
        />
      </div>

      <div style={{ marginBottom: theme.spacing.md }}>
        <FormLabel>Password</FormLabel>
        <FormInput
          type="password"
          placeholder="••••••••"
          value={form.password}
          onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
          autoComplete="new-password"
        />
      </div>

      <div style={{ marginBottom: theme.spacing.lg }}>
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

      <p
        style={{
          textAlign: 'center',
          fontSize: theme.font.size.sm,
          color: theme.colors.textMuted,
        }}
      >
        Already have an account?{' '}
        <button
          onClick={() => {
            setError(null)
            navigate('/signin')
          }}
          style={{
            background: 'none',
            border: 'none',
            color: theme.colors.brand,
            fontWeight: theme.font.weight.semibold,
            fontSize: 'inherit',
            cursor: 'pointer',
            padding: 0,
            fontFamily: 'inherit',
            textDecoration: 'underline',
            textUnderlineOffset: 3,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.7')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
        >
          Sign in
        </button>
      </p>
    </div>
  )
}

export default SignUpForm
