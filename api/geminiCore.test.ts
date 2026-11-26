import { describe, expect, it, vi } from 'vitest'
import { generateGeminiAnswer, type GeminiRequest } from './geminiCore.js'

function successResponse(text: string): Response {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text }] } }],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  )
}

describe('Gemini request construction', () => {
  it('sends a direct chat message separately from system instructions and history', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successResponse('Water when the top soil feels dry and let excess drain.'),
    )
    const payload: GeminiRequest = {
      mode: 'chat',
      language: 'en',
      message: ' How should I water basil? ',
      history: [{ role: 'assistant', content: 'I can help with plant care.' }],
    }

    const answer = await generateGeminiAnswer(payload, 'test-key', fetchMock)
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
    expect(url).not.toContain('test-key')
    expect(new Headers(init?.headers).get('x-goog-api-key')).toBe('test-key')
    expect(requestBody.systemInstruction.parts[0].text).toContain(
      'Do not answer a different question or introduce yourself unless the user greets you.',
    )
    expect(requestBody.contents).toEqual([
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

  it('includes the detected class and cautious diagnosis instructions for image results', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successResponse('The model suggests tomato late blight; verify the symptoms.'),
    )
    const payload: GeminiRequest = {
      mode: 'explain',
      language: 'en',
      plant: 'Tomato',
      condition: 'Late blight',
      confidence: 82,
      alternatives: [{ name: 'Early blight', confidence: 10 }],
    }

    await generateGeminiAnswer(payload, 'test-key', fetchMock)
    const [, init] = fetchMock.mock.calls[0]
    const requestBody = JSON.parse(String(init?.body)) as {
      systemInstruction: { parts: Array<{ text: string }> }
      contents: Array<{ role: string; parts: Array<{ text: string }> }>
    }

    expect(requestBody.systemInstruction.parts[0].text).toContain(
      'Top prediction: plant=Tomato; condition=Late blight; confidence for this complete class=82%',
    )
    expect(requestBody.contents[0].parts[0].text).toContain(
      'assistive model prediction, not a confirmed diagnosis',
    )
    expect(requestBody.contents[0].parts[0].text).toContain(
      'Top prediction: plant=Tomato; condition=Late blight; confidence for this complete class=82%',
    )
  })

  it('falls back to the next model on temporary provider failures', async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('{}', { status: 400 }))
      .mockResolvedValueOnce(successResponse('A useful answer.'))

    await expect(
      generateGeminiAnswer(
        { mode: 'chat', language: 'en', message: 'How do I water basil?' },
        'test-key',
        fetchMock,
      ),
    ).resolves.toBe('A useful answer.')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
