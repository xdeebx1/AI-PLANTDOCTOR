import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Send, Trash2 } from 'lucide-react'
import { diagnosisService } from '../features/doctor/diagnosisService'
import { askBotanicalChat, explainDiagnosis } from '../features/doctor/geminiService'
import type { BotanicalChatMessage } from '../features/doctor/geminiService'
import type { DiagnosisResult } from '../features/doctor/types'

interface ChatTurn {
  id: number
  text: string
  image?: string
  result?: DiagnosisResult
  assistantText?: string
}

const STORAGE_KEY = 'nabta-chat-history-v3'

export function DoctorPage() {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState('')
  const [preview, setPreview] = useState(() => sessionStorage.getItem('nabta-home-image') || '')
  const [previewName, setPreviewName] = useState(() => sessionStorage.getItem('nabta-home-name') || '')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadingKind, setLoadingKind] = useState<'chat' | 'analysis'>('chat')
  const [error, setError] = useState('')
  const [turns, setTurns] = useState<ChatTurn[]>(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as ChatTurn[] }
    catch { return [] }
  })

  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(turns)), [turns])

  useEffect(() => {
    sessionStorage.removeItem('nabta-home-image')
    sessionStorage.removeItem('nabta-home-name')
  }, [])

  const selectFile = (file?: File) => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError(t('unsupportedImage'))
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      setError(t('imageTooLarge'))
      return
    }
    setError('')
    setPreviewName(file.name)
    setSelectedFile(file)
    const reader = new FileReader()
    reader.onload = () => setPreview(String(reader.result))
    reader.readAsDataURL(file)
  }

  const send = async (prompt?: string) => {
    const text = (prompt || draft).trim()
    if (!text && !preview) {
      setError(t('noChatInput'))
      return
    }
    const turn: ChatTurn = { id: Date.now(), text: text || t('doctorAttachedText'), image: preview || undefined }
    setTurns((current) => [...current, turn])
    setDraft('')
    setError('')
    setLoading(true)

    if (!preview) {
      setLoadingKind('chat')
      try {
        const language = document.documentElement.lang === 'ar' ? 'ar' : 'en'
        const history: BotanicalChatMessage[] = turns.flatMap((item) => {
          const messages: BotanicalChatMessage[] = [{ role: 'user', content: item.text }]
          if (item.assistantText) messages.push({ role: 'assistant', content: item.assistantText })
          if (item.result) {
            messages.push({
              role: 'assistant',
              content: `${item.result.plant}: ${item.result.condition}, ${item.result.confidence}%`,
            })
          }
          return messages
        })
        const lastResult = [...turns].reverse().find((item) => item.result)?.result
        const answer = await askBotanicalChat({
          message: text,
          language,
          history,
          context: lastResult
            ? {
                plant: lastResult.plant,
                condition: lastResult.condition,
                confidence: lastResult.confidence,
              }
            : undefined,
        })
        if (!answer) throw new Error(t('geminiUnavailable'))
        setTurns((current) => current.map((item) =>
          item.id === turn.id ? { ...item, assistantText: answer } : item,
        ))
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : t('geminiUnavailable'))
      } finally {
        setLoading(false)
      }
      return
    }

    setPreview('')
    setPreviewName('')
    setSelectedFile(null)
    setLoadingKind('analysis')
    try {
      let file = selectedFile
      if (!file && preview) {
        const blob = await (await fetch(preview)).blob()
        file = new File([blob], previewName || 'leaf.jpg', { type: blob.type || 'image/jpeg' })
      }
      if (!file) file = new File([''], previewName || 'leaf.jpg', { type: 'image/jpeg' })
      const result = await diagnosisService.diagnose(file)
      const language = document.documentElement.lang === 'ar' ? 'ar' : 'en'
      const explanation = await explainDiagnosis({
        plant: result.plant,
        condition: result.condition,
        confidence: result.confidence,
        alternatives: result.alternatives,
        language,
      })
      setTurns((current) => current.map((item) =>
        item.id === turn.id
          ? { ...item, result: explanation ? { ...result, explanation } : result }
          : item,
      ))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر إكمال التحليل.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="doctor-page">
      <div className="chat-column">
        {turns.length > 0 && (
          <div className="chat-toolbar">
            <button
              className="clear-chat-button"
              type="button"
              onClick={() => {
                setTurns([])
                setError('')
                localStorage.removeItem(STORAGE_KEY)
              }}
            >
              <Trash2 size={15} />
              {t('clearChat')}
            </button>
          </div>
        )}
        {turns.length === 0 && (
          <section className="doctor-empty">
            <h1>{t('doctorTitle')}</h1>
            <p>{t('doctorEmptyCopy')}</p>
            <div className="prompt-grid">
              {(t('prompts', { returnObjects: true }) as string[]).map((prompt) => (
                <button className="prompt-chip" type="button" key={prompt} onClick={() => void send(prompt)}>{prompt}</button>
              ))}
            </div>
          </section>
        )}
        {turns.map((turn) => (
          <div className="chat-turn" key={turn.id}>
            <article className="user-bubble">
              {turn.image && <img src={turn.image} alt="Uploaded leaf preview" />}
              <p>{turn.text}</p>
            </article>
            {turn.assistantText && (
              <article className="assistant-chat-bubble">
                <p>{turn.assistantText}</p>
              </article>
            )}
            {turn.result && (
              <DiagnosisReportCard result={turn.result} onAsk={(prompt) => void send(prompt)} />
            )}
          </div>
        ))}
        {loading && (
          <div className="loading-row" role="status">
            <span className="loading-dot" /><span className="loading-dot" /><span className="loading-dot" />
            <span>{loadingKind === 'chat' ? t('loadingChat') : t('loadingReport')}</span>
          </div>
        )}
        {error && <p className="chat-error" role="alert">{error}</p>}
      </div>

      <div className="composer-wrap">
        {preview && (
          <div className="composer-preview">
            <img src={preview} alt="Selected leaf" />
            <button className="icon-button" type="button" aria-label={t('remove')} onClick={() => { setPreview(''); setPreviewName(''); setSelectedFile(null) }}>
              <Trash2 size={16} />
            </button>
          </div>
        )}
        <div className="composer">
          <button className="attach-button" type="button" aria-label={t('attach')} onClick={() => inputRef.current?.click()}><Plus size={20} /></button>
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => selectFile(event.target.files?.[0])} />
          <input className="chat-input" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void send() }} placeholder={t('chatPlaceholder')} aria-label="Chat message" />
          <button className="send-button" type="button" onClick={() => void send()} disabled={loading}><Send size={17} /><span>{t('send')}</span></button>
        </div>
      </div>
    </div>
  )
}

