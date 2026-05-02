import React from 'react'
import { Link } from 'react-router'

const Footer: React.FC = () => (
  <footer className="footer">
    <div className="footer-left">
      <Link to="/">Веб-страница в PDF</Link>
      <Link to="/webtoimg">Веб-страница в изображение</Link>
      <Link to="/htmltopdf">HTML в PDF</Link>
    </div>
    <div className="footer-right">
      <Link to="/terms">Условия использования</Link>
      <Link to="/privacy">Политика конфиденциальности</Link>
      <Link to="/about">О проекте</Link>
    </div>
  </footer>
)

export default Footer
