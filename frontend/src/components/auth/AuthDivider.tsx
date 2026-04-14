import React from 'react'
import { theme } from '../../styles/theme'

const AuthDivider: React.FC = () => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: theme.spacing.md,
      margin: `${theme.spacing.xs}px 0 ${theme.spacing.md}px`,
    }}
  >
    <div
      style={{
        flex: 1,
        height: 1,
        background: theme.colors.borderStrong,
      }}
    />
    <span
      style={{
        fontSize: theme.font.size.xs,
        color: theme.colors.textSubtle,
        whiteSpace: 'nowrap',
      }}
    >
      Or continue with
    </span>
    <div
      style={{
        flex: 1,
        height: 1,
        background: theme.colors.borderStrong,
      }}
    />
  </div>
)

export default AuthDivider
