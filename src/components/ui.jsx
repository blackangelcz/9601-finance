import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { ArrowLeftRight, Bell, X } from 'lucide-react'
import { actions, onToast, useStore } from '../lib/store'
import { dayTime } from '../lib/format'

const VARIANTS = {
  primary: 'bg-brand text-white hover:bg-brand-dark',
  plain: 'bg-white border border-line hover:border-brand',
  quiet: 'text-brand hover:bg-brand-soft',
  late: 'bg-late text-white hover:brightness-90',
}

export function Button({ variant = 'primary', className = '', icon: Icon, children, ...props }) {
  return (
    <button type="button" {...props} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`}>
      {Icon && <Icon size={18} className="shrink-0" aria-hidden />}
      {children}
    </button>
  )
}

const TONES = {
  green: 'bg-brand-soft text-brand-dark',
  late: 'bg-late-soft text-late',
  grey: 'bg-paper text-muted',
}
export const Badge = ({ tone = 'grey', children }) => <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[13px] font-semibold ${TONES[tone]}`}>{children}</span>

export const Panel = ({ className = '', children }) => <section className={`rounded-2xl border border-line bg-white ${className}`}>{children}</section>

export const Empty = ({ title, children }) => (
  <div className="px-5 py-10 text-center">
    <p className="font-semibold">{title}</p>
    {children && <p className="mt-1 text-sm text-muted">{children}</p>}
  </div>
)

export const Field = ({ label, children }) => (
  <label className="block">
    <span className="mb-1 block text-sm font-semibold">{label}</span>
    {children}
  </label>
)

export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el.open) el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => e.target === ref.current && onClose()} aria-label={title} className={`max-h-[92dvh] w-[calc(100%-24px)] overflow-auto rounded-2xl bg-white text-ink ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
      <div className="p-5 sm:p-6">
        <header className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-xl font-semibold leading-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Zavrieť" className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-lg hover:bg-paper"><X size={20} /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function Toasts() {
  const [items, setItems] = useState([])
  useEffect(() => onToast((text) => {
    const id = Math.random()
    setItems((x) => [...x.slice(-1), { id, text }])
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3800)
  }), [])
  return (
    <div role="status" className="pointer-events-none fixed inset-x-3 bottom-24 z-50 flex flex-col items-center gap-2 lg:bottom-6">
      {items.map((x) => <p key={x.id} className="rise max-w-md rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white">{x.text}</p>)}
    </div>
  )
}

function Notes({ to }) {
  const [open, setOpen] = useState(false)
  const notes = useStore().notes.filter((x) => x.to === to)
  const unread = notes.filter((x) => !x.read).length
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Oznámenia, neprečítané: ${unread}`} className="relative grid size-11 place-items-center rounded-[10px] border border-line bg-white hover:border-brand">
        <Bell size={19} />
        {unread > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-late px-1 text-xs font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <Modal title="Oznámenia" onClose={() => { setOpen(false); actions.readNotes(to) }}>
          {notes.length === 0 && <Empty title="Zatiaľ žiadne oznámenia" />}
          <ul className="divide-y divide-line">
            {notes.map((x) => (
              <li key={x.id} className="py-3">
                <p className={x.read ? '' : 'font-semibold'}>{x.text}</p>
                <p className="text-sm text-muted">{dayTime(x.at)}</p>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </>
  )
}

const Count = ({ n }) => (n > 0 ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-late px-1 text-xs font-bold text-white">{n}</span> : null)

export function Shell({ base, items, who, notesTo, strip, children }) {
  const mobile = strip
    ? 'sticky top-0 z-20 flex gap-1 overflow-x-auto border-b border-line bg-white px-3 py-2'
    : 'fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]'
  const mobileItem = strip ? 'flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3' : 'relative flex min-h-16 flex-col items-center justify-center gap-1'
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-white p-4 lg:flex">
        <p className="px-3 pt-2 text-2xl font-bold tracking-tight">9601</p>
        <p className="mb-6 truncate px-3 text-sm text-muted">{who}</p>
        <nav className="grid gap-1" aria-label="Hlavné menu">
          {items.map(({ to, label, icon: Icon, count }) => (
            <NavLink key={to} to={`${base}${to}`} end={!to} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-sm font-semibold ${isActive ? 'bg-brand-soft text-brand-dark' : 'text-muted hover:bg-paper hover:text-ink'}`}>
              <Icon size={19} aria-hidden /><span className="flex-1">{label}</span><Count n={count} />
            </NavLink>
          ))}
        </nav>
        <Link to="/" className="mt-auto flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-sm font-semibold text-muted hover:bg-paper"><ArrowLeftRight size={18} />Klient / Admin</Link>
        <a href="https://www.angelodev.eu/" className="px-3 pt-2 text-[13px] text-muted hover:text-ink">By: Ondřej Michl</a>
      </aside>
      <div className="min-w-0">
        <header className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="text-xl font-bold lg:hidden" aria-label="9601, späť na výber rozhrania">9601</Link>
            <Badge>Ukážka, vymyslené údaje</Badge>
          </div>
          <Notes to={notesTo} />
        </header>
        <nav className={`${mobile} ${strip ? 'mt-3' : ''} lg:hidden`} aria-label="Hlavné menu">
          {items.map(({ to, label, icon: Icon, count }) => (
            <NavLink key={to} to={`${base}${to}`} end={!to} className={({ isActive }) => `${mobileItem} text-[13px] font-semibold ${isActive ? `text-brand ${strip ? 'bg-brand-soft' : ''}` : 'text-muted'}`}>
              <Icon size={strip ? 17 : 21} aria-hidden />{label}
              {count > 0 && <span className={strip ? '' : 'absolute right-1/4 top-1.5'}><Count n={count} /></span>}
            </NavLink>
          ))}
        </nav>
        <main className={`mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8 ${strip ? 'pb-12' : 'pb-28 lg:pb-12'}`}>{children}</main>
      </div>
    </div>
  )
}

export const PageHead = ({ title, text, children }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 className="text-[28px] font-bold leading-tight tracking-tight sm:text-[34px]">{title}</h1>
      {text && <p className="mt-1 text-muted">{text}</p>}
    </div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </div>
)
