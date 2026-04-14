import React, { useState } from 'react'

interface FaqItem { q: string; a: string }

interface Props {
  title?: string
  items: FaqItem[]
}

const FaqSection: React.FC<Props> = ({ title = 'Frequently asked questions', items }) => {
  const [open, setOpen] = useState<number | null>(null)

  return (
    <section className="content-faq">
      <h3>{title}</h3>
      <div className="content-faq-list">
        {items.map((item, i) => (
          <div key={i} className="content-faq-item">
            <button className="content-faq-title" onClick={() => setOpen(open === i ? null : i)}>
              {item.q}
              <svg className={`content-faq-icon ${open === i ? 'open' : ''}`} viewBox="0 0 14 14"
                fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <path d="M2.5 5l4.5 4.5L11.5 5" />
              </svg>
            </button>
            <div className={`content-faq-ans ${open === i ? 'open' : ''}`}>
              <p className='desc'>{item.a}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default FaqSection
