import React from 'react'
import UserMenu from './UserMenu'

export type NavPage = 'url-pdf' | 'url-img' | 'html-pdf'

interface NavBarProps {
  active?: NavPage
}

const LINKS: { label: string; href: string; key: NavPage | 'about' }[] = [
  { label: 'Webpage to PDF',   href: '/',          key: 'url-pdf'  },
  { label: 'Webpage to Image', href: '/webtoimg',  key: 'url-img'  },
  { label: 'HTML to PDF',      href: '/htmltopdf', key: 'html-pdf' },
  { label: 'About',            href: '#about',     key: 'about'    },
]

const NavBar: React.FC<NavBarProps> = ({ active }) => (
  <header className="app-header">
    <a href="/" className="app-logo">
      WEB<span>CONVERT</span>
    </a>

    <nav className="app-nav">
      {LINKS.map(({ label, href, key }) => (
        <a
          key={key}
          href={href}
          className={`app-nav-link${active === key ? ' active' : ''}`}
        >
          {label}
        </a>
      ))}
    </nav>

    <UserMenu />
  </header>
)

export default NavBar
