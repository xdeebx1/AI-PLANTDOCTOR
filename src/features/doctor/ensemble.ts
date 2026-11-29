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
    return
  }
  loading = (async () => {
    try {
      setGuard(true)
      ort.env.wasm.wasmPaths = '/ort/'
      ort.env.wasm.numThreads = 1
      session = await ort.InferenceSession.create(MODEL_URL, { executionProviders: ['wasm'] })
      setGuard(false)
    } catch {
      setGuard(false)
      failed = true
      session = null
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
  if (!session) return probabilities
  try {
    const input = await toInput(file)
    const output = await Promise.race([
      session.run({ input }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), RUN_TIMEOUT_MS)),
    ])
    const second = softmax(output.logits.data as Float32Array)
    if (second.length !== CLASS_MAP.length) return probabilities
    const rejectMass = probabilities[38] + probabilities[39]
    const blended = probabilities.map((value) => (1 - WEIGHT) * value)
    CLASS_MAP.forEach((classIndex, i) => {
      blended[classIndex] += WEIGHT * second[i] * (1 - rejectMass)
    })
    return blended
  } catch {
    return probabilities
  }
}
