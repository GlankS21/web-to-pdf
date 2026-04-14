import React from 'react'

const FormLabel: React.FC<React.PropsWithChildren> = ({ children }) => (
  <label className="auth-label">{children}</label>
)

export default FormLabel
