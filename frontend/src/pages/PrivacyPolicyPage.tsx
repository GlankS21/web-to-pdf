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

const PrivacyPolicyPage: React.FC = () => {
  return (
    <div style={s.page}>
      <NavBar />
      <main style={s.main}>
        <h1 style={s.title}>Privacy Policy</h1>

        <section style={s.section}>
          <h2 style={s.heading}>1. Introduction</h2>
          <p style={s.paragraph}>
            We are committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our website and services.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>2. Information We Collect</h2>
          <p style={s.paragraph}>We collect information from you in several ways:</p>
          <ul style={s.list}>
            <li style={s.listItem}><strong>Account Information:</strong> When you register, we collect your username, email address, and password</li>
            <li style={s.listItem}><strong>Usage Information:</strong> We collect information about the files you convert, URLs you provide, and conversion history</li>
            <li style={s.listItem}><strong>Device Information:</strong> We collect information about your device, browser type, and IP address</li>
            <li style={s.listItem}><strong>Cookies:</strong> We use cookies and similar tracking technologies to enhance your experience</li>
          </ul>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>3. How We Use Your Information</h2>
          <p style={s.paragraph}>We use the information we collect for:</p>
          <ul style={s.list}>
            <li style={s.listItem}>Providing and maintaining our services</li>
            <li style={s.listItem}>Processing your conversions and managing your account</li>
            <li style={s.listItem}>Sending you service-related announcements and updates</li>
            <li style={s.listItem}>Responding to your inquiries and customer support requests</li>
            <li style={s.listItem}>Improving and analyzing our services</li>
            <li style={s.listItem}>Preventing fraud and ensuring security</li>
          </ul>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>4. Data Security</h2>
          <p style={s.paragraph}>
            We implement appropriate technical and organizational measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. However, no method of transmission over the Internet is 100% secure, and we cannot guarantee absolute security.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>5. File Handling</h2>
          <p style={s.paragraph}>
            Files you upload for conversion are processed securely and are automatically deleted after 7 days. We do not store or share your files with third parties unless required by law.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>6. Third-Party Services</h2>
          <p style={s.paragraph}>
            We may use third-party services such as Google Authentication for your convenience. These services have their own privacy policies, and we encourage you to review them.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>7. Your Rights</h2>
          <p style={s.paragraph}>You have the right to:</p>
          <ul style={s.list}>
            <li style={s.listItem}>Access the personal information we hold about you</li>
            <li style={s.listItem}>Request correction of inaccurate information</li>
            <li style={s.listItem}>Request deletion of your account and associated data</li>
            <li style={s.listItem}>Opt-out of promotional communications</li>
          </ul>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>8. Contact Us</h2>
          <p style={s.paragraph}>
            If you have any questions about this Privacy Policy or our privacy practices, please contact us through the website's contact form.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>9. Changes to This Policy</h2>
          <p style={s.paragraph}>
            We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last Updated" date.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default PrivacyPolicyPage
