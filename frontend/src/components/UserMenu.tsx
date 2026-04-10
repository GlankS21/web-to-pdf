import React, { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useAuthStore } from '../stores/useAuthStore'

const UserMenu: React.FC = () => {
  const { user, signOut } = useAuthStore()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  const s: Record<string, React.CSSProperties> = {
    signIn: {
      fontSize: 13, fontWeight: 600, color: '#ffffff',
      padding: '6px 16px', borderRadius: 6,
      border: '1px solid #1a3c34', background: '#1a3c34', cursor: 'pointer',
      transition: 'opacity 0.12s', textDecoration: 'none', display: 'inline-block',
    },
    signUp: {
      fontSize: 13, fontWeight: 500, color: '#1a3c34',
      padding: '6px 16px', borderRadius: 6,
      border: '1px solid #1a3c34', background: 'transparent', cursor: 'pointer',
      transition: 'all 0.12s', textDecoration: 'none', display: 'inline-block',
    },
    trigger: {
      display: 'flex', alignItems: 'center', gap: 8,
      background: 'transparent', border: '1px solid transparent',
      borderRadius: 6, padding: '4px 8px',
      cursor: 'pointer', transition: 'all 0.12s', color: '#18181b',
    },
    triggerOpen: {
      background: '#f4f4f5', borderColor: '#e4e4e7',
    },
    avatar: {
      width: 26, height: 26, borderRadius: '50%',
      background: '#18181b', color: '#ffffff',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 11, fontWeight: 700, flexShrink: 0,
    },
    dropdown: {
      position: 'absolute', top: 'calc(100% + 6px)', right: 0,
      background: '#ffffff', border: '1px solid #e4e4e7',
      borderRadius: 8, minWidth: 176, overflow: 'hidden',
      boxShadow: '0 4px 16px rgba(0,0,0,0.08), 0 1px 4px rgba(0,0,0,0.04)',
      zIndex: 999,
    },
    userInfo: { padding: '10px 14px', borderBottom: '1px solid #e4e4e7' },
    userName: { fontSize: 13, fontWeight: 600, color: '#18181b' },
    userSub: { fontSize: 11, color: '#a1a1aa', marginTop: 1 },
    menuItem: {
      width: '100%', display: 'block', padding: '8px 14px',
      background: 'none', border: 'none', textAlign: 'left' as const,
      color: '#18181b', fontSize: 13, cursor: 'pointer',
      transition: 'background 0.1s',
    },
    signOutItem: {
      width: '100%', display: 'block', padding: '8px 14px',
      background: 'none', border: 'none', textAlign: 'left' as const,
      color: '#ef4444', fontSize: 13, cursor: 'pointer',
      transition: 'background 0.1s',
    },
  }

  if (!user) {
    return (
      <div style={{ display: 'flex', gap: 8 }}>
        <a href="/signin" style={s.signIn}>Sign in</a>
        <a href="/signup" style={s.signUp}>Sign up</a>
      </div>
    )
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{ ...s.trigger, ...(open ? s.triggerOpen : {}) }}
        onMouseEnter={e => { if (!open) { e.currentTarget.style.background = '#f4f4f5'; e.currentTarget.style.borderColor = '#e4e4e7' } }}
        onMouseLeave={e => { if (!open) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'transparent' } }}
      >
        <div style={s.avatar}>{user.username[0].toUpperCase()}</div>
        <span style={{ fontSize: 13, fontWeight: 500 }}>{(user as any).firstName || user.username}</span>
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" style={{ color: '#a1a1aa', transition: 'transform 0.15s', transform: open ? 'rotate(180deg)' : 'none' }}>
          <path d="M2 3.5l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div style={s.dropdown}>
          <div style={s.userInfo}>
            <div style={s.userName}>
              {(user as any).firstName ? `${(user as any).firstName} ${(user as any).lastName || ''}`.trim() : user.username}
            </div>
            <div style={s.userSub}>signed in</div>
          </div>

          <button
            style={s.menuItem}
            onClick={() => { navigate('/history'); setOpen(false) }}
            onMouseEnter={e => (e.currentTarget.style.background = '#fafafa')}
            onMouseLeave={e => (e.currentTarget.style.background = 'none')}
          >
            History
          </button>

          <div style={{ borderTop: '1px solid #e4e4e7' }}>
            <button
              style={s.signOutItem}
              onClick={signOut}
              onMouseEnter={e => (e.currentTarget.style.background = '#fef2f2')}
              onMouseLeave={e => (e.currentTarget.style.background = 'none')}
            >
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default UserMenu
