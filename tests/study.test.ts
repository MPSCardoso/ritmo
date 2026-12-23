import 'fake-indexeddb/auto'
import { describe, it, expect } from 'vitest'
import {
  initial,
  clock,
  dateKey,
  instant,
  goal,
  stats,
  entries,
  span,
  minute,
  transition,
  summary,
  duration,
  dateTime,
  emptyDetails,
  type Session,
} from '../src/study'
import { load, update } from '../src/db'
import { csv, parseBackup, merge } from '../src/files'

const date = '2026-12-23',
  start = instant(date + 'T09:00')
const block = (mins: number, activity: Session['activity'] = 'Teoria', at = start): Session => ({
  ...emptyDetails(),
  activity,
  id: crypto.randomUUID(),
  subject: 'LGPD',
  intervals: [{ start: at, end: at + mins * minute }],
})
describe('cronômetro', () => {
  it('conta 25 + 35 minutos e ignora pausa de 10 minutos', () => {
    const d = initial()
    transition(d, 'start', null, start)
    const id = d.active!.id
    transition(d, 'pause', id, start + 25 * minute)
    expect(duration(d.active!, start + 34 * minute)).toBe(25 * minute)
    transition(d, 'resume', id, start + 35 * minute)
    expect(stats(d, date, start + 70 * minute).today.total).toBe(60 * minute)
    expect(summary(d, date)).toContain('0 min')
    transition(d, 'finish', id, start + 70 * minute)
    expect(transition(d, 'finish', id, start + 70 * minute)).toBe(false)
    expect(d.sessions).toHaveLength(1)
    expect(stats(d, date, start + 90 * minute).today.total).toBe(60 * minute)
  })
  it('serializa duas finalizações concorrentes no IndexedDB', async () => {
    const d = await update((d) => {
      transition(d, 'start', null, start)
    })
    const finish = () =>
      update((draft) => {
        transition(draft, 'finish', d.active!.id, start + minute)
      })
    await Promise.all([finish(), finish()])
    expect((await load()).sessions).toHaveLength(1)
    expect((await load()).active).toBeNull()
  })
  it('ignora ações atrasadas sobre outra sessão', () => {
    const d = initial()
    transition(d, 'start', null, start)
    const id = d.active!.id
    transition(d, 'discard', id, start + 1)
    transition(d, 'start', null, start + 2)
    expect(transition(d, 'discard', id, start + 3)).toBe(false)
    expect(d.active).toBeTruthy()
  })
  it('preserva frações até o total e não limita horas a 24', () => {
    const d = initial()
    d.sessions = [block(0.51), block(0.49)]
    expect(span(stats(d, date, start).today.total)).toBe('1 min')
    expect(clock(90001000)).toBe('25:00:01')
  })
})
describe('calendário de Brasília', () => {
  it('independe do fuso local e divide intervalos às 00h', () => {
    const at = Date.parse('2027-01-04T02:50:00Z')
    const s = block(20, 'Leitura', at)
    expect(dateKey(at)).toBe('2027-01-03')
    expect(dateTime(at)).toBe('2027-01-03T23:50:00')
    expect(entries([s], '2027-01-03', 0)[0].ms).toBe(10 * minute)
    expect(entries([s], '2027-01-04', 0)[0].ms).toBe(10 * minute)
    const d = initial()
    d.sessions = [s]
    for (const day of ['2027-01-03', '2027-01-04']) expect(stats(d, day, at).total).toBe(10 * minute)
  })
  it('respeita datas inclusivas, período sem meta e semanas parciais', () => {
    const d = initial()
    expect(
      ['2026-12-21', '2026-12-22', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04'].map(
        (day) => goal(d.rules, day) / (60 * minute),
      ),
    ).toEqual([0, 1, 1, 4, 4, 2])
    expect(stats(d, '2026-12-28', 0).target).toBe(13 * 60 * minute)
    expect(stats(d, '2027-01-10', 0).target).toBe(18 * 60 * minute)
    expect(stats(d, '2026-12-28', 0).total).toBe(0)
  })
  it('aplica nova regra só nas datas escolhidas', () => {
    const { rules } = initial()
    rules.push({ from: '2027-01-04', until: '2027-01-05', minutes: [11, 12, 13, 14, 15, 16, 17] })
    expect(['03', '04', '05', '06'].map((day) => goal(rules, '2027-01-' + day) / minute)).toEqual([
      240, 11, 12, 120,
    ])
  })
})
describe('registros e portabilidade', () => {
  it('exclui Anki do dia, semana, distribuição e resumo', () => {
    const d = initial()
    d.sessions = [block(45), block(15, 'Anki')]
    const report = stats(d, date, 0)
    expect(report.today.total).toBe(45 * minute)
    expect(report.total).toBe(45 * minute)
    expect(report.subjects).toEqual([['LGPD', 45 * minute]])
    expect(summary(d, date)).toContain('Tempo líquido de 45 min')
    expect(summary(d, date)).not.toContain('15 min')
  })
  it('mantém o total real acima da meta', () => {
    const d = initial()
    d.sessions = [block(65)]
    expect(summary(d, date)).toContain('1h05 · Meta de 1h atingida')
  })
  it('restaura duas vezes sem duplicar', () => {
    const d = initial()
    d.sessions = [block(17)]
    const b = parseBackup(JSON.stringify({ version: 1, ...d }))
    const target = initial()
    expect(merge(target, b)).toBe(1)
    expect(merge(target, b)).toBe(0)
    expect(stats(target, date, start).total).toBe(17 * minute)
  })
  it('rejeita arquivos malformados e períodos inválidos', () => {
    const d = initial()
    d.sessions = [block(-1)]
    for (const b of [
      '{',
      JSON.stringify({ version: 2, ...initial() }),
      JSON.stringify({ version: 1, ...d }),
      JSON.stringify({
        version: 1,
        ...initial(),
        rules: [{ from: date, until: '2026-02-30', minutes: [] }],
      }),
    ])
      expect(() => parseBackup(b)).toThrow(/inválido/)
  })
  it('gera CSV com escape de campos e fórmulas e zera tempo líquido de Anki', () => {
    const d = initial()
    d.sessions = [{ ...block(12, 'Anki'), note: '=A1;"oi"' }]
    expect(csv(d)).toContain(`"00:12:00";"0";"'=A1;""oi"""`)
  })
})
