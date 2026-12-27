import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { ArrowLeftRight, Bell, Check, Clock, TriangleAlert, X, type LucideIcon } from 'lucide-react'
import type { Note, Tone } from '../types'
import { actions, onToast, useStore } from '../lib/store'
import { dayTime } from '../lib/format'
import { enterDialog, leaveDialog, usePageFade } from '../lib/motion'
import NavLine from './NavLine'
import Stream from './Stream'
import { FirmMark } from './FirmMark'
import ViewMenu from './ViewMenu'

const VARIANTS = {
  primary: 'bg-signal text-onsignal hover:bg-signal-hover',
  late: 'bg-signal text-onsignal hover:bg-signal-hover',
  dark: 'bg-brand text-onbrand hover:bg-brand-dark',
  plain: 'border-[1.5px] border-edge bg-surface text-ink hover:border-ink',
  quiet: 'text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink',
}

export type Variant = keyof typeof VARIANTS

interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant
  big?: boolean
  icon?: LucideIcon
}

export function Button({ variant = 'primary', big, className = '', icon: Icon, children, ...props }: ButtonProps) {
  return (
    <button type="button" {...props} className={`inline-flex items-center justify-center gap-2.5 rounded-full font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${big ? 'min-h-15 px-8 text-lg' : 'min-h-12 px-6 text-base'} ${VARIANTS[variant]} ${className}`}>
      {Icon && <Icon size={big ? 23 : 20} className="shrink-0" aria-hidden />}
      {children}
    </button>
  )
}

const TONES: Record<Tone, [string, LucideIcon | null]> = {
  green: ['bg-ok-soft text-ok', Check],
  wait: ['bg-wait-soft text-wait', Clock],
  late: ['bg-late-soft text-late', TriangleAlert],
  grey: ['bg-brand-soft text-ink', null],
}
export function Badge({ tone = 'grey', children }: { tone?: Tone; children: ReactNode }) {
  const [style, Icon] = TONES[tone]
  const label = useRef<HTMLSpanElement>(null!)
  const content = [tone, children].flat().join()
  const before = useRef(content)
  useEffect(() => {
    if (before.current === content) return
    before.current = content
    label.current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' })
  }, [content])
  return <span className={`inline-flex shrink-0 rounded-full px-3 py-1 text-sm font-bold transition-colors duration-500 ${style}`}><span ref={label} className="inline-flex items-center gap-1.5 whitespace-nowrap">{Icon && <Icon size={15} strokeWidth={2.6} aria-hidden />}{children}</span></span>
}

export const Panel = ({ className = '', children }: { className?: string; children: ReactNode }) => <section className={`panel rounded-2xl bg-surface ${className}`}>{children}</section>

export const SheetTitle = ({ children }: { children: ReactNode }) => <h2 className="mb-3 mt-10 text-2xl font-bold tracking-tight">{children}</h2>

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="px-5 py-10 text-center">
    <p className="font-semibold">{title}</p>
    {children && <p className="mt-1 text-sm text-muted">{children}</p>}
  </div>
)

interface ModalProps {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
  origin?: string
}

