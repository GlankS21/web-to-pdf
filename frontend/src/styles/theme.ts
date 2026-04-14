/**
 * Centralized Design Token System
 * Single source of truth for colors, typography, spacing, and transitions
 */

export const theme = {
  colors: {
    brand:          '#1a3c34',
    bgPage:         '#f9fafb',
    surface:        '#ffffff',
    border:         '#d1d5db',
    borderStrong:   '#e5e7eb',
    text:           '#111',
    textMuted:      '#6b7280',
    textSubtle:     '#9ca3af',
    labelText:      '#374151',
    errorBg:        '#fef2f2',
    errorBorder:    '#fca5a5',
    errorText:      '#dc2626',
    successText:    '#86efac',
  },

  font: {
    size: {
      xs:    11,
      sm:    13,
      base:  14,
      lg:    16,
      xl:    22,
      h1:    26,
      hero:  28,
    },
    weight: {
      normal:    400,
      medium:    500,
      semibold:  600,
      bold:      700,
    },
  },

  radius: {
    sm:  6,
    md:  8,
    lg:  12,
    xl:  16,
  },

  transition: {
    ease: 'cubic-bezier(0.4, 0, 0.2, 1)',
    dur:  '0.65s',
    fast: '0.15s',
  },

  spacing: {
    xs:  6,
    sm:  10,
    md:  14,
    lg:  18,
    xl:  24,
    xxl: 48,
  },
} as const
