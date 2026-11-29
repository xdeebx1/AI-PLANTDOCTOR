// Main-thread side of the inference worker: starts the models early, tracks their status for the
// UI, and runs a diagnosis through the worker. This file contains no ONNX code on purpose.

export type ModelState = 'idle' | 'loading' | 'ready' | 'failed' | 'skipped'
export interface ModelStatus {
  small: ModelState
  large: ModelState
  smallProgress: number
  largeProgress: number
}
export type Engine = 'ensemble' | 'small_only'

declare const __MODEL_VERSION__: string

const SMALL_URL = '/model/backbone.int8.onnx'
const LARGE_URL = '/model/plant_effv2m.wq8.onnx'
// Longest the first diagnosis waits for the big model before it answers with the small one alone.
const LARGE_WAIT_CAP_MS = 60000
const GUARD_KEY = 'nabta.plantModel.loading'

let worker: Worker | null = null
let status: ModelStatus = { small: 'idle', large: 'idle', smallProgress: 0, largeProgress: 0 }
let lastEngine: Engine | 'none' = 'none'
const listeners = new Set<() => void>()
let nextId = 1
const pending = new Map<number, { resolve: (value: { features: Float32Array; logits: Float32Array | null }) => void; reject: (error: Error) => void }>()

function guardTripped() {
  try { return window.localStorage.getItem(GUARD_KEY) === '1' } catch { return false }
}
function setGuard(on: boolean) {
  try {
    if (on) window.localStorage.setItem(GUARD_KEY, '1')
    else window.localStorage.removeItem(GUARD_KEY)
  } catch { /* no storage: no guard, still safe */ }
}

function debugOn() {
  try {
    const flag = new URLSearchParams(window.location.search).get('debug')
    if (flag === '1') window.localStorage.setItem('nabta.debug', '1')
    if (flag === '0') window.localStorage.removeItem('nabta.debug')
    return window.localStorage.getItem('nabta.debug') === '1'
  } catch { return false }
}
function renderBadge() {
  if (typeof document === 'undefined' || !debugOn()) return
  let badge = document.getElementById('nabta-debug-badge')
  if (!badge) {
    badge = document.createElement('div')
    badge.id = 'nabta-debug-badge'
    badge.style.cssText = 'position:fixed;left:8px;top:76px;z-index:99999;background:#111;color:#fff;font:11px/1.4 monospace;padding:4px 8px;border-radius:6px;opacity:.85;pointer-events:none;direction:ltr'
    document.body.appendChild(badge)
  }
  badge.textContent = `worker | small: ${status.small} | large: ${status.large} | last run: ${lastEngine}`
}

function emit(next: ModelStatus) {
  status = next
  if (status.large === 'ready' || status.large === 'failed') setGuard(false)
  renderBadge()
  listeners.forEach((listener) => listener())
}

export function getModelStatus() { return status }
export function subscribeModelStatus(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function startModelPreload() {
  if (worker || typeof Worker === 'undefined') return
  const skipLarge = guardTripped()
  try {
    worker = new Worker(new URL('./inference.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    emit({ ...status, small: 'failed', large: 'failed' })
    return
  }
  worker.onmessage = (event: MessageEvent) => {
    const data = event.data
    if (data.type === 'status') {
      emit({ small: data.small, large: data.large, smallProgress: data.smallProgress, largeProgress: data.largeProgress })
    } else if (data.type === 'result') {
      pending.get(data.id)?.resolve({ features: data.features, logits: data.logits })
      pending.delete(data.id)
    } else if (data.type === 'error') {
      pending.get(data.id)?.reject(new Error(data.message))
      pending.delete(data.id)
    }
  }
  worker.onerror = () => {
    pending.forEach((entry) => entry.reject(new Error('worker crashed')))
    pending.clear()
    emit({ ...status, small: status.small === 'ready' ? 'ready' : 'failed', large: status.large === 'ready' ? 'ready' : 'failed' })
  }
  if (!skipLarge) setGuard(true)
  emit({ ...status, small: 'loading', large: skipLarge ? 'skipped' : 'idle' })
  worker.postMessage({ type: 'init', smallUrl: SMALL_URL, largeUrl: skipLarge ? null : LARGE_URL, version: __MODEL_VERSION__ })
}

function waitFor(predicate: (s: ModelStatus) => boolean, timeoutMs: number, signal?: AbortSignal): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const done = (value: boolean) => { cleanup(); resolve(value) }
    const check = () => { if (predicate(status)) done(true) }
    const onAbort = () => { cleanup(); reject(new DOMException('Request stopped', 'AbortError')) }
    const timer = window.setTimeout(() => done(false), timeoutMs)
    const cleanup = () => { window.clearTimeout(timer); listeners.delete(check); signal?.removeEventListener('abort', onAbort) }
    if (signal?.aborted) return onAbort()
    signal?.addEventListener('abort', onAbort, { once: true })
    listeners.add(check)
    check()
  })
}

/** Waits until both models are ready. Returns the engine that will answer. */
export async function whenModelsReady(signal?: AbortSignal): Promise<Engine> {
  startModelPreload()
  const smallOk = await waitFor((s) => s.small === 'ready' || s.small === 'failed', 120000, signal)
  if (!smallOk || getModelStatus().small !== 'ready') throw new Error('MODEL_LOAD_FAILED')
  if (getModelStatus().large === 'ready') return 'ensemble'
  const largeSettled = await waitFor((s) => s.large === 'ready' || s.large === 'failed' || s.large === 'skipped', LARGE_WAIT_CAP_MS, signal)
  return largeSettled && getModelStatus().large === 'ready' ? 'ensemble' : 'small_only'
}

export function runInference(small: Float32Array, large: Float32Array | null, signal?: AbortSignal) {
  return new Promise<{ features: Float32Array; logits: Float32Array | null }>((resolve, reject) => {
    if (!worker) return reject(new Error('worker not started'))
    if (signal?.aborted) return reject(new DOMException('Request stopped', 'AbortError'))
    const id = nextId++
    const onAbort = () => { pending.delete(id); reject(new DOMException('Request stopped', 'AbortError')) }
    signal?.addEventListener('abort', onAbort, { once: true })
    pending.set(id, {
      resolve: (value) => { signal?.removeEventListener('abort', onAbort); resolve(value) },
      reject: (error) => { signal?.removeEventListener('abort', onAbort); reject(error) },
    })
    const transfer = [small.buffer, ...(large ? [large.buffer] : [])]
    worker.postMessage({ type: 'run', id, small, large }, transfer)
  })
}

export function noteEngine(engine: Engine) {
  lastEngine = engine
  renderBadge()
}
