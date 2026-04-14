import React from 'react'
import { theme } from '../../styles/theme'

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean
}

const FormInput = React.forwardRef<HTMLInputElement, FormInputProps>(
  ({ hasError = false, ...props }, ref) => {
    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      e.target.style.borderColor = theme.colors.brand
      props.onFocus?.(e)
    }

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      e.target.style.borderColor = hasError
        ? theme.colors.errorBorder
        : theme.colors.border
      props.onBlur?.(e)
    }

    return (
      <input
        ref={ref}
        {...props}
        onFocus={handleFocus}
        onBlur={handleBlur}
        style={{
          width: '100%',
          padding: `${theme.spacing.sm}px ${theme.spacing.sm + 3}px`,
          fontSize: theme.font.size.base,
          color: theme.colors.text,
          border: `1px solid ${hasError ? theme.colors.errorBorder : theme.colors.border}`,
          borderRadius: theme.radius.md,
          outline: 'none',
          background: theme.colors.surface,
          boxSizing: 'border-box',
          fontFamily: 'inherit',
          transition: `border-color ${theme.transition.fast}`,
          ...props.style,
        }}
      />
    )
  }
)

FormInput.displayName = 'FormInput'

export default FormInput
