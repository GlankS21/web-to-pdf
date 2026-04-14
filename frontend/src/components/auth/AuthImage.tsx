import React from 'react'
import bgImage from '../../assets/background.webp'

interface AuthImage {
  isSignUp: boolean
}

const AuthImage: React.FC<AuthImage> = ({ isSignUp }) => (
  <div className="auth-img" style={{ left: isSignUp ? '0%' : '50%',}}>
    <div className="auth-img-card" style={{ backgroundImage: `url(${bgImage})`, }}>
      <div className={`auth-img-text signin ${!isSignUp ? '' : 'hidden'}`}>
        <h2> Welcome to WEB CONVERT </h2>
        <p>Transform your website with one click !</p>
      </div>

      <div className={`auth-img-text signup ${isSignUp ? '' : 'hidden'}`} style={{ opacity: isSignUp ? 1 : 0, transform: isSignUp ? 'translateY(0)' : 'translateY(14px)', transition: 'opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1) 0.1s, transform 0.3s cubic-bezier(0.4, 0, 0.2, 1) 0.1s' }}>
        <h2> Get Started with Us </h2>
        <p>Transform your website with one click !</p>
      </div>
    </div>
  </div>
)

export default AuthImage
