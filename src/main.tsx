import { useEffect, useState, useRef, useMemo, memo } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Timer,
  History,
  ChartNoAxesColumn,
  Sun,
  Moon,
  Settings2,
  Settings as Gear,
  Maximize,
  Minimize,
  Play,
  Pause,
  Square,
  Trash2,
  StickyNote,
  CheckCircle2,
  CalendarDays,
  AlertCircle,
} from 'lucide-react'
import {
  type Action,
  type Data,
  type Details,
  type Session,
  clock,
  addDays,
  dateKey,
  duration,
  running,
  stats,
  titleDate,
  transition,
} from './study'
import { load, update } from './db'
import { applyStep, recordStep, stepFor } from './timerJournal'
import { Goals, NewSubject, Note, Settings, EditSession } from './forms'
import { Fields, Actions, Modal, ManualButton, DateNav } from './common'
import { GoalsCard, Progress, Sessions } from './reports'
import './style.css'

const nav = [
  ['Cronômetro', Timer],
  ['Histórico', History],
  ['Progresso', ChartNoAxesColumn],
] as const
type Page = (typeof nav)[number][0]
type Overlay = 'note' | 'discard' | 'add' | 'settings' | 'goals' | 'manual' | Session | null
const broadcast = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ritmo-changes') : null

