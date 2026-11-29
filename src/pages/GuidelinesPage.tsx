import { BookOpenCheck, CircleAlert, FlaskConical, ShieldCheck, TriangleAlert, Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Reveal } from '../components/ui/Reveal'

const guidanceSections = [
  { icon: CircleAlert, title: 'guidelinesResultsTitle', body: 'guidelinesResultsBody' },
  { icon: FlaskConical, title: 'guidelinesScoreTitle', body: 'guidelinesScoreBody' },
  { icon: BookOpenCheck, title: 'guidelinesChatTitle', body: 'guidelinesChatBody' },
  { icon: ShieldCheck, title: 'guidelinesCareTitle', body: 'guidelinesCareBody' },
]

export function GuidelinesPage() {
  const { t } = useTranslation()
  const photoTips = t('photoTips', { returnObjects: true }) as string[]

  return (
    <>
      <header className="page-hero">
        <div className="container">
          <span className="eyebrow">{t('guidelinesKicker')}</span>
          <h1>{t('guidelinesTitle')}</h1>
          <p>{t('guidelinesIntro')}</p>
        </div>
      </header>
      <section className="section">
        <div className="container guidelines">
          <div className="guidelines__grid">
            {guidanceSections.map(({ icon: Icon, title, body }, index) => (
              <Reveal className="card guideline" delay={index * .05} key={title}>
                <span className="icon-badge icon-badge--lg"><Icon size={26} aria-hidden="true" /></span>
                <h2>{t(title)}</h2>
                <p>{t(body)}</p>
              </Reveal>
            ))}
          </div>

          <Reveal className="card photo-tips">
            <h2>{t('photoTipsTitle')}</h2>
            <ul>
              {photoTips.map((tip) => (
                <li key={tip}><span className="icon-badge"><Check size={18} aria-hidden="true" /></span>{tip}</li>
              ))}
            </ul>
          </Reveal>

          <Reveal className="callout callout--warning">
            <TriangleAlert size={24} aria-hidden="true" />
            <div><h3>{t('guidelinesUrgentTitle')}</h3><p>{t('guidelinesUrgentBody')}</p></div>
          </Reveal>
        </div>
      </section>
    </>
  )
}
