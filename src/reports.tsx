import { useState } from 'react'
import {
  Check,
  Copy,
  Target,
  Pencil,
  ChartNoAxesColumn,
  BookOpen,
  CalendarDays,
  History,
} from 'lucide-react'
import {
  br,
  minute,
  goal,
  clock,
  counts,
  entries,
  instant,
  addDays,
  span,
  stats,
  summary,
  timeLabel,
  sum,
  type Session,
  type Data,
} from './study'
import { Modal } from './common'
import { weekdays } from './forms'
type Report = ReturnType<typeof stats>

function remaining(total: number, target: number) {
  const diff = target - total
  const unit = diff < minute ? 1000 : minute
  const rounded = Math.ceil(diff / unit) * unit
  const amount = span(rounded)
  return (['1h', '1 min', '1 s'].includes(amount) ? 'Falta ' : 'Faltam ') + amount
}
function Ring({ total, target, weekly = false }: { total: number; target: number; weekly?: boolean }) {
  const percent = target ? Math.min(total / target, 1) * 100 : 0,
    done = target > 0 && total >= target
  return (
    <div className={'goal' + (weekly ? ' weekly' : '')}>
      <div className="ring">
        <svg viewBox="0 0 104 104" aria-hidden="true">
          <circle cx="52" cy="52" r="47" stroke="var(--track)" />
          <circle
            cx="52"
            cy="52"
            r="47"
            stroke="currentColor"
            strokeDasharray={percent + ' 100'}
            pathLength="100"
            strokeLinecap="round"
            transform="rotate(-90 52 52)"
          />
        </svg>
        <strong>{target ? Math.floor(percent) + '%' : '—'}</strong>
      </div>
      <div>
        <h3>{weekly ? 'Semana' : 'Hoje'}</h3>
        <div className="goalTime">
          <b title={clock(total)}>{span(total)}</b>
          <span> / {target ? span(target) : '—'}</span>
        </div>
        <small>
          {!target ? (
            'Sem meta'
          ) : done ? (
            <span className="achieved">
              <Check />
              Meta atingida
            </span>
          ) : (
            remaining(total, target)
          )}
        </small>
      </div>
    </div>
  )
}
export function GoalsCard({ report, edit }: { report: Report; edit: () => void }) {
  return (
    <section className="card goals">
      <div className="row">
        <h2>
          <Target />
          Metas de estudo
        </h2>
        <button aria-label="Editar metas" className="icon" title="Editar metas" onClick={edit}>
          <Pencil />
        </button>
      </div>
      <Ring {...report.today} />
      <Ring {...report} weekly />
    </section>
  )
}
function Illustration() {
  return (
    <svg className="illustration" viewBox="0 0 124 84" fill="none" aria-hidden="true">
      <ellipse cx="62" cy="70" rx="45" ry="5" fill="var(--track)" opacity=".42" />
      <g stroke="var(--artLine)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 42h5m-2.5-2.5v5M101 51h6m-3-3v6M30 17h4m-2-2v4" />
        <rect
          x="39"
          y="19"
          width="42"
          height="50"
          rx="6"
          transform="rotate(-12 60 44)"
          fill="var(--track)"
        />
        <g transform="rotate(9 67 40)">
          <rect x="46" y="12" width="42" height="54" rx="6" fill="var(--art)" />
          <path d="M55 27h23M55 35h17M55 43h19M55 51h11" strokeWidth="2.5" />
          <path d="M42 23h7m-7 10h7m-7 10h7m-7 10h7" stroke="var(--muted)" strokeWidth="2.5" />
        </g>
        <path
          d="m97 11 1.7 5.3 5.3 1.7-5.3 1.7L97 25l-1.7-5.3L90 18l5.3-1.7Z"
          stroke="var(--accent)"
          fill="var(--accent)"
        />
        <circle cx="26" cy="56" r="1.8" fill="var(--accent)" stroke="none" />
      </g>
    </svg>
  )
}
export function Sessions({
  date,
  data,
  edit,
  notify,
  history = false,
}: {
  date: string
  data: Data
  edit: (s: Session) => void
  notify: (s: string) => void
  history?: boolean
}) {
  const rows = entries(data.sessions, date, 0)
  const [text, setText] = useState('')
  const pending = !!data.active
  const target = goal(data.rules, date)
  const total = sum(rows.filter((r) => counts(r.session)).map((r) => r.ms))
  const copy = async () => {
    const value = summary(data, date)
    try {
      await navigator.clipboard.writeText(value)
      notify(pending ? 'Resumo copiado sem a sessão pendente.' : 'Resumo copiado!')
    } catch {
      setText(value)
    }
  }
  return (
    <section className="card sessions">
      <div className="row">
        <h2>
          <History />
          {history ? 'Sessões' : 'Sessões de hoje'}
          <span className="count">{rows.length}</span>
        </h2>
        <button className="secondary copy" onClick={copy}>
          <Copy />
          Copiar resumo do dia
        </button>
      </div>
      {pending && (
        <small className="pending">Sessão pendente. O resumo inclui apenas sessões salvas.</small>
      )}
      {!rows.length ? (
        <div className="empty">
          <Illustration />
          <h3>Nenhuma sessão registrada</h3>
          <p>
            {history
              ? 'Escolha outra data ou adicione um registro manual.'
              : 'Inicie o cronômetro ou adicione um registro manual.'}
          </p>
        </div>
      ) : (
        <div className="list">
          {rows.map(({ session: s, ms }) => {
            const from = Math.max(instant(date), s.intervals[0].start),
              to = Math.min(instant(addDays(date, 1)), s.intervals.at(-1)!.end!)
            return (
              <button
                className="session"
                key={s.id}
                onClick={() => edit(s)}
                aria-label={'Editar sessão de ' + (s.subject || 'matéria não informada')}
              >
                <span className="book">
                  <BookOpen />
                </span>
                <span className="detail">
                  <b>{s.subject || 'Sem matéria'}</b>
                  <small>
                    {s.activity || 'Sem atividade'}
                    {!counts(s) && ' · Fora da meta'}
                    {s.note && ' · ' + s.note}
                  </small>
                </span>
                <small className="range">
                  {timeLabel(from)} – {timeLabel(to)}
                </small>
                <b>{clock(ms)}</b>
                <Pencil />
              </button>
            )
          })}
        </div>
      )}
      {history && (
        <div className="row saved">
          <span>
            Tempo líquido salvo
            <small>
              {target
                ? 'Meta de ' +
                  span(target) +
                  ' · ' +
                  (total >= target ? 'Meta atingida' : remaining(total, target))
                : 'Sem meta'}
            </small>
          </span>
          <strong>{clock(total)}</strong>
        </div>
      )}
      {text && (
        <Modal title="Resumo do dia" close={() => setText('')}>
          <p>A cópia automática foi bloqueada. Selecione e copie o texto abaixo.</p>
          {pending && <p>A sessão pendente ficou fora do resumo.</p>}
          <textarea
            readOnly
            autoFocus
            aria-label="Resumo do dia"
            value={text}
            onFocus={(e) => e.target.select()}
            className="summary"
          />
        </Modal>
      )}
    </section>
  )
}
export function Progress({ report, select }: { report: Report; select: (day: string) => void }) {
  const max = Math.max(1, ...report.days.flatMap((d) => [d.target, d.total]))
  return (
    <div className="reports">
      <section className="card chart">
        <div className="row">
          <h2>
            <ChartNoAxesColumn />
            Tempo líquido
          </h2>
          <small>
            {br(report.days[0].day)} – {br(report.days[6].day)}
          </small>
        </div>
        <div className="bars">
          {report.days.map(({ day, total, target }, i) => (
            <button
              key={day}
              onClick={() => select(day)}
              title={br(day) + ' · ' + clock(total) + ' de ' + span(target)}
            >
              <b>{span(total)}</b>
              <div className="bar">
                <div style={{ height: (target / max) * 100 + '%' }} />
                <div style={{ height: (total / max) * 100 + '%' }} />
              </div>
              <span>{weekdays[i]}</span>
              <small>{target ? span(target) : '—'}</small>
            </button>
          ))}
        </div>
        <div className="legend">
          <span>Estudo</span>
          <span>Meta</span>
        </div>
      </section>
      <section className="card weekTotal">
        <h2>
          <CalendarDays />
          Total da semana
        </h2>
        <Ring {...report} weekly />
        <small>De segunda a domingo, sem Anki. Inclui a sessão pendente, se houver.</small>
      </section>
      <section className="card distribution">
        <h2>
          <BookOpen />
          Por matéria
        </h2>
        {!report.subjects.length ? (
          <p>Nenhum tempo líquido nesta semana.</p>
        ) : (
          report.subjects.map(([subject, ms]) => (
            <div key={subject}>
              <div className="row">
                <b>{subject}</b>
                <span>{clock(ms)}</span>
              </div>
              <div className="track">
                <div style={{ width: (ms / report.total) * 100 + '%' }} />
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  )
}
