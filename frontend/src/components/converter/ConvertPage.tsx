import React from 'react'
import NavBar, { type NavPage } from '../NavBar'
import Footer from '../Footer'

interface ConvertPageProps {
  navActive: NavPage
  hero: React.ReactNode
  children: React.ReactNode
  bottomSections?: React.ReactNode
}

const ConvertPage: React.FC<ConvertPageProps> = ({ navActive, hero, children, bottomSections }) => {
  return (
    <div className="content">
      <NavBar active={navActive} />
      <div className="content-center">
        {hero}
        <div className="content-preview">{children}</div>
        {bottomSections}
      </div>
      <Footer />
    </div>
  )
}

export default ConvertPage
