import React from 'react'
import { useLocation } from 'react-router'
import { theme } from '../styles/theme'
import NavBar from '../components/NavBar'
import Footer from '../components/Footer'
import SignInForm from '../components/auth/SignInForm'
import SignUpForm from '../components/auth/SignUpForm'
import AuthImagePanel from '../components/auth/AuthImagePanel'

const AuthPage: React.FC = () => {
  const location = useLocation()
  const isSignUp = location.pathname === '/signup'

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: theme.colors.bgPage,
      }}
    >
      <style>{`
        @media(max-width:860px){
          .auth-main { padding:16px !important; }
          .auth-img-panel { display:none !important; }
          .auth-slot { width:100% !important; justify-content:center !important; }
          .auth-form-inner { width:100% !important; max-width:100% !important; }
        }
      `}</style>

      <NavBar />

      <main
        className="auth-main"
        style={{
          flex: 1,
          padding: `32px 130px 48px`,
        }}
      >
        {/* Clip container */}
        <div
          style={{
            position: 'relative',
            overflow: 'hidden',
            minHeight: 620,
            borderRadius: theme.radius.lg,
            background: theme.colors.surface,
            boxShadow: '0 1px 16px rgba(0,0,0,0.07)',
          }}
        >
          <div
            style={{
              display: 'flex',
              width: '200%',
              height: '100%',
              transform: isSignUp ? 'translateX(-50%)' : 'translateX(0%)',
              transition: `transform ${theme.transition.dur} ${theme.transition.ease}`,
              willChange: 'transform',
            }}
          >
            {/* Sign-in slot */}
            <div
              className="auth-slot"
              style={{
                width: '50%',
                height: '100%',
                flexShrink: 0,
                background: theme.colors.surface,
                display: 'flex',
                justifyContent: 'flex-start',
                alignItems: 'stretch',
              }}
            >
              <SignInForm />
            </div>

            {/* Sign-up slot */}
            <div
              className="auth-slot"
              style={{
                width: '50%',
                height: '100%',
                flexShrink: 0,
                background: theme.colors.surface,
                display: 'flex',
                justifyContent: 'flex-end',
                alignItems: 'stretch',
              }}
            >
              <SignUpForm />
            </div>
          </div>

          <AuthImagePanel isSignUp={isSignUp} />
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default AuthPage
