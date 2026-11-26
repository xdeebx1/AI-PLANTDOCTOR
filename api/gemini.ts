import { generateGeminiAnswer, type GeminiRequest } from './geminiCore.js'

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

  const body = request.body
  if (!body) {
    response.status(400).json({ error: 'Request body is required' })
    return
  }
  if (
    (body.mode === 'chat' && !body.message?.trim()) ||
    (body.mode !== 'chat' && (!body.plant || !body.condition))
  ) {
    response.status(400).json({ error: 'Incomplete chat or diagnosis input' })
    return
  }

  try {
    const answer = await generateGeminiAnswer(body, apiKey)
    response.status(200).json(body.mode === 'chat' ? { answer } : { explanation: answer })
  } catch {
    response.status(502).json({
      error: 'Gemini service unavailable',
    })
  }
}
