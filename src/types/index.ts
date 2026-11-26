export interface Prediction {
  classId: string
  nameEn: string
  nameAr: string
  confidence: number
}

export interface DiagnosisRequest {
  image: File
  language: 'ar' | 'en'
}

export interface DiagnosisResponse {
  predictions: Prediction[]
  demo: boolean
  imagePreview?: string
}

export interface DiagnosisReport {
  imagePreview: string
  plantNameEn: string
  plantNameAr: string
  predictedClass: Prediction
  topPredictions: Prediction[]
  demo: boolean
  language: 'ar' | 'en'
  symptoms: string[]
  causes: string[]
  favorableConditions: string[]
  prevention: string[]
  treatment: string[]
}

export interface Disease {
  id: string
  slug: string
  plant: string
  plantAr: string
  nameEn: string
  nameAr: string
  status: 'healthy' | 'disease'
  image: string
  description: string
  symptoms: string[]
  causes: string[]
  prevention: string[]
  treatment: string[]
}
