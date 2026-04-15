import React from 'react'
import NavBar, { type NavPage } from '../NavBar'
import Footer from '../Footer'

interface ConvertPageProps {
  navActive: NavPage
  hero: React.ReactNode
  children: React.ReactNode
  bottomSections?: React.ReactNode
  toast?: { type: string; msg: string } | null
}

const ConvertPage: React.FC<ConvertPageProps> = ({ navActive, hero, children, bottomSections, toast,}) => {
  return (
    <>
      <div className="content">
        <NavBar active={navActive} />
        <div className="content-center">
          {hero}
          <div className="content-preview">{children}</div>
          {bottomSections}
        </div>
        <Footer />
      </div>
      {toast && <div className={`app-toast ${toast.type}`}>{toast.msg}</div>}
    </>
  )
}

export default ConvertPage
