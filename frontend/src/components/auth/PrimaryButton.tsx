import React from 'react'

const PrimaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  children,
  ...props
}) => (
  <button {...props} className="auth-btn">
    {children}
  </button>
)

export default PrimaryButton
