export type DiagnosisVerdict = 'ok' | 'low_confidence' | 'not_plant'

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
  engine?: 'ensemble' | 'partial' | 'small_only'
  modelsUsed?: number
  modelsTotal?: number
  explanation?: string
  verdict?: DiagnosisVerdict
  guesses?: Array<{ plant: string; condition: string; confidence: number }>
}

