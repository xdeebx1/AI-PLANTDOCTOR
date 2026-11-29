import * as ort from 'onnxruntime-web/wasm'
import { diseases } from '../../data/diseases'
import type { Alternative, DiagnosisResult } from './types'
import { blendWithPlantModel, prefetchPlantModel } from './ensemble'

// Model: frozen DINOv2-small backbone (int8 ONNX, runs in the browser) + a small linear head
// trained on PlantDoc (real field photos) + PlantVillage (lab photos) + non-plant photos.
// The head's temperature is calibrated on held-out field photos and anything under the
// threshold is reported as "unsure". See ml/README.md for how it was trained and measured.

interface Head {
  classes: string[]
  mean: number[]
  std: number[]
  W: number[][]
  b: number[]
  temperature: number
  threshold: number
}

const SIZE = 224
const MEAN = [0.485, 0.456, 0.406]
const STD = [0.229, 0.224, 0.225]

let sessionPromise: Promise<{ session: ort.InferenceSession; head: Head }> | null = null

function waitWithAbort<T>(operation: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return operation
  if (signal.aborted) return Promise.reject(new DOMException('Request stopped', 'AbortError'))
  return new Promise((resolve, reject) => {
    const abort = () => reject(new DOMException('Request stopped', 'AbortError'))
    signal.addEventListener('abort', abort, { once: true })
    operation.then(
      (value) => { signal.removeEventListener('abort', abort); resolve(value) },
      (error: unknown) => { signal.removeEventListener('abort', abort); reject(error) },
    )
  })
}

function load() {
  if (sessionPromise) return sessionPromise
  sessionPromise = (async () => {
    ort.env.wasm.wasmPaths = '/ort/'
    ort.env.wasm.numThreads = 1
    const [headResponse, session] = await Promise.all([
      fetch('/model/head.json'),
      ort.InferenceSession.create('/model/backbone.int8.onnx', { executionProviders: ['wasm'] }),
    ])
    if (!headResponse.ok) throw new Error('تعذر تحميل نموذج نبتة.')
    const loaded = { session, head: (await headResponse.json()) as Head }
    // Start the large second model only after the small one is ready (page stays usable).
    window.setTimeout(prefetchPlantModel, 1500)
    return loaded
  })()
  sessionPromise.catch(() => { sessionPromise = null })
  return sessionPromise
}

async function imageToInput(file: File) {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('تعذر تجهيز الصورة داخل المتصفح.')
  context.drawImage(bitmap, 0, 0, SIZE, SIZE)
  bitmap.close()
  const { data } = context.getImageData(0, 0, SIZE, SIZE)
  const plane = SIZE * SIZE
  const input = new Float32Array(3 * plane)
  for (let i = 0; i < plane; i += 1) {
    for (let c = 0; c < 3; c += 1) {
      input[c * plane + i] = (data[i * 4 + c] / 255 - MEAN[c]) / STD[c]
    }
  }
  return new ort.Tensor('float32', input, [1, 3, SIZE, SIZE])
}

function softmax(values: number[]) {
  const max = Math.max(...values)
  const exps = values.map((value) => Math.exp(value - max))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map((value) => value / sum)
}

export async function getBrowserDiagnosis(file: File, signal?: AbortSignal): Promise<DiagnosisResult> {
  const { session, head } = await waitWithAbort(load(), signal)
  const input = await imageToInput(file)
  const output = await waitWithAbort(session.run({ x: input }), signal)
  const features = output.f.data as Float32Array

  const standardized = Array.from(features, (value, i) => (value - head.mean[i]) / head.std[i])
  const logits = head.W.map((row, k) => {
    let sum = head.b[k]
    for (let i = 0; i < row.length; i += 1) sum += row[i] * standardized[i]
    return sum / head.temperature
  })
  const probabilities = await waitWithAbort(blendWithPlantModel(file, softmax(logits)), signal)
  const ranked = probabilities
    .map((confidence, index) => ({ confidence, index }))
    .sort((first, second) => second.confidence - first.confidence)
  const top = ranked[0]
  const notPlantIndex = head.classes.indexOf('__not_plant__')
  const otherPlantIndex = head.classes.indexOf('__other_plant__')

  const base = {
    symptoms: 'قيد المراجعة',
    causes: 'قيد المراجعة',
    prevention: 'قيد المراجعة',
    treatment: 'قيد المراجعة',
    isMock: false,
  }

  if (top.index === notPlantIndex) {
    return { ...base, plant: '', condition: '', confidence: Math.round(top.confidence * 100), status: 'diseased', alternatives: [], verdict: 'not_plant' }
  }

  const supported = ranked.filter((item) => item.index !== notPlantIndex && item.index !== otherPlantIndex)
  const alternatives: Alternative[] = supported.slice(1, 4).map(({ confidence, index }) => {
    const alternative = diseases.find((item) => item.id === head.classes[index])
    return { name: alternative?.nameEn ?? head.classes[index], confidence: Math.round(confidence * 100) }
  })
  const best = diseases.find((item) => item.id === head.classes[supported[0].index])
  if (!best) throw new Error('نتيجة النموذج لا تطابق كتالوج الفئات.')
  const guesses = supported.slice(0, 3).flatMap(({ confidence, index }) => {
    const d = diseases.find((item) => item.id === head.classes[index])
    return d ? [{ plant: d.plant, condition: d.nameAr, confidence: Math.round(confidence * 100) }] : []
  })
  // Confident answer: the top class is a supported class and clears the threshold.
  const confident = top.index === supported[0].index && top.confidence >= head.threshold

  return {
    ...base,
    plant: best.plant,
    condition: best.nameAr,
    confidence: Math.round(supported[0].confidence * 100),
    status: best.status,
    alternatives,
    guesses,
    verdict: confident ? 'ok' : 'low_confidence',
  }
}
