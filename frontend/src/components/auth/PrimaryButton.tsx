import React from 'react'
import { theme } from '../../styles/theme'

const PrimaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  children,
  ...props
}) => (
  <button
    {...props}
    style={{
      width: '100%',
      padding: `${theme.spacing.sm}px`,
      fontSize: theme.font.size.base,
      fontWeight: theme.font.weight.semibold,
      color: theme.colors.surface,
      background: theme.colors.brand,
      border: 'none',
      borderRadius: theme.radius.md,
      cursor: 'pointer',
      marginBottom: theme.spacing.md,
      opacity: props.disabled ? 0.6 : 1,
      transition: `opacity ${theme.transition.fast}`,
      fontFamily: 'inherit',
      ...props.style,
    }}
  >
    {children}
  </button>
)

export default PrimaryButton
