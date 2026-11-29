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
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
  error?: { message?: string }
}

const MODEL_NAMES = [
  'gemini-2.5-flash',
  'gemini-3.1-flash-lite-preview',
  'gemini-3-flash-preview',
]

function getPlantContext(body: GeminiRequest) {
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
    .filter((message) => message.content.trim())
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
    'Use prior image-analysis context only when relevant; it must not override the plant or topic in the current message.',
    'For plant-care questions, give relevant, actionable steps and ask a focused follow-up only when needed.',
    'Distinguish general guidance from an image model prediction. Never claim certainty from a photo alone, but do not repeat the standard notices shown on the guidelines page.',
    'Do not prescribe regulated chemicals or guarantee treatment success. Recommend a qualified local agronomist for severe or uncertain cases.',
    language,
    context ? `Latest plant model result for context only: ${context}.` : 'No plant image model result is available.',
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

  for (const modelName of MODEL_NAMES) {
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
          signal,
        },
      )
    } catch (error) {
      if (signal?.aborted) throw error
      lastError = 'Gemini service unavailable'
      continue
    }

    if (!response.ok) {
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
      return await consumeGeminiStream(response, (text) => {
        emittedChunk = true
        onChunk(text)
      })
    } catch (error) {
      if (emittedChunk) throw error
      lastError = error instanceof Error ? error.message : 'Gemini stream failed'
    }
  }

  throw new Error(lastError)
}
