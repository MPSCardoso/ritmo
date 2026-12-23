import { version } from '../package.json'
import { useEffect, useRef, useState } from 'react'
import {
  Plus,
  Trash2,
  Download,
  FileSpreadsheet,
  Upload,
  Database,
  ChevronRight,
  CalendarDays,
} from 'lucide-react'
import { Modal, Actions, Fields } from './common'
import {
  br,
  clock,
  dateTime,
  emptyDetails,
  instant,
  minute,
  ruleFor,
  sum,
  type Data,
  type Details,
  type Session,
} from './study'
import { csv, download, merge, parseBackup } from './files'
type FormProps = {
  data: Data
  close: () => void
  save: (change: (d: Data) => void, message?: string) => Promise<boolean>
}
export function NewSubject({
  data,
  close,
  save,
  choose,
}: FormProps & { choose: (subject: string) => void }) {
  const [name, setName] = useState('')
  const duplicate = data.subjects.some((s) => s.toLowerCase() === name.trim().toLowerCase())
  return (
    <Modal title="Criar matéria" close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const subject = name.trim()
          if (!subject || duplicate || subject === '__new__') return
          if (
            await save((d) => {
              if (!d.subjects.includes(subject)) d.subjects.push(subject)
            })
          ) {
            choose(subject)
            close()
          }
        }}
      >
        <label>
          Nome da matéria
          <input
            autoFocus
            placeholder="Ex.: LGPD"
            required
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {(duplicate || name.trim() === '__new__') && (
          <p role="alert">Escolha outro nome para a matéria.</p>
        )}
        <Actions close={close} label="Criar matéria" />
      </form>
    </Modal>
  )
}
export function Note({ note, change }: { note: string; change: (text: string) => void }) {
  return (
    <label>
      Nota opcional
      <textarea
        placeholder="O que você estudou?"
        maxLength={240}
        value={note}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  )
}
export function EditSession(props: FormProps & { date: string; session?: Session }) {
  const { session: s, date, data, close, save } = props
  const [details, setDetails] = useState<Details>(
    s ? { subject: s.subject, activity: s.activity, note: s.note } : emptyDetails(),
  )
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [intervals, setIntervals] = useState(() => {
    if (s) return s.intervals.map((i) => ({ start: dateTime(i.start), end: dateTime(i.end!) }))
    const end = instant(date + 'T' + dateTime(Date.now()).slice(11, 16))
    return [
      {
        start: dateTime(Math.max(instant(date), end - 25 * minute)),
        end: dateTime(Math.max(instant(date) + minute, end)),
      },
    ]
  })
  // Keep the original milliseconds of unedited endpoints.
  const parsed = intervals.map(({ start, end }, i) => {
    const orig = s?.intervals[i]
    return {
      start: orig && dateTime(orig.start) === start ? orig.start : instant(start),
      end: orig && dateTime(orig.end!) === end ? orig.end! : instant(end),
    }
  })
  const ok = parsed.every((p, i) => p.end > p.start && (!i || p.start >= parsed[i - 1].end))
  const update = (index: number, patch: Partial<(typeof intervals)[number]>) =>
    setIntervals(intervals.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  async function submit() {
    if (!ok && !deleting)
      return setError(
        'O fim deve ser depois do início. Confira a ordem dos intervalos e evite sobreposições.',
      )
    const done = await save(
      (d) => {
        const item = { id: s?.id ?? crypto.randomUUID(), ...details, intervals: parsed }
        if (!s) d.sessions.push(item)
        else {
          const index = d.sessions.findIndex((r) => r.id === s.id)
          if (index < 0 || JSON.stringify(d.sessions[index]) !== JSON.stringify(s))
            throw Error('A sessão mudou em outra aba. Reabra o registro.')
          if (deleting) d.sessions.splice(index, 1)
          else d.sessions[index] = item
        }
      },
      deleting ? 'Sessão excluída' : 'Sessão salva',
    )
    if (done) close()
  }
  return (
    <Modal
      wide
      title={deleting ? 'Excluir sessão?' : s ? 'Editar sessão' : 'Registro manual'}
      close={close}
    >
      {deleting ? (
        <>
          <p>A sessão inteira será removida do histórico, inclusive os intervalos de outras datas.</p>
          <div className="actions">
            <button className="secondary" onClick={() => setDeleting(false)}>
              Cancelar
            </button>
            <button className="danger" onClick={submit}>
              Excluir sessão
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <div className="formFields">
            <Fields
              subjects={data.subjects}
              value={details}
              onChange={(p) => setDetails({ ...details, ...p })}
              add={() => setAdding(true)}
            />
          </div>
          <div className="row">
            <h3>Intervalos de estudo</h3>
            <small>Horário de Brasília</small>
          </div>
          {intervals.map((item, i) => (
            <div className="interval" key={i}>
              {(['start', 'end'] as const).map((key) => (
                <label key={key}>
                  {key === 'start' ? 'Início' : 'Fim'}
                  <input
                    type="datetime-local"
                    min="1970-01-01T00:00"
                    max="9998-12-31T23:59:59"
                    step="1"
                    required
                    value={item[key]}
                    onChange={(e) => update(i, { [key]: e.target.value })}
                  />
                </label>
              ))}
              {intervals.length > 1 && (
                <button
                  className="icon"
                  type="button"
                  aria-label="Remover intervalo"
                  onClick={() => setIntervals(intervals.filter((_, j) => j !== i))}
                >
                  <Trash2 />
                </button>
              )}
            </div>
          ))}
          <div className="row">
            <button
              className="textBtn"
              type="button"
              onClick={() => {
                const start = parsed.at(-1)!.end
                if (Number.isFinite(start))
                  setIntervals([
                    ...intervals,
                    { start: dateTime(start), end: dateTime(start + 25 * minute) },
                  ])
              }}
            >
              <Plus />
              Intervalo
            </button>
            <b>{ok ? clock(sum(parsed.map((i) => i.end - i.start))) : '—'}</b>
          </div>
          {error && !ok && <p role="alert">{error}</p>}
          {details.activity === 'Anki' && <small>Anki fica fora do tempo líquido e das metas.</small>}
          <Note note={details.note} change={(note) => setDetails({ ...details, note })} />
          <div className="row">
            {s ? (
              <button
                type="button"
                className="icon destructive"
                title="Excluir sessão"
                aria-label="Excluir sessão"
                onClick={() => setDeleting(true)}
              >
                <Trash2 />
              </button>
            ) : (
              <span />
            )}
            <Actions close={close} label="Salvar sessão" />
          </div>
        </form>
      )}
      {adding && (
        <NewSubject
          {...props}
          close={() => setAdding(false)}
          choose={(subject) => setDetails({ ...details, subject })}
        />
      )}
    </Modal>
  )
}
export const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
export function Goals({ data, save, close, date }: FormProps & { date: string }) {
  const [index, setIndex] = useState(-1)
  const [rule, setRule] = useState({
    from: date,
    until: '',
    minutes: ruleFor(data.rules, date)?.minutes ?? Array(7).fill(60),
  })
  const [remove, setRemove] = useState(false)
  const rules = useRef(data.rules)
  const commit = async () => {
    if (
      await save(
        (d) => {
          if (JSON.stringify(rules.current) !== JSON.stringify(d.rules))
            throw Error('As metas mudaram em outra aba. Reabra a janela.')
          if (remove) d.rules.splice(index, 1)
          else if (index < 0) d.rules.push(rule)
          else d.rules[index] = rule
        },
        remove ? 'Período excluído' : 'Metas salvas',
      )
    )
      close()
  }
  return (
    <Modal title="Metas de estudo" close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void commit()
        }}
      >
        <label>
          Período
          <select
            value={index}
            onChange={(e) => {
              const i = Number(e.target.value)
              setIndex(i)
              setRemove(false)
              setRule(
                rules.current[i] ?? {
                  from: date,
                  until: '',
                  minutes: ruleFor(data.rules, date)?.minutes ?? Array(7).fill(60),
                },
              )
            }}
          >
            <option value={-1}>Criar novo período</option>
            {rules.current.map((r, i) => (
              <option key={i} value={i}>
                {br(r.from)} até {r.until ? br(r.until) : 'sem limite'}
              </option>
            ))}
          </select>
        </label>
        {remove ? (
          <>
            <p>Excluir este período de metas? As sessões serão mantidas.</p>
            <div className="actions">
              <button type="button" className="secondary" onClick={() => setRemove(false)}>
                Cancelar
              </button>
              <button className="danger">Excluir</button>
            </div>
          </>
        ) : (
          <>
            <p>
              Crie um período para preservar as metas anteriores. Em datas que se sobrepõem, vale o
              último período criado.
            </p>
            <div className="formFields">
              <label>
                De
                <input
                  type="date"
                  required
                  min="1970-01-01"
                  max="9998-12-31"
                  value={rule.from}
                  onChange={(e) => setRule({ ...rule, from: e.target.value })}
                />
              </label>
              <label>
                Até (opcional)
                <input
                  type="date"
                  min={rule.from}
                  max="9998-12-31"
                  value={rule.until}
                  onChange={(e) => setRule({ ...rule, until: e.target.value })}
                />
              </label>
            </div>
            <h3>Minutos por dia</h3>
            <div className="daysInput">
              {weekdays.map((day, i) => (
                <label key={day}>
                  {day}
                  <input
                    type="number"
                    min="0"
                    max="1440"
                    required
                    value={Number.isNaN(rule.minutes[i]) ? '' : rule.minutes[i]}
                    onChange={(e) =>
                      setRule({
                        ...rule,
                        minutes: rule.minutes.map((m, j) => (i === j ? e.target.valueAsNumber : m)),
                      })
                    }
                  />
                </label>
              ))}
            </div>
            <div className="row">
              {index >= 0 ? (
                <button
                  className="icon destructive"
                  type="button"
                  aria-label="Excluir período"
                  onClick={() => setRemove(true)}
                >
                  <Trash2 />
                </button>
              ) : (
                <span />
              )}
              <Actions close={close} label="Salvar metas" />
            </div>
          </>
        )}
      </form>
    </Modal>
  )
}
export function Settings({
  data,
  save,
  close,
  goals,
  date,
}: FormProps & { goals: () => void; date: string }) {
  const [backup, setBackup] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!import.meta.env.PROD || !navigator.serviceWorker) return
    let open = true
    navigator.serviceWorker.ready.then(() => {
      if (open) setReady(true)
    })
    return () => {
      open = false
    }
  }, [])
  if (backup)
    return (
      <Modal title="Restaurar backup?" close={close}>
        <p>
          {backup.sessions.length} sessões no arquivo. Os registros atuais serão mantidos e IDs repetidos
          serão ignorados. Metas, tema e rascunho virão do arquivo.
        </p>
        {backup.active && (
          <p>
            O arquivo inclui uma sessão pendente. Se estiver rodando, o tempo desde o backup também será
            contado.
          </p>
        )}
        <div className="actions">
          <button className="secondary" onClick={() => setBackup(null)}>
            Cancelar
          </button>
          <button
            className="primary"
            onClick={async () => {
              if (
                await save((d) => {
                  merge(d, backup)
                }, 'Backup restaurado')
              )
                close()
            }}
          >
            Restaurar
          </button>
        </div>
      </Modal>
    )
  return (
    <Modal title="Configurações" close={close}>
      <div className="settings">
        <button onClick={goals}>
          <CalendarDays />
          Metas de estudo
          <ChevronRight />
        </button>
        <h3>
          <Database />
          Dados locais
        </h3>
        <p>
          Os dados ficam neste navegador, separados por dispositivo. Limpar os dados do site pode apagar
          o histórico. Guarde backups regularmente.
        </p>
        <button
          onClick={() =>
            download(
              'ritmo-' + date + '.json',
              JSON.stringify({ version: 1, ...data }),
              'application/json',
            )
          }
        >
          <Download />
          Exportar backup JSON
        </button>
        <button disabled={!!data.active} onClick={() => file.current?.click()}>
          <Upload />
          Restaurar backup JSON
        </button>
        {data.active && <small>Finalize ou descarte a sessão antes de restaurar.</small>}
        <input
          hidden
          type="file"
          aria-label="Arquivo de backup"
          ref={file}
          accept=".json,application/json"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              setBackup(parseBackup(await f.text()))
              setError('')
            } catch (err) {
              setError((err as Error).message)
            }
          }}
        />
        {error && <p role="alert">{error}</p>}
        <button onClick={() => download('ritmo-' + date + '.csv', csv(data), 'text/csv;charset=utf-8')}>
          <FileSpreadsheet />
          Exportar sessões em CSV
        </button>
        <h3>Instalar o Ritmo</h3>
        <p>No menu do navegador, escolha “Instalar aplicativo” ou “Adicionar à tela inicial”. </p>
        <small role="status">
          {ready
            ? 'Disponível offline neste navegador.'
            : import.meta.env.DEV
              ? 'Use o build de produção para testar o modo offline.'
              : 'Uso offline ainda não confirmado. Confira a conexão e o suporte do navegador.'}
        </small>
        <small>Horário de Brasília · Semana de segunda a domingo</small>
        <small>Ritmo {version}</small>
      </div>
    </Modal>
  )
}
