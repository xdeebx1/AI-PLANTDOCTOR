import type { DiagnosisResult } from './types'

export async function getApiDiagnosis(file: File, signal?: AbortSignal): Promise<DiagnosisResult> {
  const formData = new FormData()
  formData.append('image', file)

  const baseUrl = import.meta.env.VITE_API_BASE_URL ?? ''
  const response = await fetch(`${baseUrl}/api/v1/diagnose`, {
    method: 'POST',
    body: formData,
    signal,
  })
  if (!response.ok) throw new Error(`Diagnosis API returned ${response.status}`)

  const data = (await response.json()) as {
    plant: string
    condition: string
    confidence: number
    alternatives: Array<{ name: string; confidence: number }>
    status: 'healthy' | 'diseased'
  }

  return {
    ...data,
    symptoms: 'قيد المراجعة',
    causes: 'قيد المراجعة',
    prevention: 'قيد المراجعة',
    treatment: 'قيد المراجعة',
    isMock: false,
  }
}
