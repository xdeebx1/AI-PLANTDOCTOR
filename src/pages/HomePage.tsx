import { BookOpen, Camera, Globe2, Leaf, MessageCircle, ScanLine, ShieldCheck, Sparkles, Stethoscope, Target } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { diseases, findDisease } from '../data/diseases'
import { DirArrow } from '../components/ui/DirArrow'
import { Reveal } from '../components/ui/Reveal'

const previewSlugs = [
  'tomato-late-blight', 'apple-apple-scab', 'grape-black-rot', 'potato-early-blight',
  'corn-maize-common-rust', 'strawberry-leaf-scorch', 'squash-powdery-mildew', 'pepper-bell-healthy',
]

export function HomePage() {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const reduce = useReducedMotion()
  const crops = [...new Map(diseases.map((item) => [item.plantEn, item])).values()]
  const preview = previewSlugs.map(findDisease).filter((item) => item !== undefined)
  const rise = (delay: number) => reduce ? {} : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: .6, delay, ease: [.22, .8, .24, 1] as const } }

  const steps = [
    { icon: Camera, title: t('step1Title'), body: t('step1Body') },
    { icon: ScanLine, title: t('step2Title'), body: t('step2Body') },
    { icon: Stethoscope, title: t('step3Title'), body: t('step3Body') },
  ]

  return (
    <>
      <section className="hero">
        <div className="hero__bg" aria-hidden="true" />
        <div className="container hero__grid">
          <div className="hero__copy">
            <motion.span className="eyebrow eyebrow--dark" {...rise(0)}><Sparkles size={15} aria-hidden="true" />{t('homePill')}</motion.span>
            <motion.h1 {...rise(.08)}>{t('homeTitle1')} <em>{t('homeTitle2')}</em></motion.h1>
            <motion.p className="hero__lead" {...rise(.16)}>{t('homeCopy')}</motion.p>
            <motion.div className="hero__actions" {...rise(.24)}>
              <Link className="btn btn--lime btn--lg" to="/doctor"><Camera size={20} aria-hidden="true" />{t('start')}</Link>
              <Link className="btn btn--on-dark btn--lg" to="/encyclopedia">{t('browse')}<DirArrow /></Link>
            </motion.div>
            <motion.ul className="hero__facts" {...rise(.32)}>
              <li><strong>{diseases.length}</strong>{t('statClasses')}</li>
              <li><strong>{crops.length}</strong>{t('statCrops')}</li>
              <li><strong>2</strong>{t('statLangs')}</li>
            </motion.ul>
          </div>

          <motion.div className="hero__visual" {...rise(.2)} aria-hidden="true">
            <div className="scan-card">
              <div className="scan-card__photo">
                <img src="/images/classes/tomato-late-blight.jpg" alt="" width="256" height="256" />
                <i className="scan-corner scan-corner--tl" /><i className="scan-corner scan-corner--tr" />
                <i className="scan-corner scan-corner--bl" /><i className="scan-corner scan-corner--br" />
                <span className="scan-line" />
              </div>
              <div className="scan-card__body">
                <div className="scan-card__row">
                  <span className="pill pill--diseased">{t('diseased')}</span>
                  <span className="scan-card__tag">{t('heroExampleTag')}</span>
                </div>
                <p className="scan-card__plant">{ar ? 'طماطم' : 'Tomato'}</p>
                <p className="scan-card__name">{ar ? 'اللفحة المتأخرة' : 'Late blight'}</p>
                <div className="scan-card__meter">
                  <span>{t('modelScore')}</span><strong>86%</strong>
                  <div className="meter"><span style={{ width: '86%' }} /></div>
                </div>
              </div>
            </div>
            <div className="float-note float-note--chat">
              <span className="icon-badge icon-badge--dark"><Sparkles size={18} /></span>
              <p>{t('heroNote')}</p>
            </div>
            <div className="float-thumbs">
              {['apple-healthy', 'grape-black-rot', 'potato-early-blight'].map((slug) => (
                <img key={slug} src={`/images/classes/${slug}.jpg`} alt="" width="64" height="64" />
              ))}
              <span dir="ltr">+{diseases.length - 3}</span>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="section" aria-labelledby="steps-title">
        <div className="container">
          <Reveal className="section-head">
            <span className="eyebrow">{t('stepsKicker')}</span>
            <h2 id="steps-title">{t('stepsTitle')}</h2>
          </Reveal>
          <ol className="steps">
            {steps.map(({ icon: Icon, title, body }, index) => (
              <Reveal as="li" className="step card" delay={index * .08} key={title}>
                <span className="step__num">{index + 1}</span>
                <span className="icon-badge icon-badge--lg"><Icon size={26} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{body}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="section section--tint" aria-labelledby="features-title">
        <div className="container">
          <Reveal className="section-head">
            <span className="eyebrow">{t('homeFeaturesKicker')}</span>
            <h2 id="features-title">{t('homeFeaturesTitle')}</h2>
            <p>{t('homeFeaturesCopy')}</p>
          </Reveal>
          <div className="bento">
            <Reveal className="bento__item bento__item--wide">
              <Link className="feature card card--hover feature--primary" to="/doctor">
                <span className="icon-badge icon-badge--lg icon-badge--dark"><Camera size={26} aria-hidden="true" /></span>
                <h3>{t('featureImageTitle')}</h3>
                <p>{t('featureImageBody')}</p>
                <span className="feature__link">{t('featureAction')}<DirArrow size={16} /></span>
              </Link>
            </Reveal>
            <Reveal className="bento__item" delay={.06}>
              <Link className="feature card card--hover" to="/doctor">
                <span className="icon-badge icon-badge--lg"><MessageCircle size={26} aria-hidden="true" /></span>
                <h3>{t('featureChatTitle')}</h3>
                <p>{t('featureChatBody')}</p>
                <span className="feature__link">{t('featureAction')}<DirArrow size={16} /></span>
              </Link>
            </Reveal>
            <Reveal className="bento__item" delay={.12}>
              <Link className="feature card card--hover" to="/encyclopedia">
                <span className="icon-badge icon-badge--lg"><BookOpen size={26} aria-hidden="true" /></span>
                <h3>{t('featureLibraryTitle')}</h3>
                <p>{t('featureLibraryBody')}</p>
                <span className="feature__link">{t('featureAction')}<DirArrow size={16} /></span>
              </Link>
            </Reveal>
            <Reveal className="bento__item" delay={.18}>
              <Link className="feature card card--hover" to="/guidelines">
                <span className="icon-badge icon-badge--lg"><Target size={26} aria-hidden="true" /></span>
                <h3>{t('featureHonestTitle')}</h3>
                <p>{t('featureHonestBody')}</p>
                <span className="feature__link">{t('featureAction')}<DirArrow size={16} /></span>
              </Link>
            </Reveal>
            <Reveal className="bento__item" delay={.24}>
              <div className="feature card">
                <span className="icon-badge icon-badge--lg"><Globe2 size={26} aria-hidden="true" /></span>
                <h3>{t('featureBilingualTitle')}</h3>
                <p>{t('featureBilingualBody')}</p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="library-title">
        <div className="container">
          <Reveal className="section-head section-head--row">
            <div>
              <span className="eyebrow"><Leaf size={15} aria-hidden="true" />{t('navLibrary')}</span>
              <h2 id="library-title">{t('previewTitle')}</h2>
              <p>{t('previewCopy')}</p>
            </div>
            <Link className="btn btn--secondary" to="/encyclopedia">{t('browse')}<DirArrow /></Link>
          </Reveal>
        </div>
        <div className="rail" tabIndex={0} aria-label={t('previewTitle')}>
          {preview.map((item) => (
            <Link className="rail__card card card--hover" to={`/encyclopedia/${item.slug}`} key={item.id}>
              <img src={item.image} alt="" width="256" height="256" loading="lazy" />
              <div>
                <span className={`pill pill--${item.status}`}>{item.status === 'healthy' ? t('healthy') : t('diseased')}</span>
                <h3>{ar ? item.nameAr : item.nameEn}</h3>
                <p>{ar ? item.plant : item.plantEn}</p>
              </div>
            </Link>
          ))}
        </div>
        <div className="container crops">
          <p className="crops__label">{t('cropsLabel')}</p>
          <div className="crops__list">
            {crops.map((item) => (
              <Link className="chip" key={item.plantEn} to={`/encyclopedia?plant=${encodeURIComponent(item.plantEn)}`}>{ar ? item.plant : item.plantEn}</Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <Reveal className="cta">
            <div className="cta__copy">
              <h2>{t('ctaTitle')}</h2>
              <p>{t('ctaCopy')}</p>
              <Link className="btn btn--lime btn--lg" to="/doctor"><Camera size={20} aria-hidden="true" />{t('start')}</Link>
            </div>
            <div className="callout callout--warning cta__note">
              <ShieldCheck size={24} aria-hidden="true" />
              <div><h3>{t('guidelinesResultsTitle')}</h3><p>{t('homeSafetyNote')}</p></div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  )
}
