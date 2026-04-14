import React from 'react'
import { theme } from '../../styles/theme'

interface ErrorAlertProps {
  message: string | null
}

const ErrorAlert: React.FC<ErrorAlertProps> = ({ message }) => {
  if (!message) return null

  return (
    <div
      style={{
        background: theme.colors.errorBg,
        border: `1px solid ${theme.colors.errorBorder}`,
        borderRadius: theme.radius.md,
        padding: `${theme.spacing.sm}px ${theme.spacing.sm + 3}px`,
        fontSize: theme.font.size.sm,
        color: theme.colors.errorText,
        marginBottom: theme.spacing.md,
      }}
    >
      {message}
    </div>
  )
}

export default ErrorAlert
