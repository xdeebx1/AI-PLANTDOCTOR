import type { DiagnosisRequest, DiagnosisResponse } from '../types'

export const API_MODE = import.meta.env.VITE_API_MODE ?? 'demo'
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''

export async function diagnoseApi(request: DiagnosisRequest): Promise<DiagnosisResponse> {
  if (API_MODE !== 'real') {
    throw new Error('Demo mode uses the local diagnosis service.')
  }
  const form = new FormData()
  form.append('image', request.image)
  form.append('language', request.language)
  const response = await fetch(`${API_BASE_URL}/api/v1/diagnose`, {
    method: 'POST',
    body: form,
  })
  if (!response.ok) throw new Error(`Diagnosis request failed (${response.status})`)
  return response.json()
}
