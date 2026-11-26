import { useTranslation } from 'react-i18next'

export function AboutPage() {
  const { t } = useTranslation()
  return (
    <div className="about-page">
      <header className="about-header">
        <p className="about-kicker">NABTA / نبتة</p>
        <h1>{t('aboutTitle')}</h1>
      </header>
      <div className="about-grid">
        <section>
          <h2>{t('aboutTitle')}</h2>
          <p>{t('aboutBody')}</p>
        </section>
        <section>
          <h2>{t('howTitle')}</h2>
          <p>{t('aboutHowBody')}</p>
        </section>
        <section>
          <h2>{t('recognizeTitle')}</h2>
          <p>{t('recognizeBody')}</p>
        </section>
      </div>
    </div>
  )
}
