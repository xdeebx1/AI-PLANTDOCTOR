import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Copy, Plus, Send, Sparkles, Square, Trash2 } from 'lucide-react'
import { FormattedAnswer } from '../components/FormattedAnswer'
import { diagnosisService } from '../features/doctor/diagnosisService'
import { askBotanicalChat, explainDiagnosis } from '../features/doctor/geminiService'
import { removeStandardDiagnosisNotice } from '../features/doctor/responseText'
import type { BotanicalChatMessage } from '../features/doctor/geminiService'
import type { DiagnosisResult } from '../features/doctor/types'

interface ChatTurn {
  id: number
  text: string
  image?: string
  result?: DiagnosisResult
  assistantText?: string
  cancelled?: boolean
}

const STORAGE_KEY = 'nabta-chat-history-v3'
const MAX_STORED_TURNS = 40

function restoreChatHistory(): ChatTurn[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as ChatTurn[]
    if (!Array.isArray(saved)) return []
    return saved.map((turn) => ({
      ...turn,
      assistantText: turn.assistantText
        ? removeStandardDiagnosisNotice(turn.assistantText)
        : turn.assistantText,
      result: turn.result
        ? {
            ...turn.result,
            explanation: turn.result.explanation
              ? removeStandardDiagnosisNotice(turn.result.explanation)
              : turn.result.explanation,
          }
        : undefined,
    }))
  } catch {
    return []
  }
}

