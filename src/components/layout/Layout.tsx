import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Menu, X } from 'lucide-react'

export function Layout() {
  const { t, i18n } = useTranslation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const isArabic = i18n.language === 'ar'

  useEffect(() => {
    document.documentElement.lang = i18n.language
    document.documentElement.dir = isArabic ? 'rtl' : 'ltr'
    localStorage.setItem('nabta-language', i18n.language)
  }, [i18n.language, isArabic])

  const switchLanguage = () => i18n.changeLanguage(isArabic ? 'en' : 'ar')

  return (
    <div className="app-shell">
      <header className="site-header">
        <Link to="/" className="brand" aria-label="Nabta">
          <img className="brand-mark" src="/favicon.svg" alt="" />
          <span>{isArabic ? 'نبتة' : 'Nabta'}</span>
        </Link>
        <nav className="desktop-nav" aria-label="Primary navigation">
          <NavLink to="/">{t('navHome')}</NavLink>
          <NavLink to="/doctor">{t('navDoctor')}</NavLink>
          <NavLink to="/encyclopedia">{t('navLibrary')}</NavLink>
          <NavLink to="/about">{t('navAbout')}</NavLink>
          <NavLink to="/guidelines">{t('navGuidelines')}</NavLink>
        </nav>
        <div className="header-actions">
          <button className="language-pill" type="button" onClick={switchLanguage}>
            {t('langLabel')}
          </button>
          <button
            className="menu-button"
            type="button"
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <Menu size={22} />
          </button>
        </div>
      </header>

      {drawerOpen && (
        <div className="drawer-backdrop" role="presentation" onMouseDown={() => setDrawerOpen(false)}>
          <aside className="mobile-drawer" role="dialog" aria-modal="true" aria-label="Navigation" onMouseDown={(event) => event.stopPropagation()}>
            <div className="drawer-head">
              <span className="brand"><img className="brand-mark" src="/favicon.svg" alt="" /><span>{isArabic ? 'نبتة' : 'Nabta'}</span></span>
              <button className="icon-button" type="button" aria-label="Close navigation" onClick={() => setDrawerOpen(false)}><X size={20} /></button>
            </div>
            <nav className="drawer-nav">
              <NavLink to="/" onClick={() => setDrawerOpen(false)}>{t('navHome')}</NavLink>
              <NavLink to="/doctor" onClick={() => setDrawerOpen(false)}>{t('navDoctor')}</NavLink>
              <NavLink to="/encyclopedia" onClick={() => setDrawerOpen(false)}>{t('navLibrary')}</NavLink>
              <NavLink to="/about" onClick={() => setDrawerOpen(false)}>{t('navAbout')}</NavLink>
              <NavLink to="/guidelines" onClick={() => setDrawerOpen(false)}>{t('navGuidelines')}</NavLink>
            </nav>
          </aside>
        </div>
      )}

      <main><Outlet /></main>
    </div>
  )
}
