import React from 'react'
import NavBar from '@/components/NavBar'
import Footer from '@/components/Footer'

const NotFoundPage: React.FC = () => {
  return (
    <div className="content">
      <NavBar active="url-pdf" />
      <main className="not-found-wrap" role="main" aria-labelledby="not-found-title">
        <p className="not-found-code">404</p>
        <h1 id="not-found-title" className="not-found-title">Page not found</h1>
        <p className="not-found-desc">
          The page you are looking for does not exist or has been moved.
        </p>
        <div className="not-found-actions">
          <a href="/" className="btn-primary">Go to converter</a>
          <a href="/about" className="btn-secondary">About this project</a>
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default NotFoundPage