export function DoctorPage() {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const requestControllerRef = useRef<AbortController | null>(null)
  const activeTurnIdRef = useRef<number | null>(null)
  const [draft, setDraft] = useState('')
  const [preview, setPreview] = useState(() => sessionStorage.getItem('nabta-home-image') || '')
  const [previewName, setPreviewName] = useState(() => sessionStorage.getItem('nabta-home-name') || '')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [streamingTurnId, setStreamingTurnId] = useState<number | null>(null)
  const [copiedTurnId, setCopiedTurnId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [turns, setTurns] = useState<ChatTurn[]>(restoreChatHistory)

  useEffect(() => {
    // Image data URLs are megabytes each and used to fill the ~5 MB localStorage quota
    // after a handful of photos, which made the save throw. Store text and results only.
    const slim = turns.slice(-MAX_STORED_TURNS).map(({ image: _image, ...turn }) => turn)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slim))
    } catch {
      try {
        localStorage.removeItem(STORAGE_KEY)
      } catch {
        // storage unavailable: keep the chat in memory only
      }
    }
  }, [turns])

  useEffect(() => () => requestControllerRef.current?.abort(), [])

  useEffect(() => {
    sessionStorage.removeItem('nabta-home-image')
    sessionStorage.removeItem('nabta-home-name')
  }, [])

  const copyResponse = async (turnId: number, text: string) => {
    try {
      await navigator.clipboard.writeText(removeStandardDiagnosisNotice(text))
      setCopiedTurnId(turnId)
      window.setTimeout(() => {
        setCopiedTurnId((current) => current === turnId ? null : current)
      }, 1800)
    } catch {
      setError(t('copyFailed'))
    }
  }

  const stopResponse = () => {
    const controller = requestControllerRef.current
    const turnId = activeTurnIdRef.current
    if (!controller) return

    controller.abort()
    requestControllerRef.current = null
    activeTurnIdRef.current = null
    setLoading(false)
    setStreamingTurnId(null)
    if (turnId !== null) {
      setTurns((current) => current.map((item) =>
        item.id === turnId ? { ...item, cancelled: true } : item,
      ))
    }
  }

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
    if (inputRef.current) inputRef.current.value = ''
    setPreviewName(file.name)
    setSelectedFile(file)
    const reader = new FileReader()
    reader.onload = () => setPreview(String(reader.result))
    reader.readAsDataURL(file)
  }

  const send = async (prompt?: string) => {
    if (requestControllerRef.current) return
    const text = (prompt || draft).trim()
    if (!text && !preview) {
      setError(t('noChatInput'))
      return
    }
    const turn: ChatTurn = { id: Date.now(), text: text || t('doctorAttachedText'), image: preview || undefined }
    const controller = new AbortController()
    requestControllerRef.current = controller
    activeTurnIdRef.current = turn.id
    setTurns((current) => [...current, turn])
    setDraft('')
    setError('')
    setLoading(true)

    if (!preview) {
      setStreamingTurnId(turn.id)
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
        }, (chunk) => {
          if (controller.signal.aborted) return
          setTurns((current) => current.map((item) =>
            item.id === turn.id
              ? { ...item, assistantText: (item.assistantText ?? '') + chunk }
              : item,
          ))
        }, controller.signal)
        if (!answer && !controller.signal.aborted) throw new Error(t('assistantUnavailable'))
        if (answer) {
          setTurns((current) => current.map((item) =>
            item.id === turn.id && item.assistantText
              ? { ...item, assistantText: removeStandardDiagnosisNotice(item.assistantText) }
              : item,
          ))
        }
      } catch (caught) {
        if (controller.signal.aborted) {
          setTurns((current) => current.map((item) =>
            item.id === turn.id ? { ...item, cancelled: true } : item,
          ))
        } else {
          setError(caught instanceof Error ? caught.message : t('assistantUnavailable'))
        }
      } finally {
        if (requestControllerRef.current === controller) {
          requestControllerRef.current = null
          activeTurnIdRef.current = null
          setLoading(false)
          setStreamingTurnId(null)
        }
      }
      return
    }

    setPreview('')
    setPreviewName('')
    setSelectedFile(null)
    try {
      let file = selectedFile
      if (!file && preview) {
        const blob = await (await fetch(preview, { signal: controller.signal })).blob()
        file = new File([blob], previewName || 'leaf.jpg', { type: blob.type || 'image/jpeg' })
      }
      if (!file || file.size === 0) throw new Error(t('unsupportedImage'))
      const result = await diagnosisService.diagnose(file, controller.signal)
      if (controller.signal.aborted) return
      if (result.verdict === 'not_plant' || result.verdict === 'low_confidence') {
        // Never present a weak guess as a diagnosis and never ask Gemini for a treatment plan for it.
        const arabic = document.documentElement.lang === 'ar'
        let message: string
        if (result.verdict === 'not_plant') {
          message = arabic
            ? 'الصورة دي مش شكلها ورقة نبات. ارفع صورة قريبة وواضحة لورقة واحدة وهحاول أشخّصها.'
            : 'This does not look like a plant leaf. Upload a clear close-up of a single leaf and I will try again.'
        } else {
          const lines = (result.guesses ?? []).map((guess, index) =>
            `${index + 1}. ${guess.plant}: ${guess.condition} (${guess.confidence}%)`,
          )
          message = arabic
            ? `**ثقة منخفضة.** دي أقرب التخمينات، مش تشخيص مؤكد:\n${lines.join('\n')}\nجرّب صورة أقرب وأوضح لورقة واحدة، ولو الأعراض شديدة اسأل مهندس زراعي.`
            : `**Low confidence.** These are the closest guesses, not a confirmed diagnosis:\n${lines.join('\n')}\nTry a closer, clearer photo of one leaf, and ask a local agronomist if symptoms are severe.`
        }
        setTurns((current) => current.map((item) =>
          item.id === turn.id ? { ...item, assistantText: message } : item,
        ))
        return
      }
      setTurns((current) => current.map((item) =>
        item.id === turn.id ? { ...item, result } : item,
      ))
      setStreamingTurnId(turn.id)
      const language = document.documentElement.lang === 'ar' ? 'ar' : 'en'
      const explanation = await explainDiagnosis({
        plant: result.plant,
        condition: result.condition,
        confidence: result.confidence,
        alternatives: result.alternatives,
        language,
      }, (chunk) => {
        if (controller.signal.aborted) return
        setTurns((current) => current.map((item) =>
          item.id === turn.id && item.result
            ? {
                ...item,
                result: {
                  ...item.result,
                  explanation: (item.result.explanation ?? '') + chunk,
                },
              }
            : item,
        ))
      }, controller.signal)
      if (!explanation && !controller.signal.aborted) setError(t('assistantUnavailable'))
      if (explanation) {
        setTurns((current) => current.map((item) =>
          item.id === turn.id && item.result?.explanation
            ? {
                ...item,
                result: {
                  ...item.result,
                  explanation: removeStandardDiagnosisNotice(item.result.explanation),
                },
              }
            : item,
        ))
      }
    } catch (caught) {
      if (controller.signal.aborted) {
        setTurns((current) => current.map((item) =>
          item.id === turn.id ? { ...item, cancelled: true } : item,
        ))
      } else {
        setError(caught instanceof Error ? caught.message : t('assistantUnavailable'))
      }
    } finally {
      if (requestControllerRef.current === controller) {
        requestControllerRef.current = null
        activeTurnIdRef.current = null
        setLoading(false)
        setStreamingTurnId(null)
      }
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
                requestControllerRef.current?.abort()
                requestControllerRef.current = null
                activeTurnIdRef.current = null
                setLoading(false)
                setStreamingTurnId(null)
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
                <div className="assistant-message-label">
                  <span><Sparkles size={15} aria-hidden="true" /></span>
                  <strong>{t('nabtaAssistant')}</strong>
                  <button
                    className="copy-response"
                    type="button"
                    disabled={streamingTurnId === turn.id}
                    onClick={() => void copyResponse(turn.id, turn.assistantText ?? '')}
                    aria-label={t('copyResponse')}
                  >
                    {copiedTurnId === turn.id ? <Check size={15} /> : <Copy size={15} />}
                    <span>{copiedTurnId === turn.id ? t('copiedResponse') : t('copyResponse')}</span>
                  </button>
                </div>
                <FormattedAnswer
                  text={turn.assistantText}
                  streaming={streamingTurnId === turn.id}
                />
              </article>
            )}
            {streamingTurnId === turn.id && !turn.assistantText && !turn.result && (
              <article className="assistant-chat-bubble streaming-placeholder" role="status">
                <span className="loading-dot" /><span className="loading-dot" /><span className="loading-dot" />
                <span>{t('loadingChat')}</span>
              </article>
            )}
            {turn.result && (
              <DiagnosisReportCard
                result={turn.result}
                isStreaming={streamingTurnId === turn.id}
                copied={copiedTurnId === turn.id}
                onCopy={(text) => void copyResponse(turn.id, text)}
              />
            )}
            {turn.cancelled && <p className="cancelled-note" role="status">{t('responseStopped')}</p>}
          </div>
        ))}
        {loading && streamingTurnId === null && (
          <div className="loading-row" role="status">
            <span className="loading-dot" /><span className="loading-dot" /><span className="loading-dot" />
            <span>{t('loadingReport')}</span>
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
          <button className="attach-button" type="button" aria-label={t('attach')} disabled={loading} onClick={() => inputRef.current?.click()}><Plus size={20} /></button>
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={loading} onChange={(event) => { selectFile(event.target.files?.[0]); event.target.value = '' }} />
          <input className="chat-input" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void send() }} placeholder={t('chatPlaceholder')} aria-label="Chat message" />
          {loading ? (
            <button className="stop-button" type="button" onClick={stopResponse} aria-label={t('stopGeneration')}>
              <Square size={15} fill="currentColor" />
              <span>{t('stopGeneration')}</span>
            </button>
          ) : (
            <button className="send-button" type="button" onClick={() => void send()}><Send size={17} /><span>{t('send')}</span></button>
          )}
        </div>
      </div>
    </div>
  )
}

