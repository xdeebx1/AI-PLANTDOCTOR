// Second pipeline member: EfficientNetV2-M trained on PlantDoc field photos
// (eymenslimani/plant-disease-detector, MIT licence), exported to ONNX with int8 weights (54 MB).
// The model itself now runs inside the inference worker (see inference.worker.ts and modelHost.ts);
// this file keeps the image preparation and the blend maths, unchanged from the main-thread version.
// Measured on 236 PlantDoc test photos never used in training (see ml/README.md):
// blended 65.7% top-1 / 8.9% confident-wrong vs 55.5% / 13.6% for the small model alone.

export const LARGE_SIZE = 256
const MEAN = [0.485, 0.456, 0.406]
const STD = [0.229, 0.224, 0.225]
const WEIGHT = 0.5
// Index of each of the 28 model outputs inside the 38-class catalog (head.classes order).
const CLASS_MAP = [0, 3, 2, 19, 18, 4, 6, 7, 9, 8, 17, 20, 21, 23, 24, 25, 27, 29, 32, 37, 28, 30, 36, 35, 31, 33, 14, 11]

export async function toLargeInput(file: File) {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = LARGE_SIZE
  canvas.height = LARGE_SIZE
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('canvas')
  context.drawImage(bitmap, 0, 0, LARGE_SIZE, LARGE_SIZE)
  bitmap.close()
  const { data } = context.getImageData(0, 0, LARGE_SIZE, LARGE_SIZE)
  const plane = LARGE_SIZE * LARGE_SIZE
  const input = new Float32Array(3 * plane)
  for (let i = 0; i < plane; i += 1) {
    for (let c = 0; c < 3; c += 1) input[c * plane + i] = (data[i * 4 + c] / 255 - MEAN[c]) / STD[c]
  }
  return input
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
 * EfficientNet logits. Returns null when the logits are missing or malformed.
 */
export function blendProbabilities(probabilities: number[], largeLogits: Float32Array | null): number[] | null {
  if (!largeLogits) return null
  const second = softmax(largeLogits)
  if (second.length !== CLASS_MAP.length) return null
  const rejectMass = probabilities[38] + probabilities[39]
  const blended = probabilities.map((value) => (1 - WEIGHT) * value)
  CLASS_MAP.forEach((classIndex, i) => {
    blended[classIndex] += WEIGHT * second[i] * (1 - rejectMass)
  })
  return blended
}
