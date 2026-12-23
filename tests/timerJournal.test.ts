import { test, expect } from 'vitest'
import { initial, transition, minute, duration } from '../src/study'
import { stepFor, applyStep } from '../src/timerJournal'
test('não aplica uma pausa antiga após a retomada e não duplica uma finalização', () => {
  const data = initial()
  transition(data, 'start', null, 0)
  const pause = stepFor(data.active!, 'pause', 25 * minute)
  const resume = stepFor(data.active!, 'resume', 35 * minute)
  expect(applyStep(data, pause)).toBe(true)
  expect(applyStep(data, resume)).toBe(true)
  expect(applyStep(data, pause)).toBe(false)
  expect(applyStep(data, resume)).toBe(false)
  const finish = stepFor(data.active!, 'finish', 70 * minute)
  expect(applyStep(data, finish)).toBe(true)
  expect(applyStep(data, finish)).toBe(false)
  expect(data.sessions).toHaveLength(1)
  expect(duration(data.sessions[0], 100 * minute)).toBe(60 * minute)
  transition(data, 'start', null, 80 * minute)
  expect(applyStep(data, finish)).toBe(false)
  expect(data.active).toBeTruthy()
})
