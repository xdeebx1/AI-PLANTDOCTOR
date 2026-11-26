import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { generateGeminiAnswer, type GeminiRequest } from './api/geminiCore.js'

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
            const body = JSON.parse(rawBody) as GeminiRequest
            const apiKey = env.GEMINI_API_KEY
            if (!apiKey) {
              res.statusCode = 503
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ error: 'Gemini is not configured locally' }))
              return
            }

            if (
              (body.mode === 'chat' && !body.message?.trim()) ||
              (body.mode !== 'chat' && (!body.plant || !body.condition))
            ) {
              res.statusCode = 400
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ error: 'Incomplete chat or diagnosis input' }))
              return
            }

            const answer = await generateGeminiAnswer(body, apiKey)
            const isChat = body.mode === 'chat'
            res.statusCode = 200
            res.setHeader('Content-Type', 'application/json')
            res.end(
              JSON.stringify(isChat ? { answer } : { explanation: answer }),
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
