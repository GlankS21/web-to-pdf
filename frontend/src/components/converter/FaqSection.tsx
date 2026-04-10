import React, { useState } from 'react'

interface FaqItem { q: string; a: string }

interface Props {
  title?: string
  items: FaqItem[]
}

const FaqSection: React.FC<Props> = ({ title = 'Frequently asked questions', items }) => {
  const [open, setOpen] = useState<number | null>(null)

  return (
    <section className="cvt-faq">
      <div className="cvt-faq-title">{title}</div>
      <div className="cvt-faq-list">
        {items.map((item, i) => (
          <div key={i} className="cvt-faq-item">
            <button className="cvt-faq-q" onClick={() => setOpen(open === i ? null : i)}>
              {item.q}
              <svg className={`cvt-faq-chevron ${open === i ? 'open' : ''}`} viewBox="0 0 14 14"
                fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <path d="M2.5 5l4.5 4.5L11.5 5" />
              </svg>
            </button>
            <div className={`cvt-faq-a ${open === i ? 'open' : ''}`}>
              <div className="cvt-faq-a-inner">{item.a}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default FaqSection
