import React from 'react'

interface Step { num: string; title: string; desc: string }

interface Props {
  title?: string
  steps: Step[]
}

const StepsSection: React.FC<Props> = ({ title = 'Как это работает', steps }) => (
  <section className="content-steps">
    <h2>{title}</h2>
    <div className="content-steps-grid">
      {steps.map((s, i) => (
        <div key={i} className="content-step-card">
          <h3>{s.num}</h3>
          <p className="content-step-title">{s.title}</p>
          <p className="desc">{s.desc}</p>
        </div>
      ))}
    </div>
  </section>
)

export default StepsSection
