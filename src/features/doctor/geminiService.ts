export type GeminiChunkHandler = (text: string) => void

interface StreamEvent {
  text?: string
  error?: string
}

async function readGeminiStream(
  response: Response,
  onChunk: GeminiChunkHandler,
): Promise<string | undefined> {
  if (!response.ok || !response.body) return undefined

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let answer = ''

  const readEvent = (event: string) => {
    const data = event
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart())
      .join('\n')
    if (!data || data === '[DONE]') return

    const parsed = JSON.parse(data) as StreamEvent
    if (parsed.error) throw new Error(parsed.error)
    if (!parsed.text) return

    answer += parsed.text
    onChunk(parsed.text)
  }

  while (true) {
    const { done, value } = await reader.read()
    buffer += decoder.decode(value, { stream: !done })
    const events = buffer.split(/\r?\n\r?\n/)
    buffer = events.pop() ?? ''
    events.forEach(readEvent)
    if (done) break
  }

  if (buffer.trim()) readEvent(buffer)
  return answer || undefined
}

async function requestGeminiStream(
  payload: object,
  onChunk: GeminiChunkHandler,
  signal?: AbortSignal,
): Promise<string | undefined> {
  try {
    const response = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    })
    return await readGeminiStream(response, onChunk)
  } catch (error) {
    if (signal?.aborted) throw error
    return undefined
  }
}

export async function explainDiagnosis(
  payload: {
    plant: string
    condition: string
    confidence: number
    alternatives: Array<{ name: string; confidence: number }>
    language: 'ar' | 'en'
  },
  onChunk: GeminiChunkHandler,
  signal?: AbortSignal,
) {
  return requestGeminiStream(payload, onChunk, signal)
}

export interface BotanicalChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export async function askBotanicalChat(
  payload: {
    message: string
    language: 'ar' | 'en'
    history: BotanicalChatMessage[]
    context?: {
      plant: string
      condition: string
      confidence: number
    }
    analysis?: {
      kind: 'diagnosis' | 'low_confidence' | 'not_plant'
      plant?: string
      condition?: string
      confidence?: number
      alternatives?: Array<{ name: string; confidence: number }>
      guesses?: Array<{ plant: string; condition: string; confidence: number }>
      explanation?: string
      userReplied?: boolean
    }
  },
  onChunk: GeminiChunkHandler,
  signal?: AbortSignal,
) {
  return requestGeminiStream({ mode: 'chat', ...payload }, onChunk, signal)
}
