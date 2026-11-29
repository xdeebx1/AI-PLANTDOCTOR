import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, BookOpen, Camera, Check, Copy, CornerUpLeft, Crop, HelpCircle, ImageOff, Info, ImagePlus, Leaf, RotateCcw, ScanLine, Send, Sparkles, Square, Stethoscope, Sun, Trash2, X } from 'lucide-react'
import { FormattedAnswer } from '../components/FormattedAnswer'
import { DirArrow } from '../components/ui/DirArrow'
import { diseases } from '../data/diseases'
import { getModelStatus, modelsPreparing, modelsProgress, startModelPreload, subscribeModelStatus } from '../features/doctor/modelHost'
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
  notice?: { kind: 'not_plant' | 'low_confidence'; guesses?: Array<{ plant: string; condition: string; confidence: number }> }
  cancelled?: boolean
  replyTo?: { id: number; label: string }
  engine?: 'ensemble' | 'partial' | 'small_only'
  modelsUsed?: number
  modelsTotal?: number
}

const STORAGE_KEY = 'nabta-chat-history-v3'
const MAX_STORED_TURNS = 40

type AnalysisPayload = NonNullable<Parameters<typeof askBotanicalChat>[0]['analysis']>

function analysisOf(turn: ChatTurn): AnalysisPayload | undefined {
  if (turn.result) {
    return {
      kind: 'diagnosis',
      plant: turn.result.plant,
      condition: turn.result.condition,
      confidence: turn.result.confidence,
      alternatives: turn.result.alternatives,
      explanation: turn.result.explanation,
    }
  }
  if (turn.notice?.kind === 'low_confidence') return { kind: 'low_confidence', guesses: turn.notice.guesses ?? [] }
  if (turn.notice?.kind === 'not_plant') return { kind: 'not_plant' }
  return undefined
}

function analysisLabel(turn: ChatTurn): string {
  if (turn.result) return `${turn.result.condition} · ${turn.result.confidence}%`
  if (turn.notice?.kind === 'low_confidence') return turn.notice.guesses?.[0] ? `${turn.notice.guesses[0].condition} (?)` : '?'
  return '—'
}

