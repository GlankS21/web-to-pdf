import React, { useState } from 'react'
import { ChevronDown } from 'lucide-react'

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
              <ChevronDown className={`content-faq-icon ${open === i ? 'open' : ''}`} size={14} strokeWidth={1.5} />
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
