import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export function Logo({ light = false, onClick }: { light?: boolean; onClick?: () => void }) {
  const { i18n } = useTranslation()
  return (
    <Link to="/" className={`logo ${light ? 'logo--light' : ''}`} aria-label="Nabta" onClick={onClick}>
      <img src="/favicon.svg" alt="" width="36" height="36" />
      <span>{i18n.language === 'ar' ? 'نبتة' : 'Nabta'}</span>
    </Link>
  )
}
