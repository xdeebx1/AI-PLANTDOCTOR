export interface GeminiRequest {
  mode?: 'explain' | 'chat'
  plant?: string
  condition?: string
  confidence?: number
  alternatives?: Array<{ name: string; confidence: number }>
  language: 'ar' | 'en'
  message?: string
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
  context?: { plant: string; condition: string; confidence: number }
  analysis?: AnalysisContext
}

export interface AnalysisContext {
  kind: 'diagnosis' | 'low_confidence' | 'not_plant'
  plant?: string
  condition?: string
  confidence?: number
  alternatives?: Array<{ name: string; confidence: number }>
  guesses?: Array<{ plant: string; condition: string; confidence: number }>
  explanation?: string
  userReplied?: boolean
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
  error?: { message?: string }
}

/** Max wait for the first text of one attempt. */
const FIRST_TEXT_TIMEOUT_MS = 3500

const MODEL_NAMES = [
  'gemini-2.5-flash',
  'gemini-3.1-flash-lite-preview',
  'gemini-3-flash-preview',
]

function clip(value: unknown, max: number) {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

function describeAnalysis(analysis: AnalysisContext) {
  if (analysis.kind === 'not_plant') {
    return 'The uploaded image was rejected: it does not look like a plant leaf. There is no diagnosis.'
  }
  if (analysis.kind === 'low_confidence') {
    const guesses = (analysis.guesses ?? [])
      .slice(0, 3)
      .map((g, i) => `${i + 1}. ${clip(g.plant, 60)}: ${clip(g.condition, 80)} (${Number(g.confidence) || 0}%)`)
      .join('; ')
    return 'LOW-CONFIDENCE image result: the model could NOT identify the condition reliably. ' +
      `Top guesses, none of them trustworthy: ${guesses || 'none'}.`
  }
  const alternatives = (analysis.alternatives ?? [])
    .slice(0, 3)
    .map((a) => `${clip(a.name, 80)}: ${Number(a.confidence) || 0}%`)
    .join(', ')
  const explanation = clip(analysis.explanation, 1800)
  return `Diagnosis shown to the user: plant=${clip(analysis.plant, 60)}; condition=${clip(analysis.condition, 80)}; ` +
    `model confidence for this complete class=${Number(analysis.confidence) || 0}%.` +
    (alternatives ? ` Lower-ranked alternatives: ${alternatives}.` : '') +
    (explanation ? `\nExplanation Dr. Nabta already gave the user:\n${explanation}` : '')
}

function getPlantContext(body: GeminiRequest) {
  if (body.analysis) return describeAnalysis(body.analysis)
  if (body.context) {
    return `Top prediction: plant=${body.context.plant}; condition=${body.context.condition}; ` +
      `confidence for this complete class=${body.context.confidence}%`
  }
  if (body.plant && body.condition) {
    const alternatives = (body.alternatives ?? [])
      .slice(0, 3)
      .map((item) => `${item.name}: ${item.confidence}%`)
      .join(', ')
    return `Top prediction: plant=${body.plant}; condition=${body.condition}; ` +
      `confidence for this complete class=${body.confidence ?? 0}%. ` +
      (alternatives ? `Lower-ranked alternative classes: ${alternatives}.` : '')
  }
  return undefined
}

function getRequestContents(body: GeminiRequest) {
  if (body.mode !== 'chat') {
    const context = getPlantContext(body) ?? 'Unknown plant result'
    return [{
      role: 'user',
      parts: [{
        text: [
          'Explain the following plant image classifier output in the requested language.',
          context,
          'Treat the confidence percentage as confidence in the complete top class, not plant identification alone.',
          'Focus on what the top predicted condition means. The interface already shows the class, score, and alternative scores; do not repeat or relist those percentages.',
          'Keep the explanation concise and easy to scan. Structure the reply as short sections, each starting with a bold label line (for example **Diagnosis**, **What it means**, **Treatment steps**) followed by one short sentence or a bullet list. Put the treatment steps as a numbered list. This is formatting only: do not add facts that were not already part of the explanation.',
          'Give relevant, cautious next steps; do not infer symptoms that were not provided.',
          'Do not return a template, headings without content, or a generic introduction.',
          'Do not add a generic diagnosis disclaimer; the product provides that information on its guidelines page. Never claim certainty.',
        ].join('\n'),
      }],
    }]
  }

  const recent = (body.history ?? [])
    .slice(-12)
    .filter((message) => typeof message.content === 'string' && message.content.trim())
    .map((message) => ({ role: message.role, content: message.content.slice(0, 2500) }))
  // Gemini needs the conversation to start with a user turn and to alternate roles.
  const alternating: typeof recent = []
  for (const message of recent) {
    const last = alternating[alternating.length - 1]
    if (last && last.role === message.role) {
      alternating[alternating.length - 1] = { role: last.role, content: `${last.content}\n${message.content}` }
    } else {
      alternating.push(message)
    }
  }
  while (alternating.length > 0 && alternating[0].role !== 'user') alternating.shift()
  if (alternating.length > 0 && alternating[alternating.length - 1].role === 'user') alternating.pop()
  const history = alternating.map((message) => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }],
  }))

  return [
    ...history,
    {
      role: 'user',
      parts: [{
        text: [
          'Answer the current user message directly and stay on this topic.',
          'Use the exact plant species named by the user; never substitute a different plant.',
          'Do not add a generic greeting or introduction unless the user greeted you.',
          `Current user message: ${body.message?.trim() ?? ''}`,
        ].join('\n'),
      }],
    },
  ]
}

