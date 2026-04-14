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
    <div className="auth-form">
      <h3 className="auth-heading">Login to your account</h3>
      <p className="auth-sub">
        Enter your user name and password below to login to your account
      </p>

      <ErrorAlert message={error} />

      <div>
        <FormLabel>User name</FormLabel>
        <FormInput placeholder="Enter your user name" value={form.username} 
          onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))} 
          autoComplete="username" spellCheck={false}
        />
      </div>

      <div>
        <FormLabel>Password</FormLabel>
        <FormInput type="password" placeholder="••••••••" value={form.password}
          onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
          onKeyDown={(e) => e.key === 'Enter' && handleSignIn()}
          autoComplete="current-password"
        />
      </div>

      <div className="auth-row">
        <p className="auth-remember">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}/> Remember Me
        </p>
        <a href="/forgot-password" className="auth-forgot"> Forgot Password? </a>
      </div>

      <PrimaryButton onClick={handleSignIn} disabled={loading}>
        {loading ? 'Logging in…' : 'Login'}
      </PrimaryButton>

      <AuthDivider />
      <GoogleAuthButton onSuccess={handleGoogle} />

      <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--gray-text)', marginBottom: 14 }}>
        Don't have any account?{' '}
        <button className="auth-switch"
          onClick={() => {
            setError(null)
            navigate('/signup')
          }}
        >
          Sign up
        </button>
      </p>

      <p className="auth-legal">
        By clicking continue, you agree to our{' '} <a href="#">Terms of Service</a>{' '} and <a href="#">Privacy Policy</a>.
      </p>
    </div>
  )
}

export default SignInForm
