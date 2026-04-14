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
  button: {
    display: 'inline-block', padding: '12px 32px', background: '#1a3c34',
    color: '#fff', textDecoration: 'none', borderRadius: 8, fontSize: 16,
    fontWeight: 600, transition: 'opacity 0.2s', cursor: 'pointer', border: 'none'
  }
}

const AboutPage: React.FC = () => {
  return (
    <div style={s.page}>
      <NavBar active="about" />
      <main style={s.main}>
        <h1 style={s.title}>About Us</h1>

        <section style={s.section}>
          <h2 style={s.heading}>Who We Are</h2>
          <p style={s.paragraph}>
            We are a dedicated team committed to providing fast, reliable, and user-friendly file conversion services. Our mission is to simplify the process of converting web content and documents into various formats, making it accessible to everyone.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>What We Do</h2>
          <p style={s.paragraph}>
            Our platform offers three powerful conversion services:
          </p>
          <ul style={s.list}>
            <li style={s.listItem}><strong>Webpage to PDF:</strong> Convert any webpage into a PDF document with a single click</li>
            <li style={s.listItem}><strong>Webpage to Image:</strong> Capture web content as high-quality images</li>
            <li style={s.listItem}><strong>HTML to PDF:</strong> Transform HTML code directly into professional PDF files</li>
          </ul>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>Our Commitment</h2>
          <p style={s.paragraph}>
            We are committed to:
          </p>
          <ul style={s.list}>
            <li style={s.listItem}><strong>Quality:</strong> Providing high-quality conversions with accurate rendering</li>
            <li style={s.listItem}><strong>Security:</strong> Protecting your data and ensuring your privacy</li>
            <li style={s.listItem}><strong>Reliability:</strong> Maintaining fast and stable services</li>
            <li style={s.listItem}><strong>Innovation:</strong> Continuously improving our platform with new features</li>
            <li style={s.listItem}><strong>User Experience:</strong> Making our services intuitive and easy to use</li>
          </ul>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>Why Choose Us?</h2>
          <ul style={s.list}>
            <li style={s.listItem}><strong>Fast Processing:</strong> Your files are converted quickly without compromise on quality</li>
            <li style={s.listItem}><strong>No Size Limits:</strong> Convert files of any size</li>
            <li style={s.listItem}><strong>Automatic Cleanup:</strong> Your files are automatically deleted after 7 days for your privacy</li>
            <li style={s.listItem}><strong>User-Friendly:</strong> Simple interface that anyone can use</li>
            <li style={s.listItem}><strong>Secure:</strong> All conversions are processed securely</li>
            <li style={s.listItem}><strong>Free to Use:</strong> Start converting for free today</li>
          </ul>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>Technology</h2>
          <p style={s.paragraph}>
            Our platform is built with modern, reliable technologies including Node.js backend, React frontend, and advanced rendering engines. We continuously update our infrastructure to ensure optimal performance and security.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>Contact Us</h2>
          <p style={s.paragraph}>
            Have questions or feedback? We'd love to hear from you! Please visit our contact page or reach out through any of our communication channels.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>Get Started</h2>
          <p style={s.paragraph}>
            Ready to convert your files? Start using our services today by visiting our homepage and trying one of our conversion tools.
          </p>
          <a href="/" style={s.button}
            onMouseEnter={e => (e.currentTarget.style.opacity = '0.8')}
            onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
          >
            Start Converting
          </a>
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default AboutPage
