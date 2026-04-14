import React from 'react'
import bgImage from '../../assets/background.webp'

interface AuthImagePanelProps {
  isSignUp: boolean
}

const AuthImagePanel: React.FC<AuthImagePanelProps> = ({ isSignUp }) => (
  <div
    className="auth-img-panel"
    style={{
      left: isSignUp ? '0%' : '50%',
    }}
  >
    {/* Rounded image card */}
    <div
      className="auth-img-card"
      style={{
        backgroundImage: `url(${bgImage})`,
      }}
    >
      {/* Dark gradient overlay */}
      <div className="auth-img-overlay" />

      {/* Decorative white frame */}
      <div className="auth-img-frame" />

      {/* "Welcome" text — signin mode */}
      <div className={`auth-img-text signin ${!isSignUp ? '' : 'hidden'}`}>
        <h2>
          Welcome to
          <br />
          WEB CONVERT
        </h2>
        <p>Transform your website with one click !</p>
      </div>

      {/* "Get Started" text — signup mode */}
      <div className={`auth-img-text signup ${isSignUp ? '' : 'hidden'}`}>
        <h2>
          Get Started
          <br />
          with Us
        </h2>
        <p>Transform your website with one click !</p>
      </div>
    </div>
  </div>
)

export default AuthImagePanel
