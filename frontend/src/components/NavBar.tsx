import React, { useState } from 'react'
import { Link } from 'react-router'
import UserMenu from './UserMenu'

export type NavPage = 'url-pdf' | 'url-img' | 'html-pdf' | 'about'

interface NavBarProps {
  active?: NavPage
}

const LINKS: { label: string; href: string; key: NavPage }[] = [
  { label: 'Веб-страница в PDF',         href: '/',          key: 'url-pdf'  },
  { label: 'Веб-страница в изображение', href: '/webtoimg',  key: 'url-img'  },
  { label: 'HTML в PDF',                 href: '/htmltopdf', key: 'html-pdf' },
  { label: 'О проекте',                  href: '/about',     key: 'about'    },
]

const NavBar: React.FC<NavBarProps> = ({ active }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const closeMenu = () => setMobileMenuOpen(false)

  return (
    <header className="header">
      <button className="nav-toggle" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
        <span></span>
        <span></span>
        <span></span>
      </button>

      <Link to="/" className="logo">WEB<span>CONVERT</span></Link>

      {mobileMenuOpen && (
        <div
          className="nav-overlay"
          onClick={closeMenu}
        />
      )}
      
      <nav className={`nav ${mobileMenuOpen ? 'open' : ''}`}>
        {LINKS.map(({ label, href, key }) => (
          <Link key={key} to={href} className={`nav-link${active === key ? ' active' : ''}`} onClick={closeMenu}>
            {label}
          </Link>
        ))}
      </nav>

      <UserMenu />
    </header>
  )
}

export default NavBar
