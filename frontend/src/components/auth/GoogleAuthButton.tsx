import React from 'react'
import { GoogleLogin } from '@react-oauth/google'
import { theme } from '../../styles/theme'

interface GoogleAuthButtonProps {
  onSuccess: (response: { credential?: string }) => void
}

const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({ onSuccess }) => (
  <div style={{ marginBottom: theme.spacing.lg }}>
    <GoogleLogin onSuccess={onSuccess} width="100%" />
  </div>
)

export default GoogleAuthButton
