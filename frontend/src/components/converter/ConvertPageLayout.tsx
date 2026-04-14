import React from 'react'
import NavBar, { type NavPage } from '../NavBar'
import Footer from '../Footer'

interface ConvertPageLayoutProps {
  navActive: NavPage
  hero: React.ReactNode
  children: React.ReactNode
  bottomSections?: React.ReactNode
  toast?: { type: string; msg: string } | null
}

const ConvertPageLayout: React.FC<ConvertPageLayoutProps> = ({ navActive, hero, children, bottomSections, toast,}) => {
  return (
    <>
      <div className="content">
        <NavBar active={navActive} />
        <div className="content-center">
          {hero}
          <div className="cvt-card">
            <div className="cvt-body">{children}</div>
          </div>
          {bottomSections}
        </div>
        <Footer />
      </div>
      {toast && <div className={`app-toast ${toast.type}`}>{toast.msg}</div>}
    </>
  )
}

export default ConvertPageLayout
