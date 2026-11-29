import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { statSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import { streamGeminiAnswer, type GeminiRequest } from './api/geminiCore.js'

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

        const controller = new AbortController()
        res.on('close', () => {
          if (!res.writableEnded) controller.abort()
        })

        let rawBody = ''
        req.on('data', (chunk: Buffer) => {
          rawBody += chunk.toString()
        })
        req.on('end', async () => {
          try {
            if (controller.signal.aborted) return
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

            res.statusCode = 200
            res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
            res.setHeader('Cache-Control', 'no-cache, no-transform')
            res.setHeader('Connection', 'keep-alive')
            res.setHeader('X-Accel-Buffering', 'no')
            res.flushHeaders()
            await streamGeminiAnswer(body, apiKey, (text) => {
              if (!controller.signal.aborted) res.write(`data: ${JSON.stringify({ text })}\n\n`)
            }, fetch, controller.signal)
            if (!controller.signal.aborted) res.write('data: [DONE]\n\n')
          } catch {
            if (controller.signal.aborted) return
            if (!res.headersSent) {
              res.statusCode = 502
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
              res.end(JSON.stringify({ error: 'Gemini service unavailable' }))
              return
            }
            res.write(`data: ${JSON.stringify({ error: 'Gemini service unavailable' })}\n\n`)
          } finally {
            if (!controller.signal.aborted && !res.writableEnded) res.end()
          }
        })
      })
    },
  }

  return {
    plugins: [react(), tailwindcss(), geminiPlugin],
    worker: { format: 'es' as const },
    define: {
      // Changes whenever a model file changes, so cached copies are replaced.
      __MODEL_VERSION__: JSON.stringify(
        ['dino_ft.fp16.onnx', 'plant_effv2m.wq8.onnx', 'head_ft.json', 'backbone.int8.onnx', 'head.json', 'effv2m_ft.wq8.onnx']
          .map((name) => { try { return statSync(`public/model/${name}`).size } catch { return 0 } })
          .join('-'),
      ),
    },
  }
})
