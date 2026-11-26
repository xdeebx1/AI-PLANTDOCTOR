export async function explainDiagnosis(payload: {
  plant: string
  condition: string
  confidence: number
  alternatives: Array<{ name: string; confidence: number }>
  language: 'ar' | 'en'
}) {
  try {
    const response = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!response.ok) return undefined
    const data = (await response.json()) as { explanation?: string }
    return data.explanation
  } catch {
    return undefined
  }
}

export interface BotanicalChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export async function askBotanicalChat(payload: {
  message: string
  language: 'ar' | 'en'
  history: BotanicalChatMessage[]
  context?: {
    plant: string
    condition: string
    confidence: number
  }
}) {
  try {
    const response = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'chat', ...payload }),
    })
    if (!response.ok) return undefined
    const data = (await response.json()) as { answer?: string }
    return data.answer
  } catch {
    return undefined
  }
}
