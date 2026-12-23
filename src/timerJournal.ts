import { transition, type Data, type Session } from './study'

// Only the touch time and interval identity need to survive a suspended IndexedDB write.
// One key per touch avoids overwriting another window's uncommitted action.
export type TimerStep = {
  id: string
  type: 'pause' | 'resume' | 'finish'
  index: number
  start: number
  at: number
}
const prefix = 'ritmo:timer:v1:'

export function stepFor(active: Session, type: TimerStep['type'], at: number): TimerStep {
  const index = active.intervals.length - 1
  return { id: active.id, type, index, start: active.intervals[index].start, at }
}

export function recordStep(step: TimerStep) {
  try {
    localStorage.setItem(prefix + crypto.randomUUID(), JSON.stringify(step))
    return true
  } catch {
    // Browsers can block localStorage independently of IndexedDB.
    return false
  }
}

export function pendingSteps() {
  const entries: { key: string; step: TimerStep }[] = []
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue
      const raw = localStorage.getItem(key)
      if (!raw) continue
      try {
        const step: TimerStep = JSON.parse(raw)
        if (
          step &&
          ['pause', 'resume', 'finish'].includes(step.type) &&
          Number.isSafeInteger(step.at) &&
          step.at >= step.start
        )
          entries.push({ key, step })
      } catch {
        /* Ignore malformed entries, never erase a session. */
      }
    }
  } catch {
    /* Storage is unavailable. */
  }
  const order = { pause: 0, resume: 1, finish: 2 }
  return entries.sort(
    ({ step: a }, { step: b }) => a.at - b.at || a.index - b.index || order[a.type] - order[b.type],
  )
}

export function acknowledge(entries: ReturnType<typeof pendingSteps>) {
  try {
    for (const { key } of entries) localStorage.removeItem(key)
  } catch {
    /* Already applied steps are safe to replay. */
  }
}

export function applyStep(data: Data, step: TimerStep) {
  const s = data.active
  if (
    !s ||
    s.id !== step.id ||
    s.intervals.length - 1 !== step.index ||
    s.intervals[step.index].start !== step.start
  )
    return false
  return transition(data, step.type, step.id, step.at)
}
