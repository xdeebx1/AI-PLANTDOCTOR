import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** Arrow that points the way the reading direction goes. */
export function DirArrow({ size = 18 }: { size?: number }) {
  const { i18n } = useTranslation()
  const Icon = i18n.language === 'ar' ? ArrowLeft : ArrowRight
  return <Icon size={size} aria-hidden="true" className="dir-arrow" />
}
