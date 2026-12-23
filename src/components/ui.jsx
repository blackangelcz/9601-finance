import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { ArrowLeftRight, Bell, Check, Clock, TriangleAlert, X } from 'lucide-react'
import { actions, onToast, useStore } from '../lib/store'
import { dayTime } from '../lib/format'

const VARIANTS = {
  primary: 'bg-signal text-ink hover:bg-signal-hover',
  late: 'bg-signal text-ink hover:bg-signal-hover',
  dark: 'bg-coal text-white hover:bg-coal-2',
  plain: 'border-[1.5px] border-[#aab5bc] bg-white text-ink hover:border-ink',
  quiet: 'text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink',
}

export function Button({ variant = 'primary', big, className = '', icon: Icon, children, ...props }) {
  return (
    <button type="button" {...props} className={`inline-flex items-center justify-center gap-2.5 rounded-lg font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${big ? 'min-h-15 px-7 text-lg' : 'min-h-12 px-5 text-base'} ${VARIANTS[variant]} ${className}`}>
      {Icon && <Icon size={big ? 23 : 20} className="shrink-0" aria-hidden />}
      {children}
    </button>
  )
}

const TONES = {
  green: ['bg-ok-soft text-ok', Check],
  wait: ['bg-wait-soft text-wait', Clock],
  late: ['bg-late-soft text-late', TriangleAlert],
  grey: ['bg-brand-soft text-ink', null],
}
export function Badge({ tone = 'grey', children }) {
  const [style, Icon] = TONES[tone]
  return <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-2 py-1 text-sm font-bold ${style}`}>{Icon && <Icon size={15} strokeWidth={2.6} aria-hidden />}{children}</span>
}

export const Panel = ({ className = '', children }) => <section className={`rounded-xl bg-white shadow-[0_1px_2px_rgb(20_25_30/0.12)] ${className}`}>{children}</section>

export const SheetTitle = ({ children }) => <h2 className="mb-3 mt-10 text-2xl font-bold tracking-tight">{children}</h2>

export const Empty = ({ title, children }) => (
  <div className="px-5 py-10 text-center">
    <p className="font-semibold">{title}</p>
    {children && <p className="mt-1 text-sm text-muted">{children}</p>}
  </div>
)

export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el.open) el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => e.target === ref.current && !ref.current.querySelector(':popover-open') && onClose()} aria-label={title} className={`max-h-[92dvh] w-[calc(100%-24px)] overflow-auto rounded-xl bg-white text-ink ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
      <div className="p-5 sm:p-6">
        <header className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-2xl font-bold leading-tight tracking-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Zavrieť" className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-lg hover:bg-paper"><X size={20} /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export const Confirm = ({ title, text, action, onYes, onClose }) => (
  <Modal title={title} onClose={onClose}>
    <p className="text-lg">{text}</p>
    <div className="mt-6 flex flex-wrap gap-2">
      <Button variant="dark" onClick={onYes}>{action}</Button>
      <Button variant="plain" onClick={onClose}>Zrušiť</Button>
    </div>
  </Modal>
)

export function Toasts() {
  const [items, setItems] = useState([])
  useEffect(() => onToast((text) => {
    const id = Math.random()
    setItems((x) => [...x.slice(-1), { id, text }])
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3800)
  }), [])
  return (
    <div role="status" className="pointer-events-none fixed inset-x-3 top-3 z-50 flex flex-col items-center gap-2">
      {items.map((x) => <p key={x.id} className="rise max-w-md rounded-lg bg-white px-5 py-3 font-bold text-ink shadow-[0_6px_24px_rgb(0_0_0/0.35)]">{x.text}</p>)}
    </div>
  )
}

function Notes({ to }) {
  const [open, setOpen] = useState(false)
  const notes = useStore().notes.filter((x) => x.to === to)
  const unread = notes.filter((x) => !x.read).length
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Oznámenia, neprečítané: ${unread}`} className="relative grid size-11 place-items-center rounded-lg text-white hover:bg-coal-2">
        <Bell size={19} />
        {unread > 0 && <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-signal px-1 text-xs font-bold text-ink">{unread}</span>}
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

const Count = ({ n }) => (n > 0 ? <span className="grid h-5.5 min-w-5.5 place-items-center rounded-full bg-signal px-1 text-[13px] font-bold text-ink">{n}</span> : null)

export function Shell({ base, items, who, notesTo, tools, children }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-coal text-white">
        <div className="mx-auto flex h-19 max-w-[76rem] items-center gap-3 px-4 xl:px-0">
          <Link to="/" aria-label="9601, späť na výber rozhrania" className="mr-4 text-[26px] font-extrabold tracking-tight">9601</Link>
          <nav className="hidden h-full items-stretch gap-1 lg:flex" aria-label="Hlavné menu">
            {items.map(({ to, label, count }) => (
              <NavLink key={to} to={`${base}${to}`} end={!to} className={({ isActive }) => `flex items-center gap-2 border-b-4 border-t-4 border-t-transparent px-4 font-semibold ${isActive ? 'border-b-signal text-white' : 'border-b-transparent text-fog hover:text-white'}`}>{label}<Count n={count} /></NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <span className="mr-2 hidden max-w-56 truncate text-fog xl:block">{who}</span>
            <Notes to={notesTo} />
            {tools}
            <Link to="/" aria-label="Prepnúť medzi klientom a adminom" data-tip="Klient / Admin" className="tip grid size-11 place-items-center rounded-lg hover:bg-coal-2"><ArrowLeftRight size={20} /></Link>
          </div>
        </div>
      </header>
      <main className="sheet pb-28 lg:pb-14">{children}</main>
      <footer className="mt-auto hidden bg-paper lg:block"><div className="mx-auto flex max-w-[76rem] justify-between border-t border-line py-5 text-sm text-muted"><span>Ukážka s vymyslenými údajmi</span><a href="https://www.angelodev.eu/" className="hover:text-ink">By: Ondřej Michl</a></div></footer>
      <nav className="fixed inset-x-0 bottom-0 z-20 grid auto-cols-fr grid-flow-col border-t border-coal-line bg-coal pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Hlavné menu">
        {items.map(({ to, label, short, icon: Icon, count }) => (
          <NavLink key={to} to={`${base}${to}`} end={!to} className={({ isActive }) => `relative flex min-h-17 flex-col items-center justify-center gap-1 text-[13px] font-semibold ${isActive ? 'text-white shadow-[inset_0_3px_0_var(--color-signal)]' : 'text-fog'}`}>
            <Icon size={22} aria-hidden />{short || label}
            {count > 0 && <span className="absolute left-1/2 top-1.5 ml-1.5"><Count n={count} /></span>}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

export const PageHead = ({ title, text, back, children, hero }) => (
  <div className={`masthead bg-coal text-white ${hero ? 'lift' : 'mb-6'}`}>
    <div className={`mx-auto max-w-[76rem] px-4 pt-6 xl:px-0 ${hero ? 'pb-28' : 'pb-8'}`}>
      {back}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[32px] font-bold leading-tight tracking-tight sm:text-[42px]">{String(title).replace('s. r. o.', 's.\u00a0r.\u00a0o.')}</h1>
          {text && <p className="mt-1 text-fog">{text}</p>}
        </div>
        {children && <div className="flex flex-wrap gap-2">{children}</div>}
      </div>
      {hero}
    </div>
  </div>
)
