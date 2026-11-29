import { diseases } from '../../data/diseases'
import type { Alternative, DiagnosisResult } from './types'
import { blendProbabilities, confidentThreshold, prepareInputs } from './pipeline'
import { MODEL_SPECS, NOT_PLANT_VOTE_THRESHOLD } from './modelSpecs'
import { noteEngine, runInference, whenModelsReady, type Engine } from './modelHost'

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

const headPromises = new Map<string, Promise<Head>>()
function loadHeadFrom(url: string) {
  let promise = headPromises.get(url)
  if (!promise) {
    promise = fetch(url).then(async (response) => {
      if (!response.ok) throw new Error('تعذر تحميل نموذج نبتة.')
      return (await response.json()) as Head
    })
    promise.catch(() => { headPromises.delete(url) })
    headPromises.set(url, promise)
  }
  return promise
}
function loadHead() {
  return loadHeadFrom('/model/head_ft.json')
}

function applyHead(head: Head, features: Float32Array) {
  const standardized = Array.from(features, (value, i) => (value - head.mean[i]) / head.std[i])
  return softmax(head.W.map((row, k) => {
    let sum = head.b[k]
    for (let i = 0; i < row.length; i += 1) sum += row[i] * standardized[i]
    return sum / head.temperature
  }))
}

/** Highest "not a plant" probability among the voting models that answered (null if none did). */
async function notPlantVotes(outputs: Record<string, Float32Array | null>, notPlantIndex: number, classCount: number) {
  const votes: number[] = []
  for (const spec of MODEL_SPECS) {
    const out = outputs[spec.id]
    if (spec.role !== 'vote' || !out) continue
    try {
      if (spec.kind === 'features' && spec.headUrl) {
        const voterHead = await loadHeadFrom(spec.headUrl)
        const probs = applyHead(voterHead, out)
        const index = voterHead.classes.indexOf('__not_plant__')
        if (index >= 0) votes.push(probs[index])
      } else if (spec.kind === 'logits' && out.length === classCount) {
        votes.push(softmax(Array.from(out, (v) => v / (spec.temperature ?? 1)))[notPlantIndex])
      }
    } catch { /* a failed voter is simply left out */ }
  }
  return votes
}

function softmax(values: ArrayLike<number>) {
  let max = -Infinity
  for (let i = 0; i < values.length; i += 1) max = Math.max(max, values[i])
  const exps = Array.from(values, (value) => Math.exp(value - max))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map((value) => value / sum)
}

export async function getBrowserDiagnosis(file: File, signal?: AbortSignal): Promise<DiagnosisResult> {
  const [head, { extras }] = await Promise.all([waitWithAbort(loadHead(), signal), whenModelsReady(signal)])
  const wanted = MODEL_SPECS.filter((spec) => spec.required || extras.includes(spec.id))
  const inputs = await prepareInputs(file, wanted)
  const outputs = await runInference(inputs, signal)
  const features = outputs[MODEL_SPECS[0].id] as Float32Array

  const standardized = Array.from(features, (value, i) => (value - head.mean[i]) / head.std[i])
  const logits = head.W.map((row, k) => {
    let sum = head.b[k]
    for (let i = 0; i < row.length; i += 1) sum += row[i] * standardized[i]
    return sum / head.temperature
  })
  const smallProbabilities = softmax(logits)
  const blend = blendProbabilities(smallProbabilities, outputs)
  const optionalTotal = MODEL_SPECS.filter((spec) => !spec.required).length
  const voteOutputs = MODEL_SPECS.filter((spec) => spec.role === 'vote' && outputs[spec.id]).length
  const extrasUsed = (blend?.used.length ?? 0) + voteOutputs
  const modelsUsed = 1 + extrasUsed
  const usedEngine: Engine = extrasUsed === 0 ? 'small_only' : extrasUsed === optionalTotal ? 'ensemble' : 'partial'
  noteEngine(usedEngine)
  const probabilities = blend?.probabilities ?? smallProbabilities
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
    engine: usedEngine,
    modelsUsed,
    modelsTotal: optionalTotal + 1,
  }

  const votes = await notPlantVotes(outputs, notPlantIndex, probabilities.length)
  const bestVote = Math.max(0, ...votes, smallProbabilities[notPlantIndex])
  if (top.index === notPlantIndex || bestVote >= NOT_PLANT_VOTE_THRESHOLD) {
    return { ...base, plant: '', condition: '', confidence: Math.round(Math.max(top.index === notPlantIndex ? top.confidence : 0, bestVote) * 100), status: 'diseased', alternatives: [], verdict: 'not_plant' }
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
  const confident = top.index === supported[0].index && top.confidence >= confidentThreshold(blend?.used.length ?? 0, head.threshold)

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
