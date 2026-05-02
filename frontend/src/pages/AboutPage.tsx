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
        <h1 style={s.title}>О нас</h1>

        <section style={s.section}>
          <h2 style={s.heading}>Кто мы</h2>
          <p style={s.paragraph}>
            Мы команда, которая делает сервисы конвертации быстрыми, надежными и удобными. Наша цель - упростить преобразование веб-контента и документов в разные форматы, чтобы это было доступно каждому.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>Что мы делаем</h2>
          <p style={s.paragraph}>
            Наша платформа предлагает три основных сервиса конвертации:
          </p>
          <ul style={s.list}>
            <li style={s.listItem}><strong>Веб-страница в PDF:</strong> Преобразование любой веб-страницы в PDF в один клик</li>
            <li style={s.listItem}><strong>Веб-страница в изображение:</strong> Захват веб-контента в виде качественных изображений</li>
            <li style={s.listItem}><strong>HTML в PDF:</strong> Прямое преобразование HTML-кода в профессиональные PDF-файлы</li>
          </ul>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>Наши принципы</h2>
          <p style={s.paragraph}>
            Мы ориентируемся на:
          </p>
          <ul style={s.list}>
            <li style={s.listItem}><strong>Качество:</strong> Точная и качественная конвертация</li>
            <li style={s.listItem}><strong>Безопасность:</strong> Защита данных и конфиденциальности</li>
            <li style={s.listItem}><strong>Надежность:</strong> Стабильная и быстрая работа сервиса</li>
            <li style={s.listItem}><strong>Инновации:</strong> Постоянное улучшение платформы и новые возможности</li>
            <li style={s.listItem}><strong>Удобство:</strong> Интуитивный интерфейс для пользователей</li>
          </ul>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>Почему выбирают нас</h2>
          <ul style={s.list}>
            <li style={s.listItem}><strong>Быстрая обработка:</strong> Файлы конвертируются быстро без потери качества</li>
            <li style={s.listItem}><strong>Без ограничений по размеру:</strong> Конвертируйте файлы любого объема</li>
            <li style={s.listItem}><strong>Автоочистка:</strong> Файлы автоматически удаляются через 7 дней</li>
            <li style={s.listItem}><strong>Удобство:</strong> Простой интерфейс, понятный каждому</li>
            <li style={s.listItem}><strong>Безопасность:</strong> Все операции выполняются в защищенном режиме</li>
            <li style={s.listItem}><strong>Бесплатный старт:</strong> Начните пользоваться сервисом бесплатно</li>
          </ul>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>Технологии</h2>
          <p style={s.paragraph}>
            Платформа построена на современных и надежных технологиях: backend на Node.js, frontend на React и продвинутые движки рендеринга. Мы постоянно обновляем инфраструктуру для максимальной производительности и безопасности.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>Связаться с нами</h2>
          <p style={s.paragraph}>
            Есть вопросы или предложения? Мы будем рады обратной связи. Свяжитесь с нами через страницу контактов или удобный канал связи.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>Начните сейчас</h2>
          <p style={s.paragraph}>
            Готовы конвертировать файлы? Перейдите на главную и попробуйте любой из наших инструментов уже сегодня.
          </p>
          <a href="/" style={s.button}
            onMouseEnter={e => (e.currentTarget.style.opacity = '0.8')}
            onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
          >
            Начать конвертацию
          </a>
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default AboutPage
