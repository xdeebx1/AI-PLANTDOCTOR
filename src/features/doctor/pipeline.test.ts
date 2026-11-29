import { describe, expect, it } from 'vitest'
import { blendProbabilities } from './pipeline'

function oldBlend(p: number[], logits: Float32Array, map: number[]) {
  const max = Math.max(...logits)
  const e = Array.from(logits, (v) => Math.exp(v - max))
  const sum = e.reduce((a, b) => a + b, 0)
  const second = e.map((v) => v / sum)
  const reject = p[38] + p[39]
  const out = p.map((v) => 0.5 * v)
  map.forEach((c, i) => { out[c] += 0.5 * second[i] * (1 - reject) })
  return out
}

describe('blendProbabilities', () => {
  const MAP = [0, 3, 2, 19, 18, 4, 6, 7, 9, 8, 17, 20, 21, 23, 24, 25, 27, 29, 32, 37, 28, 30, 36, 35, 31, 33, 14, 11]
  const head = Array.from({ length: 40 }, (_, i) => (i + 1) / 820)
  const logits = Float32Array.from({ length: 28 }, (_, i) => Math.sin(i) * 3)
  it('matches the original two-model blend exactly', () => {
    const blend = blendProbabilities(head, { small: null, large: logits })
    expect(blend?.used).toEqual(['large'])
    oldBlend(head, logits, MAP).forEach((v, i) => expect(blend?.probabilities[i]).toBeCloseTo(v, 12))
  })
  it('returns null when no logits model answered or the output is malformed', () => {
    expect(blendProbabilities(head, { large: null })).toBeNull()
    expect(blendProbabilities(head, { large: new Float32Array(5) })).toBeNull()
  })
})
