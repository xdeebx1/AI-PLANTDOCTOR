import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const geminiPlugin = {
    name: 'nabta-gemini-local',
    configureServer(server: import('vite').ViteDevServer) {
      server.middlewares.use('/api/gemini', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Method not allowed' }))
          return
        }

        let rawBody = ''
        req.on('data', (chunk: Buffer) => {
          rawBody += chunk.toString()
        })
        req.on('end', async () => {
          try {
            const body = JSON.parse(rawBody) as {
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
            const apiKey = env.GEMINI_API_KEY
            if (!apiKey) {
              res.statusCode = 503
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ error: 'Gemini is not configured locally' }))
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
              .map((item) => `${item.role === 'user' ? 'المستخدم' : 'نبتة'}: ${item.content}`)
              .join('\n')
            const contextText = body.context
              ? `Latest model result: ${body.context.plant}, ${body.context.condition}, confidence ${body.context.confidence}%`
              : alternatives
                ? `Latest model result: ${body.plant ?? 'unknown'}, ${body.condition ?? 'unknown'}, confidence ${body.confidence ?? 0}%, alternatives: ${alternatives}`
                : 'No plant image analysis has been performed yet.'
            const prompt =
              `${languageInstruction}\n` +
              'You are Nabta, a professional, cautious botanical assistant. ' +
              'Help users understand plant care, watering, light, soil, pests, diseases, propagation, pruning, and safe agricultural practices. ' +
              'Use simple practical steps and ask focused clarifying questions. ' +
              'Do not claim an image diagnosis when the user only asks a general question. ' +
              'Do not prescribe regulated chemicals or guarantee treatment success. ' +
              'When symptoms are severe or uncertain, recommend a qualified local agronomist or plant clinic. ' +
              'Clearly distinguish general guidance from confirmed diagnosis.\n' +
              `${contextText}\n` +
              (historyText ? `Conversation history:\n${historyText}\n` : '') +
              `Current user request: ${body.message ?? 'Explain the latest assistive analysis'}`

            let geminiResponse: globalThis.Response | undefined
            const models = isChat
              ? ['gemini-3-flash-preview', 'gemini-3.1-flash-lite-preview']
              : ['gemini-3-flash-preview', 'gemini-3.1-flash-lite-preview']
            for (const modelName of models) {
              for (let attempt = 0; attempt < 2; attempt += 1) {
              geminiResponse = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 0.2, maxOutputTokens: 180 },
                  }),
                },
              )
              if (geminiResponse.ok || ![429, 503].includes(geminiResponse.status)) break
              await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)))
              }
              if (geminiResponse?.ok) break
            }
            if (!geminiResponse) throw new Error('Gemini response unavailable')
            const data = (await geminiResponse.json()) as {
              candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
              error?: { message?: string }
            }
            const explanation =
              data.candidates?.[0]?.content?.parts
                ?.map((part) => part.text ?? '')
                .join('') ?? ''

            res.statusCode = geminiResponse.ok ? 200 : 502
            res.setHeader('Content-Type', 'application/json')
            res.end(
              JSON.stringify(
                geminiResponse.ok
                  ? (isChat ? { answer: explanation } : { explanation })
                  : { error: data.error?.message || 'Gemini request failed' },
              ),
            )
          } catch {
            res.statusCode = 502
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Gemini service unavailable' }))
          }
        })
      })
    },
  }

  return {
    plugins: [react(), tailwindcss(), geminiPlugin],
  }
})