function getSystemInstruction(body: GeminiRequest) {
  const language =
    body.language === 'ar'
      ? 'Reply in natural, clear Arabic.'
      : 'Reply in natural, clear English.'
  const context = getPlantContext(body)

  return [
    'You are Dr. Nabta, a knowledgeable, warm, and professional botanical assistant.',
    'The assistant persona is Dr. Nabta. Never mention Gemini or any underlying model provider.',
    'Give the direct answer first, then organize practical steps with concise bullets or numbered lists when useful. Avoid filler and repeated generic disclaimers.',
    'Follow the latest user request exactly and stay on topic. Do not answer a different question or introduce yourself unless the user greets you.',
    'When the user names a plant, keep the answer about that exact species and never substitute another plant.',
    'Use prior image-analysis context when the question relates to it; it must not override the plant or topic in the current message.',
    'For plant-care questions, give relevant, actionable steps and ask a focused follow-up only when needed.',
    'Distinguish general guidance from an image model prediction. Never claim certainty from a photo alone, but do not repeat the standard notices shown on the guidelines page.',
    'Do not prescribe regulated chemicals or guarantee treatment success. Recommend a qualified local agronomist for severe or uncertain cases.',
    language,
    body.analysis
      ? [
          `The user's photo analysis (this is the analysis the user is talking about, treat it as part of this conversation):\n${context}`,
          body.analysis.userReplied
            ? 'The user is replying directly to this analysis. Answer their message about it, consistent with what the analysis and your earlier explanation said. Do not contradict them without saying why.'
            : 'Use this analysis when the question relates to it.',
          body.analysis.kind === 'low_confidence'
            ? 'This result is LOW confidence. Say clearly that you are not sure, discuss the top guesses and what would help tell them apart (better photo, symptoms to check), and DO NOT give a treatment plan or name a confirmed disease.'
            : body.analysis.kind === 'not_plant'
              ? 'The image was not a plant. Say so briefly and ask for a clear close photo of one leaf; do not invent a diagnosis.'
              : 'You may refer to the diagnosis and give cautious care steps, noting it is a model prediction.',
        ].join('\n')
      : context ? `Latest plant model result for context only: ${context}.` : 'No plant image model result is available.',
  ].join('\n')
}

function getGeminiRequestBody(body: GeminiRequest, modelName: string) {
  return {
    systemInstruction: {
      parts: [{ text: getSystemInstruction(body) }],
    },
    contents: getRequestContents(body),
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 768,
      thinkingConfig: modelName.startsWith('gemini-3')
        ? { thinkingLevel: 'low' }
        : { thinkingBudget: 0 },
    },
  }
}

async function consumeGeminiStream(
  response: Response,
  onChunk: (text: string) => void,
): Promise<string> {
  const reader = response.body?.getReader()
  if (!reader) throw new Error('Gemini stream is unavailable')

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

    const parsed = JSON.parse(data) as GeminiResponse
    if (parsed.error) throw new Error('Gemini stream returned an error')

    const text = parsed.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
    if (!text) return

    answer += text
    onChunk(text)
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
  if (!answer.trim()) throw new Error('Gemini returned an empty answer')
  return answer
}

export async function streamGeminiAnswer(
  body: GeminiRequest,
  apiKey: string,
  onChunk: (text: string) => void,
  request: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<string> {
  let lastError = 'Gemini request failed'

  // Measured: about 1 call in 8 stalls 8-28 s on the first model (the fallback models reject at once, so
  // switching model does not help). Retrying the same model after FIRST_TEXT_TIMEOUT_MS usually answers in ~1 s.
  const attempts = MODEL_NAMES.flatMap((name, index) =>
    index === 0 ? [name, name, name] : [name])
  for (const [attemptIndex, modelName] of attempts.entries()) {
    const isLast = attemptIndex === attempts.length - 1
    const attempt = new AbortController()
    const forwardAbort = () => attempt.abort()
    signal?.addEventListener('abort', forwardAbort)
    let stalled = false
    let timer: ReturnType<typeof setTimeout> | undefined = isLast || attemptIndex >= 2 ? undefined : setTimeout(() => { stalled = true; attempt.abort() }, FIRST_TEXT_TIMEOUT_MS)
    const stopTimer = () => { if (timer) { clearTimeout(timer); timer = undefined } }
    const cleanup = () => { stopTimer(); signal?.removeEventListener('abort', forwardAbort) }
    let response: Response
    try {
      response = await request(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:streamGenerateContent?alt=sse`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify(getGeminiRequestBody(body, modelName)),
          signal: attempt.signal,
        },
      )
    } catch (error) {
      cleanup()
      if (signal?.aborted) throw error
      lastError = stalled ? 'Gemini timed out' : 'Gemini service unavailable'
      continue
    }

    if (!response.ok) {
      cleanup()
      const errorText = await response.text()
      let providerMessage: string | undefined
      try {
        providerMessage = (JSON.parse(errorText) as GeminiResponse).error?.message
      } catch {
        providerMessage = undefined
      }
      lastError = providerMessage ?? `Gemini request failed (${response.status})`
      if ([400, 404, 429, 503].includes(response.status)) continue
      if ([401, 403].includes(response.status)) {
        throw new Error('Gemini authentication failed')
      }
      throw new Error(lastError)
    }

    let emittedChunk = false
    try {
      const answer = await consumeGeminiStream(response, (text) => {
        if (!emittedChunk) stopTimer()
        emittedChunk = true
        onChunk(text)
      })
      cleanup()
      return answer
    } catch (error) {
      cleanup()
      if (signal?.aborted) throw error
      if (emittedChunk) throw error
      lastError = error instanceof Error ? error.message : 'Gemini stream failed'
    }
  }

  throw new Error(lastError)
}
