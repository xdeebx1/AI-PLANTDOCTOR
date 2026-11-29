// The model chain: ONE place that describes every model in the pipeline.
// Order matters: models download and run in this order, inside the worker.
//
// To add a model:
//   1. Drop the .onnx file in public/model and add an entry below (url, tensor names, size, mean/std).
//   2. kind 'logits': give it a classMap (output index -> index in the 38-class catalog) and a weight.
//      The blend in pipeline.ts picks it up. Nothing else changes.
//   3. Bump nothing by hand: the cache version is built from the file sizes (vite.config.ts).
//
// The first entry must be the required 'features' model (backbone + linear head in head.json).
// Every other entry is optional: if it fails, is skipped or does not fit in memory, the diagnosis
// uses the models that did load, and the user sees an honest note.

export interface ModelSpec {
  id: string
  url: string
  /** ONNX input tensor name. */
  input: string
  /** ONNX output tensor name. */
  output: string
  /** Square input side in pixels. */
  size: number
  mean: readonly [number, number, number]
  std: readonly [number, number, number]
  /** 'features': goes through the linear head. 'logits': 28-or-more-class output blended with the head. */
  kind: 'features' | 'logits'
  /** Share of the blend. Weights are normalised over the models that actually answered. */
  weight: number
  /** logits models: softmax temperature (1 = plain softmax). */
  temperature?: number
  /** logits models: output index -> catalog class index. */
  classMap?: readonly number[]
  /** Download size in MB, weights the progress bar. */
  mb: number
  /** Rough resident memory in MB once loaded (wasm copy + activations). Estimates, replace with measured values. */
  memoryMB: number
  required: boolean
  /** 'blend' (default): its answer goes into the class blend. 'vote': it only votes on "not a plant" (the highest not-plant confidence among all models decides the rejection). */
  role?: 'blend' | 'vote'
  /** 'features' models used as voters: URL of their own linear head. */
  headUrl?: string
}

/** A photo is rejected as "not a plant" when ANY model gives not-plant at least this probability. Measured on easy/medium/hard sets, see the test report. */
export const NOT_PLANT_VOTE_THRESHOLD = 0.3

const IMAGENET_MEAN = [0.485, 0.456, 0.406] as const
const IMAGENET_STD = [0.229, 0.224, 0.225] as const
// Index of each of the 28 EfficientNet outputs inside the 38-class catalog (head.classes order).
const PLANTDOC_28_MAP = [0, 3, 2, 19, 18, 4, 6, 7, 9, 8, 17, 20, 21, 23, 24, 25, 27, 29, 32, 37, 28, 30, 36, 35, 31, 33, 14, 11] as const

export const MODEL_SPECS: readonly ModelSpec[] = [
  // 'small' is the fine-tuned DINOv2-small (fp16 weights, 44 MB, same answers as the fp32 original) with head_ft.json.
  // The earlier frozen int8 model (backbone.int8.onnx + head.json) stays in /model unchanged.
  { id: 'small', url: '/model/dino_ft.fp16.onnx', input: 'x', output: 'f', size: 224, mean: IMAGENET_MEAN, std: IMAGENET_STD, kind: 'features', weight: 0.5, mb: 44, memoryMB: 130, required: true },
  { id: 'large', url: '/model/plant_effv2m.wq8.onnx', input: 'input', output: 'logits', size: 256, mean: IMAGENET_MEAN, std: IMAGENET_STD, kind: 'logits', weight: 0.5, temperature: 1, classMap: PLANTDOC_28_MAP, mb: 54, memoryMB: 140, required: false },
  // Two more models vote on "not a plant" only (the class blend is unchanged): the earlier frozen DINOv2 (int8 + head.json) and the fine-tuned EfficientNetV2-M (40 classes).
  { id: 'old_small', url: '/model/backbone.int8.onnx', input: 'x', output: 'f', size: 224, mean: IMAGENET_MEAN, std: IMAGENET_STD, kind: 'features', weight: 0, mb: 24, memoryMB: 70, required: false, role: 'vote', headUrl: '/model/head.json' },
  { id: 'eff_ft', url: '/model/effv2m_ft.wq8.onnx', input: 'input', output: 'logits', size: 256, mean: IMAGENET_MEAN, std: IMAGENET_STD, kind: 'logits', weight: 0, temperature: 0.7834, mb: 54, memoryMB: 140, required: false, role: 'vote' },
]

/**
 * Optional override for the "confident" cut-off, keyed by how many optional models answered.
 * null = keep the head's own calibrated threshold (head.json). Fill from measurements, never by guess.
 */
export const CONFIDENT_THRESHOLD_BY_EXTRAS: Record<number, number | null> = {}