function historyFromTurns(list: ChatTurn[]): BotanicalChatMessage[] {
  return list.flatMap((item) => {
    const messages: BotanicalChatMessage[] = [{ role: 'user', content: item.text }]
    const analysis = analysisOf(item)
    if (analysis) {
      const summary = analysis.kind === 'diagnosis'
        ? `[Image analysis] ${analysis.plant}: ${analysis.condition}, ${analysis.confidence}%.${analysis.explanation ? `\n${analysis.explanation}` : ''}`
        : analysis.kind === 'low_confidence'
          ? `[Image analysis, LOW confidence, not reliable] guesses: ${(analysis.guesses ?? []).map((g) => `${g.plant}: ${g.condition} (${g.confidence}%)`).join('; ')}`
          : '[Image analysis] not a plant image'
      messages.push({ role: 'assistant', content: summary })
    }
    if (item.assistantText) messages.push({ role: 'assistant', content: item.assistantText })
    return messages
  })
}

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
  const galleryRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const autoSendRef = useRef(false)
  const pickAutoRef = useRef(true)
  const clearTimerRef = useRef<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const requestControllerRef = useRef<AbortController | null>(null)
  const activeTurnIdRef = useRef<number | null>(null)
  const [draft, setDraft] = useState('')
  const [replyToId, setReplyToId] = useState<number | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const models = useSyncExternalStore(subscribeModelStatus, getModelStatus)
  const preparing = modelsPreparing(models)
  const prepProgress = modelsProgress(models)

  useEffect(() => {
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
    if (idle) idle(startModelPreload, { timeout: 1500 })
    else window.setTimeout(startModelPreload, 400)
  }, [])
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

  const selectFile = (file?: File, auto = false) => {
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
    autoSendRef.current = auto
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
    const replyTarget = !preview && replyToId !== null ? turns.find((item) => item.id === replyToId) : undefined
    const turn: ChatTurn = {
      id: Date.now(),
      text: text || t('doctorAttachedText'),
      image: preview || undefined,
      replyTo: replyTarget ? { id: replyTarget.id, label: analysisLabel(replyTarget) } : undefined,
    }
    const controller = new AbortController()
    requestControllerRef.current = controller
    activeTurnIdRef.current = turn.id
    setTurns((current) => [...current, turn])
    setDraft('')
    setReplyToId(null)
    setError('')
    setLoading(true)

    if (!preview) {
      setStreamingTurnId(turn.id)
      try {
        const language = document.documentElement.lang === 'ar' ? 'ar' : 'en'
        const history = historyFromTurns(turns)
        const target = replyTarget ?? [...turns].reverse().find((item) => analysisOf(item))
        const analysis = target ? analysisOf(target) : undefined
        const answer = await askBotanicalChat({
          message: text,
          language,
          history,
          analysis: analysis ? { ...analysis, userReplied: Boolean(replyTarget) } : undefined,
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
      setTurns((current) => current.map((item) => (item.id === turn.id ? { ...item, engine: result.engine, modelsUsed: result.modelsUsed, modelsTotal: result.modelsTotal } : item)))
      if (result.verdict === 'not_plant' || result.verdict === 'low_confidence') {
        // Never present a weak guess as a diagnosis and never ask Gemini for a treatment plan for it.
        const notice: ChatTurn['notice'] = result.verdict === 'not_plant'
          ? { kind: 'not_plant' }
          : { kind: 'low_confidence', guesses: result.guesses ?? [] }
        setTurns((current) => current.map((item) =>
          item.id === turn.id ? { ...item, notice } : item,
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

  useEffect(() => {
    if (autoSendRef.current && preview) {
      autoSendRef.current = false
      void send()
    }
  })

  const lastTurn = turns[turns.length - 1]
  const lastLength = (lastTurn?.assistantText?.length ?? 0) + (lastTurn?.result?.explanation?.length ?? 0)
  useEffect(() => {
    if (turns.length === 0) return
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [turns.length, lastLength, lastTurn?.result, lastTurn?.notice, loading, error])

  useEffect(() => () => { if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current) }, [])

  const startReply = (id: number) => {
    setReplyToId(id)
    // Focus inside the tap handler itself: iOS only opens the keyboard for a focus() made during the tap.
    inputRef.current?.focus()
  }

  const replyTurn = replyToId !== null ? turns.find((item) => item.id === replyToId) : undefined

  const clearChat = () => {
    if (!confirmClear) {
      setConfirmClear(true)
      clearTimerRef.current = window.setTimeout(() => setConfirmClear(false), 4000)
      return
    }
    requestControllerRef.current?.abort()
    requestControllerRef.current = null
    activeTurnIdRef.current = null
    setLoading(false)
    setStreamingTurnId(null)
    setTurns([])
    setReplyToId(null)
    setError('')
    setConfirmClear(false)
    localStorage.removeItem(STORAGE_KEY)
  }

  const pick = (mode: 'camera' | 'gallery', auto = true) => {
    pickAutoRef.current = auto
    ;(mode === 'camera' ? cameraRef : galleryRef).current?.click()
  }
  const onDrop = (event: React.DragEvent) => {
    event.preventDefault()
    setDragging(false)
    if (loading) return
    selectFile(event.dataTransfer.files?.[0], true)
  }

  return (
    <div
      className={`doctor ${dragging ? 'is-dragging' : ''}`}
      onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); setDragging(true) } }}
      onDragLeave={(event) => { if (event.currentTarget === event.target) setDragging(false) }}
      onDrop={onDrop}
    >
      <input ref={galleryRef} type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={loading} onChange={(event) => { selectFile(event.target.files?.[0], pickAutoRef.current); event.target.value = '' }} />
      <input ref={cameraRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden disabled={loading} onChange={(event) => { selectFile(event.target.files?.[0], pickAutoRef.current); event.target.value = '' }} />
      {dragging && <div className="doctor__drop-veil" aria-hidden="true"><ImagePlus size={40} />{t('dropHere')}</div>}

      <div className="doctor__scroll" ref={scrollRef}>
      <div className="doctor__column">
        {turns.length === 0 ? (
          <section className="doctor-empty">
            <span className="eyebrow"><Stethoscope size={15} aria-hidden="true" />{t('nabtaAssistant')}</span>
            <h1>{t('doctorTitle')}</h1>
            <p>{t('doctorEmptyCopy')}</p>

            <div className="dropzone">
              <span className="icon-badge icon-badge--lg"><ImagePlus size={28} aria-hidden="true" /></span>
              <h2>{t('dropTitle')}</h2>
              <p className="dropzone__hint">{t('dropHint')}</p>
              <div className="dropzone__actions">
                <button className="btn btn--lg" type="button" onClick={() => pick('camera')} disabled={loading}><Camera size={20} aria-hidden="true" />{t('takePhoto')}</button>
                <button className="btn btn--secondary btn--lg" type="button" onClick={() => pick('gallery')} disabled={loading}><ImagePlus size={20} aria-hidden="true" />{t('chooseGallery')}</button>
              </div>
              <p className="dropzone__drag">{t('dragHint')}</p>
            </div>

            <ul className="tips">
              <li><Crop size={18} aria-hidden="true" />{t('tipClose')}</li>
              <li><Sun size={18} aria-hidden="true" />{t('tipLight')}</li>
              <li><Leaf size={18} aria-hidden="true" />{t('tipOneLeaf')}</li>
            </ul>

            <div className="prompts">
              <p>{t('orAsk')}</p>
              <div className="prompts__list">
                {(t('prompts', { returnObjects: true }) as string[]).map((prompt) => (
                  <button className="chip" type="button" key={prompt} onClick={() => void send(prompt)}>{prompt}</button>
                ))}
              </div>
            </div>
          </section>
        ) : (
          <div className="chat-toolbar">
            <h1 className="chat-toolbar__title">{t('doctorTitle')}</h1>
            <button className={`btn btn--ghost btn--sm ${confirmClear ? 'is-danger' : ''}`} type="button" onClick={clearChat}>
              <Trash2 size={16} aria-hidden="true" />
              {confirmClear ? t('clearConfirm') : t('clearChat')}
            </button>
          </div>
        )}

        {turns.map((turn) => (
          <div className="turn" key={turn.id}>
            <article className="user-msg">
              {turn.replyTo && <p className="user-msg__quote"><CornerUpLeft size={14} aria-hidden="true" />{turn.replyTo.label}</p>}
              {turn.image && <img src={turn.image} alt={t('uploadedAlt')} />}
              <p>{turn.text}</p>
            </article>
            {turn.assistantText && (
              <article className="bot-msg">
                <div className="bot-msg__head">
                  <span className="bot-avatar"><Sparkles size={16} aria-hidden="true" /></span>
                  <strong>{t('nabtaAssistant')}</strong>
                  <button className="copy-btn" type="button" disabled={streamingTurnId === turn.id} onClick={() => void copyResponse(turn.id, turn.assistantText ?? '')} aria-label={t('copyResponse')}>
                    {copiedTurnId === turn.id ? <Check size={15} /> : <Copy size={15} />}
                    <span>{copiedTurnId === turn.id ? t('copiedResponse') : t('copyResponse')}</span>
                  </button>
                </div>
                <FormattedAnswer text={turn.assistantText} streaming={streamingTurnId === turn.id} />
              </article>
            )}
            {streamingTurnId === turn.id && !turn.assistantText && !turn.result && (
              <article className="bot-msg bot-msg--status" role="status">
                <span className="dots" aria-hidden="true"><i /><i /><i /></span>
                <span>{t('loadingChat')}</span>
              </article>
            )}
            {turn.notice && <NoticeCard notice={turn.notice} onRetry={() => pick('camera')} onReply={turn.notice.kind === 'low_confidence' ? () => startReply(turn.id) : undefined} replying={replyToId === turn.id} />}
            {turn.result && (
              <DiagnosisReportCard
                result={turn.result}
                isStreaming={streamingTurnId === turn.id}
                copied={copiedTurnId === turn.id}
                onCopy={(text) => void copyResponse(turn.id, text)}
                onReply={() => startReply(turn.id)}
                replying={replyToId === turn.id}
              />
            )}
            {(turn.engine === 'small_only' || turn.engine === 'partial') && (turn.result || turn.notice) && <p className="engine-note" role="note"><Info size={14} aria-hidden="true" />{turn.engine === 'partial' ? `${t('engineNotePartial')} (${turn.modelsUsed}/${turn.modelsTotal})` : t('engineNote')}</p>}
            {turn.cancelled && <p className="cancelled-note" role="status">{t('responseStopped')}</p>}
          </div>
        ))}

        {loading && streamingTurnId === null && (
          <div className="analyzing" role="status">
            <span className="analyzing__ring" aria-hidden="true" />
            {preparing ? (
              <div className="analyzing__body">
                <strong>{t('prepTitle')}</strong>
                <p>{t('prepHint')}</p>
                <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={prepProgress}><span style={{ width: `${Math.max(6, prepProgress)}%` }} /></div>
              </div>
            ) : (
              <div><strong>{t('loadingReport')}</strong><p>{t('loadingReportHint')}</p></div>
            )}
          </div>
        )}
        {error && (
          <div className="alert" role="alert">
            <AlertTriangle size={20} aria-hidden="true" />
            <p>{error}</p>
            <button className="icon-btn" type="button" aria-label={t('dismiss')} onClick={() => setError('')}><X size={18} /></button>
          </div>
        )}
        <div ref={endRef} className="doctor__end" aria-hidden="true" />
      </div>
      </div>

      <div className="composer-dock">
        <div className="doctor__column">
          {replyTurn && !preview && (
            <div className="composer-reply">
              <CornerUpLeft size={16} aria-hidden="true" />
              <div><small>{t('replyingTo')}</small><strong>{analysisLabel(replyTurn)}</strong></div>
              <button className="icon-btn" type="button" aria-label={t('remove')} onClick={() => setReplyToId(null)}><X size={16} aria-hidden="true" /></button>
            </div>
          )}
          {preview && (
            <div className="composer-preview">
              <img src={preview} alt={t('selectedAlt')} />
              <span>{t('readyToAnalyze')}</span>
              <button className="icon-btn" type="button" aria-label={t('remove')} onClick={() => { setPreview(''); setPreviewName(''); setSelectedFile(null) }}>
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          )}
          <form className="composer" onSubmit={(event) => { event.preventDefault(); void send() }}>
            <button className="icon-btn composer__attach" type="button" aria-label={t('attach')} disabled={loading} onClick={() => pick('gallery', false)}><ImagePlus size={22} aria-hidden="true" /></button>
            <input ref={inputRef} className="composer__input" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={replyTurn && !preview ? t('replyPlaceholder') : t('chatPlaceholder')} aria-label={t('chatPlaceholder')} enterKeyHint="send" />
            {loading ? (
              <button className="btn btn--danger composer__send" type="button" onClick={stopResponse} aria-label={t('stopGeneration')}>
                <Square size={15} fill="currentColor" aria-hidden="true" /><span>{t('stopGeneration')}</span>
              </button>
            ) : (
              <button className="btn composer__send" type="submit" aria-label={t('send')}><Send size={18} className="send-icon" aria-hidden="true" /><span>{t('send')}</span></button>
            )}
          </form>
        </div>
      </div>
    </div>
  )
}

type Notice = NonNullable<ChatTurn['notice']>

function NoticeCard({ notice, onRetry, onReply, replying }: { notice: Notice; onRetry: () => void; onReply?: () => void; replying?: boolean }) {
  const { t } = useTranslation()
  const low = notice.kind === 'low_confidence'
  return (
    <article className={`notice ${low ? 'notice--low' : 'notice--bad'}`} role="status">
      <div className="notice__head">
        <span className={`icon-badge ${low ? 'icon-badge--warning' : 'icon-badge--danger'}`}>
          {low ? <HelpCircle size={24} aria-hidden="true" /> : <ImageOff size={24} aria-hidden="true" />}
        </span>
        <div>
          {low && <span className="pill pill--warning">{t('lowConfidence')}</span>}
          <h2>{low ? t('lowConfidenceTitle') : t('notPlantTitle')}</h2>
        </div>
      </div>
      {low && notice.guesses && notice.guesses.length > 0 && (
        <ol className="guesses">
          {notice.guesses.map((guess, index) => (
            <li key={`${guess.plant}-${guess.condition}-${index}`}>
              <span className="guesses__rank">{index + 1}</span>
              <div className="guesses__body">
                <div className="guesses__label"><span>{guess.plant}: {guess.condition}</span><strong>{guess.confidence}%</strong></div>
                <div className="meter meter--muted" aria-hidden="true"><span style={{ width: `${guess.confidence}%` }} /></div>
              </div>
            </li>
          ))}
        </ol>
      )}
      <p className="notice__text">{low ? t('lowConfidenceBody') : t('notPlantBody')}</p>
      <button className="btn btn--secondary" type="button" onClick={onRetry}><RotateCcw size={18} aria-hidden="true" />{t('tryAnother')}</button>
      {onReply && <button className={`btn btn--ghost reply-btn ${replying ? 'is-active' : ''}`} type="button" onClick={onReply}><CornerUpLeft size={18} aria-hidden="true" />{t('replyToAnalysis')}</button>}
    </article>
  )
}

function DiagnosisReportCard({
  result,
  isStreaming,
  copied,
  onCopy,
  onReply,
  replying,
}: {
  result: DiagnosisResult
  isStreaming: boolean
  copied: boolean
  onCopy: (text: string) => void
  onReply: () => void
  replying: boolean
}) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const entry = diseases.find((item) => item.plant === result.plant && item.nameAr === result.condition)
  const plant = entry ? (ar ? entry.plant : entry.plantEn) : result.plant
  const condition = entry ? (ar ? entry.nameAr : entry.nameEn) : result.condition
  const statusClass = result.status === 'healthy' ? 'healthy' : 'diseased'
  const copiedText = [
    `${t('plantExpected')} ${plant}`,
    condition,
    `${t('modelScore')}: ${result.confidence}%`,
    result.explanation,
  ].filter(Boolean).join('\n\n')
  return (
    <article className="report">
      <header className="report__top">
        <span className="report__kind"><ScanLine size={16} aria-hidden="true" />{t('imageAnalysis')}</span>
        <div className="report__tools">
          {result.isMock && <span className="pill pill--neutral">{t('mockLabel')}</span>}
          <button className="copy-btn" type="button" disabled={isStreaming} onClick={() => onCopy(copiedText)} aria-label={t('copyResponse')}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            <span>{copied ? t('copiedResponse') : t('copyResponse')}</span>
          </button>
        </div>
      </header>

      <div className="report__title">
        <span className={`pill pill--${statusClass}`}>{result.status === 'healthy' ? t('healthy') : t('diseased')}</span>
        <p>{t('plantExpected')} <strong>{plant}</strong></p>
        <h2>{condition}</h2>
      </div>

      <section className="score" aria-label={t('modelScore')}>
        <div className="score__row"><span>{t('modelScore')}</span><strong>{result.confidence}%</strong></div>
        <div className="meter" role="meter" aria-label={t('modelScore')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={result.confidence} aria-valuetext={`${result.confidence}%`}>
          <span style={{ width: `${result.confidence}%` }} />
        </div>
        <p className="score__note">{t('scoreNote')}</p>
      </section>

      {(result.explanation || isStreaming) && (
        <section className="reading" aria-busy={isStreaming}>
          <div className="reading__head">
            <span className="icon-badge"><Sparkles size={18} aria-hidden="true" /></span>
            <h3>{t('interpretationTitle')}</h3>
          </div>
          {result.explanation ? (
            <FormattedAnswer text={result.explanation} streaming={isStreaming} />
          ) : (
            <div className="skeleton-lines" role="status" aria-label={t('loadingExplanation')}>
              <span className="skeleton" /><span className="skeleton" /><span className="skeleton" />
              <p>{t('loadingExplanation')}</p>
            </div>
          )}
        </section>
      )}

      {result.alternatives.length > 0 && (
        <section className="alts">
          <div className="alts__head"><h3>{t('alternatives')}</h3><span>{t('alternativesHint')}</span></div>
          {result.alternatives.map((item, index) => (
            <div className="alts__row" key={`${item.name}-${index}`}>
              <div><span>{item.name}</span><strong>{item.confidence}%</strong></div>
              <div className="meter meter--muted" aria-hidden="true"><span style={{ width: `${item.confidence}%` }} /></div>
            </div>
          ))}
        </section>
      )}

      <button className={`btn btn--secondary reply-btn ${replying ? 'is-active' : ''}`} type="button" disabled={isStreaming} onClick={onReply}>
        <CornerUpLeft size={18} aria-hidden="true" />{t('replyToAnalysis')}
      </button>

      {entry && (
        <Link className="report__link" to={`/encyclopedia/${entry.slug}`}>
          <BookOpen size={18} aria-hidden="true" />{t('viewInLibrary')}<DirArrow size={16} />
        </Link>
      )}
    </article>
  )
}
