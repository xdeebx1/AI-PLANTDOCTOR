import { MODEL_SPECS } from './modelSpecs'

// Decides which models stay loaded (resident) and which are loaded on demand and released after
// each diagnosis. On roomy devices everything is resident. On iOS Safari and low-RAM phones the
// resident budget is small, so later models run one at a time and free their memory straight after.

const CONSTRAINED_BUDGET_MB = 220

export function isConstrainedDevice() {
  try {
    const params = new URLSearchParams(window.location.search)
    if (params.get('lowmem') === '1') window.localStorage.setItem('nabta.lowmem', '1')
    if (params.get('lowmem') === '0') window.localStorage.removeItem('nabta.lowmem')
    if (window.localStorage.getItem('nabta.lowmem') === '1') return true
  } catch { /* no storage */ }
  const ua = navigator.userAgent
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const memory = (navigator as unknown as { deviceMemory?: number }).deviceMemory
  return ios || (typeof memory === 'number' && memory <= 2)
}

/** ids of models that must NOT stay resident (loaded per run, then released). */
export function planOnDemand(): string[] {
  if (!isConstrainedDevice()) return []
  let budget = CONSTRAINED_BUDGET_MB
  try { budget = Number(window.localStorage.getItem('nabta.lowmem.budget')) || budget } catch { /* test hook only */ }
  let used = 0
  const onDemand: string[] = []
  for (const spec of MODEL_SPECS) {
    if (spec.required || used + spec.memoryMB <= budget) used += spec.memoryMB
    else onDemand.push(spec.id)
  }
  return onDemand
}
