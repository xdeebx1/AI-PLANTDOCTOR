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
          'Explain the top predicted condition first. Mention alternatives only as lower-confidence possibilities.',
          'Give relevant, cautious next steps; do not infer symptoms that were not provided.',
          'Do not return a template, headings without content, or a generic introduction.',
          'Clearly say that this is an assistive model prediction, not a confirmed diagnosis.',
        ].join('\n'),
      }],
    }]
  }

  const history = (body.history ?? [])
    .slice(-12)
    .filter((message) => message.content.trim())
    .map((message) => ({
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
    'You are Nabta, a practical and cautious botanical assistant.',
    'Follow the latest user request exactly and stay on topic. Do not answer a different question or introduce yourself unless the user greets you.',
    'When the user names a plant, keep the answer about that exact species and never substitute another plant.',
    'Use prior image-analysis context only when relevant; it must not override the plant or topic in the current message.',
    'For plant-care questions, give relevant, actionable steps and ask a focused follow-up only when needed.',
    'Distinguish general guidance from an image model prediction. Never claim certainty from a photo alone.',
    'Do not prescribe regulated chemicals or guarantee treatment success. Recommend a qualified local agronomist for severe or uncertain cases.',
    language,
    context ? `Latest plant model result for context only: ${context}.` : 'No plant image model result is available.',
  ].join('\n')
}

export async function generateGeminiAnswer(
  body: GeminiRequest,
  apiKey: string,
  request: typeof fetch = fetch,
): Promise<string> {
  let lastError = 'Gemini request failed'

  for (const modelName of MODEL_NAMES) {
    let response: Response
    try {
      response = await request(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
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
          }),
        },
      )
    } catch {
      lastError = 'Gemini service unavailable'
      continue
    }

    const data = (await response.json()) as GeminiResponse
    if (!response.ok) {
      lastError = `Gemini request failed (${response.status})`
      if ([400, 404, 429, 503].includes(response.status)) continue
      if ([401, 403].includes(response.status)) {
        throw new Error('Gemini authentication failed')
      }
      throw new Error(lastError)
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
      .trim()

    if (answer) return answer
    lastError = 'Gemini returned an empty answer'
  }

  throw new Error(lastError)
}
