interface GeminiRequest {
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

export default async function handler(request: {
  method?: string
  body?: GeminiRequest
}, response: {
  status: (code: number) => {
    json: (body: unknown) => unknown
  }
}) {
  if (request.method !== 'POST') {
    response.status(405).json({ error: 'Method not allowed' })
    return
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    response.status(503).json({
      error: 'Gemini is not configured',
    })
    return
  }

  const body = request.body as GeminiRequest | undefined
  if (body?.mode !== 'chat' && (!body?.plant || !body?.condition)) {
    response.status(400).json({ error: 'Incomplete diagnosis context' })
    return
  }

  const alternatives = (body.alternatives ?? [])
    .slice(0, 3)
    .map((item) => `${item.name}: ${item.confidence}%`)
    .join(', ')
  const languageInstruction =
    body.language === 'ar'
      ? 'اكتب بالعربية الفصحى الطبيعية، 90 كلمة كحد أقصى.'
      : 'Write in natural English, maximum 90 words.'
  const isChat = body.mode === 'chat'
  const historyText = (body.history ?? [])
    .slice(-12)
    .map((item) => `${item.role === 'user' ? 'User' : 'Nabta'}: ${item.content}`)
    .join('\n')
  const contextText = body.context
    ? `Latest model result: ${body.context.plant}, ${body.context.condition}, confidence ${body.context.confidence}%`
    : `Latest model result: ${body.plant ?? 'unknown'}, ${body.condition ?? 'unknown'}, confidence ${body.confidence ?? 0}%, alternatives: ${alternatives}`
  const prompt =
    `${languageInstruction}\n` +
    'You are Nabta, a professional and cautious botanical assistant. ' +
    'Help with plant care, watering, light, soil, pests, diseases, propagation, pruning, and safe agricultural practices. ' +
    'Give practical steps, ask focused clarifying questions, and distinguish general guidance from diagnosis. ' +
    'Never claim an image diagnosis when only a general question is asked. ' +
    'Do not prescribe regulated chemicals or guarantee treatment success. ' +
    'Recommend a qualified local agronomist or plant clinic for severe or uncertain symptoms.\n' +
    `${contextText}\n` +
    (historyText ? `Conversation history:\n${historyText}\n` : '') +
    `Current user request: ${body.message ?? 'Explain the latest assistive analysis'}`

  try {
    let geminiResponse: Response | undefined
    const models = [
      'gemini-3-flash-preview',
      'gemini-3.1-flash-lite-preview',
    ]
    for (const modelName of models) {
      for (let attempt = 0; attempt < 2; attempt += 1) {
      geminiResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 180,
            },
          }),
        },
      )
      if (
        geminiResponse.ok ||
        ![429, 503].includes(geminiResponse.status)
      ) break
      await new Promise((resolve) =>
        setTimeout(resolve, 1500 * (attempt + 1)),
      )
      }
      if (geminiResponse?.ok) break
    }
    if (!geminiResponse) throw new Error('Gemini response unavailable')

    if (!geminiResponse.ok) {
      response.status(502).json({
        error: 'Gemini request failed',
      })
      return
    }

    const data = (await geminiResponse.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    }
    const explanation =
      data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ??
      ''
    response.status(200).json(isChat ? { answer: explanation } : { explanation })
  } catch {
    response.status(502).json({
      error: 'Gemini service unavailable',
    })
  }
}
