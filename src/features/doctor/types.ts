export type DiagnosisVerdict = 'ok' | 'unsure' | 'not_plant'

export type DiagnosisStatus = 'healthy' | 'diseased'

export interface Alternative {
  name: string
  confidence: number
}

export interface DiagnosisResult {
  plant: string
  condition: string
  confidence: number
  status: DiagnosisStatus
  alternatives: Alternative[]
  symptoms: string
  causes: string
  prevention: string
  treatment: string
  isMock: boolean
  explanation?: string
  verdict?: DiagnosisVerdict
}

