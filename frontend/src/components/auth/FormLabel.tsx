import React from 'react'
import { theme } from '../../styles/theme'

const FormLabel: React.FC<React.PropsWithChildren> = ({ children }) => (
  <label
    style={{
      display: 'block',
      fontSize: theme.font.size.sm,
      fontWeight: theme.font.weight.medium,
      color: theme.colors.labelText,
      marginBottom: theme.spacing.xs,
    }}
  >
    {children}
  </label>
)

export default FormLabel
