import { useEffect, useId, useRef, useState, type ChangeEvent, type ComponentProps, type KeyboardEvent, type ReactNode, type SubmitEvent, type ToggleEvent } from 'react'
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react'
import type { Option } from '../types'
import { now, useStore } from '../lib/store'
import { day, isoDay } from '../lib/format'
import { viewScale } from '../lib/view'

export type InputProps = ComponentProps<'input'> & { 'data-problem'?: string }

function problem({ validity, type, validationMessage, dataset }: HTMLInputElement) {
  if (validity.valueMissing) return 'Toto pole treba vyplniť.'
  if (validity.typeMismatch && type === 'email') return 'Zadajte e-mail v tvare meno@firma.sk.'
  if (validity.patternMismatch) return dataset.problem || 'Zadajte sumu, napríklad 24,60.'
  return validationMessage
}

interface FormProps extends Omit<ComponentProps<'form'>, 'onSubmit'> {
  onSubmit: (e: SubmitEvent<HTMLFormElement>) => void
}

export function Form({ onSubmit, ...props }: FormProps) {
  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (e.currentTarget.checkValidity()) onSubmit(e)
    else e.currentTarget.querySelector<HTMLInputElement>('input:invalid, textarea:invalid')?.focus()
  }
  return <form noValidate onSubmit={submit} {...props} />
}

export const Problem = ({ children }: { children: ReactNode }) => (
  <div className="unfold"><p role="alert" className="flex min-h-0 items-start gap-1.5 overflow-hidden pt-1.5 text-sm font-semibold text-late"><TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />{children}</p></div>
)

export function Field({ label, id, value, children }: { label: string; id?: string; value?: string; children: ReactNode }) {
  const [error, setError] = useState('')
  useEffect(() => setError(''), [value])
  const caption = <span className="mb-1 block text-sm font-semibold">{label}</span>
  return (
    <div className="min-w-0" data-error={error ? '' : undefined} onInvalidCapture={(e) => setError(problem(e.target as HTMLInputElement))} onInputCapture={() => setError('')}>
      {id ? <><label htmlFor={id}>{caption}</label>{children}</> : <label className="block">{caption}{children}</label>}
      {error && <Problem>{error}</Problem>}
    </div>
  )
}

export function usePopup<T extends HTMLElement = HTMLButtonElement>(baseHeight: number, baseWidth = 0, onOpen?: () => void) {
  const anchor = useRef<T>(null!)
  const panel = useRef<HTMLDivElement>(null!)
  const [open, setOpen] = useState(false)
  const place = () => {
    const height = baseHeight * viewScale()
    const width = baseWidth * viewScale()
    const box = anchor.current.getBoundingClientRect()
    const below = window.innerHeight - box.bottom - 18
    const above = box.top - 18
    const wide = Math.min(Math.max(box.width, width), window.innerWidth - 24)
    const up = below < height && above >= height
    const top = below >= height ? box.bottom + 6 : Math.max(12, window.innerHeight - height - 12)
    Object.assign(panel.current.style, { width: `${wide}px`, left: `${Math.max(12, Math.min(box.left, window.innerWidth - wide - 12))}px`, top: up ? 'auto' : `${top}px`, bottom: up ? `${window.innerHeight - box.top + 6}px` : 'auto', maxHeight: `${Math.min(height, window.innerHeight - 24)}px` })
  }
  useEffect(() => {
    if (!open) return
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [open])
  const popup = {
    ref: panel,
    popover: 'auto' as const,
    onBeforeToggle: (e: ToggleEvent) => {
      if (e.newState !== 'open') return
      place()
      onOpen?.()
    },
    onToggle: (e: ToggleEvent) => setOpen(e.newState === 'open'),
  }
  return { anchor, panel, open, popup }
}

const Swatch = ({ color }: { color?: string }) => (color ? <span className="size-3.5 shrink-0 rounded-full border border-edge" style={{ background: color }} aria-hidden /> : null)

interface SelectProps<V> {
  label: string
  value: V | null | undefined
  options: Option<V>[]
  onChange: (value: V) => void
}

export function Select<V extends string | number>({ label, value, options, onChange }: SelectProps<V>) {
  const id = useId()
  const chosen = Math.max(0, options.findIndex(([x]) => x === value))
  const [active, setActive] = useState(chosen)
  const { anchor, panel, open, popup } = usePopup(Math.min(options.length * 48 + 15, 351), 0, () => setActive(chosen))
  const typed = useRef({ text: '', at: 0 })
  useEffect(() => { if (open) panel.current.querySelector('[data-active]')?.scrollIntoView({ block: 'nearest' }) }, [open, active])

  const pick = (index: number) => {
    onChange(options[index][0])
    panel.current.hidePopover()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const open = panel.current.matches(':popover-open')
    const last = options.length - 1
    const moves: Record<string, number> = { ArrowDown: Math.min(active + 1, last), ArrowUp: Math.max(active - 1, 0), Home: 0, End: last }
    if (e.key === 'Tab') return open && panel.current.hidePopover()
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      return open ? pick(active) : panel.current.showPopover()
    }
    if (e.key in moves) {
      e.preventDefault()
      return open ? setActive(moves[e.key]) : panel.current.showPopover()
    }
    if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return
    const fresh = e.timeStamp - typed.current.at > 700
    typed.current = { text: (fresh ? '' : typed.current.text) + e.key.toLowerCase(), at: e.timeStamp }
    const index = options.findIndex(([, text]) => text.toLowerCase().startsWith(typed.current.text))
    if (index >= 0) open ? setActive(index) : onChange(options[index][0])
  }

  return (
    <Field label={label} id={id}>
      <button ref={anchor} id={id} type="button" role="combobox" popoverTarget={`${id}-list`} aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`} aria-activedescendant={open ? `${id}-${active}` : undefined} onKeyDown={onKeyDown} onKeyUp={(e) => e.key === ' ' && e.preventDefault()} className={`field flex items-center justify-between gap-3 text-left ${open ? 'is-open' : ''}`}>
        <span className="flex min-w-0 flex-1 items-center gap-2.5"><Swatch color={options[chosen][2]} /><span className="truncate">{options[chosen][1]}</span></span>
        <ChevronDown size={20} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      <div {...popup} id={`${id}-list`} role="listbox" aria-label={label} className="popup p-1.5" onMouseDown={(e) => e.preventDefault()}>
        {options.map(([key, text, color], i) => (
          <div key={key} id={`${id}-${i}`} role="option" aria-selected={i === chosen} data-active={i === active ? '' : undefined} onMouseMove={() => setActive(i)} onClick={() => pick(i)} className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 leading-tight ${i === active ? 'bg-brand-soft' : ''} ${i === chosen ? 'font-bold' : ''}`}>
            <span className="flex min-w-0 items-center gap-2.5"><Swatch color={color} />{text}</span>
            {i === chosen && <Check size={20} strokeWidth={2.6} className="shrink-0 text-ok" aria-hidden />}
          </div>
        ))}
      </div>
    </Field>
  )
}

