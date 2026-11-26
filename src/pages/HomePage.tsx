import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Camera, UploadCloud } from 'lucide-react'
import { motion } from 'framer-motion'

export function HomePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')

  const validateAndStore = (file?: File) => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('نوع الملف غير مدعوم')
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('حجم الصورة يتجاوز 8 ميجا')
      return
    }
    setError('')
    const reader = new FileReader()
    reader.onload = () => {
      sessionStorage.setItem('nabta-home-image', String(reader.result))
      sessionStorage.setItem('nabta-home-name', file.name)
      navigate('/doctor')
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="home-page">
      <section className="home-hero">
        <motion.div className="home-copy" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .35 }}>
          <span className="assistant-pill">{t('homePill')}</span>
          <h1>{t('homeTitle1')}<br />{t('homeTitle2')}</h1>
          <p>{t('homeCopy')}</p>
          <div className="hero-actions">
            <button className="button primary" type="button" onClick={() => navigate('/doctor')}>{t('start')}</button>
            <button className="button secondary" type="button" onClick={() => navigate('/encyclopedia')}>{t('browse')}</button>
          </div>
        </motion.div>

        <motion.div className="upload-card" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .35, delay: .08 }}>
          <div
            className={`upload-field ${dragging ? 'dragging' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(event) => event.key === 'Enter' && inputRef.current?.click()}
            onDragEnter={(event) => { event.preventDefault(); setDragging(true) }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); validateAndStore(event.dataTransfer.files[0]) }}
          >
            <span className="upload-icon"><UploadCloud size={28} strokeWidth={1.7} /></span>
            <strong>{t('uploadTitle')}</strong>
            <small>{t('uploadHint')}</small>
          </div>
          {error && <p className="field-error" role="alert">{error}</p>}
          <button className="button secondary camera-button" type="button" onClick={() => cameraRef.current?.click()}>
            <Camera size={18} />
            {t('camera')}
          </button>
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => validateAndStore(event.target.files?.[0])} />
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(event) => validateAndStore(event.target.files?.[0])} />
        </motion.div>
      </section>

      <section className="steps-grid" aria-label="How NABTA works">
        {[
          ['١', t('step1')],
          ['٢', t('step2')],
          ['٣', t('step3')],
        ].map(([number, title]) => (
          <article className="step-card" key={number}>
            <span className="step-number">{number}</span>
            <h2>{title}</h2>
            <p>
              {number === '١'
                ? t('step1Copy')
                : number === '٢'
                    ? t('step2Copy')
                    : t('step3Copy')}
            </p>
          </article>
        ))}
      </section>

      <aside className="caution-strip">{t('caution')}</aside>
    </div>
  )
}