export function Modal({ title, onClose, children, wide, origin }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null!)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const close = () => {
    if (timer.current) return
    leaveDialog(ref.current, origin)
    timer.current = setTimeout(onClose, 200)
  }
  useEffect(() => {
    const el = ref.current
    if (!el.open) el.showModal()
    enterDialog(el, origin)
    return () => {
      clearTimeout(timer.current)
      timer.current = undefined
      el.close()
    }
  }, [])
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); close() }} onClose={() => ref.current && !ref.current.open && onClose()} onMouseDown={(e) => e.target === ref.current && !ref.current.querySelector(':popover-open') && close()} aria-label={title} className={`modal max-h-[92dvh] w-[calc(100%-24px)] overflow-auto rounded-3xl bg-surface text-ink ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
      <div className="p-5 sm:p-6">
        <header className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-2xl font-bold leading-tight tracking-tight">{title}</h2>
          <button type="button" onClick={close} aria-label="Zavrieť" className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-lg hover:bg-paper"><X size={20} /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

interface ConfirmProps {
  title: string
  text: string
  action: string
  onYes: () => void
  onClose: () => void
}

export const Confirm = ({ title, text, action, onYes, onClose }: ConfirmProps) => (
  <Modal title={title} onClose={onClose}>
    <p className="text-lg">{text}</p>
    <div className="mt-6 flex flex-wrap gap-2">
      <Button variant="dark" onClick={onYes}>{action}</Button>
      <Button variant="plain" onClick={onClose}>Zrušiť</Button>
    </div>
  </Modal>
)

export function Toasts() {
  const [items, setItems] = useState<{ id: number; text: string; leaving?: boolean }[]>([])
  const box = useRef<HTMLDivElement>(null!)
  useEffect(() => {
    const el = box.current
    if (!el.matches(':popover-open')) el.showPopover()
    return onToast((text) => {
      const id = Math.random()
      if (document.querySelector('dialog[open]')) {
        el.hidePopover()
        el.showPopover()
      }
      setItems((x) => [...x.slice(-1), { id, text }])
      setTimeout(() => setItems((x) => x.map((i) => (i.id === id ? { ...i, leaving: true } : i))), 3800)
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4050)
    })
  }, [])
  return (
    <div ref={box} popover="manual" role="status" className="toasts">
      {items.map((x) => <p key={x.id} className={`toast relative max-w-md overflow-hidden rounded-lg bg-white px-5 py-3 font-bold text-night shadow-[0_6px_24px_rgb(0_0_0/0.35)] ${x.leaving ? 'leaving' : ''}`}>{x.text}<span className="toast-time absolute inset-x-0 bottom-0 h-1 bg-signal" aria-hidden /></p>)}
    </div>
  )
}

function Notes({ to }: { to: string }) {
  const [open, setOpen] = useState(false)
  const state = useStore()
  const notes = state.notes.filter((x) => x.to === to)
  const firmOf = (x: Note) => (to === 'admin' ? state.firms.find((f) => x.text.startsWith(f.name))?.id : undefined)
  const unread = notes.filter((x) => !x.read).length
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Oznámenia, neprečítané: ${unread}`} className="relative grid size-[44px] place-items-center rounded-lg text-white hover:bg-coal-2">
        <Bell size={19} />
        {unread > 0 && <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-signal px-1 text-xs font-bold text-onsignal">{unread}</span>}
      </button>
      {open && (
        <Modal title="Oznámenia" onClose={() => { setOpen(false); actions.readNotes(to) }}>
          {notes.length === 0 && <Empty title="Zatiaľ žiadne oznámenia" />}
          <ul className="divide-y divide-line">
            {notes.map((x) => (
              <li key={x.id} className="py-3">
                <p className={x.read ? '' : 'font-semibold'}><FirmMark id={firmOf(x)} />{x.text}</p>
                <p className="text-sm text-muted">{dayTime(x.at)}</p>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </>
  )
}

const Count = ({ n = 0 }: { n?: number }) => (n > 0 ? <span className="grid h-5.5 min-w-5.5 place-items-center rounded-full bg-signal px-1 text-[0.8125rem] font-bold text-onsignal">{n}</span> : null)

export interface NavItem {
  to: string
  label: string
  short?: string
  icon: LucideIcon
  count?: number
}

interface ShellProps {
  base: string
  items: NavItem[]
  who?: string
  menu?: ReactNode
  banner?: ReactNode
  notesTo: string | null
  search?: ReactNode
  tools?: ReactNode
  children: ReactNode
}

export function Shell({ base, items, who, menu, banner, notesTo, search, tools, children }: ShellProps) {
  const page = usePageFade()
  return (
    <div className="flex min-h-dvh flex-col">
      {banner}
      <header className="glow text-white">
        <div className="relative z-10 mx-auto flex h-19 max-w-[76rem] items-center gap-3 px-4 xwide:px-0">
          <Link to="/" aria-label="9601, späť na výber rozhrania" className="mr-1 text-[26px] wide:mr-4 font-extrabold tracking-tight">9601</Link>
          <nav className="relative hidden h-full items-stretch gap-1 wide:flex" aria-label="Hlavné menu">
            {items.map(({ to, label, count }) => (
              <NavLink key={to} to={`${base}${to}`} end={!to} className={({ isActive }) => `flex items-center gap-2 px-4 font-semibold transition-colors ${isActive ? 'text-white' : 'text-fog hover:text-white'}`}>{label}<Count n={count} /></NavLink>
            ))}
            <NavLine className="bottom-0" />
          </nav>
          <div className="ml-auto flex items-center wide:gap-1">
            {menu || <span className="mr-2 hidden max-w-56 truncate text-fog xwide:block">{who}</span>}
            {search}
            {notesTo && <Notes to={notesTo} />}
            <ViewMenu />
            {tools}
            <Link to="/" aria-label="Prepnúť medzi klientom a adminom" data-tip="Klient / Admin" className="tip grid size-[44px] place-items-center rounded-lg hover:bg-coal-2"><ArrowLeftRight size={20} /></Link>
          </div>
        </div>
      </header>
      <main ref={page} className="sheet pb-28 wide:pb-14">{children}</main>
      <footer className="mt-auto hidden bg-paper wide:block"><div className="mx-auto flex max-w-[76rem] justify-between border-t border-line py-5 text-sm text-muted"><span>Ukážka s vymyslenými údajmi</span><Link to="/pravne" className="hover:text-ink">Prevádzkovateľ a právne dokumenty</Link><a href="https://www.angelodev.eu/" className="hover:text-ink">By: Ondřej Michl</a></div></footer>
      <nav className="fixed inset-x-0 bottom-0 z-20 grid auto-cols-fr grid-flow-col border-t border-coal-line bg-coal pb-[env(safe-area-inset-bottom)] wide:hidden" aria-label="Hlavné menu">
        {items.map(({ to, label, short, icon: Icon, count = 0 }) => (
          <NavLink key={to} to={`${base}${to}`} end={!to} className={({ isActive }) => `relative flex min-h-17 flex-col items-center justify-center gap-1 text-[0.8125rem] font-semibold ${isActive ? 'text-white' : 'text-fog'}`}>
            <Icon size={22} aria-hidden />{short || label}
            {count > 0 && <span className="absolute left-1/2 top-1.5 ml-1.5"><Count n={count} /></span>}
          </NavLink>
        ))}
        <NavLine className="top-0" />
      </nav>
    </div>
  )
}

interface PageHeadProps {
  title: string
  firmId?: string
  text?: string
  back?: ReactNode
  children?: ReactNode
  hero?: ReactNode
  center?: boolean
}

export const PageHead = ({ title, firmId, text, back, children, hero, center }: PageHeadProps) => (
  <div className={`masthead glow text-white ${hero ? 'lift' : 'mb-6'}`}>
    <Stream />
    <div className={`relative mx-auto max-w-[76rem] px-4 pt-6 xwide:px-0 ${hero ? 'pb-28' : 'pb-8'}`}>
      {back}
      <div className={`flex flex-wrap items-end gap-4 ${center ? 'justify-center text-center' : 'justify-between'}`}>
        <div className="min-w-0">
          <h1 className="text-[2rem] font-semibold leading-tight tracking-tight sm:text-[2.75rem]">{firmId && <FirmMark big id={firmId} />}{String(title).replace('s. r. o.', 's.\u00a0r.\u00a0o.')}</h1>
          {text && <p className="mt-1 text-fog">{text}</p>}
        </div>
        {children && <div className="flex flex-wrap gap-2">{children}</div>}
      </div>
      {hero}
    </div>
  </div>
)
