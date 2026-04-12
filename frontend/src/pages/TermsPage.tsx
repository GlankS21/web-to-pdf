import React from 'react'
import NavBar from '../components/NavBar'
import Footer from '../components/Footer'

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#fff' },
  main: { flex: 1, maxWidth: 900, margin: '0 auto', padding: '60px 40px', width: '100%' },
  title: { fontSize: 40, fontWeight: 700, color: '#111', marginBottom: 40, letterSpacing: '-0.02em' },
  section: { marginBottom: 40 },
  heading: { fontSize: 24, fontWeight: 600, color: '#111', marginBottom: 16, marginTop: 24 },
  paragraph: { fontSize: 16, color: '#4b5563', lineHeight: 1.6, marginBottom: 16 },
  list: { marginLeft: 24, marginBottom: 16 },
  listItem: { fontSize: 16, color: '#4b5563', lineHeight: 1.8, marginBottom: 8 },
}

const TermsPage: React.FC = () => {
  return (
    <div style={s.page}>
      <NavBar />
      <main style={s.main}>
        <h1 style={s.title}>Terms & Conditions</h1>

        <section style={s.section}>
          <h2 style={s.heading}>1. Agreement to Terms</h2>
          <p style={s.paragraph}>
            By accessing and using this website, you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to abide by the above, please do not use this service.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>2. Use License</h2>
          <p style={s.paragraph}>
            Permission is granted to temporarily download one copy of the materials (information or software) on our website for personal, non-commercial transitory viewing only. This is the grant of a license, not a transfer of title, and under this license you may not:
          </p>
          <ul style={s.list}>
            <li style={s.listItem}>Modifying or copying the materials</li>
            <li style={s.listItem}>Using the materials for any commercial purpose or for any public display</li>
            <li style={s.listItem}>Attempting to decompile or reverse engineer any software contained on the website</li>
            <li style={s.listItem}>Removing any copyright or other proprietary notations from the materials</li>
            <li style={s.listItem}>Transferring the materials to another person or "mirroring" the materials on any other server</li>
          </ul>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>3. Disclaimer</h2>
          <p style={s.paragraph}>
            The materials on our website are provided on an 'as is' basis. We make no warranties, expressed or implied, and hereby disclaim and negate all other warranties including, without limitation, implied warranties or conditions of merchantability, fitness for a particular purpose, or non-infringement of intellectual property or other violation of rights.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>4. Limitations</h2>
          <p style={s.paragraph}>
            In no event shall our company or its suppliers be liable for any damages (including, without limitation, damages for loss of data or profit, or due to business interruption) arising out of the use or inability to use the materials on our website, even if we or our authorized representative has been notified orally or in writing of the possibility of such damage.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>5. Accuracy of Materials</h2>
          <p style={s.paragraph}>
            The materials appearing on our website could include technical, typographical, or photographic errors. Our company does not warrant that any of the materials on our website are accurate, complete, or current. We may make changes to the materials contained on our website at any time without notice.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>6. Links</h2>
          <p style={s.paragraph}>
            We have not reviewed all of the sites linked to our website and are not responsible for the contents of any such linked site. The inclusion of any link does not imply endorsement by us of the site. Use of any such linked website is at the user's own risk.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>7. Modifications</h2>
          <p style={s.paragraph}>
            We may revise these terms of service for our website at any time without notice. By using this website, you are agreeing to be bound by the then current version of these terms of service.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>8. Governing Law</h2>
          <p style={s.paragraph}>
            These terms and conditions are governed by and construed in accordance with the laws of the jurisdiction where the company is located, and you irrevocably submit to the exclusive jurisdiction of the courts in that location.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default TermsPage