const local = (iso: string) => new Date(`${iso}T00:00`)
const WEEK = ['po', 'ut', 'st', 'št', 'pi', 'so', 'ne']
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2026, i, 1).toLocaleDateString('sk-SK', { month: 'long' }))
const clampDay = (year: number, month: number, date: number) => new Date(year, month, Math.min(date, new Date(year, month + 1, 0).getDate()))

function parseDate(text: string) {
  const [, d, m, y] = text.trim().match(/^(\d{1,2})[.\s/-]+(\d{1,2})[.\s/-]+(\d{4})$/) || []
  if (!d) return ''
  const date = new Date(+y, +m - 1, +d)
  return +y >= 1900 && date.getMonth() === +m - 1 && date.getDate() === +d ? isoDay(date) : ''
}

type CalendarView = 'days' | 'months' | 'years'

function Calendar({ value, today, onPick }: { value: string; today: string; onPick: (iso: string) => void }) {
  const [cursor, setCursor] = useState(() => local(value || today))
  const [view, setView] = useState<CalendarView>('days')
  const grid = useRef<HTMLDivElement>(null!)
  const follow = useRef(true)
  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const decade = year - (year % 12)
  useEffect(() => {
    if (follow.current) grid.current.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
    follow.current = false
  }, [cursor, view])

  const step = (n: number) => setCursor(view === 'days' ? clampDay(year, month + n, cursor.getDate()) : clampDay(year + n * (view === 'years' ? 12 : 1), month, cursor.getDate()))
  const go = (next: Date, nextView = view) => {
    follow.current = true
    setCursor(next)
    setView(nextView)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const across = view === 'days' ? 7 : 3
    const moves: Partial<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -across, ArrowDown: across }
    const n = moves[e.key]
    if (!n) return
    e.preventDefault()
    if (view === 'days') go(new Date(year, month, cursor.getDate() + n))
    else if (view === 'months') go(clampDay(year, month + n, cursor.getDate()))
    else go(clampDay(year + n, month, cursor.getDate()))
  }
  const cell = (on: boolean, mark?: boolean) => `grid min-h-11 place-items-center rounded-lg tabular-nums ${on ? 'bg-brand font-bold text-onbrand' : mark ? 'font-bold shadow-[inset_0_0_0_2px_var(--color-signal)] hover:bg-brand-soft' : 'hover:bg-brand-soft'}`
  const title = { days: `${MONTHS[month]} ${year}`, months: year, years: `${decade} – ${decade + 11}` }[view]
  const arrow = 'grid size-11 place-items-center rounded-lg hover:bg-brand-soft'
  const offset = (new Date(year, month, 1).getDay() + 6) % 7

  return (
    <div className="p-3">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label="Späť" onClick={() => step(-1)} className={arrow}><ChevronLeft size={22} /></button>
        <button type="button" aria-live="polite" disabled={view === 'years'} onClick={() => go(cursor, 'years')} className="flex min-h-11 items-center gap-1.5 rounded-lg px-3 font-bold enabled:hover:bg-brand-soft">{title}{view !== 'years' && <ChevronDown size={18} aria-label="vybrať rok" />}</button>
        <button type="button" aria-label="Ďalej" onClick={() => step(1)} className={arrow}><ChevronRight size={22} /></button>
      </div>
      <div ref={grid} onKeyDown={onKeyDown} className={`grid gap-0.5 ${view === 'days' ? 'grid-cols-7' : 'grid-cols-3'}`}>
        {view === 'days' && WEEK.map((x) => <span key={x} className="pb-1 text-center text-sm font-semibold text-muted">{x}</span>)}
        {view === 'days' && Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => {
          const iso = isoDay(new Date(year, month, i + 1))
          return <button key={iso} type="button" tabIndex={i + 1 === cursor.getDate() ? 0 : -1} aria-label={day(iso)} aria-pressed={iso === value} aria-current={iso === today ? 'date' : undefined} style={i ? undefined : { gridColumnStart: offset + 1 }} onClick={() => onPick(iso)} className={cell(iso === value, iso === today)}>{i + 1}</button>
        })}
        {view === 'months' && MONTHS.map((x, i) => <button key={x} type="button" tabIndex={i === month ? 0 : -1} onClick={() => go(clampDay(year, i, cursor.getDate()), 'days')} className={cell(i === month)}>{x}</button>)}
        {view === 'years' && Array.from({ length: 12 }, (_, i) => decade + i).map((x) => <button key={x} type="button" tabIndex={x === year ? 0 : -1} onClick={() => go(clampDay(x, month, cursor.getDate()), 'months')} className={cell(x === year)}>{x}</button>)}
      </div>
      <button type="button" onClick={() => onPick(today)} className="mt-2 min-h-11 w-full rounded-lg font-bold hover:bg-brand-soft">Dnes, {day(today)}</button>
    </div>
  )
}

