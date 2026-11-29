// Main-thread side of the inference worker: starts the models early, tracks their status for the
// UI, and runs a diagnosis through the worker. This file contains no ONNX code on purpose.

export type ModelState = 'idle' | 'loading' | 'ready' | 'failed' | 'skipped'
export interface ModelStatus {
  models: Record<string, { state: ModelState; progress: number }>
}
export type Engine = 'ensemble' | 'partial' | 'small_only'

import { MODEL_SPECS } from './modelSpecs'
import { planOnDemand } from './memoryPlan'

declare const __MODEL_VERSION__: string

const REQUIRED = MODEL_SPECS.filter((spec) => spec.required).map((spec) => spec.id)
const OPTIONAL = MODEL_SPECS.filter((spec) => !spec.required).map((spec) => spec.id)
const stateOf = (s: ModelStatus, id: string): ModelState => s.models[id]?.state ?? 'idle'
const withAll = (state: ModelState): ModelStatus => ({ models: Object.fromEntries(MODEL_SPECS.map((spec) => [spec.id, { state, progress: 0 }])) })
// Longest the first diagnosis waits for the optional models before it answers with the small one alone.
const OPTIONAL_WAIT_CAP_MS = 60000
const GUARD_KEY = 'nabta.plantModel.loading'

let worker: Worker | null = null
let status: ModelStatus = withAll('idle')
let lastEngine: Engine | 'none' = 'none'
export type ModelOutputs = Record<string, Float32Array | null>
const listeners = new Set<() => void>()
let nextId = 1
const pending = new Map<number, { resolve: (value: ModelOutputs) => void; reject: (error: Error) => void }>()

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
  badge.textContent = `worker | ${MODEL_SPECS.map((spec) => `${spec.id}: ${stateOf(status, spec.id)}`).join(' | ')} | last run: ${lastEngine}`
}

function emit(next: ModelStatus) {
  status = next
  if (OPTIONAL.every((id) => ['ready', 'failed', 'skipped'].includes(stateOf(status, id)))) setGuard(false)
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
  const skipOptional = guardTripped()
  try {
    worker = new Worker(new URL('./inference.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    emit(withAll('failed'))
    return
  }
  worker.onmessage = (event: MessageEvent) => {
    const data = event.data
    if (data.type === 'status') {
      emit({ models: data.models })
    } else if (data.type === 'result') {
      pending.get(data.id)?.resolve(data.outputs)
      pending.delete(data.id)
    } else if (data.type === 'error') {
      pending.get(data.id)?.reject(new Error(data.message))
      pending.delete(data.id)
    }
  }
  worker.onerror = () => {
    pending.forEach((entry) => entry.reject(new Error('worker crashed')))
    pending.clear()
    emit({ models: Object.fromEntries(MODEL_SPECS.map((spec) => [spec.id, { state: stateOf(status, spec.id) === 'ready' ? 'ready' : 'failed', progress: status.models[spec.id]?.progress ?? 0 }])) })
  }
  if (!skipOptional && OPTIONAL.length) setGuard(true)
  emit({ models: Object.fromEntries(MODEL_SPECS.map((spec) => [spec.id, { state: !spec.required && skipOptional ? 'skipped' : spec.id === REQUIRED[0] ? 'loading' : 'idle', progress: 0 }])) })
  worker.postMessage({ type: 'init', version: __MODEL_VERSION__, skip: skipOptional ? OPTIONAL : [], onDemand: planOnDemand() })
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

/** Waits until every model is ready. Returns the engine that will answer and which optional models are usable. */
export async function whenModelsReady(signal?: AbortSignal): Promise<{ engine: Engine; extras: string[] }> {
  startModelPreload()
  const requiredDone = (s: ModelStatus) => REQUIRED.every((id) => ['ready', 'failed'].includes(stateOf(s, id)))
  const requiredOk = await waitFor(requiredDone, 120000, signal)
  if (!requiredOk || !REQUIRED.every((id) => stateOf(status, id) === 'ready')) throw new Error('MODEL_LOAD_FAILED')
  const settled = (s: ModelStatus) => OPTIONAL.every((id) => ['ready', 'failed', 'skipped'].includes(stateOf(s, id)))
  if (!settled(status)) await waitFor(settled, OPTIONAL_WAIT_CAP_MS, signal)
  const extras = OPTIONAL.filter((id) => stateOf(status, id) === 'ready')
  return { engine: extras.length === OPTIONAL.length ? 'ensemble' : extras.length ? 'partial' : 'small_only', extras }
}

export function runInference(inputs: Record<string, Float32Array>, signal?: AbortSignal) {
  return new Promise<ModelOutputs>((resolve, reject) => {
    if (!worker) return reject(new Error('worker not started'))
    if (signal?.aborted) return reject(new DOMException('Request stopped', 'AbortError'))
    const id = nextId++
    const onAbort = () => { pending.delete(id); reject(new DOMException('Request stopped', 'AbortError')) }
    signal?.addEventListener('abort', onAbort, { once: true })
    pending.set(id, {
      resolve: (value) => { signal?.removeEventListener('abort', onAbort); resolve(value) },
      reject: (error) => { signal?.removeEventListener('abort', onAbort); reject(error) },
    })
    worker.postMessage({ type: 'run', id, inputs }, Object.values(inputs).map((v) => v.buffer))
  })
}

export function noteEngine(engine: Engine) {
  lastEngine = engine
  renderBadge()
}

/** 0..100 download progress across all models, weighted by file size. */
export function modelsProgress(s: ModelStatus) {
  const total = MODEL_SPECS.reduce((sum, spec) => sum + spec.mb, 0)
  const done = MODEL_SPECS.reduce((sum, spec) => {
    const st = s.models[spec.id]
    return sum + spec.mb * (st && (st.state === 'failed' || st.state === 'skipped') ? 1 : st?.progress ?? 0)
  }, 0)
  return Math.round((done / total) * 100)
}

/** True while any model is still idle or loading. */
export function modelsPreparing(s: ModelStatus) {
  return MODEL_SPECS.some((spec) => ['idle', 'loading'].includes(stateOf(s, spec.id)))
}
