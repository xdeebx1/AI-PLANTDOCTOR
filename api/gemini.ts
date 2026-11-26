import { streamGeminiAnswer, type GeminiRequest } from './geminiCore.js'

interface StreamResponse {
  status: (code: number) => void
  setHeader: (name: string, value: string) => void
  flushHeaders?: () => void
  write: (chunk: string) => boolean
  end: (chunk?: string) => void
  on?: (event: 'close', listener: () => void) => void
  writableEnded?: boolean
}

export default async function handler(request: {
  method?: string
  body?: GeminiRequest
}, response: StreamResponse) {
  if (request.method !== 'POST') {
    response.status(405)
    response.setHeader('Content-Type', 'application/json; charset=utf-8')
    response.end(JSON.stringify({ error: 'Method not allowed' }))
    return
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    response.status(503)
    response.setHeader('Content-Type', 'application/json; charset=utf-8')
    response.end(JSON.stringify({ error: 'Gemini is not configured' }))
    return
  }

  const body = request.body
  if (!body) {
    response.status(400)
    response.setHeader('Content-Type', 'application/json; charset=utf-8')
    response.end(JSON.stringify({ error: 'Request body is required' }))
    return
  }
  if (
    (body.mode === 'chat' && !body.message?.trim()) ||
    (body.mode !== 'chat' && (!body.plant || !body.condition))
  ) {
    response.status(400)
    response.setHeader('Content-Type', 'application/json; charset=utf-8')
    response.end(JSON.stringify({ error: 'Incomplete chat or diagnosis input' }))
    return
  }

  const controller = new AbortController()
  response.on?.('close', () => {
    if (!response.writableEnded) controller.abort()
  })

  response.status(200)
  response.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  response.setHeader('Cache-Control', 'no-cache, no-transform')
  response.setHeader('Connection', 'keep-alive')
  response.setHeader('X-Accel-Buffering', 'no')
  response.flushHeaders?.()

  try {
    await streamGeminiAnswer(body, apiKey, (text) => {
      if (!controller.signal.aborted) response.write(`data: ${JSON.stringify({ text })}\n\n`)
    }, fetch, controller.signal)
    if (!controller.signal.aborted) response.write('data: [DONE]\n\n')
  } catch {
    if (!controller.signal.aborted) {
      response.write(`data: ${JSON.stringify({ error: 'Plant assistant is temporarily unavailable' })}\n\n`)
    }
  } finally {
    if (!controller.signal.aborted) response.end()
  }
}
