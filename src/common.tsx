import { useEffect, useRef, type ReactNode } from 'react'
import {
  X,
  Check,
  Plus,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  BookOpen,
  Layers3,
  ChevronDown,
} from 'lucide-react'
import { activities, addDays, br, type Details } from './study'

export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      className={wide ? 'wide' : ''}
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="inside">
        <div className="row modalHead">
          <h2>{title}</h2>
          <button type="button" className="icon" aria-label="Fechar" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Fields({
  value,
  subjects,
  onChange,
  add,
}: {
  value: Details
  subjects: string[]
  onChange: (patch: Partial<Details>) => void
  add: () => void
}) {
  return (
    <>
      <label className="select">
        <BookOpen />
        <span>{value.subject || 'Matéria'}</span>
        <ChevronDown />
        <select
          aria-label="Matéria"
          value={value.subject}
          onChange={(e) =>
            e.target.value === '__new__' ? add() : onChange({ subject: e.target.value })
          }
        >
          <option value="">Sem matéria</option>
          <option value="__new__">+ Criar matéria</option>
          {subjects.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label className="select">
        <Layers3 />
        <span>{value.activity || 'Atividade'}</span>
        <ChevronDown />
        <select
          aria-label="Atividade"
          value={value.activity}
          onChange={(e) => onChange({ activity: e.target.value as Details['activity'] })}
        >
          <option value="">Sem atividade</option>
          {activities.map((a) => (
            <option key={a} value={a}>
              {a === 'Anki' ? 'Anki (fora da meta)' : a}
            </option>
          ))}
        </select>
      </label>
    </>
  )
}
export function DateNav({
  date,
  setDate,
  weekly = false,
}: {
  date: string
  setDate: (day: string) => void
  weekly?: boolean
}) {
  const step = weekly ? 7 : 1
  return (
    <div className="dateNav">
      <button
        className="icon"
        onClick={() => setDate(addDays(date, -step))}
        aria-label={weekly ? 'Semana anterior' : 'Dia anterior'}
      >
        <ChevronLeft />
      </button>
      <label className="datePicker">
        <CalendarDays />
        {br(date)}
        <input
          aria-label="Escolher data"
          type="date"
          min="1970-01-01"
          max="9998-12-31"
          value={date}
          onChange={(e) => {
            if (e.target.value && e.target.validity.valid) setDate(e.target.value)
          }}
        />
      </label>
      <button
        className="icon"
        onClick={() => setDate(addDays(date, step))}
        aria-label={weekly ? 'Próxima semana' : 'Próximo dia'}
      >
        <ChevronRight />
      </button>
    </div>
  )
}
export const ManualButton = ({ open }: { open: () => void }) => (
  <button className="secondary manual" onClick={open}>
    <Plus />
    Registro manual
  </button>
)
export function Actions({ close, label = 'Salvar' }: { close: () => void; label?: string }) {
  return (
    <div className="actions">
      <button type="button" className="secondary" onClick={close}>
        Cancelar
      </button>
      <button className="primary">
        <Check />
        {label}
      </button>
    </div>
  )
}
