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
        <h1 style={s.title}>Условия использования</h1>

        <section style={s.section}>
          <h2 style={s.heading}>1. Принятие условий</h2>
          <p style={s.paragraph}>
            Получая доступ к этому сайту и используя его, вы подтверждаете согласие с настоящими условиями. Если вы не согласны с ними, пожалуйста, не используйте данный сервис.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>2. Лицензия на использование</h2>
          <p style={s.paragraph}>
            Разрешается временно загружать одну копию материалов (информации или программного обеспечения) с нашего сайта только для личного некоммерческого просмотра. Это предоставление лицензии, а не передача права собственности. В рамках этой лицензии запрещается:
          </p>
          <ul style={s.list}>
            <li style={s.listItem}>Изменять или копировать материалы</li>
            <li style={s.listItem}>Использовать материалы в коммерческих целях или для публичного показа</li>
            <li style={s.listItem}>Пытаться декомпилировать или реверс-инжинирить программное обеспечение сайта</li>
            <li style={s.listItem}>Удалять уведомления об авторских правах или иные обозначения прав собственности</li>
            <li style={s.listItem}>Передавать материалы другим лицам или размещать их копии на других серверах</li>
          </ul>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>3. Отказ от гарантий</h2>
          <p style={s.paragraph}>
            Материалы на сайте предоставляются «как есть». Мы не даем явных или подразумеваемых гарантий, включая гарантии товарной пригодности, соответствия конкретной цели или отсутствия нарушений прав интеллектуальной собственности.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>4. Ограничение ответственности</h2>
          <p style={s.paragraph}>
            Ни при каких обстоятельствах наша компания или ее поставщики не несут ответственности за любые убытки (включая потерю данных, прибыли или перерывы в бизнесе), возникшие из-за использования или невозможности использования материалов сайта.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>5. Точность материалов</h2>
          <p style={s.paragraph}>
            Материалы на нашем сайте могут содержать технические, типографские или иные ошибки. Мы не гарантируем, что материалы всегда точны, полны и актуальны. Мы можем изменять материалы на сайте в любое время без предварительного уведомления.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>6. Ссылки</h2>
          <p style={s.paragraph}>
            Мы не проверяем содержание всех внешних сайтов, ссылки на которые размещены на нашем сайте, и не несем за них ответственность. Наличие ссылки не означает одобрение такого сайта. Использование внешних сайтов осуществляется на ваш риск.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>7. Изменения условий</h2>
          <p style={s.paragraph}>
            Мы можем пересматривать условия использования сайта в любое время без предварительного уведомления. Продолжая пользоваться сайтом, вы соглашаетесь с действующей на этот момент версией условий.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>8. Применимое право</h2>
          <p style={s.paragraph}>
            Настоящие условия регулируются законодательством юрисдикции, в которой находится компания. Все споры подлежат исключительной юрисдикции судов этой территории.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default TermsPage
