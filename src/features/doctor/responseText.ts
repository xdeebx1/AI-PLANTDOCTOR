const standardNotices = [
  'هذه النتيجة هي توقع أولي من نموذج ذكاء اصطناعي وليست تشخيصاً مؤكداً.',
  'This result is an initial prediction from an AI model, not a confirmed diagnosis.',
]

export function removeStandardDiagnosisNotice(text: string, streaming = false) {
  let visibleText = text

  for (const notice of standardNotices) {
    visibleText = visibleText.replaceAll(notice, '')
    if (!streaming) continue

    for (let length = Math.min(visibleText.length, notice.length - 1); length > 0; length -= 1) {
      if (visibleText.endsWith(notice.slice(0, length))) {
        visibleText = visibleText.slice(0, -length)
        break
      }
    }
  }

  return visibleText
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]*\n[ \t]*\n/g, '\n\n')
    .trim()
}
