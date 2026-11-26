import { afterEach, describe, expect, it, vi } from 'vitest'
import { askBotanicalChat, explainDiagnosis } from './geminiService'

function eventStream(events: unknown[]) {
  const encoder = new TextEncoder()
  const body = events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join('')
  const bytes = encoder.encode(body)
  return new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.slice(0, 23))
      controller.enqueue(bytes.slice(23))
      controller.close()
    },
  }), { status: 200 })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Gemini streaming service', () => {
  it('updates chat output as streamed chunks arrive', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(eventStream([
      { text: 'Water when ' },
      { text: 'the soil feels dry.' },
      '[DONE]',
    ]))
    vi.stubGlobal('fetch', fetchMock)
    const chunks: string[] = []

    const answer = await askBotanicalChat(
      { message: 'How should I water basil?', language: 'en', history: [] },
      (chunk) => chunks.push(chunk),
    )
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body)) as {
      mode: string
      message: string
    }

    expect(requestBody).toEqual({ mode: 'chat', message: 'How should I water basil?', language: 'en', history: [] })
    expect(chunks).toEqual(['Water when ', 'the soil feels dry.'])
    expect(answer).toBe(chunks.join(''))
  })

  it('streams Gemini diagnosis explanations through the same endpoint', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      eventStream([{ text: 'This is an assistive prediction.' }, '[DONE]']),
    )
    vi.stubGlobal('fetch', fetchMock)
    const chunks: string[] = []

    const answer = await explainDiagnosis(
      {
        plant: 'Tomato',
        condition: 'Late blight',
        confidence: 82,
        alternatives: [],
        language: 'en',
      },
      (chunk) => chunks.push(chunk),
    )

    expect(chunks.join('')).toBe(answer)
    expect(answer).toContain('assistive prediction')
  })

  it('passes cancellation through the chat request and preserves abort errors', async () => {
    const controller = new AbortController()
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_input, init) => {
      expect(init?.signal).toBe(controller.signal)
      controller.abort()
      throw new DOMException('Aborted', 'AbortError')
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      askBotanicalChat(
        { message: 'Tell me about basil.', language: 'en', history: [] },
        () => undefined,
        controller.signal,
      ),
    ).rejects.toMatchObject({ name: 'AbortError' })
  })
})
