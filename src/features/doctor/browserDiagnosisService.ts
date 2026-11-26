import * as tf from '@tensorflow/tfjs'
import '@tensorflow/tfjs-backend-webgl'
import { CLASS_NAMES, diseases } from '../../data/diseases'
import type { Alternative, DiagnosisResult } from './types'

interface WeightManifest {
  weights: Array<{
    name: string
    shape: number[]
    offset: number
    length: number
  }>
}

let modelPromise: Promise<tf.LayersModel> | null = null

function buildModel() {
  const model = tf.sequential()

  for (let block = 0; block < 4; block += 1) {
    const filters = [16, 32, 64, 128][block]
    model.add(
      tf.layers.conv2d({
        name: `block${block + 1}_conv`,
        filters,
        kernelSize: 3,
        padding: 'same',
        useBias: false,
        inputShape: block === 0 ? [160, 160, 3] : undefined,
      }),
    )
    model.add(tf.layers.batchNormalization({ name: `block${block + 1}_bn` }))
    model.add(tf.layers.reLU({ name: `block${block + 1}_relu` }))
    model.add(tf.layers.maxPooling2d({ name: `block${block + 1}_pool`, poolSize: 2 }))
  }

  model.add(tf.layers.globalAveragePooling2d({ dataFormat: 'channelsLast' }))
  model.add(tf.layers.dropout({ name: 'dropout', rate: 0.35 }))
  model.add(
    tf.layers.dense({
      name: 'class_probabilities',
      units: 38,
      activation: 'softmax',
    }),
  )
  return model
}

async function loadModel() {
  if (modelPromise) return modelPromise

  modelPromise = (async () => {
    try {
      await tf.setBackend('webgl')
    } catch {
      await tf.setBackend('cpu')
    }
    await tf.ready()

    const [manifestResponse, weightsResponse] = await Promise.all([
      fetch('/model/weights-manifest.json'),
      fetch('/model/weights.bin'),
    ])
    if (!manifestResponse.ok || !weightsResponse.ok) {
      throw new Error('تعذر تحميل أوزان نموذج نبتة من المتصفح.')
    }

    const manifest = (await manifestResponse.json()) as WeightManifest
    const bytes = await weightsResponse.arrayBuffer()

    const tensors = manifest.weights.map((entry) => {
      const byteOffset = entry.offset * 4
      const view = new Float32Array(bytes, byteOffset, entry.length)
      return tf.tensor(view.slice(), entry.shape, 'float32')
    })

    const model = buildModel()
    model.getLayer(`block1_conv`).setWeights([tensors[0]])
    model.getLayer(`block1_bn`).setWeights(tensors.slice(1, 5))
    model.getLayer(`block2_conv`).setWeights([tensors[5]])
    model.getLayer(`block2_bn`).setWeights(tensors.slice(6, 10))
    model.getLayer(`block3_conv`).setWeights([tensors[10]])
    model.getLayer(`block3_bn`).setWeights(tensors.slice(11, 15))
    model.getLayer(`block4_conv`).setWeights([tensors[15]])
    model.getLayer(`block4_bn`).setWeights(tensors.slice(16, 20))
    model.getLayer('class_probabilities').setWeights(tensors.slice(20, 22))
    tensors.forEach((tensor) => tensor.dispose())
    return model
  })()

  return modelPromise
}

async function imageFileToTensor(file: File) {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()

    const canvas = document.createElement('canvas')
    canvas.width = 160
    canvas.height = 160
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('تعذر تجهيز الصورة داخل المتصفح.')
    context.drawImage(image, 0, 0, 160, 160)

    return tf.tidy(() =>
      tf.browser
        .fromPixels(canvas)
        .toFloat()
        .div(tf.scalar(255))
        .expandDims(0),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function getBrowserDiagnosis(file: File): Promise<DiagnosisResult> {
  const model = await loadModel()
  const input = await imageFileToTensor(file)

  const probabilities = tf.tidy(() => {
    const output = model.predict(input) as tf.Tensor
    return Array.from(output.dataSync() as Float32Array)
  })
  input.dispose()

  const ranked = probabilities
    .map((confidence, index) => ({ confidence, index }))
    .sort((first, second) => second.confidence - first.confidence)

  const top = ranked[0]
  const classId = CLASS_NAMES[top.index]
  const disease = diseases.find((item) => item.id === classId)
  const alternatives: Alternative[] = ranked.slice(1, 4).map(({ confidence, index }) => {
    const alternative = diseases.find((item) => item.id === CLASS_NAMES[index])
    return {
      name: alternative?.nameEn ?? CLASS_NAMES[index],
      confidence: Math.round(confidence * 100),
    }
  })

  if (!disease) throw new Error('نتيجة النموذج لا تطابق كتالوج الفئات الـ38.')

  return {
    plant: disease.plant,
    condition: disease.nameAr,
    confidence: Math.round(top.confidence * 100),
    status: disease.status,
    alternatives,
    symptoms: 'قيد المراجعة',
    causes: 'قيد المراجعة',
    prevention: 'قيد المراجعة',
    treatment: 'قيد المراجعة',
    isMock: false,
  }
}
