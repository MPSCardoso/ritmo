import { z } from 'zod'
import { activities, counts, clock, dateTime, duration, instant, type Data } from './study'
const date = z.iso
  .date()
  .refine((d) => d >= '1970-01-01' && d <= '9998-12-31' && Number.isFinite(instant(d)))
const timestamp = z.number().int().min(0).max(253370764799999)
const subject = z.string().trim().min(1).max(60)
const details = z.object({
  subject: z.union([subject, z.literal('')]),
  activity: z.enum(['', ...activities]),
  note: z.string().max(240),
})
const session = details
  .extend({
    id: z.uuid(),
    intervals: z.array(z.object({ start: timestamp, end: timestamp.nullable() })).min(1),
  })
  .refine((s) =>
    s.intervals.every(
      ({ start, end }, i, list) =>
        (end === null ? i === list.length - 1 : end >= start) && (!i || start >= list[i - 1].end!),
    ),
  )
const schema = z
  .object({
    version: z.literal(1),
    subjects: z.array(subject),
    light: z.boolean(),
    draft: details,
    sessions: z.array(session.refine((s) => s.intervals.at(-1)!.end !== null && duration(s, 0) > 0)),
    active: session.nullable(),
    rules: z.array(
      z
        .object({
          from: date,
          until: z.union([date, z.literal('')]),
          minutes: z.array(z.number().int().min(0).max(1440)).length(7),
        })
        .refine((r) => !r.until || r.until >= r.from),
    ),
  })
  .refine((d) => !d.sessions.some((s) => s.id === d.active?.id))
export function parseBackup(input: string): Data {
  try {
    const { version: _, ...data } = schema.parse(JSON.parse(input))
    return data
  } catch {
    throw Error('Backup inválido ou incompatível. Escolha um JSON exportado pelo Ritmo.')
  }
}
export function merge(data: Data, backup: Data) {
  if (data.active) throw Error('Finalize ou descarte a sessão atual antes de restaurar.')
  const ids = new Set(data.sessions.map((s) => s.id))
  let added = 0
  for (const s of backup.sessions) {
    if (ids.has(s.id)) continue
    ids.add(s.id)
    data.sessions.push(s)
    added++
  }
  if (backup.active && !ids.has(backup.active.id)) data.active = backup.active
  data.rules = backup.rules
  data.light = backup.light
  data.draft = backup.draft
  data.subjects = [...new Set([...data.subjects, ...backup.subjects])]
  return added
}
export function csv(data: Data) {
  const rows = [
    [
      'ID',
      'Matéria',
      'Atividade',
      'Início (Brasília)',
      'Fim (Brasília)',
      'Duração',
      'Tempo líquido (ms)',
      'Nota',
    ],
  ]
  for (const s of data.sessions)
    for (const { start, end } of s.intervals) {
      const ms = end! - start
      rows.push([
        s.id,
        s.subject,
        s.activity,
        dateTime(start),
        dateTime(end!),
        clock(ms),
        String(counts(s) ? ms : 0),
        s.note,
      ])
    }
  const cell = (value: string) =>
    '"' + (/^\s*[=+@-]/.test(value) ? "'" : '') + value.replaceAll('"', '""') + '"'
  return '\uFEFF' + rows.map((row) => row.map(cell).join(';')).join('\r\n')
}
export function download(name: string, content: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
