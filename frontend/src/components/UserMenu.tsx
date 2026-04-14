import React, { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useAuthStore } from '../stores/useAuthStore'

const UserMenu: React.FC = () => {
  const { user, signOut } = useAuthStore()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const userExt = (user as unknown) as Record<string, string>

  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  if (!user) {
    return (
      <div className="user-menu-auth">
        <a href="/signin" style={{ padding: '6px 16px'}} className="btn-primary">Sign in</a>
        <a href="/signup" style={{ padding: '6px 16px'}} className="btn-secondary">Sign up</a>
      </div>
    )
  }

  return (
    <div ref={ref} className="user-menu">
      <button onClick={() => setOpen(o => !o)} className={`user-menu-trigger${open ? ' open' : ''}`}>
        <div className="user-menu-trigger-avatar">{user.username[0].toUpperCase()}</div>
        <p>{userExt.firstName || user.username}</p>
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" className="user-menu-trigger-icon">
          <path d="M2 3.5l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="user-menu-dropdown">
          <p className="user-menu-name">
            {userExt.firstName ? `${userExt.firstName} ${userExt.lastName || ''}`.trim() : user.username}
          </p>

          <button className="user-menu-item" onClick={() => { navigate('/history'); setOpen(false) }}>
            History
          </button>

          <button className="user-menu-logout" onClick={signOut}>
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export default UserMenu
