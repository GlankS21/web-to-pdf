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
        <div className={`auth-main-form ${isSignUp ? 'signup' : 'signin'}`}>
          <div className="auth-content">
            <div className="auth-content-item auth-slot-left">
              <SignInForm />
            </div>
            <div className="auth-content-item auth-slot-right">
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
