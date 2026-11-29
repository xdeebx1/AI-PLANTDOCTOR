import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Bug, Camera, ChevronLeft, ChevronRight, Eye, FileText, Pill, ShieldCheck, SearchX } from 'lucide-react'
import { diseases, findDisease } from '../data/diseases'
import { getDiseaseText } from '../data/diseaseContent'
import { LazyImage } from '../components/ui/LazyImage'
import { DirArrow } from '../components/ui/DirArrow'
import { Reveal } from '../components/ui/Reveal'

export function DiseaseDetailPage() {
  const { slug } = useParams()
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const item = findDisease(slug || '')

  if (!item) {
    return (
      <div className="container empty-state empty-state--page">
        <span className="icon-badge icon-badge--lg"><SearchX size={26} aria-hidden="true" /></span>
        <h1>{t('detailNotFound')}</h1>
        <Link className="btn" to="/encyclopedia">{t('navLibrary')}</Link>
      </div>
    )
  }

  const index = diseases.indexOf(item)
  const prev = diseases[(index - 1 + diseases.length) % diseases.length]
  const next = diseases[(index + 1) % diseases.length]
  const related = diseases.filter((other) => other.plantEn === item.plantEn && other.id !== item.id)
  const name = ar ? item.nameAr : item.nameEn
  const text = getDiseaseText(item, ar ? 'ar' : 'en')
  const sections = [
    { icon: FileText, title: ar ? 'الوصف' : 'Description', text: text.description },
    { icon: Eye, title: t('symptoms'), text: text.symptoms },
    { icon: Bug, title: t('causes'), text: text.causes },
    { icon: ShieldCheck, title: t('prevention'), text: text.prevention },
    { icon: Pill, title: t('treatment'), text: text.treatment },
  ]
  const Prev = ar ? ChevronRight : ChevronLeft
  const Next = ar ? ChevronLeft : ChevronRight

  return (
    <article>
      <header className="page-hero detail-hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link to="/encyclopedia">{t('navLibrary')}</Link>
            <span aria-hidden="true">/</span>
            <Link to={`/encyclopedia?plant=${encodeURIComponent(item.plantEn)}`}>{ar ? item.plant : item.plantEn}</Link>
          </nav>
          <div className="detail-hero__grid">
            <LazyImage className="detail-hero__img" src={item.image} alt={name} eager />
            <div className="detail-hero__text">
              <span className={`pill pill--${item.status}`}>{item.status === 'healthy' ? t('healthy') : t('diseased')}</span>
              <p className="detail-hero__plant">{ar ? item.plant : item.plantEn}</p>
              <h1>{name}</h1>
              <Link className="btn" to="/doctor"><Camera size={18} aria-hidden="true" />{t('diagnoseThis')}</Link>
            </div>
          </div>
        </div>
      </header>

      <div className="container detail">
        <div className="detail-grid">
          {sections.map(({ icon: Icon, title, text: body }, i) => {
            const pending = !body
            return (
              <Reveal as="section" className={`detail-card card ${pending ? 'is-pending' : ''}`} delay={i * .04} key={title}>
                <span className="icon-badge"><Icon size={22} aria-hidden="true" /></span>
                <h2>{title}</h2>
                <p>{pending ? t('review') : body}</p>
              </Reveal>
            )
          })}
        </div>

        <div className="callout callout--warning detail__note">
          <ShieldCheck size={22} aria-hidden="true" />
          <div><h3>{t('guidelinesCareTitle')}</h3><p>{t('guidelinesCareBody')}</p></div>
        </div>

        {related.length > 0 && (
          <section className="related" aria-labelledby="related-title">
            <h2 id="related-title">{t('relatedTitle', { plant: ar ? item.plant : item.plantEn })}</h2>
            <div className="library-grid">
              {related.map((other) => (
                <Link className="disease-card card card--hover" to={`/encyclopedia/${other.slug}`} key={other.id}>
                  <div className="disease-card__media">
                    <LazyImage src={other.image} alt="" />
                    <span className={`pill pill--${other.status}`}>{other.status === 'healthy' ? t('healthy') : t('diseased')}</span>
                  </div>
                  <div className="disease-card__body"><h3>{ar ? other.nameAr : other.nameEn}</h3></div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <nav className="pager" aria-label={t('navLibrary')}>
          <Link to={`/encyclopedia/${prev.slug}`}><Prev size={20} aria-hidden="true" /><span><small>{t('prevItem')}</small>{ar ? `${prev.plant}: ${prev.nameAr}` : `${prev.plantEn}: ${prev.nameEn}`}</span></Link>
          <Link to={`/encyclopedia/${next.slug}`}><span><small>{t('nextItem')}</small>{ar ? `${next.plant}: ${next.nameAr}` : `${next.plantEn}: ${next.nameEn}`}</span><Next size={20} aria-hidden="true" /></Link>
        </nav>
        <Link className="back-link" to="/encyclopedia"><DirArrow size={16} />{t('backToLibrary')}</Link>
      </div>
    </article>
  )
}
