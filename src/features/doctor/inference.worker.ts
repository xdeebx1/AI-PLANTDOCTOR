/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/wasm'
import { MODEL_SPECS } from './modelSpecs'

// All ONNX work happens here so the page (and the keyboard) never freezes.
// Models load one after another in MODEL_SPECS order so they never compete for memory.
// Model bytes are cached in Cache Storage under a version key, so later visits skip the download.

type State = 'idle' | 'loading' | 'ready' | 'failed' | 'skipped'

interface InitMessage { type: 'init'; version: string; skip: string[]; onDemand: string[] }
interface RunMessage { type: 'run'; id: number; inputs: Record<string, Float32Array> }

const ctx = self as unknown as DedicatedWorkerGlobalScope
const OPTIONAL_RUN_TIMEOUT_MS = 15000

const sessions = new Map<string, ort.InferenceSession>()
const states: Record<string, { state: State; progress: number }> = {}
for (const spec of MODEL_SPECS) states[spec.id] = { state: 'idle', progress: 0 }
const ready = new Map<string, Promise<void>>()
const onDemandIds = new Set<string>()
let modelVersion = ''

function post() {
  ctx.postMessage({ type: 'status', models: states })
}

async function fetchBytes(url: string, version: string, onProgress: (fraction: number) => void): Promise<ArrayBuffer> {
  const key = `${url}?v=${version}`
  let cache: Cache | null = null
  try {
    cache = await caches.open('nabta-models')
    const hit = await cache.match(key)
    if (hit) {
      onProgress(1)
      return await hit.arrayBuffer()
    }
  } catch { cache = null }
  const response = await fetch(url)
  if (!response.ok) throw new Error(`model download failed: ${response.status}`)
  const total = Number(response.headers.get('content-length')) || 0
  let bytes: ArrayBuffer
  if (response.body && total > 0) {
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let received = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      received += value.length
      onProgress(Math.min(0.97, received / total))
    }
    const merged = new Uint8Array(received)
    let offset = 0
    for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.length }
    bytes = merged.buffer
  } else {
    bytes = await response.arrayBuffer()
  }
  try {
    if (cache) {
      // drop older versions of the same file, then store this one
      for (const request of await cache.keys()) {
        if (request.url.includes(url) && !request.url.endsWith(`?v=${version}`)) await cache.delete(request)
      }
      await cache.put(key, new Response(bytes.slice(0), { headers: { 'content-type': 'application/octet-stream' } }))
    }
  } catch { /* cache full or unavailable: the model still works */ }
  onProgress(1)
  return bytes
}

function init(message: InitMessage) {
  ort.env.wasm.wasmPaths = '/ort/'
  ort.env.wasm.numThreads = 1
  modelVersion = message.version
  message.onDemand.forEach((id) => onDemandIds.add(id))
  let previous: Promise<void> = Promise.resolve()
  for (const spec of MODEL_SPECS) {
    if (!spec.required && message.skip.includes(spec.id)) {
      states[spec.id].state = 'skipped'
      ready.set(spec.id, Promise.resolve())
      continue
    }
    const after = previous
    const task = (async () => {
      await after
      states[spec.id].state = 'loading'
      post()
      try {
        const bytes = await fetchBytes(spec.url, message.version, (f) => { states[spec.id].progress = f; post() })
        // On-demand models are only downloaded into the cache here; the session is built per run and released.
        if (!onDemandIds.has(spec.id)) sessions.set(spec.id, await ort.InferenceSession.create(new Uint8Array(bytes), { executionProviders: ['wasm'] }))
        states[spec.id].state = 'ready'
      } catch {
        states[spec.id].state = 'failed'
      }
      post()
    })()
    ready.set(spec.id, task)
    previous = task
  }
  post()
}

async function run(message: RunMessage) {
  try {
    const outputs: Record<string, Float32Array | null> = {}
    for (const spec of MODEL_SPECS) {
      const data = message.inputs[spec.id]
      if (!data) { outputs[spec.id] = null; continue }
      await ready.get(spec.id)
      let session = sessions.get(spec.id)
      let temporary = false
      if (!session && onDemandIds.has(spec.id) && states[spec.id].state === 'ready') {
        try {
          const bytes = await fetchBytes(spec.url, modelVersion, () => {})
          session = await ort.InferenceSession.create(new Uint8Array(bytes), { executionProviders: ['wasm'] })
          temporary = true
        } catch { session = undefined }
      }
      if (!session) {
        if (spec.required) throw new Error(`${spec.id} model unavailable`)
        outputs[spec.id] = null
        continue
      }
      try {
        const feeds = { [spec.input]: new ort.Tensor('float32', data, [1, 3, spec.size, spec.size]) }
        const out = spec.required
          ? await session.run(feeds)
          : await Promise.race([
              session.run(feeds),
              new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), OPTIONAL_RUN_TIMEOUT_MS)),
            ])
        outputs[spec.id] = new Float32Array(out[spec.output].data as Float32Array)
      } catch (error) {
        if (spec.required) throw error
        outputs[spec.id] = null
      } finally {
        if (temporary) await session.release().catch(() => undefined)
      }
    }
    const transfer = Object.values(outputs).filter((v): v is Float32Array => v !== null).map((v) => v.buffer)
    ctx.postMessage({ type: 'result', id: message.id, outputs }, transfer)
  } catch (error) {
    ctx.postMessage({ type: 'error', id: message.id, message: error instanceof Error ? error.message : 'inference failed' })
  }
}

ctx.onmessage = (event: MessageEvent<InitMessage | RunMessage>) => {
  if (event.data.type === 'init') init(event.data)
  else if (event.data.type === 'run') void run(event.data)
}
