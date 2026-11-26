import { getApiDiagnosis } from './apiDiagnosisService'
import { getMockDiagnosis } from './mockDiagnosisService'
import type { DiagnosisResult } from './types'

export interface DiagnosisService {
  diagnose(file: File, signal?: AbortSignal): Promise<DiagnosisResult>
}

export const diagnosisService: DiagnosisService = {
  async diagnose(file, signal) {
    if (import.meta.env.VITE_INFERENCE_MODE === 'api') {
      return getApiDiagnosis(file, signal)
    }
    if (import.meta.env.VITE_USE_MOCK === 'true') {
      return getMockDiagnosis(file, signal)
    }
    const { getBrowserDiagnosis } = await import('./browserDiagnosisService')
    return getBrowserDiagnosis(file, signal)
  },
}
