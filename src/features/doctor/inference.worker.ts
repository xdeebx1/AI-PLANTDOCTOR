/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/wasm'

// All ONNX work happens here so the page (and the keyboard) never freezes.
// Model bytes are cached in Cache Storage under a version key, so later visits skip the download.

type State = 'idle' | 'loading' | 'ready' | 'failed' | 'skipped'

interface InitMessage { type: 'init'; smallUrl: string; largeUrl: string | null; version: string }
interface RunMessage { type: 'run'; id: number; small: Float32Array; large: Float32Array | null }

const ctx = self as unknown as DedicatedWorkerGlobalScope
const RUN_TIMEOUT_MS = 15000
const SIZE_SMALL = 224
const SIZE_LARGE = 256

let small: ort.InferenceSession | null = null
let large: ort.InferenceSession | null = null
let smallState: State = 'idle'
let largeState: State = 'idle'
let smallProgress = 0
let largeProgress = 0
let smallReady: Promise<void> = Promise.resolve()
let largeReady: Promise<void> = Promise.resolve()

function post() {
  ctx.postMessage({ type: 'status', small: smallState, large: largeState, smallProgress, largeProgress })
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

async function init(message: InitMessage) {
  ort.env.wasm.wasmPaths = '/ort/'
  ort.env.wasm.numThreads = 1
  smallState = 'loading'
  post()
  smallReady = (async () => {
    try {
      const bytes = await fetchBytes(message.smallUrl, message.version, (f) => { smallProgress = f; post() })
      small = await ort.InferenceSession.create(new Uint8Array(bytes), { executionProviders: ['wasm'] })
      smallState = 'ready'
    } catch {
      smallState = 'failed'
    }
    post()
  })()
  if (!message.largeUrl) {
    largeState = 'skipped'
    post()
    return
  }
  // The big model starts after the small one is ready, so the two never compete for memory.
  largeReady = (async () => {
    await smallReady
    largeState = 'loading'
    post()
    try {
      const bytes = await fetchBytes(message.largeUrl as string, message.version, (f) => { largeProgress = f; post() })
      large = await ort.InferenceSession.create(new Uint8Array(bytes), { executionProviders: ['wasm'] })
      largeState = 'ready'
    } catch {
      largeState = 'failed'
    }
    post()
  })()
}

async function run(message: RunMessage) {
  try {
    await smallReady
    if (!small) throw new Error('small model unavailable')
    const smallOut = await small.run({ x: new ort.Tensor('float32', message.small, [1, 3, SIZE_SMALL, SIZE_SMALL]) })
    const features = new Float32Array(smallOut.f.data as Float32Array)
    let logits: Float32Array | null = null
    if (message.large) {
      await largeReady
      if (large) {
        try {
          const out = await Promise.race([
            large.run({ input: new ort.Tensor('float32', message.large, [1, 3, SIZE_LARGE, SIZE_LARGE]) }),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), RUN_TIMEOUT_MS)),
          ])
          logits = new Float32Array(out.logits.data as Float32Array)
        } catch { logits = null }
      }
    }
    ctx.postMessage({ type: 'result', id: message.id, features, logits }, logits ? [features.buffer, logits.buffer] : [features.buffer])
  } catch (error) {
    ctx.postMessage({ type: 'error', id: message.id, message: error instanceof Error ? error.message : 'inference failed' })
  }
}

ctx.onmessage = (event: MessageEvent<InitMessage | RunMessage>) => {
  if (event.data.type === 'init') void init(event.data)
  else if (event.data.type === 'run') void run(event.data)
}