function DiagnosisReportCard({
  result,
  isStreaming,
  copied,
  onCopy,
}: {
  result: DiagnosisResult
  isStreaming: boolean
  copied: boolean
  onCopy: (text: string) => void
}) {
  const { t } = useTranslation()
  const statusClass = result.status === 'healthy' ? 'healthy' : 'diseased'
  const copiedText = [
    `${t('plantExpected')} ${result.plant}`,
    result.condition,
    `${t('modelScore')}: ${result.confidence}%`,
    result.explanation,
  ].filter(Boolean).join('\n\n')
  return (
    <article className="assistant-report">
      <div className="report-top">
        <div className="report-status">
          <span className={`status-pill ${statusClass}`}>{result.status === 'healthy' ? t('healthy') : t('diseased')}</span>
          {result.isMock && <small>{t('mockLabel')}</small>}
        </div>
        <div className="report-actions">
          <span className="report-kind"><Sparkles size={15} aria-hidden="true" />{t('imageAnalysis')}</span>
          <button
            className="copy-response"
            type="button"
            disabled={isStreaming}
            onClick={() => onCopy(copiedText)}
            aria-label={t('copyResponse')}
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
            <span>{copied ? t('copiedResponse') : t('copyResponse')}</span>
          </button>
        </div>
      </div>

      <div className="diagnosis-heading">
        <p className="plant-label">{t('plantExpected')} <strong>{result.plant}</strong></p>
        <h2>{result.condition}</h2>
      </div>

      <section className={`score-panel ${statusClass}`}>
        <div className="confidence-label">
          <div>
            <span>{t('modelScore')}</span>
          </div>
          <strong>{result.confidence}%</strong>
        </div>
        <div
          className={`confidence-track ${statusClass}`}
          role="meter"
          aria-label={t('modelScore')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={result.confidence}
          aria-valuetext={`${result.confidence}%`}
        >
          <span style={{ width: `${result.confidence}%` }} />
        </div>
      </section>

      {(result.explanation || isStreaming) && (
        <section className="interpretation-panel" aria-busy={isStreaming}>
          <div className="interpretation-heading">
            <span className="interpretation-icon"><Sparkles size={17} aria-hidden="true" /></span>
            <h3>{t('interpretationTitle')}</h3>
          </div>
          {result.explanation ? (
            <FormattedAnswer text={result.explanation} streaming={isStreaming} />
          ) : (
            <div className="streaming-placeholder" role="status">
              <span className="loading-dot" /><span className="loading-dot" /><span className="loading-dot" />
              <span>{t('loadingExplanation')}</span>
            </div>
          )}
        </section>
      )}

      {result.alternatives.length > 0 && (
        <section className="alternatives">
          <div className="alternatives-heading">
            <h3>{t('alternatives')}</h3>
            <span>{t('alternativesHint')}</span>
          </div>
          {result.alternatives.map((item, index) => (
            <div className="alternative-row" key={`${item.name}-${index}`}>
              <div className="alternative-label"><span>{item.name}</span><strong>{item.confidence}%</strong></div>
              <div className="alternative-track" aria-hidden="true">
                <span style={{ width: `${item.confidence}%` }} />
              </div>
            </div>
          ))}
        </section>
      )}

    </article>
  )
}