function DiagnosisReportCard({
  result,
  onAsk,
}: {
  result: DiagnosisResult
  onAsk: (prompt: string) => void
}) {
  const { t } = useTranslation()
  const statusClass = result.status === 'healthy' ? 'healthy' : 'diseased'
  return (
    <article className="assistant-report">
      <div className="report-top">
        <span className={`status-pill ${statusClass}`}>{result.status === 'healthy' ? t('healthy') : t('diseased')}</span>
        {result.isMock && <small>{t('mockLabel')}</small>}
      </div>
      <p className="plant-label">{t('plantExpected')} <strong>{result.plant}</strong></p>
      <h2>{result.condition}</h2>
      <div className="confidence-label"><span>الثقة / Confidence</span><strong>{result.confidence}%</strong></div>
      <div className="confidence-track" aria-label={`Confidence ${result.confidence}%`}><span style={{ width: `${result.confidence}%` }} /></div>
      {result.confidence < 70 && <div className="low-confidence">{t('lowConfidence')}</div>}
      <div className="alternatives">
        <h3>{t('alternatives')}</h3>
        {result.alternatives.map((item, index) => (
          <div className="alternative-row" key={`${item.name}-${index}`}>
            <span>{item.name}</span><strong>{item.confidence}%</strong>
            <div className="alternative-track"><span style={{ width: `${item.confidence}%` }} /></div>
          </div>
        ))}
      </div>
      <div className="report-grid">
        {[
          [t('symptoms'), result.symptoms],
          [t('causes'), result.causes],
          [t('prevention'), result.prevention],
          [t('treatment'), result.treatment],
        ].map(([title, text]) => (
          <section className="report-tile" key={title}><h3>{title}</h3><p>{text || t('review')}</p></section>
        ))}
      </div>
      {result.explanation && (
        <section className="gemini-explanation">
          <h3>شرح Gemini / Gemini explanation</h3>
          <p>{result.explanation}</p>
        </section>
      )}
      <div className="report-footer-note">{t('disclaimer')}</div>
      <div className="followups">
        {(t('prompts', { returnObjects: true }) as string[]).map((item) => (
          <button className="prompt-chip" type="button" key={item} onClick={() => onAsk(item)}>{item}</button>
        ))}
      </div>
    </article>
  )
}
