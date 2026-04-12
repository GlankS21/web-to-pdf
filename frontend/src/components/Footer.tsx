import React from 'react'
import { Link } from 'react-router'

const Footer: React.FC = () => (
  <footer className="app-footer">
    <div className="app-footer-inner">
      <div className="app-footer-nav">
        <Link to="/">Webpage to PDF</Link>
        <Link to="/webtoimg">Webpage to Image</Link>
        <Link to="/htmltopdf">HTML to PDF</Link>
      </div>
      <div className="app-footer-legal">
        <Link to="/terms">Terms &amp; Conditions</Link>
        <Link to="/privacy">Privacy Policy</Link>
        <Link to="/about">About</Link>
      </div>
    </div>
  </footer>
)

export default Footer
