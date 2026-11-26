import { describe, expect, it } from 'vitest'
import { removeStandardDiagnosisNotice } from './responseText'

describe('chat response cleanup', () => {
  it('removes the standard Arabic diagnosis notice from saved replies', () => {
    expect(
      removeStandardDiagnosisNotice(
        'قد يشير ذلك إلى اللفحة. هذه النتيجة هي توقع أولي من نموذج ذكاء اصطناعي وليست تشخيصاً مؤكداً. افحص الأوراق.',
      ),
    ).toBe('قد يشير ذلك إلى اللفحة. افحص الأوراق.')
  })

  it('holds a streamed notice prefix until it can be removed completely', () => {
    expect(
      removeStandardDiagnosisNotice('The model suggests blight. This result is an initial', true),
    ).toBe('The model suggests blight.')
  })
})
