import React from 'react'

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean
}

const FormInput = React.forwardRef<HTMLInputElement, FormInputProps>(
  ({ hasError = false, className = '', ...props }, ref) => {
    return (
      <input
        ref={ref}
        {...props}
        className={`auth-input ${hasError ? 'error' : ''} ${className}`.trim()}
      />
    )
  }
)

FormInput.displayName = 'FormInput'

export default FormInput
