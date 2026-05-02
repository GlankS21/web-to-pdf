import React from 'react'
import bgImage from '../../assets/background.webp'

interface AuthImage {
  isSignUp: boolean
}

const AuthImage: React.FC<AuthImage> = ({ isSignUp }) => (
  <div className="auth-img" style={{ left: isSignUp ? '0%' : '50%',}}>
    <div className="auth-img-card" style={{ backgroundImage: `url(${bgImage})`, }}>
      <div className={`auth-img-text signin ${!isSignUp ? '' : 'hidden'}`}>
        <h2> Добро пожаловать в WEB CONVERT </h2>
        <p>Преобразуйте ваш сайт одним кликом!</p>
      </div>
      <div className={`auth-img-text signup ${isSignUp ? '' : 'hidden'}`} style={{ opacity: isSignUp ? 1 : 0, transform: isSignUp ? 'translateY(0)' : 'translateY(14px)', transition: 'opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1) 0.1s, transform 0.3s cubic-bezier(0.4, 0, 0.2, 1) 0.1s' }}>
        <h2> Начните работу с нами </h2>
        <p>Преобразуйте ваш сайт одним кликом!</p>
      </div>
    </div>
  </div>
)

export default AuthImage
