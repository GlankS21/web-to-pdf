import React from 'react'
import NavBar from '@/components/NavBar'
import Footer from '@/components/Footer'

const NotFoundPage: React.FC = () => {
  return (
    <div className="content">
      <NavBar active="url-pdf" />
      <main className="not-found-wrap" role="main" aria-labelledby="not-found-title">
        <p className="not-found-code">404</p>
        <h1 id="not-found-title" className="not-found-title">Страница не найдена</h1>
        <p className="not-found-desc">
          Страница, которую вы ищете, не существует или была перемещена.
        </p>
        <div className="not-found-actions">
          <a href="/" className="btn-primary">Перейти к конвертеру</a>
          <a href="/about" className="btn-secondary">О проекте</a>
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default NotFoundPage
