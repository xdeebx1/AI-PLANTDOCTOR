import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search, SearchX, X } from 'lucide-react'
import { diseases } from '../data/diseases'
import { LazyImage } from '../components/ui/LazyImage'

type Status = 'all' | 'healthy' | 'diseased'

export function EncyclopediaPage() {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<Status>('all')
  const plant = params.get('plant') ?? 'all'

  const plants = useMemo(() => {
    const seen = new Map<string, { en: string; ar: string }>()
    for (const item of diseases) if (!seen.has(item.plantEn)) seen.set(item.plantEn, { en: item.plantEn, ar: item.plant })
    return [...seen.values()].sort((a, b) => ar ? a.ar.localeCompare(b.ar, 'ar') : a.en.localeCompare(b.en))
  }, [ar])

  const setPlant = (value: string) => {
    const next = new URLSearchParams(params)
    if (value === 'all' || value === plant) next.delete('plant')
    else next.set('plant', value)
    setParams(next, { replace: true })
  }

  const needle = query.trim().toLowerCase()
  const filtered = diseases.filter((item) => {
    const haystack = `${item.id} ${item.plant} ${item.plantEn} ${item.nameAr} ${item.nameEn}`.toLowerCase()
    return (status === 'all' || item.status === status)
      && (plant === 'all' || item.plantEn === plant)
      && haystack.includes(needle)
  })
  const filtersActive = status !== 'all' || plant !== 'all' || needle !== ''
  const reset = () => { setQuery(''); setStatus('all'); setPlant('all') }

  return (
    <>
      <header className="page-hero">
        <div className="container">
          <span className="eyebrow">{t('navLibrary')}</span>
          <h1>{t('libraryTitle')}</h1>
          <p>{t('libraryHint')}</p>
        </div>
      </header>

      <div className="filters">
        <div className="container filters__inner">
          <label className="field">
            <Search size={20} aria-hidden="true" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('search')} aria-label={t('search')} />
            {query && <button className="icon-btn filters__clear" type="button" aria-label={t('clearSearch')} onClick={() => setQuery('')}><X size={16} aria-hidden="true" /></button>}
          </label>
          <div className="segmented" role="group" aria-label={t('filterStatus')}>
            {([['all', t('all')], ['healthy', t('healthy')], ['diseased', t('diseased')]] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)}>{label}</button>
            ))}
          </div>
          <div className="chip-scroll" role="group" aria-label={t('filterPlant')}>
            <button className="chip" type="button" aria-pressed={plant === 'all'} onClick={() => setPlant('all')}>{t('allPlants')}</button>
            {plants.map((item) => (
              <button className="chip" type="button" key={item.en} aria-pressed={plant === item.en} onClick={() => setPlant(item.en)}>{ar ? item.ar : item.en}</button>
            ))}
          </div>
        </div>
      </div>

      <section className="container library">
        <div className="library__meta" aria-live="polite">
          <p>{t('resultsCount', { count: filtered.length, total: diseases.length })}</p>
          {filtersActive && <button className="btn btn--ghost btn--sm" type="button" onClick={reset}>{t('resetFilters')}</button>}
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <span className="icon-badge icon-badge--lg"><SearchX size={26} aria-hidden="true" /></span>
            <h2>{t('noResultsTitle')}</h2>
            <p>{t('noResultsBody')}</p>
            <button className="btn btn--secondary" type="button" onClick={reset}>{t('resetFilters')}</button>
          </div>
        ) : (
          <div className="library-grid">
            {filtered.map((item) => (
              <Link className="disease-card card card--hover" to={`/encyclopedia/${item.slug}`} key={item.id}>
                <div className="disease-card__media">
                  <LazyImage src={item.image} alt={ar ? item.nameAr : item.nameEn} />
                  <span className={`pill pill--${item.status}`}>{item.status === 'healthy' ? t('healthy') : t('diseased')}</span>
                </div>
                <div className="disease-card__body">
                  <h2>{ar ? item.nameAr : item.nameEn}</h2>
                  <p>{ar ? item.plant : item.plantEn}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  )
}
