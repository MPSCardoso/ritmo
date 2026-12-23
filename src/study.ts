export const activities = [
  'Teoria',
  'Leitura',
  'Questões',
  'Correção',
  'Revisão ativa',
  'Recuperação sem consulta',
  'Anki',
] as const
export type Details = { subject: string; activity: '' | (typeof activities)[number]; note: string }
export type Interval = { start: number; end: number | null }
export type Session = Details & { id: string; intervals: Interval[] }
export type Rule = { from: string; until: string; minutes: number[] }
export type Data = {
  sessions: Session[]
  active: Session | null
  draft: Details
  subjects: string[]
  rules: Rule[]
  light: boolean
}
export const emptyDetails = (): Details => ({ subject: '', activity: '', note: '' })
export const initial = (): Data => ({
  sessions: [],
  active: null,
  draft: emptyDetails(),
  subjects: [],
  light: false,
  rules: [
    { from: '2026-12-22', until: '2027-01-01', minutes: Array(7).fill(60) },
    { from: '2027-01-02', until: '', minutes: [120, 120, 120, 120, 120, 240, 240] },
  ],
})
export const minute = 60000
export const zone = 'America/Sao_Paulo'
const local = new Intl.DateTimeFormat('sv-SE', {
  timeZone: zone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})
export const dateKey = (ms: number) => local.format(ms).slice(0, 10)
export const dateTime = (ms: number) => local.format(ms).replace(' ', 'T')
export const timeLabel = (ms: number) => local.format(ms).slice(11, 16)
// Resolve a wall clock time against the zone's actual offset, independently of the device zone.
export function instant(value: string) {
  const iso = value.length === 10 ? value + 'T00:00:00' : value.length === 16 ? value + ':00' : value
  const wall = Date.parse(iso + 'Z')
  if (!Number.isFinite(wall)) return NaN
  let guess = wall + 3 * 3600000
  for (let i = 0; i < 3; i++) {
    const diff = wall - Date.parse(dateTime(guess) + 'Z')
    if (diff === 0) return dateTime(guess) === iso ? guess : NaN
    guess += diff
  }
  return NaN
}
export const addDays = (day: string, n: number) =>
  new Date(Date.parse(day + 'T12:00Z') + 86400000 * n).toISOString().slice(0, 10)
const weekday = (day: string) => (new Date(day + 'T12:00Z').getUTCDay() + 6) % 7
export const week = (day: string) => Array.from({ length: 7 }, (_, i) => addDays(day, i - weekday(day)))
export const br = (date: string) => date.split('-').reverse().join('/')
export function titleDate(date: string) {
  const label = new Date(date + 'T12:00Z').toLocaleDateString('pt-BR', {
    timeZone: zone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  return label[0].toUpperCase() + label.slice(1)
}
export const ruleFor = (rules: Rule[], day: string) =>
  rules.findLast((r) => r.from <= day && (!r.until || r.until >= day))
export const goal = (rules: Rule[], day: string) =>
  (ruleFor(rules, day)?.minutes[weekday(day)] ?? 0) * minute
export const pad = (n: number) => String(n).padStart(2, '0')
export function clock(ms: number) {
  const sec = Math.max(0, Math.floor(ms / 1000))
  return [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60].map(pad).join(':')
}
export function span(ms: number) {
  const s = Math.floor(Math.max(ms, 0) / 1000)
  const m = Math.floor(s / 60)
  if (m >= 60) return Math.floor(m / 60) + 'h' + (m % 60 ? pad(m % 60) : '')
  if (m) return m + ' min'
  return s ? s + ' s' : ms > 0 ? '< 1 s' : '0 min'
}
export const running = (s: Session | null) => s?.intervals.at(-1)?.end === null
export const duration = (s: Session, now: number, from = 0, to = Infinity) =>
  s.intervals.reduce(
    (sum, i) => sum + Math.max(0, Math.min(i.end ?? now, to) - Math.max(i.start, from)),
    0,
  )
export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
export const counts = (s: Details) => s.activity !== 'Anki'
export function entries(sessions: Session[], day: string, now: number) {
  const start = instant(day),
    end = instant(addDays(day, 1))
  return sessions
    .map((s) => ({ session: s, ms: duration(s, now, start, end) }))
    .filter((row) => row.ms > 0)
    .sort((a, b) => b.session.intervals[0].start - a.session.intervals[0].start)
}
export function stats(data: Data, date: string, now: number) {
  const sessions = data.active ? [...data.sessions, data.active] : data.sessions
  const days = week(date).map((day) => {
    const rows = entries(sessions, day, now).filter((row) => counts(row.session))
    return { day, rows, total: sum(rows.map((r) => r.ms)), target: goal(data.rules, day) }
  })
  const subjects = new Map<string, number>()
  for (const { rows } of days)
    for (const { session, ms } of rows) {
      const subject = session.subject || 'Sem matéria'
      subjects.set(subject, (subjects.get(subject) ?? 0) + ms)
    }
  return {
    days,
    today: days[weekday(date)],
    total: sum(days.map((d) => d.total)),
    target: sum(days.map((d) => d.target)),
    subjects: [...subjects].sort((a, b) => b[1] - a[1]),
  }
}
export function summary(data: Data, date: string) {
  const rows = entries(data.sessions, date, 0)
    .filter((r) => counts(r.session))
    .reverse()
  const total = sum(rows.map((r) => r.ms)),
    target = goal(data.rules, date)
  return [
    'ANPD · ' + br(date),
    'Tempo líquido de ' +
      span(total) +
      ' · ' +
      (target ? 'Meta de ' + span(target) + (total >= target ? ' atingida' : '') : 'Sem meta'),
    ...rows.map(({ session: s, ms }) =>
      [s.subject || 'Sem matéria', s.activity || 'Sem atividade', span(ms)].join(' · '),
    ),
    'Anki fora da contagem',
  ].join('\n')
}
export type Action = 'start' | 'pause' | 'resume' | 'finish' | 'discard'
// Every action refers to the session the user actually saw, even when another tab acted first.
export function transition(data: Data, action: Action, id: string | null, now: number) {
  const s = data.active
  if ((s?.id ?? null) !== id) return false
  if (!s) {
    if (action !== 'start') return false
    data.active = { ...data.draft, id: crypto.randomUUID(), intervals: [{ start: now, end: null }] }
    data.draft = emptyDetails()
    return true
  }
  if (action === 'discard') {
    data.active = null
    return true
  }
  const last = s.intervals.at(-1)!
  if (action === 'resume' && last.end !== null) {
    if (now < last.end) throw Error('Confira a hora do dispositivo antes de retomar.')
    s.intervals.push({ start: now, end: null })
    return true
  }
  if (action !== 'finish' && !(action === 'pause' && running(s))) return false
  if (last.end === null) {
    if (now < last.start) throw Error('Confira a hora do dispositivo antes de continuar.')
    last.end = now
  }
  if (action === 'finish') {
    if (!duration(s, now)) throw Error('A sessão ainda não tem tempo registrado.')
    data.sessions.push(s)
    data.active = null
  }
  return true
}
