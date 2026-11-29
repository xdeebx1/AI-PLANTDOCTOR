import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Camera, Eye, ScanLine, Sprout } from 'lucide-react'
import { diseases } from '../data/diseases'
import { Reveal } from '../components/ui/Reveal'

export function AboutPage() {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const crops = [...new Map(diseases.map((item) => [item.plantEn, item])).values()]
  const cards = [
    { icon: Sprout, title: t('aboutTitle'), body: t('aboutBody') },
    { icon: ScanLine, title: t('howTitle'), body: t('aboutHowBody') },
    { icon: Eye, title: t('recognizeTitle'), body: t('recognizeBody') },
  ]
  return (
    <>
      <header className="page-hero">
        <div className="container">
          <span className="eyebrow">NABTA / نبتة</span>
          <h1>{t('aboutTitle')}</h1>
          <p>{t('aboutLead')}</p>
        </div>
      </header>
      <section className="section">
        <div className="container about">
          <div className="about__cards">
            {cards.map(({ icon: Icon, title, body }, index) => (
              <Reveal className="card about__card" delay={index * .06} key={title}>
                <span className="icon-badge icon-badge--lg"><Icon size={26} aria-hidden="true" /></span>
                <h2>{title}</h2>
                <p>{body}</p>
              </Reveal>
            ))}
          </div>
          <Reveal className="about__crops card">
            <h2>{t('aboutCropsTitle')}</h2>
            <div className="crops__list">
              {crops.map((item) => (
                <Link className="chip" key={item.plantEn} to={`/encyclopedia?plant=${encodeURIComponent(item.plantEn)}`}>{ar ? item.plant : item.plantEn}</Link>
              ))}
            </div>
          </Reveal>
          <Reveal className="about__cta">
            <Link className="btn btn--lg" to="/doctor"><Camera size={20} aria-hidden="true" />{t('start')}</Link>
          </Reveal>
        </div>
      </section>
    </>
  )
}
