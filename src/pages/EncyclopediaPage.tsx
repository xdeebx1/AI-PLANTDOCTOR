import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search } from 'lucide-react'
import { diseases } from '../data/diseases'

export function EncyclopediaPage() {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | 'healthy' | 'diseased'>('all')
  const [type, setType] = useState('all')
  const types = useMemo(() => [...new Set(diseases.map((item) => item.type))].sort((a, b) => a.localeCompare(b, ar ? 'ar' : 'en')), [ar])

  const filtered = diseases.filter((item) => {
    const haystack = `${item.id} ${item.plant} ${item.plantEn} ${item.nameAr} ${item.nameEn}`.toLowerCase()
    return (status === 'all' || item.status === status)
      && (type === 'all' || item.type === type)
      && haystack.includes(query.toLowerCase())
  })

  return (
    <div className="encyclopedia-page">
      <header className="library-header">
        <h1>{t('libraryTitle')}</h1>
        <p>{t('libraryHint')}</p>
      </header>

      <label className="search-field">
        <Search size={19} />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('search')} aria-label={t('search')} />
      </label>

      <div className="filter-row" aria-label="Filters">
        {([
          ['all', t('all')],
          ['healthy', t('healthy')],
          ['diseased', t('diseased')],
        ] as const).map(([value, label]) => (
          <button className={`filter-chip ${status === value ? 'active' : ''}`} type="button" key={value} onClick={() => setStatus(value)}>{label}</button>
        ))}
        {types.map((item) => (
          <button className={`filter-chip ${type === item ? 'active' : ''}`} type="button" key={item} onClick={() => setType(type === item ? 'all' : item)}>{item}</button>
        ))}
      </div>

      <div className="library-grid">
        {filtered.map((item) => (
          <Link className="disease-card" to={`/encyclopedia/${item.slug}`} key={item.id}>
            <img src={item.image} alt={ar ? item.nameAr : item.nameEn} />
            <div className="disease-card-body">
              <h2>{ar ? item.nameAr : item.nameEn}</h2>
              <span className={`status-pill ${item.status}`}>{item.status === 'healthy' ? t('healthy') : t('diseased')}</span>
              <small>{ar ? item.plant : item.plantEn}</small>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
