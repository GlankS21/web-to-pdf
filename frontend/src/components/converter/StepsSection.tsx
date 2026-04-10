import React from 'react'

interface Step { num: string; title: string; desc: string }

interface Props {
  title?: string
  steps: Step[]
}

const StepsSection: React.FC<Props> = ({ title = 'How it works', steps }) => (
  <section className="cvt-steps">
    <div className="cvt-steps-title">{title}</div>
    <div className="cvt-steps-grid">
      {steps.map((s, i) => (
        <div key={i} className="cvt-step-card">
          <div className="cvt-step-num">{s.num}</div>
          <div className="cvt-step-title">{s.title}</div>
          <div className="cvt-step-desc">{s.desc}</div>
        </div>
      ))}
    </div>
  </section>
)

export default StepsSection
