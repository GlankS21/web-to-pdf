import React from 'react'
import { GoogleLogin } from '@react-oauth/google'

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> { hasError?: boolean}

interface ErrorAlertProps { message: string | null}

interface GoogleAuthButtonProps { onSuccess: (response: { credential?: string }) => void}

export const FormLabel: React.FC<React.PropsWithChildren> = ({ children }) => (<p className="auth-label">{children}</p>)

export const FormInput = React.forwardRef<HTMLInputElement, FormInputProps>(
  ({ hasError = false, className = '', ...props }, ref) => {
    return (
      <input ref={ref} {...props} className={`auth-input ${hasError ? 'error' : ''} ${className}`.trim()}/>
    )
  }
)

FormInput.displayName = 'FormInput'

export const ErrorAlert: React.FC<ErrorAlertProps> = ({ message }) => {
  if (!message) return null
  return <div className="auth-error">{message}</div>
}

export const PrimaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ children, ...props}) => (
  <button {...props} className="btn-primary">
    {children}
  </button>
)

export const AuthDivider: React.FC = () => (
  <div className="auth-divider">
    <div />
    <p className="auth-divider-text">Or continue with</p>
    <div />
  </div>
)

export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({ onSuccess }) => (
  <div>
    <GoogleLogin
      onSuccess={onSuccess}
      theme="outline"
      size="large"
      shape="pill"
      text="continue_with"
      width="320"
    />
  </div>
)
