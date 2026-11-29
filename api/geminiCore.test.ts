import { describe, expect, it, vi } from 'vitest'
import { streamGeminiAnswer, type GeminiRequest } from './geminiCore.js'

function streamingResponse(parts: string[]): Response {
  const encoder = new TextEncoder()
  const payload = parts
    .map((text) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\n\n`)
    .join('') + 'data: [DONE]\n\n'
  const bytes = encoder.encode(payload)

  return new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.slice(0, 19))
      controller.enqueue(bytes.slice(19, 53))
      controller.enqueue(bytes.slice(53))
      controller.close()
    },
  }), { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
}

describe('Gemini request construction', () => {
  it('streams a direct chat answer with structured conversation history', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      streamingResponse(['Water when the top soil feels dry ', 'and let excess drain.']),
    )
    const streamed: string[] = []
    const payload: GeminiRequest = {
      mode: 'chat',
      language: 'en',
      message: ' How should I water basil? ',
      history: [
        { role: 'user', content: 'Hi' },
        { role: 'assistant', content: 'I can help with plant care.' },
      ],
    }

    const answer = await streamGeminiAnswer(payload, 'test-key', (chunk) => streamed.push(chunk), fetchMock)
    const [url, init] = fetchMock.mock.calls[0]
    const requestBody = JSON.parse(String(init?.body)) as {
      systemInstruction: { parts: Array<{ text: string }> }
      contents: Array<{ role: string; parts: Array<{ text: string }> }>
      generationConfig: {
        maxOutputTokens: number
        thinkingConfig: { thinkingBudget?: number; thinkingLevel?: string }
      }
    }

    expect(answer).toContain('Water when')
    expect(streamed.join('')).toBe(answer)
    expect(url).not.toContain('test-key')
    expect(url).toContain(':streamGenerateContent?alt=sse')
    expect(new Headers(init?.headers).get('x-goog-api-key')).toBe('test-key')
    expect(requestBody.systemInstruction.parts[0].text).toContain(
      'Do not answer a different question or introduce yourself unless the user greets you.',
    )
    expect(requestBody.contents).toEqual([
      { role: 'user', parts: [{ text: 'Hi' }] },
      { role: 'model', parts: [{ text: 'I can help with plant care.' }] },
      {
        role: 'user',
        parts: [{
          text: 'Answer the current user message directly and stay on this topic.\n' +
            'Use the exact plant species named by the user; never substitute a different plant.\n' +
            'Do not add a generic greeting or introduction unless the user greeted you.\n' +
            'Current user message: How should I water basil?',
        }],
      },
    ])
    expect(requestBody.generationConfig.maxOutputTokens).toBeGreaterThan(180)
    expect(requestBody.generationConfig.thinkingConfig.thinkingBudget).toBe(0)
  })

  it('drops a leading assistant turn so the history starts with the user', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(streamingResponse(['ok']))
    await streamGeminiAnswer({
      mode: 'chat',
      language: 'en',
      message: 'Next?',
      history: [
        { role: 'assistant', content: 'old answer' },
        { role: 'user', content: 'q' },
        { role: 'assistant', content: 'a' },
      ],
    }, 'test-key', () => undefined, fetchMock)
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body)) as { contents: Array<{ role: string }> }
    expect(body.contents.map((item) => item.role)).toEqual(['user', 'model', 'user'])
  })

  it('includes the detected class and cautious diagnosis instructions for image results', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      streamingResponse(['The model suggests tomato late blight; verify the symptoms.']),
    )
    const payload: GeminiRequest = {
      mode: 'explain',
      language: 'en',
      plant: 'Tomato',
      condition: 'Late blight',
      confidence: 82,
      alternatives: [{ name: 'Early blight', confidence: 10 }],
    }

    await streamGeminiAnswer(payload, 'test-key', () => undefined, fetchMock)
    const [, init] = fetchMock.mock.calls[0]
    const requestBody = JSON.parse(String(init?.body)) as {
      systemInstruction: { parts: Array<{ text: string }> }
      contents: Array<{ role: string; parts: Array<{ text: string }> }>
    }

    expect(requestBody.systemInstruction.parts[0].text).toContain(
      'Top prediction: plant=Tomato; condition=Late blight; confidence for this complete class=82%',
    )
    expect(requestBody.systemInstruction.parts[0].text).toContain(
      'You are Dr. Nabta',
    )
    expect(requestBody.systemInstruction.parts[0].text).toContain(
      'Never mention Gemini or any underlying model provider.',
    )
    expect(requestBody.contents[0].parts[0].text).toContain(
      'Do not add a generic diagnosis disclaimer',
    )
    expect(requestBody.contents[0].parts[0].text).toContain(
      'do not repeat or relist those percentages',
    )
    expect(requestBody.contents[0].parts[0].text).toContain(
      'Top prediction: plant=Tomato; condition=Late blight; confidence for this complete class=82%',
    )
  })

  it('falls back to the next model on temporary provider failures', async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('{}', { status: 400 }))
      .mockResolvedValueOnce(streamingResponse(['A useful answer.']))

    await expect(
      streamGeminiAnswer(
        { mode: 'chat', language: 'en', message: 'How do I water basil?' },
        'test-key',
        () => undefined,
        fetchMock,
      ),
    ).resolves.toBe('A useful answer.')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('passes cancellation to the provider and does not retry an aborted request', async () => {
    const controller = new AbortController()
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_input, init) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal)
      controller.abort()
      throw new DOMException('Aborted', 'AbortError')
    })

    await expect(
      streamGeminiAnswer(
        { mode: 'chat', language: 'en', message: 'Tell me about basil.' },
        'test-key',
        () => undefined,
        fetchMock,
        controller.signal,
      ),
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('stalled model', () => {
  it('abandons a model that gives no text within the timeout and uses the next one', async () => {
    vi.useFakeTimers()
    try {
      const sse = `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'ok answer' }] } }] })}\n\n`
      const calls: string[] = []
      const fakeFetch = vi.fn<typeof fetch>().mockImplementation((input, init) => {
        calls.push(String(input))
        if (calls.length === 1) {
          return new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
          })
        }
        return Promise.resolve(new Response(sse, { status: 200 }))
      })
      const chunks: string[] = []
      const pending = streamGeminiAnswer({ mode: 'chat', language: 'en', message: 'hi' }, 'k', (t) => chunks.push(t), fakeFetch)
      await vi.advanceTimersByTimeAsync(4500)
      await expect(pending).resolves.toBe('ok answer')
      expect(calls).toHaveLength(2)
      expect(calls[0]).not.toBe(calls[1])
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('analysis context', () => {
  it('puts a low-confidence analysis in the prompt with a no-treatment rule', async () => {
    let sent = ''
    const fakeFetch = (async (_url: string, init: { body: string }) => {
      sent = init.body
      return new Response('data: {"candidates":[{"content":{"parts":[{"text":"ok"}]}}]}\n\n', { status: 200 })
    }) as unknown as typeof fetch
    await streamGeminiAnswer({
      mode: 'chat', language: 'en', message: 'what is it?', history: [],
      analysis: { kind: 'low_confidence', guesses: [{ plant: 'Tomato', condition: 'Early blight', confidence: 31 }], userReplied: true },
    }, 'key', () => {}, fakeFetch)
    expect(sent).toContain('LOW confidence')
    expect(sent).toContain('Early blight')
    expect(sent).toContain('DO NOT give a treatment plan')
  })
  it('includes the earlier explanation for a diagnosis', async () => {
    let sent = ''
    const fakeFetch = (async (_url: string, init: { body: string }) => {
      sent = init.body
      return new Response('data: {"candidates":[{"content":{"parts":[{"text":"ok"}]}}]}\n\n', { status: 200 })
    }) as unknown as typeof fetch
    await streamGeminiAnswer({
      mode: 'chat', language: 'ar', message: 'ازاي اعالجه؟', history: [],
      analysis: { kind: 'diagnosis', plant: 'Apple', condition: 'Scab', confidence: 95, alternatives: [], explanation: 'EARLIER-TEXT' },
    }, 'key', () => {}, fakeFetch)
    expect(sent).toContain('EARLIER-TEXT')
    expect(sent).toContain('Scab')
  })
})
