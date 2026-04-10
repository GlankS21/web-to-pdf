import React from 'react'

const Footer: React.FC = () => (
  <footer className="app-footer">
    <div className="app-footer-inner">
      <div className="app-footer-nav">
        <a href="/">Webpage to PDF</a>
        <a href="/webtoimg">Webpage to Image</a>
        <a href="/htmltopdf">HTML to PDF</a>
      </div>
      <div className="app-footer-legal">
        <a href="#">Terms &amp; Conditions</a>
        <a href="#">Privacy Policy</a>
      </div>
    </div>
  </footer>
)

export default Footer
