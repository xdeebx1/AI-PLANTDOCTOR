import type { DiagnosisResult } from './types'

interface DemoCatalogResult {
  plant: string
  condition: string
  status: 'healthy' | 'diseased'
}

export const DEMO_CATALOG: DemoCatalogResult[] = [
  { plant: 'تفاح', condition: 'جرب التفاح', status: 'diseased' },
  { plant: 'تفاح', condition: 'العفن الأسود', status: 'diseased' },
  { plant: 'تفاح', condition: 'صدأ التفاح والعرعر', status: 'diseased' },
  { plant: 'تفاح', condition: 'تفاح سليم', status: 'healthy' },
  { plant: 'توت بري', condition: 'توت بري سليم', status: 'healthy' },
  { plant: 'كرز', condition: 'البياض الدقيقي', status: 'diseased' },
  { plant: 'كرز', condition: 'كرز سليم', status: 'healthy' },
  { plant: 'ذرة', condition: 'تبقع الأوراق الرمادي', status: 'diseased' },
  { plant: 'ذرة', condition: 'صدأ الذرة الشائع', status: 'diseased' },
  { plant: 'ذرة', condition: 'لفحة الأوراق الشمالية', status: 'diseased' },
  { plant: 'ذرة', condition: 'ذرة سليمة', status: 'healthy' },
  { plant: 'عنب', condition: 'العفن الأسود للعنب', status: 'diseased' },
  { plant: 'عنب', condition: 'الإسكا — جدري العنب الأسود', status: 'diseased' },
  { plant: 'عنب', condition: 'لفحة أوراق العنب', status: 'diseased' },
  { plant: 'عنب', condition: 'عنب سليم', status: 'healthy' },
  { plant: 'برتقال', condition: 'التنكس الأخضر للحمضيات', status: 'diseased' },
  { plant: 'خوخ', condition: 'التبقع البكتيري للخوخ', status: 'diseased' },
  { plant: 'خوخ', condition: 'خوخ سليم', status: 'healthy' },
  { plant: 'فلفل حلو', condition: 'التبقع البكتيري للفلفل', status: 'diseased' },
  { plant: 'فلفل حلو', condition: 'فلفل حلو سليم', status: 'healthy' },
  { plant: 'بطاطس', condition: 'اللفحة المبكرة', status: 'diseased' },
  { plant: 'بطاطس', condition: 'اللفحة المتأخرة', status: 'diseased' },
  { plant: 'بطاطس', condition: 'بطاطس سليمة', status: 'healthy' },
  { plant: 'توت العليق', condition: 'توت العليق سليم', status: 'healthy' },
  { plant: 'فول الصويا', condition: 'فول الصويا سليم', status: 'healthy' },
  { plant: 'قرع', condition: 'البياض الدقيقي', status: 'diseased' },
  { plant: 'فراولة', condition: 'احتراق أوراق الفراولة', status: 'diseased' },
  { plant: 'فراولة', condition: 'فراولة سليمة', status: 'healthy' },
  { plant: 'طماطم', condition: 'التبقع البكتيري للطماطم', status: 'diseased' },
  { plant: 'طماطم', condition: 'اللفحة المبكرة للطماطم', status: 'diseased' },
  { plant: 'طماطم', condition: 'اللفحة المتأخرة للطماطم', status: 'diseased' },
  { plant: 'طماطم', condition: 'عفن أوراق الطماطم', status: 'diseased' },
  { plant: 'طماطم', condition: 'تبقع الأوراق السبتوري', status: 'diseased' },
  { plant: 'طماطم', condition: 'العنكبوت الأحمر ذو البقعتين', status: 'diseased' },
  { plant: 'طماطم', condition: 'بقعة الهدف للطماطم', status: 'diseased' },
  { plant: 'طماطم', condition: 'فيروس تجعد الأوراق الأصفر', status: 'diseased' },
  { plant: 'طماطم', condition: 'فيروس موزاييك الطماطم', status: 'diseased' },
  { plant: 'طماطم', condition: 'طماطم سليمة', status: 'healthy' },
]

export function hashText(text: string): number {
  let hash = 0
  for (let index = 0; index < text.length; index += 1) {
    hash = ((hash << 5) - hash + text.charCodeAt(index)) >>> 0
  }
  return hash
}

export function buildMockDiagnosis(file: File): DiagnosisResult {
  const seed = `${file.name}:${file.size}:${file.lastModified}`
  const hash = hashText(seed)
  const selectedIndex = hash % DEMO_CATALOG.length
  const selected = DEMO_CATALOG[selectedIndex]
  const confidence = 58 + (hash % 27)

  const alternativeIndexes = DEMO_CATALOG
    .map((_, index) => index)
    .filter((index) => index !== selectedIndex)
    .slice((hash >>> 3) % 11, ((hash >>> 3) % 11) + 3)

  const alternatives = alternativeIndexes.length === 3
    ? alternativeIndexes
    : ([selectedIndex + 1, selectedIndex + 7, selectedIndex + 13]
      .map((offset) => offset % DEMO_CATALOG.length)
      .filter((index) => index !== selectedIndex))

  const alternativeNames = alternatives.slice(0, 3).map((index) => DEMO_CATALOG[index].condition)
  const remainingConfidence = Math.max(16, 100 - confidence)
  const alternativeScores = [
    Math.round(remainingConfidence * 0.5),
    Math.round(remainingConfidence * 0.3),
    remainingConfidence,
  ]
  alternativeScores[2] = Math.max(
    1,
    remainingConfidence - alternativeScores[0] - alternativeScores[1],
  )

  return {
    plant: selected.plant,
    condition: selected.condition,
    confidence,
    status: selected.status,
    alternatives: alternativeNames.map((name, index) => ({
      name,
      confidence: alternativeScores[index],
    })),
    symptoms: 'قيد المراجعة',
    causes: 'قيد المراجعة',
    prevention: 'قيد المراجعة',
    treatment: 'قيد المراجعة',
    isMock: true,
  }
}

export async function getMockDiagnosis(file: File, signal?: AbortSignal): Promise<DiagnosisResult> {
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', abort)
      resolve()
    }, 1300)
    const abort = () => {
      window.clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      reject(new DOMException('Request stopped', 'AbortError'))
    }

    if (signal?.aborted) abort()
    else signal?.addEventListener('abort', abort, { once: true })
  })
  return buildMockDiagnosis(file)
}
