// The model chain. Add a model by adding one entry here, then give it an input preparer and a
// blend step (see browserDiagnosisService.ts). Models load and run in this order, inside the worker.
// The first entry is required: if it fails the app falls back to the error state.
// Later entries are optional: if one fails or is skipped the diagnosis uses the models that did load.

export interface ModelSpec {
  id: string
  url: string
  /** ONNX input tensor name. */
  input: string
  /** ONNX output tensor name. */
  output: string
  /** Square input side in pixels. */
  size: number
  /** Download size in MB, used only to weight the progress bar. */
  mb: number
  required: boolean
}

export const MODEL_SPECS: readonly ModelSpec[] = [
  { id: 'small', url: '/model/backbone.int8.onnx', input: 'x', output: 'f', size: 224, mb: 24, required: true },
  { id: 'large', url: '/model/plant_effv2m.wq8.onnx', input: 'input', output: 'logits', size: 256, mb: 54, required: false },
]
