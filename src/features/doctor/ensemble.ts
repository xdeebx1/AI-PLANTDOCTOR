import * as ort from 'onnxruntime-web/wasm'

// Second pipeline member: EfficientNetV2-M trained on PlantDoc field photos
// (eymenslimani/plant-disease-detector, MIT licence), exported to ONNX with int8 weights (54 MB).
// It loads lazily after the page is usable and is cached by the browser. Until it is ready,
// the small DINOv2 model answers alone. If it fails or is slow, its result is simply skipped.
// Measured on 236 PlantDoc test photos never used in training (see ml/README.md):
// blended 65.7% top-1 / 8.9% confident-wrong vs 55.5% / 13.6% for the small model alone.

const MODEL_URL = '/model/plant_effv2m.wq8.onnx'
const SIZE = 256
const MEAN = [0.485, 0.456, 0.406]
const STD = [0.229, 0.224, 0.225]
const WEIGHT = 0.5
const RUN_TIMEOUT_MS = 15000
// Index of each of the 28 model outputs inside the 38-class catalog (head.classes order).
const CLASS_MAP = [0, 3, 2, 19, 18, 4, 6, 7, 9, 8, 17, 20, 21, 23, 24, 25, 27, 29, 32, 37, 28, 30, 36, 35, 31, 33, 14, 11]

let session: ort.InferenceSession | null = null
let loading: Promise<void> | null = null
let failed = false
let state: 'idle' | 'loading' | 'ready' | 'skipped by crash guard' | 'failed' = 'idle'
let lastRun: 'none' | 'small only' | 'small + large (blended)' = 'none'

// Hidden debug badge: open any page with ?debug=1 (remembered on this device) to see which
// models answered. ?debug=0 turns it off. Normal visitors never see it.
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
    badge.style.cssText = 'position:fixed;left:8px;bottom:84px;z-index:99999;background:#111;color:#fff;font:11px/1.4 monospace;padding:4px 8px;border-radius:6px;opacity:.85;pointer-events:none;direction:ltr'
    document.body.appendChild(badge)
  }
  badge.textContent = `models: ${lastRun === 'none' ? 'small' : lastRun} | large model: ${state}`
}

// Crash guard: the flag is set before the big model loads and cleared once it has loaded.
// If it is still set on the next visit, the tab died while loading (memory limit), so this
// device skips the big model and keeps using the small one.
const GUARD_KEY = 'nabta.plantModel.loading'
function guardTripped() {
  try { return window.localStorage.getItem(GUARD_KEY) === '1' } catch { return false }
}
function setGuard(on: boolean) {
  try {
    if (on) window.localStorage.setItem(GUARD_KEY, '1')
    else window.localStorage.removeItem(GUARD_KEY)
  } catch { /* storage unavailable: no guard, still safe */ }
}

export function prefetchPlantModel() {
  if (session || loading || failed) return
  if (guardTripped()) {
    failed = true
    state = 'skipped by crash guard'
    renderBadge()
    return
  }
  loading = (async () => {
    try {
      setGuard(true)
      state = 'loading'
      renderBadge()
      ort.env.wasm.wasmPaths = '/ort/'
      ort.env.wasm.numThreads = 1
      session = await ort.InferenceSession.create(MODEL_URL, { executionProviders: ['wasm'] })
      setGuard(false)
      state = 'ready'
      renderBadge()
    } catch {
      setGuard(false)
      failed = true
      session = null
      state = 'failed'
      renderBadge()
    }
  })()
}

export function isPlantModelReady() {
  return session !== null
}

async function toInput(file: File) {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('canvas')
  context.drawImage(bitmap, 0, 0, SIZE, SIZE)
  bitmap.close()
  const { data } = context.getImageData(0, 0, SIZE, SIZE)
  const plane = SIZE * SIZE
  const input = new Float32Array(3 * plane)
  for (let i = 0; i < plane; i += 1) {
    for (let c = 0; c < 3; c += 1) input[c * plane + i] = (data[i * 4 + c] / 255 - MEAN[c]) / STD[c]
  }
  return new ort.Tensor('float32', input, [1, 3, SIZE, SIZE])
}

function softmax(values: ArrayLike<number>) {
  let max = -Infinity
  for (let i = 0; i < values.length; i += 1) max = Math.max(max, values[i])
  const exps = Array.from(values, (value) => Math.exp(value - max))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map((value) => value / sum)
}

/**
 * Blend the small model's 40 probabilities (38 classes + not_plant + other_plant) with the
 * EfficientNet plant model. Returns the input unchanged when the second model is not ready
 * or anything goes wrong, so the site never depends on it.
 */
export async function blendWithPlantModel(file: File, probabilities: number[]): Promise<number[]> {
  prefetchPlantModel()
  if (!session) {
    lastRun = 'small only'
    renderBadge()
    return probabilities
  }
  try {
    const input = await toInput(file)
    const output = await Promise.race([
      session.run({ input }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), RUN_TIMEOUT_MS)),
    ])
    const second = softmax(output.logits.data as Float32Array)
    if (second.length !== CLASS_MAP.length) {
      lastRun = 'small only'
      renderBadge()
      return probabilities
    }
    const rejectMass = probabilities[38] + probabilities[39]
    const blended = probabilities.map((value) => (1 - WEIGHT) * value)
    CLASS_MAP.forEach((classIndex, i) => {
      blended[classIndex] += WEIGHT * second[i] * (1 - rejectMass)
    })
    lastRun = 'small + large (blended)'
    renderBadge()
    return blended
  } catch {
    lastRun = 'small only'
    renderBadge()
    return probabilities
  }
}
