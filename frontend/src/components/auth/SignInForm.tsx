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

const SignInForm: React.FC = () => {
  const navigate = useNavigate()
  const { signIn, googleSignIn, loading } = useAuthStore()

  const [form, setForm] = useState({ username: '', password: '' })
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSignIn = async () => {
    if (!form.username || !form.password) return setError('Please fill in all fields')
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
        Login to your account
      </h1>
      <p
        style={{
          fontSize: theme.font.size.sm,
          color: theme.colors.textMuted,
          marginBottom: theme.spacing.xl,
          lineHeight: 1.5,
        }}
      >
        Enter your user name and password below to login to your account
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

      <div style={{ marginBottom: theme.spacing.sm }}>
        <FormLabel>Password</FormLabel>
        <FormInput
          type="password"
          placeholder="••••••••"
          value={form.password}
          onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
          onKeyDown={(e) => e.key === 'Enter' && handleSignIn()}
          autoComplete="current-password"
        />
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: theme.spacing.lg,
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: theme.spacing.sm,
            fontSize: theme.font.size.sm,
            color: theme.colors.labelText,
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
          />
          Remember Me
        </label>
        <a
          href="/forgot-password"
          style={{
            fontSize: theme.font.size.sm,
            color: theme.colors.textMuted,
            textDecoration: 'none',
            transition: `color ${theme.transition.fast}`,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = theme.colors.text)}
          onMouseLeave={(e) => (e.currentTarget.style.color = theme.colors.textMuted)}
        >
          Forgot Password?
        </a>
      </div>

      <PrimaryButton onClick={handleSignIn} disabled={loading}>
        {loading ? 'Logging in…' : 'Login'}
      </PrimaryButton>

      <AuthDivider />

      <GoogleAuthButton onSuccess={handleGoogle} />

      <p
        style={{
          textAlign: 'center',
          fontSize: theme.font.size.sm,
          color: theme.colors.textMuted,
          marginBottom: theme.spacing.md,
        }}
      >
        Don't have any account?{' '}
        <button
          onClick={() => {
            setError(null)
            navigate('/signup')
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
          Sign up
        </button>
      </p>

      <p
        style={{
          textAlign: 'center',
          fontSize: theme.font.size.xs,
          color: theme.colors.textSubtle,
          lineHeight: 1.6,
        }}
      >
        By clicking continue, you agree to our{' '}
        <a
          href="#"
          style={{
            color: theme.colors.textMuted,
            textDecoration: 'underline',
          }}
        >
          Terms of Service
        </a>{' '}
        and{' '}
        <a
          href="#"
          style={{
            color: theme.colors.textMuted,
            textDecoration: 'underline',
          }}
        >
          Privacy Policy
        </a>
        .
      </p>
    </div>
  )
}

export default SignInForm
