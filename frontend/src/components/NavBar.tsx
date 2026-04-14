import React, { useState } from 'react'
import { Link } from 'react-router'
import UserMenu from './UserMenu'

export type NavPage = 'url-pdf' | 'url-img' | 'html-pdf'

interface NavBarProps {
  active?: NavPage
}

const LINKS: { label: string; href: string; key: NavPage | 'about' }[] = [
  { label: 'Webpage to PDF',   href: '/',          key: 'url-pdf'  },
  { label: 'Webpage to Image', href: '/webtoimg',  key: 'url-img'  },
  { label: 'HTML to PDF',      href: '/htmltopdf', key: 'html-pdf' },
  { label: 'About',            href: '/about',     key: 'about'    },
]

const NavBar: React.FC<NavBarProps> = ({ active }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const closeMenu = () => setMobileMenuOpen(false)

  return (
    <header className="app-header">
      <Link to="/" className="app-logo">
        WEB<span>CONVERT</span>
      </Link>

      {/* Mobile menu toggle button */}
      <button
        className="app-nav-toggle"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        aria-label="Toggle navigation menu"
      >
        <span></span>
        <span></span>
        <span></span>
      </button>

      {/* Overlay to close menu when clicking outside */}
      {mobileMenuOpen && (
        <div
          className="app-nav-overlay"
          onClick={closeMenu}
        />
      )}

      {/* Navigation menu */}
      <nav className={`app-nav ${mobileMenuOpen ? 'open' : ''}`}>
        {LINKS.map(({ label, href, key }) => (
          <Link
            key={key}
            to={href}
            className={`app-nav-link${active === key ? ' active' : ''}`}
            onClick={closeMenu}
          >
            {label}
          </Link>
        ))}
      </nav>

      <UserMenu />
    </header>
  )
}

export default NavBar
