import { getApiDiagnosis } from './apiDiagnosisService'
import { getMockDiagnosis } from './mockDiagnosisService'
import type { DiagnosisResult } from './types'

export interface DiagnosisService {
  diagnose(file: File): Promise<DiagnosisResult>
}

export const diagnosisService: DiagnosisService = {
  async diagnose(file) {
    if (import.meta.env.VITE_INFERENCE_MODE === 'api') {
      return getApiDiagnosis(file)
    }
    if (import.meta.env.VITE_USE_MOCK === 'true') {
      return getMockDiagnosis(file)
    }
    const { getBrowserDiagnosis } = await import('./browserDiagnosisService')
    return getBrowserDiagnosis(file)
  },
}
