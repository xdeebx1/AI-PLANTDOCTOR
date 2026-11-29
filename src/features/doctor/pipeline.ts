// Image preparation and the blend for the whole model chain. Both are driven by MODEL_SPECS,
// so adding a model never touches this file. The maths for the current two models is unchanged.

import { CONFIDENT_THRESHOLD_BY_EXTRAS, MODEL_SPECS, type ModelSpec } from './modelSpecs'

/** Decode the photo once, then resize and normalise it for each model that needs it. */
export async function prepareInputs(file: File, specs: readonly ModelSpec[]): Promise<Record<string, Float32Array>> {
  const bitmap = await createImageBitmap(file)
  try {
    const inputs: Record<string, Float32Array> = {}
    for (const spec of specs) {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = spec.size
        canvas.height = spec.size
        const context = canvas.getContext('2d', { willReadFrequently: true })
        if (!context) throw new Error('canvas')
        context.drawImage(bitmap, 0, 0, spec.size, spec.size)
        const { data } = context.getImageData(0, 0, spec.size, spec.size)
        const plane = spec.size * spec.size
        const input = new Float32Array(3 * plane)
        for (let i = 0; i < plane; i += 1) {
          for (let c = 0; c < 3; c += 1) input[c * plane + i] = (data[i * 4 + c] / 255 - spec.mean[c]) / spec.std[c]
        }
        inputs[spec.id] = input
      } catch (error) {
        if (spec.required) throw error // optional models are simply left out
      }
    }
    return inputs
  } finally {
    bitmap.close()
  }
}

function softmax(values: ArrayLike<number>, temperature = 1) {
  let max = -Infinity
  for (let i = 0; i < values.length; i += 1) max = Math.max(max, values[i])
  const exps = Array.from(values, (value) => Math.exp((value - max) / temperature))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map((value) => value / sum)
}

export interface Blend { probabilities: number[]; used: string[] }

/**
 * Blend the head's 40 probabilities (38 classes + not_plant + other_plant) with every logits model
 * that answered. Weights are normalised over the models present, so a missing model never leaves a
 * hole. Returns null when no logits model answered (the head alone is then the answer).
 */
export function blendProbabilities(headProbabilities: number[], outputs: Record<string, Float32Array | null>): Blend | null {
  const headSpec = MODEL_SPECS.find((spec) => spec.kind === 'features')
  if (!headSpec) return null
  const parts: { weight: number; probs: number[]; map: readonly number[]; id: string }[] = []
  for (const spec of MODEL_SPECS) {
    const logits = outputs[spec.id]
    if (spec.kind !== 'logits' || spec.role === 'vote' || !logits || !spec.classMap) continue
    const probs = softmax(logits, spec.temperature ?? 1)
    if (probs.length !== spec.classMap.length) continue // malformed output: ignore this model
    parts.push({ weight: spec.weight, probs, map: spec.classMap, id: spec.id })
  }
  if (!parts.length) return null
  const total = headSpec.weight + parts.reduce((sum, part) => sum + part.weight, 0)
  const rejectMass = headProbabilities[38] + headProbabilities[39]
  const blended = headProbabilities.map((value) => (headSpec.weight / total) * value)
  for (const part of parts) {
    part.map.forEach((classIndex, i) => {
      blended[classIndex] += (part.weight / total) * part.probs[i] * (1 - rejectMass)
    })
  }
  return { probabilities: blended, used: parts.map((part) => part.id) }
}

export function confidentThreshold(extrasUsed: number, headThreshold: number) {
  return CONFIDENT_THRESHOLD_BY_EXTRAS[extrasUsed] ?? headThreshold
}