interface DateFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  placeholder?: string
}

export function DateField({ label, value, onChange, required, placeholder = '9. 12. 2026' }: DateFieldProps) {
  const id = useId()
  const today = isoDay(now(useStore()))
  const input = useRef<HTMLInputElement>(null!)
  const { anchor, panel, open, popup } = usePopup<HTMLDivElement>(446, 344)
  const [text, setText] = useState(value ? day(value) : '')
  useEffect(() => { if (value && parseDate(text) !== value) setText(day(value)) }, [value])
  useEffect(() => input.current.setCustomValidity(text.trim() && !parseDate(text) ? 'Zadajte dátum v tvare 9. 12. 2026.' : ''), [text])
  const type = (e: ChangeEvent<HTMLInputElement>) => {
    setText(e.target.value)
    onChange(parseDate(e.target.value))
  }
  const pick = (iso: string) => {
    setText(day(iso))
    onChange(iso)
    panel.current.hidePopover()
  }
  return (
    <Field label={label} id={id} value={value}>
      <div ref={anchor} className="relative">
        <input ref={input} id={id} className="field pr-13" required={required} value={text} onChange={type} onBlur={() => parseDate(text) && setText(day(parseDate(text)))} placeholder={placeholder} autoComplete="off" />
        <button type="button" popoverTarget={`${id}-calendar`} aria-label={`Otvoriť kalendár: ${label}`} aria-expanded={open} className="absolute inset-y-0.5 right-0.5 grid w-12 place-items-center rounded-md hover:bg-brand-soft"><CalendarDays size={21} aria-hidden /></button>
      </div>
      <div {...popup} id={`${id}-calendar`} role="dialog" aria-label={`Kalendár: ${label}`} className="popup">{open && <Calendar value={value} today={today} onPick={pick} />}</div>
    </Field>
  )
}

export const AmountField = ({ label, value, onChange }: { label: string; value: string | number | null; onChange: (value: string) => void }) => (
  <Field label={label}><input className="field tabular-nums" inputMode="decimal" autoComplete="off" pattern="[\d\s]*([.,]\d{1,2})?" value={String(value ?? '').replace('.', ',')} onChange={(e) => onChange(e.target.value)} /></Field>
)

interface DigitsFieldProps extends Omit<InputProps, 'value' | 'onChange'> {
  label: string
  value: string
  onChange: (value: string) => void
  length: number
  problem: string
}

export const DigitsField = ({ label, value, onChange, length, problem, ...props }: DigitsFieldProps) => (
  <Field label={label}><input className="field tabular-nums" inputMode="numeric" autoComplete="off" pattern={`\\d{${length}}`} data-problem={problem} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, length))} {...props} /></Field>
)

export function parseAmount(value: string | number | null | undefined) {
  const text = String(value ?? '').replace(/\s/g, '').replace(',', '.')
  return text === '' ? null : Number(text)
}

export const Checkbox = ({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (on: boolean) => void }) => (
  <label className="flex min-h-12 cursor-pointer items-center gap-3 font-semibold">
    <span className="relative grid size-7 shrink-0">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer size-7 cursor-pointer appearance-none rounded-md border-[1.5px] border-edge bg-surface checked:border-brand checked:bg-brand" />
      <Check size={20} strokeWidth={3} className="pointer-events-none absolute inset-1 hidden text-onbrand peer-checked:block" aria-hidden />
    </span>
    {label}
  </label>
)
