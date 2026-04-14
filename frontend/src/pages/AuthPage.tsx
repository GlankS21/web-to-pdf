import React from 'react'
import { useLocation } from 'react-router'
import NavBar from '../components/NavBar'
import Footer from '../components/Footer'
import SignInForm from '../components/auth/SignInForm'
import SignUpForm from '../components/auth/SignUpForm'
import AuthImagePanel from '../components/auth/AuthImage'

const AuthPage: React.FC = () => {
  const location = useLocation()
  const isSignUp = location.pathname === '/signup'

  return (
    <div className="auth-page">
      <NavBar />
      <main className="auth-main">
        <div className={`auth-clip ${isSignUp ? 'signup' : 'signin'}`}>
          <div className="auth-track" style={{ transform: isSignUp ? 'translateX(-50%)' : 'translateX(0%)',}}>
            <div className="auth-slot auth-slot--left">
              <SignInForm />
            </div>
            <div className="auth-slot auth-slot--right">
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
