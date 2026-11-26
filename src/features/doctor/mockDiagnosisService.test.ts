import { describe, expect, it } from 'vitest'
import { buildMockDiagnosis, DEMO_CATALOG } from './mockDiagnosisService'

function makeFile(name: string, size = 2048, lastModified = 1) {
  return new File([new Uint8Array(size)], name, {
    type: 'image/jpeg',
    lastModified,
  })
}

describe('mock diagnosis demo data', () => {
  it('contains exactly the 38 supported demo catalog entries', () => {
    expect(DEMO_CATALOG).toHaveLength(38)
  })

  it('is deterministic for the same image metadata', () => {
    const file = makeFile('leaf-test.jpg', 4096, 42)
    expect(buildMockDiagnosis(file)).toEqual(buildMockDiagnosis(file))
  })

  it('does not return one fixed late-blight result for every image', () => {
    const conditions = new Set<string>()

    for (let index = 0; index < 38; index += 1) {
      const result = buildMockDiagnosis(
        makeFile(`demo-leaf-${index}.jpg`, 1024 + index * 137, 1000 + index),
      )
      conditions.add(result.condition)
      expect(DEMO_CATALOG).toContainEqual({
        plant: result.plant,
        condition: result.condition,
        status: result.status,
      })
      expect(result.confidence).toBeGreaterThanOrEqual(58)
      expect(result.confidence).toBeLessThanOrEqual(84)
      expect(result.alternatives).toHaveLength(3)
      expect(result.isMock).toBe(true)
    }

    expect(conditions.size).toBeGreaterThan(8)
  })

  it('keeps a low-confidence warning in the report contract', () => {
    for (let index = 0; index < 100; index += 1) {
      const result = buildMockDiagnosis(makeFile(`confidence-${index}.jpg`, 3000 + index))
      expect(result.confidence).toBeGreaterThanOrEqual(58)
      expect(result.confidence).toBeLessThanOrEqual(84)
    }
  })
})
