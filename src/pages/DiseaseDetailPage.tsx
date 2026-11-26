import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { findDisease } from '../data/diseases'

export function DiseaseDetailPage() {
  const { slug } = useParams()
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const item = findDisease(slug || '')

  if (!item) {
    return (
      <div className="detail-not-found">
        <h1>{t('detailNotFound')}</h1>
        <Link className="button primary" to="/encyclopedia">{t('navLibrary')}</Link>
      </div>
    )
  }

  const sections = [
    [ar ? 'الوصف' : 'Description', item.description],
    [t('symptoms'), item.symptoms],
    [t('causes'), item.causes],
    [t('prevention'), item.prevention],
    [t('treatment'), item.treatment],
  ]

  return (
    <article className="detail-page">
      <div className="detail-hero">
        <img src={item.image} alt={ar ? item.nameAr : item.nameEn} />
        <div className="detail-heading">
          <span className={`status-pill ${item.status}`}>{item.status === 'healthy' ? t('healthy') : t('diseased')}</span>
          <p>{ar ? item.plant : item.plantEn}</p>
          <h1>{ar ? item.nameAr : item.nameEn}</h1>
          <small>{item.id}</small>
        </div>
      </div>
      <div className="detail-grid">
        {sections.map(([title, text]) => (
          <section className="detail-section" key={title}>
            <h2>{title}</h2>
            <p>{text || t('review')}</p>
          </section>
        ))}
      </div>
    </article>
  )
}