const Dial = memo(function Dial({ seconds }: { seconds: number }) {
  return (
    <svg viewBox="0 0 560 192" preserveAspectRatio="none" className="dial" aria-hidden="true">
      {Array.from({ length: 81 }, (_, i) => {
        const angle = ((i - 40) * 1.61 * Math.PI) / 180
        const x = Math.sin(angle),
          y = Math.cos(angle)
        const long = i % 5 === 0,
          len = i === 40 ? 21 : long ? 17 : 9
        const active = i === 40 || (seconds > 0 && i <= (seconds / 60) * 80)
        return (
          <line
            key={i}
            x1={280 + 275 * x}
            y1={280 - 275 * y}
            x2={280 + (275 - len) * x}
            y2={280 - (275 - len) * y}
            stroke={active ? 'var(--accent)' : 'var(--tick)'}
            opacity={active ? 1 : (long ? 1 : 0.68) * (1 - Math.pow(Math.abs(i - 40) / 41, 3))}
            strokeWidth={i === 40 ? 3 : long ? 2 : 1.5}
            strokeLinecap="round"
          />
        )
      })}
      <path d="m275 34 5 7 5-7Z" fill="var(--accent)" />
    </svg>
  )
})
function App() {
  const [data, setData] = useState<Data>()
  const [now, setNow] = useState(Date.now)
  const [page, setPage] = useState<Page>('Cronômetro')
  const [selected, setSelected] = useState(dateKey(now))
  const [focus, setFocus] = useState(false)
  const [modal, setModal] = useState<Overlay>(null)
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(!navigator.onLine)
  const timeout = useRef<number>(0)
  const revision = useRef(0)
  const [syncing, setSyncing] = useState(false)
  const close = () => setModal(null)
  const notify = (text: string) => {
    setMessage(text)
    clearTimeout(timeout.current)
    timeout.current = window.setTimeout(() => setMessage(''), 3400)
  }
  const fail = (e: unknown) =>
    setError(
      e instanceof Error && !(e instanceof DOMException)
        ? e.message
        : 'Não foi possível acessar o armazenamento local. Verifique o espaço e as permissões deste navegador.',
    )
  useEffect(() => {
    const refresh = () => {
      // Starting a read as Chrome freezes a hidden tab can block the PWA writer.
      if (document.visibilityState === 'hidden') return
      const current = ++revision.current
      setNow(Date.now())
      load()
        .then((fresh) => {
          if (current === revision.current) {
            setData(fresh)
            setSyncing(false)
          }
        })
        .catch((e) => {
          if (current === revision.current) fail(e)
        })
    }
    const online = () => setOffline(!navigator.onLine)
    refresh()
    broadcast?.addEventListener('message', refresh)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    document.addEventListener('resume', refresh)
    window.addEventListener('pageshow', refresh)
    window.addEventListener('online', online)
    window.addEventListener('offline', online)
    const id = setInterval(
      () =>
        setNow((previous) => {
          const next = Date.now()
          return dateKey(next) === dateKey(previous) ? previous : next
        }),
      10000,
    )
    return () => {
      clearInterval(id)
      broadcast?.removeEventListener('message', refresh)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('resume', refresh)
      window.removeEventListener('pageshow', refresh)
      window.removeEventListener('online', online)
      window.removeEventListener('offline', online)
    }
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !modal) setFocus(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [modal])
  const save = async (change: (d: Data) => void, text?: string, journaled = false) => {
    const current = ++revision.current
    // A reload while the transaction is open can abort the write.
    const protectWrite = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    if (!journaled) window.addEventListener('beforeunload', protectWrite)
    try {
      const fresh = await update(change)
      if (current === revision.current) {
        setData(fresh)
        setNow(Date.now())
        setSyncing(false)
      }
      broadcast?.postMessage('change')
      if (text) notify(text)
      return true
    } catch (e) {
      fail(e)
      return false
    } finally {
      window.removeEventListener('beforeunload', protectWrite)
    }
  }
  const ticking = running(data?.active ?? null)
  useEffect(() => {
    if (!ticking) return
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [ticking])
  const dates = useMemo(() => {
    if (!data || page !== 'Histórico') return []
    const days = new Set<string>()
    for (const s of data.sessions)
      for (const i of s.intervals) {
        if (!i.end || i.start === i.end) continue
        const end = dateKey(i.end - 1)
        for (let day = dateKey(i.start); day <= end; day = addDays(day, 1)) days.add(day)
      }
    return [...days].sort().reverse()
  }, [data, page])
  if (!data) return <div className="loading">{error || 'Abrindo Ritmo…'}</div>
  const { active, light } = data
  const today = dateKey(now),
    home = page === 'Cronômetro'
  const date = home ? today : selected
  const meta = active ?? data.draft
  const live = running(active)
  const elapsed = active ? duration(active, now) : 0
  const [h, m, s] = clock(elapsed).split(':')
  const report = stats(data, date, now)
  const props = { data, save, close }
  const action = async (type: Action) => {
    const at = Date.now()
    if (active && (type === 'pause' || type === 'resume' || type === 'finish')) {
      const step = stepFor(active, type, at)
      const preview = { ...data, active: structuredClone(active), sessions: [...data.sessions] }
      try {
        if (!applyStep(preview, step)) return
      } catch (e) {
        fail(e)
        return
      }
      const logged = recordStep(step)
      if (logged) {
        setData(preview)
        setNow(at)
        setSyncing(true)
        if (type === 'finish') setFocus(false)
      }
      // IndexedDB replays the journal in the same transaction as every change.
      // When storage is restricted, apply the step directly to IndexedDB.
      const saved = await save(
        (d) => {
          if (!logged) applyStep(d, step)
        },
        undefined,
        logged,
      )
      if (saved && type === 'finish') {
        setFocus(false)
        notify('Sessão salva!')
      }
      return
    }
    let changed = false
    if (
      await save((d) => {
        changed = transition(d, type, active?.id ?? null, at)
      })
    ) {
      if (!changed) notify('Sessão atualizada em outra aba.')
      else if (type === 'discard') notify('Sessão descartada.')
      if (type === 'discard') {
        close()
        setFocus(false)
      }
    }
  }
  const patch = (p: Partial<Details>) =>
    save((d) => {
      if (d.active?.id !== active?.id) throw Error('A sessão foi alterada em outra aba.')
      Object.assign(d.active ?? d.draft, p)
    })
  const navigate = (to: Page, day = today) => {
    setPage(to)
    setSelected(day)
    window.scrollTo(0, 0)
  }
  const history = page === 'Histórico'
  return (
    <div className={'app' + (light ? ' light' : '') + (focus ? ' focus' : '')}>
      {!focus && (
        <header>
          <div className="container top">
            <button className="brand" onClick={() => navigate('Cronômetro')} aria-label="Ritmo, início">
              <svg width="38" height="36" viewBox="0 0 38 36" fill="none" aria-hidden="true">
                <path
                  d="M4 29 11 12M15 29 25 5M26 29 33 12"
                  stroke="var(--accent)"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
              </svg>
              Ritmo
            </button>
            <nav>
              {nav.map(([name, Icon]) => (
                <button
                  key={name}
                  aria-current={page === name ? 'page' : undefined}
                  onClick={() => navigate(name)}
                >
                  <Icon />
                  {name}
                  {name === 'Cronômetro' && active && !home && <i />}
                </button>
              ))}
            </nav>
            <div className="tools">
              {offline && <small>Offline</small>}
              <button
                className="icon"
                title={light ? 'Tema escuro' : 'Tema claro'}
                aria-label={light ? 'Tema escuro' : 'Tema claro'}
                onClick={() =>
                  save((d) => {
                    d.light = !d.light
                  })
                }
              >
                {light ? <Moon /> : <Sun />}
              </button>
              <button
                className="icon"
                title="Configurações"
                aria-label="Configurações"
                onClick={() => setModal('settings')}
              >
                <Gear />
              </button>
            </div>
          </div>
        </header>
      )}
      <main className="container">
        {!focus && (
          <div className="titleRow row">
            <div className="heading">
              <h1>{home ? 'Hoje' : page}</h1>
              {home ? (
                <span className="date">
                  <CalendarDays />
                  {titleDate(today)}
                </span>
              ) : (
                <DateNav date={date} setDate={setSelected} weekly={!history} />
              )}
            </div>
            {page !== 'Progresso' ? (
              <ManualButton open={() => setModal('manual')} />
            ) : (
              <button className="secondary" onClick={() => setModal('goals')}>
                <Settings2 />
                Metas
              </button>
            )}
          </div>
        )}
        {home && (
          <div className="dashboard">
            <section className="card timerPanel" aria-label="Cronômetro">
              <button
                className="expand icon"
                aria-label={focus ? 'Sair do modo foco' : 'Modo foco'}
                title={focus ? 'Sair do modo foco' : 'Modo foco'}
                onClick={() => setFocus(!focus)}
              >
                {focus ? <Minimize /> : <Maximize />}
              </button>
              <div className="display">
                <Dial seconds={Number(s)} />
                <div className={'status' + (active && !live ? ' paused' : '')}>
                  <i />
                  {live ? 'Em andamento' : active ? 'Pausado' : 'Pronto para iniciar'}
                </div>
                <div
                  className={'digits' + (h.length > 2 ? ' longer' : '')}
                  role="timer"
                  aria-label={clock(elapsed)}
                >
                  <span>{h}</span>
                  <em>:</em>
                  <span>{m}</span>
                  <em>:</em>
                  <span>{s}</span>
                </div>
                <div className="controls">
                  {!active ? (
                    <button className="primary start" onClick={() => action('start')}>
                      <Play fill="currentColor" />
                      Iniciar
                    </button>
                  ) : (
                    <>
                      <button className="primary" onClick={() => action(live ? 'pause' : 'resume')}>
                        {live ? (
                          <>
                            <Pause fill="currentColor" />
                            Pausar
                          </>
                        ) : (
                          <>
                            <Play fill="currentColor" />
                            Retomar
                          </>
                        )}
                      </button>
                      <button className="secondary" onClick={() => action('finish')}>
                        <Square fill="currentColor" />
                        Finalizar
                      </button>
                      <button
                        className="icon destructive"
                        aria-label="Descartar sessão"
                        title="Descartar sessão"
                        onClick={() => setModal('discard')}
                      >
                        <Trash2 />
                      </button>
                    </>
                  )}
                </div>
              </div>
              {!focus && (
                <div className="classification">
                  <Fields
                    subjects={data.subjects}
                    value={meta}
                    onChange={patch}
                    add={() => setModal('add')}
                  />
                  <button
                    className={'secondary note' + (meta.note ? ' filled' : '')}
                    aria-label={meta.note ? 'Editar nota' : 'Adicionar nota'}
                    title={meta.note || 'Adicionar nota'}
                    onClick={() => {
                      setNote(meta.note)
                      setModal('note')
                    }}
                  >
                    <StickyNote />
                  </button>
                </div>
              )}
            </section>
            {!focus && <GoalsCard report={report} edit={() => setModal('goals')} />}
          </div>
        )}
        {history && !!dates.length && (
          <div className="recent">
            <label>
              Datas com sessões
              <select
                aria-label="Datas com sessões"
                value={dates.includes(date) ? date : ''}
                onChange={(e) => setSelected(e.target.value)}
              >
                <option disabled value="">
                  Selecione uma data
                </option>
                {dates.map((day) => (
                  <option key={day} value={day}>
                    {day.split('-').reverse().join('/')}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {!focus &&
          (page === 'Progresso' ? (
            <Progress report={report} select={(day) => navigate('Histórico', day)} />
          ) : (
            <Sessions history={history} data={data} date={date} edit={setModal} notify={notify} />
          ))}
      </main>
      {modal === 'note' && (
        <Modal title="Nota da sessão" close={close}>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (await patch({ note: note.trim() })) close()
            }}
          >
            <Note note={note} change={setNote} />
            <Actions close={close} />
          </form>
        </Modal>
      )}
      {modal === 'discard' && (
        <Modal title="Descartar sessão?" close={close}>
          <p>O tempo de {clock(elapsed)} e a nota desta sessão serão perdidos.</p>
          <div className="actions">
            <button className="secondary" onClick={close}>
              Cancelar
            </button>
            <button className="danger" onClick={() => action('discard')}>
              Descartar
            </button>
          </div>
        </Modal>
      )}
      {modal === 'add' && <NewSubject {...props} choose={(subject) => patch({ subject })} />}
      {modal === 'goals' && <Goals {...props} date={date} />}
      {modal === 'settings' && <Settings {...props} date={today} goals={() => setModal('goals')} />}
      {modal && (modal === 'manual' || typeof modal === 'object') && (
        <EditSession {...props} date={date} session={modal === 'manual' ? undefined : modal} />
      )}
      {error && (
        <Modal title="Não foi possível concluir" close={() => setError('')}>
          <p role="alert">
            <AlertCircle /> {error}
          </p>
          <button className="secondary" onClick={() => setError('')}>
            Entendi
          </button>
        </Modal>
      )}
      {syncing && (
        <div className="toast saving" role="status">
          Salvando no aparelho…
        </div>
      )}
      {message && !syncing && (
        <div className="toast" role="status">
          <CheckCircle2 />
          {message}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('./sw.js')
    .catch(() => console.warn('Não foi possível preparar o uso offline.'))
}
