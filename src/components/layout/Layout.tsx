import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion'
import { BookOpen, Camera, Home, Info, Languages, Menu, ShieldCheck, X } from 'lucide-react'
import { Logo } from '../ui/Logo'

const navItems = [
  { to: '/', key: 'navHome', icon: Home, end: true },
  { to: '/doctor', key: 'navDoctor', icon: Camera },
  { to: '/encyclopedia', key: 'navLibrary', icon: BookOpen },
  { to: '/about', key: 'navAbout', icon: Info },
  { to: '/guidelines', key: 'navGuidelines', icon: ShieldCheck },
]

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView()
      return
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname, hash])
  return null
}

export function Layout() {
  const { t, i18n } = useTranslation()
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const isArabic = i18n.language === 'ar'
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: .001 })

  useEffect(() => {
    document.documentElement.lang = i18n.language
    document.documentElement.dir = isArabic ? 'rtl' : 'ltr'
    localStorage.setItem('nabta-language', i18n.language)
  }, [i18n.language, isArabic])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => setDrawerOpen(false), [pathname])

  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setDrawerOpen(false) }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [drawerOpen])

  const isChat = pathname === '/doctor'
  const switchLanguage = () => i18n.changeLanguage(isArabic ? 'en' : 'ar')

  return (
    <div className={`app-shell ${isChat ? 'app-shell--chat' : ''}`}>
      <a className="skip-link" href="#main">{t('skipToContent')}</a>
      <ScrollToTop />
      <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="container site-header__row">
          <Logo />
          <nav className="desktop-nav" aria-label={t('navPrimary')}>
            {navItems.map(({ to, key, end }) => (
              <NavLink key={to} to={to} end={end}>{t(key)}</NavLink>
            ))}
          </nav>
          <div className="header-actions">
            <button className="lang-btn" type="button" onClick={switchLanguage} aria-label={isArabic ? 'Switch to English' : 'التبديل إلى العربية'}>
              <Languages size={18} aria-hidden="true" />
              <span>{t('langLabel')}</span>
            </button>
            <Link className="btn btn--sm header-cta" to="/doctor">{t('start')}</Link>
            <button className="icon-btn menu-btn" type="button" aria-label={t('openMenu')} aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}>
              <Menu size={22} aria-hidden="true" />
            </button>
          </div>
        </div>
        <motion.div className="scroll-progress" style={{ scaleX: progress }} aria-hidden="true" />
      </header>

      <AnimatePresence>
        {drawerOpen && (
          <motion.div className="drawer-backdrop" role="presentation" onClick={() => setDrawerOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .2 }}>
            <motion.aside
              className="drawer" role="dialog" aria-modal="true" aria-label={t('navPrimary')}
              onClick={(event) => event.stopPropagation()}
              initial={{ x: isArabic ? '100%' : '-100%' }} animate={{ x: 0 }} exit={{ x: isArabic ? '100%' : '-100%' }}
              transition={{ duration: .28, ease: [.22, .8, .24, 1] }}
            >
              <div className="drawer__head">
                <Logo onClick={() => setDrawerOpen(false)} />
                <button className="icon-btn" type="button" aria-label={t('closeMenu')} onClick={() => setDrawerOpen(false)}><X size={20} aria-hidden="true" /></button>
              </div>
              <nav className="drawer__nav">
                {navItems.map(({ to, key, icon: Icon, end }) => (
                  <NavLink key={to} to={to} end={end}><Icon size={20} aria-hidden="true" />{t(key)}</NavLink>
                ))}
              </nav>
              <Link className="btn btn--lg" to="/doctor">{t('start')}</Link>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <main id="main"><Outlet /></main>

      {!isChat && <footer className="site-footer">
        <div className="container site-footer__grid">
          <div className="site-footer__brand">
            <Logo light />
            <p>{t('footerTagline')}</p>
          </div>
          <nav aria-label={t('footerPlatform')}>
            <h2>{t('footerPlatform')}</h2>
            <Link to="/doctor">{t('navDoctor')}</Link>
            <Link to="/encyclopedia">{t('navLibrary')}</Link>
          </nav>
          <nav aria-label={t('footerAbout')}>
            <h2>{t('footerAbout')}</h2>
            <Link to="/about">{t('navAbout')}</Link>
            <Link to="/guidelines">{t('navGuidelines')}</Link>
          </nav>
        </div>
        <div className="container site-footer__legal">
          <p>{t('footerDisclaimer')}</p>
          <p>© {new Date().getFullYear()} {isArabic ? 'نبتة' : 'Nabta'}</p>
        </div>
      </footer>}
    </div>
  )
}
