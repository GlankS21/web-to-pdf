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
        <h1 style={s.title}>Политика конфиденциальности</h1>

        <section style={s.section}>
          <h2 style={s.heading}>1. Введение</h2>
          <p style={s.paragraph}>
            Мы стремимся защищать вашу конфиденциальность. В этой Политике конфиденциальности объясняется, как мы собираем, используем, раскрываем и защищаем ваши данные при использовании нашего сайта и сервисов.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>2. Какие данные мы собираем</h2>
          <p style={s.paragraph}>Мы можем собирать данные следующими способами:</p>
          <ul style={s.list}>
            <li style={s.listItem}><strong>Данные аккаунта:</strong> При регистрации мы собираем имя пользователя, email и пароль</li>
            <li style={s.listItem}><strong>Данные использования:</strong> Мы собираем информацию о конвертируемых файлах, указанных URL и истории конвертаций</li>
            <li style={s.listItem}><strong>Данные устройства:</strong> Мы собираем информацию об устройстве, типе браузера и IP-адресе</li>
            <li style={s.listItem}><strong>Cookies:</strong> Мы используем cookies и похожие технологии для улучшения пользовательского опыта</li>
          </ul>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>3. Как мы используем данные</h2>
          <p style={s.paragraph}>Собранные данные используются для:</p>
          <ul style={s.list}>
            <li style={s.listItem}>Предоставления и поддержки наших сервисов</li>
            <li style={s.listItem}>Обработки ваших конвертаций и управления аккаунтом</li>
            <li style={s.listItem}>Отправки уведомлений и обновлений, связанных с сервисом</li>
            <li style={s.listItem}>Ответов на запросы и обращения в поддержку</li>
            <li style={s.listItem}>Улучшения и анализа качества сервиса</li>
            <li style={s.listItem}>Предотвращения мошенничества и обеспечения безопасности</li>
          </ul>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>4. Безопасность данных</h2>
          <p style={s.paragraph}>
            Мы применяем технические и организационные меры для защиты персональных данных от несанкционированного доступа, изменения, раскрытия или уничтожения. Однако передача данных через интернет не может быть абсолютно безопасной.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>5. Обработка файлов</h2>
          <p style={s.paragraph}>
            Файлы, загруженные для конвертации, обрабатываются безопасно и автоматически удаляются через 7 дней. Мы не храним и не передаем ваши файлы третьим лицам, кроме случаев, предусмотренных законом.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>6. Сторонние сервисы</h2>
          <p style={s.paragraph}>
            Для удобства мы можем использовать сторонние сервисы, например Google Authentication. У этих сервисов есть собственные политики конфиденциальности, рекомендуем ознакомиться с ними.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>7. Ваши права</h2>
          <p style={s.paragraph}>Вы имеете право:</p>
          <ul style={s.list}>
            <li style={s.listItem}>Получить доступ к персональным данным, которые мы храним</li>
            <li style={s.listItem}>Запросить исправление неточной информации</li>
            <li style={s.listItem}>Запросить удаление аккаунта и связанных данных</li>
            <li style={s.listItem}>Отказаться от рекламных рассылок</li>
          </ul>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>8. Свяжитесь с нами</h2>
          <p style={s.paragraph}>
            Если у вас есть вопросы по этой Политике конфиденциальности или обработке данных, свяжитесь с нами через форму обратной связи на сайте.
          </p>
        </section>

        <section style={s.section}>
          <h2 style={s.heading}>9. Изменения политики</h2>
          <p style={s.paragraph}>
            Мы можем периодически обновлять эту Политику конфиденциальности. Об изменениях будет сообщено путем публикации новой версии на этой странице.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default PrivacyPolicyPage
