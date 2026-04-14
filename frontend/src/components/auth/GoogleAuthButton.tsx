import React from 'react'
import { GoogleLogin } from '@react-oauth/google'

interface GoogleAuthButtonProps {
  onSuccess: (response: { credential?: string }) => void
}

const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({ onSuccess }) => (
  <div className="auth-google">
    <GoogleLogin onSuccess={onSuccess} width="100%" />
  </div>
)

export default GoogleAuthButton
