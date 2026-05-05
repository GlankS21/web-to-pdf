import { useCallback, useEffect, useRef, useState } from 'react'

const DESKTOP_SETTINGS_BREAKPOINT = 1200

export function useResponsiveSettingsOpen() {
  const [manualSettingsOpen, setManualSettingsOpen] = useState(() => {
    if (typeof window === 'undefined') return true
    return window.innerWidth > DESKTOP_SETTINGS_BREAKPOINT
  })
  const [isDesktopWide, setIsDesktopWide] = useState(() => {
    if (typeof window === 'undefined') return true
    return window.innerWidth > DESKTOP_SETTINGS_BREAKPOINT
  })
  const wasDesktopWideRef = useRef(isDesktopWide)

  useEffect(() => {
    if (typeof window === 'undefined') return

    const syncWithViewport = () => {
      const nextDesktopWide = window.innerWidth > DESKTOP_SETTINGS_BREAKPOINT
      const wasDesktopWide = wasDesktopWideRef.current
      wasDesktopWideRef.current = nextDesktopWide
      setIsDesktopWide(nextDesktopWide)
      if (nextDesktopWide) setManualSettingsOpen(true)
      // On desktop -> mobile/tablet transition, prefer collapsed panel.
      if (!nextDesktopWide && wasDesktopWide) setManualSettingsOpen(false)
    }

    syncWithViewport()
    window.addEventListener('resize', syncWithViewport)
    return () => window.removeEventListener('resize', syncWithViewport)
  }, [])

  const setSettingsOpen = useCallback((next: boolean | ((prev: boolean) => boolean)) => {
    if (isDesktopWide) {
      setManualSettingsOpen(true)
      return
    }
    setManualSettingsOpen(next)
  }, [isDesktopWide])

  const settingsOpen = isDesktopWide ? true : manualSettingsOpen

  return { settingsOpen, setSettingsOpen }
}
