import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CreditCard, Download, FileStack, House, LogOut, MessageSquare, Pencil, Plus, Send, Smartphone, UserRound, Users, type LucideIcon } from 'lucide-react'
import type { Category, Channel, Doc, Firm, FirmData, FirmType, Option, Row, Tone } from '../types'
import { type FirmStatus, actions, firmStatus, flowOf, now, ownFirms, toast, unpaidLate, useStore } from '../lib/store'
import { CATEGORIES, day, docCount, entries, maskCard, money, monthName, plural } from '../lib/format'
import { downloadZip } from '../lib/files'
import { Badge, Button, Empty, Modal, PageHead, Panel, SheetTitle, Shell, type Variant } from '../components/ui'
import { Checkbox, DigitsField, Field, Form, Select, type InputProps } from '../components/fields'
import { CardField, FirmForm, FirmMenu, TypeChoice } from '../components/firm'
import Idle from '../components/Idle'
import { setHelper, useHelper } from '../lib/helper'
import { CAT_ICONS, DocList, DocModal, UploadModal } from '../components/docs'
import Colors from '../components/Colors'
import AccessLog from '../components/AccessLog'
import OwnData from '../components/OwnData'
import { BOOKS, booksOf, staffOf } from '../lib/programs'
import Staff from './Staff'
import { MoneyHero } from '../components/charts'
import { useTheme } from '../lib/theme'
import Chat from '../components/Chat'
import Flip from '../components/Flip'
import Month from '../components/Month'
import Welcome from './Welcome'

type SentStatus = Extract<FirmStatus, { sub: object }>

function Ticket({ status, onClose }: { status: SentStatus; onClose?: () => void }) {
  const { sub, ahead, serving } = status
  const working = status.key === 'working'
  return (
    <div className="ticket print flex h-full flex-col rounded-xl bg-signal text-onsignal">
      <div className="px-8 pb-5 pt-6">
        <p className="text-lg font-bold">{working ? 'Práve ste na rade' : 'Prosím počkajte, ste v poradí'}</p>
        <div className="mt-3 flex items-end justify-between gap-4">
          <p><span className="block font-semibold">Vaše číslo</span><span className="text-[5.5rem] font-extrabold leading-none tracking-tight tabular-nums" aria-label={`Vaše číslo je ${sub.ticket}`}>{sub.ticket}</span></p>
          <p className="text-center" aria-live="polite"><span className="mb-1.5 block font-semibold">Na rade</span><Flip value={serving} className="h-20 w-18 text-5xl font-extrabold tabular-nums" /></p>
        </div>
      </div>
      <div className="mx-8 mt-auto border-t-2 border-dashed border-ink/40 py-5 font-semibold">{working ? 'Účtovníčka spracúva vaše doklady.' : ahead ? `Pred vami: ${plural(ahead, 'klient', 'klienti', 'klientov')}` : 'Pred vami už nikto nie je.'}
        {onClose && <button type="button" onClick={onClose} className="mt-4 min-h-13 w-full rounded-lg bg-coal font-bold text-white hover:bg-coal-2">Rozumiem</button>}
      </div>
    </div>
  )
}

const MESSAGES: Partial<Record<FirmStatus['key'], [title: string, text: string]>> = {
  open: ['Termín ešte beží', 'Keď doklady odošlete načas, na nič nečakáte.'],
  missing: ['Termín už uplynul', 'Doklady odoslať môžete, dostanete však poradové číslo.'],
  sent: ['Odoslané načas', 'Účtovníčka má vaše doklady, netreba nič ďalšie.'],
  working: ['Doklady sa spracúvajú', 'Účtovníčka na nich práve pracuje.'],
  done: ['Tento mesiac je hotový', 'Všetky odoslané doklady sú zaúčtované.'],
}
const TERM_TONES: Partial<Record<FirmStatus['key'], Tone>> = { missing: 'late', open: 'wait', working: 'wait' }
const STEP_OF: Partial<Record<FirmStatus['key'], number>> = { queue: 1, sent: 1, working: 2, done: 3 }
const WALLETS: [label: string, icon: LucideIcon, variant: Variant][] = [['Apple Pay', Smartphone, 'dark'], ['Platobná karta', CreditCard, 'plain']]
const STEPS = ['Nahrané', 'Odoslané', 'Spracúva sa', 'Zaúčtované']

function Steps({ current }: { current: number }) {
  const before = useRef(current)
  const from = before.current
  useEffect(() => { before.current = current }, [current])
  return (
    <ol className="grid grid-cols-4 gap-2">
      {STEPS.map((label, i) => (
        <li key={label} aria-current={i === current ? 'step' : undefined} className={`text-[min(0.8125rem,3.2vw)] transition-colors duration-500 sm:text-base ${i <= current ? 'font-bold' : 'text-muted'}`}>
          <span className="mb-2 block h-1.5 bg-line" aria-hidden><span className="block h-full origin-left bg-brand transition-transform duration-500 ease-out" style={{ transform: `scaleX(${i <= current ? 1 : 0})`, transitionDelay: `${Math.max(0, i - from - 1) * 350}ms` }} /></span>
          {label}
        </li>
      ))}
    </ol>
  )
}

function Home({ firm }: { firm: Firm }) {
  const helping = useHelper()
  const state = useStore()
  const navigate = useNavigate()
  const [upload, setUpload] = useState(false)
  const [sent, setSent] = useState(false)
  const [pay, setPay] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const docs = state.docs.filter((x) => x.firmId === firm.id)
  const drafts = docs.filter((x) => x.status === 'draft' && !x.removal)
  const status = firmStatus(state, firm.id)
  const unpaid = unpaidLate(state, firm.id)
  const ticket = status.sub && status.sub.late && status.key !== 'done' ? status : null
  const { deadlineDay, lateFee } = state.settings
  const left = deadlineDay - now(state).getDate()
  const step = drafts.length || !status.sub ? 0 : STEP_OF[status.key] ?? 0
  const submit = () => {
    const sub = actions.submit(firm.id)
    if (sub?.late) setSent(true)
    else toast('Doklady sú odoslané načas')
  }
  const [title, text] = MESSAGES[status.key] || []

  return (
    <>
      <PageHead title={firm.name} text={monthName(now(state))} hero={<MoneyHero flow={flowOf(state, firm)} />}>
        <Button icon={Plus} onClick={() => setUpload(true)}>Nahrať doklad</Button>
      </PageHead>
      <div className="grid gap-4 wide:grid-cols-[1.7fr_1fr]">
        <Panel className="flex flex-col gap-7 p-5 sm:p-7">
          <Steps current={step} />
          <div className="mt-auto flex flex-wrap items-end justify-between gap-5">
            <div>
              <h2 className="text-[1.75rem] font-bold leading-tight tracking-tight">{drafts.length ? `${docCount(drafts.length)} na odoslanie` : docs.length ? 'Všetko je odoslané' : 'Zatiaľ ste nič nenahrali'}</h2>
              <p className="mt-1 text-muted">{drafts.length ? 'Skontrolujte ich nižšie a pošlite účtovníčke.' : docs.length ? 'Keď pribudne ďalší doklad, nahrajte ho sem.' : 'Začnite prvou faktúrou alebo bločkom.'}</p>
            </div>
            {drafts.length > 0 && <Button big icon={Send} onClick={submit}>Odoslať účtovníčke</Button>}
          </div>
        </Panel>
        {ticket ? <Ticket key={ticket.sub.id} status={ticket} /> : (
          <Panel className="p-5 sm:p-7">
            <Badge tone={TERM_TONES[status.key] || 'green'}>Termín do {deadlineDay}. dňa</Badge>
            <h2 className="mt-4 text-[1.75rem] font-bold leading-tight tracking-tight">{title}</h2>
            <p className="mt-2 text-muted">{text}</p>
            {status.key === 'open' && <p className="mt-4 text-xl font-bold">{left === 0 ? 'Dnes je posledný deň' : `Zostáva: ${plural(left, 'deň', 'dni', 'dní')}`}</p>}
          </Panel>
        )}
      </div>
      {unpaid.length > 0 && lateFee > 0 && (
        <Panel className="mt-4 flex flex-wrap items-center justify-between gap-4 p-5 sm:px-7">
          <div><h2 className="text-lg font-bold">Poplatok za neskoré doklady: {money(unpaid.length * lateFee)}</h2><p className="text-muted">{docCount(unpaid.length)} po {money(lateFee)}</p></div>
          {!helping && <Button variant="dark" icon={CreditCard} onClick={() => setPay(true)}>Zaplatiť</Button>}
        </Panel>
      )}
      <div className="grid gap-x-4 wide:grid-cols-[1.7fr_1fr]">
        <div className="min-w-0">
          <SheetTitle>Posledné pohyby</SheetTitle>
          <Panel className="overflow-hidden"><DocList docs={[...docs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)} onOpen={setOpen} /></Panel>
          <SheetTitle>Podľa druhu</SheetTitle>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{entries(CATEGORIES).map(([id, label]) => {
            const Icon = CAT_ICONS[id]
            return <li key={id}><button type="button" onClick={() => navigate(`/klient/doklady?typ=${id}`)} className="w-full rounded-xl bg-surface p-4 text-left shadow-[0_1px_2px_rgb(6_31_24/0.12)] hover:shadow-[inset_0_0_0_2px_var(--color-edge)]"><span className="flex items-center justify-between"><Icon size={25} aria-hidden /><span className="text-3xl font-bold tabular-nums">{docs.filter((x) => x.cat === id).length}</span></span><b className="mt-3 block text-lg">{label}</b></button></li>
          })}</ul>
        </div>
        <div className="min-w-0"><SheetTitle>Kalendár</SheetTitle><Month docs={docs} onOpen={setOpen} /></div>
      </div>
      {upload && <UploadModal firmId={firm.id} onClose={() => setUpload(false)} />}
      {open && <DocModal id={open} role="client" onClose={() => setOpen(null)} />}
      {sent && ticket && <Modal title="Doklady sú odoslané" onClose={() => setSent(false)}><Ticket status={ticket} onClose={() => setSent(false)} /></Modal>}
      {pay && (
        <Modal title="Zaplatiť poplatok" onClose={() => setPay(false)}>
          <p className="text-5xl font-bold tracking-tight">{money(unpaid.length * lateFee)}</p>
          <p className="mb-5 mt-2 text-muted">Toto je ukážka. Nič sa nezaplatí a žiadne údaje karty nepotrebujeme.</p>
          <div className="grid gap-2">
            {WALLETS.map(([label, icon, variant]) => <Button key={label} big className="w-full" variant={variant} icon={icon} onClick={() => { actions.payFees(firm.id); setPay(false); toast('Ukážka: platba by prebehla teraz') }}>{label}</Button>)}
          </div>
        </Modal>
      )}
    </>
  )
}

type Part = 'nahrane' | 'zauctovane'
type CatFilter = Category | 'all'

const PARTS: [id: Part, label: string, note: string, empty: string][] = [
  ['nahrane', 'Nahrané súbory', 'Čakajú na zaúčtovanie.', 'Všetko nahrané je už zaúčtované'],
  ['zauctovane', 'Zaúčtované súbory', 'Hotové doklady a súbory od účtovníčky.', 'Zatiaľ tu nie je nič zaúčtované'],
]

function Docs({ firm }: { firm: Firm }) {
  const state = useStore()
  const [params, setParams] = useSearchParams()
  const asked = params.get('typ') as Category
  const cat: CatFilter = CATEGORIES[asked] ? asked : 'all'
  const [upload, setUpload] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const all = state.docs.filter((x) => x.firmId === firm.id && (cat === 'all' || x.cat === cat))
  const parts: Record<Part, Doc[]> = { nahrane: all.filter((x) => x.status !== 'posted'), zauctovane: all.filter((x) => x.status === 'posted') }
  const chosen = params.get('stav') as Part
  const part: Part = parts[chosen] ? chosen : parts.nahrane.length || !parts.zauctovane.length ? 'nahrane' : 'zauctovane'
  const docs = parts[part]
  const months = [...new Set(docs.map((x) => x.date.slice(0, 7)))].sort().reverse()
  const put = (patch: Record<string, string | null>) => setParams((x) => {
    Object.entries(patch).forEach(([key, value]) => (value ? x.set(key, value) : x.delete(key)))
    return x
  })
  const [, title, text, empty] = PARTS.find((x) => x[0] === part)!
  return (
    <>
      <PageHead title="Doklady" text={firm.name}>
        <Button variant="plain" icon={Download} disabled={!docs.length} onClick={() => downloadZip(docs, state.firms, `${firm.name}-${title}`)}>Stiahnuť zobrazené</Button>
        <Button icon={Plus} onClick={() => setUpload(true)}>Nahrať doklad</Button>
      </PageHead>
      <div className="mb-4 grid grid-cols-2 gap-3">{PARTS.map(([id, label, note]) => (
        <button key={id} type="button" aria-pressed={part === id} onClick={() => put({ stav: id })} className={`min-w-0 rounded-xl p-4 text-left sm:px-6 ${part === id ? 'bg-brand text-onbrand' : 'bg-surface hover:shadow-[inset_0_0_0_2px_var(--color-edge)]'}`}>
          <span className="flex flex-wrap items-baseline justify-between gap-x-3"><b className="text-lg leading-tight sm:text-xl">{label}</b><b className="text-2xl tabular-nums sm:text-3xl">{parts[id].length}</b></span>
          <span className="mt-1 hidden opacity-80 sm:block">{note}</span>
        </button>
      ))}</div>
      <Tabs value={cat} onChange={(id) => put({ typ: id === 'all' ? null : id, stav: params.get('stav') })} />
      {!docs.length && <Panel><Empty title={cat === 'all' ? empty : `${CATEGORIES[cat]}: zatiaľ nič`}>{part === 'nahrane' ? 'Nový doklad pridáte tlačidlom hore.' : text}</Empty></Panel>}
      {months.map((x) => (
        <section key={x} className="mb-6">
          <h2 className="mb-2 flex items-baseline justify-between gap-3 px-1 text-xl font-bold tracking-tight">{monthName(new Date(`${x}-01T00:00`))}<span className="text-base font-semibold text-muted">{docCount(docs.filter((d) => d.date.startsWith(x)).length)}</span></h2>
          <Panel className="overflow-hidden"><DocList docs={docs.filter((d) => d.date.startsWith(x))} onOpen={setOpen} /></Panel>
        </section>
      ))}
      {upload && <UploadModal firmId={firm.id} cat={cat === 'all' ? 'invoices' : cat} onClose={() => setUpload(false)} />}
      {open && <DocModal id={open} role="client" onClose={() => setOpen(null)} />}
    </>
  )
}

export function Tabs({ value, onChange }: { value: CatFilter; onChange: (value: CatFilter) => void }) {
  const tabs: [CatFilter, string][] = [['all', 'Všetko'], ...entries(CATEGORIES)]
  return (
    <div className="mb-4 flex gap-2 overflow-x-auto p-1">
      {tabs.map(([id, label]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={`min-h-12 shrink-0 rounded-lg px-5 font-bold ${value === id ? 'bg-brand text-onbrand' : 'bg-surface hover:bg-brand-soft'}`}>{label}</button>)}
    </div>
  )
}

function CardModal({ firm, onClose }: { firm: Firm; onClose: () => void }) {
  const [card, setCard] = useState(firm.card || '')
  return (
    <Modal title={`Karta: ${firm.name}`} onClose={onClose}>
      <Form className="grid gap-5" onSubmit={() => { actions.setCard(firm.id, card); toast(card ? 'Karta je uložená' : 'Karta je odobraná'); onClose() }}>
        <CardField value={card} onChange={setCard} />
        <Button type="submit">Uložiť</Button>
      </Form>
    </Modal>
  )
}

function FixFirm({ firm, onClose }: { firm: Firm; onClose: () => void }) {
  const state = useStore()
  const taken = state.firms.filter((x) => x.id !== firm.id).map((x) => x.ico)
  const [form, setForm] = useState({ name: firm.name, contact: firm.contact, ico: firm.ico || '', dic: firm.dic || '', address: firm.address || '', phone: firm.phone || '', vat: !!firm.vat, staff: staffOf(state, firm), books: booksOf(firm) })
  const text = (key: 'name' | 'contact' | 'dic' | 'address' | 'phone', label: string, props?: InputProps) => <Field label={label}><input className="field" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} /></Field>
  const save = () => {
    if (form.ico && taken.includes(form.ico)) return toast('Firma s týmto IČO už v aplikácii je')
    actions.fixFirm(firm.id, form)
    toast('Údaje klienta sú opravené')
    onClose()
  }
  return (
    <Modal title="Upraviť údaje klienta" onClose={onClose}>
      <Form onSubmit={save} className="grid gap-4">
        {text('name', 'Názov', { required: true })}
        {text('contact', 'Kontakt', { required: true })}
        {firm.type !== 'private' && <><div className="grid gap-4 sm:grid-cols-2"><DigitsField label="IČO" required length={8} problem="IČO má 8 číslic." value={form.ico} onChange={(ico) => setForm({ ...form, ico })} />{text('dic', 'DIČ')}</div><Checkbox label="Platiteľ DPH" checked={form.vat} onChange={(vat) => setForm({ ...form, vat })} /><Checkbox label="Má zamestnancov" checked={form.staff} onChange={(staff) => setForm({ ...form, staff })} />{firm.type === 'person' && <Select label="Účtovníctvo" value={form.books} options={BOOKS} onChange={(books) => setForm({ ...form, books })} />}</>}
        {text('address', 'Adresa')}
        {text('phone', 'Telefón', { type: 'tel' })}
        <Button type="submit">Uložiť údaje</Button>
      </Form>
    </Modal>
  )
}

function Account({ firm, onSwitch, onAdd }: { firm: Firm; onSwitch: (firm: Firm) => void; onAdd: () => void }) {
  const helping = useHelper()
  const [fixing, setFixing] = useState(false)
  const state = useStore()
  const [card, setCard] = useState<Firm | null>(null)
  const user = state.users.find((x) => x.id === firm.owner)!
  const channels: Option<Channel>[] = [['email', `E-mailom na ${user.email}`]]
  if (user.phone) channels.push(['sms', `SMS na ${user.phone}`])
  const all: Row[] = [['Kontakt', firm.contact], ['IČO', firm.ico], ['DIČ', firm.dic], ['Platiteľ DPH', firm.type === 'private' ? null : firm.vat ? 'Áno' : 'Nie'], ['Účtovníctvo', BOOKS.find((x) => x[0] === booksOf(firm))?.[1]], ['Adresa', firm.address], ['Dátum narodenia', firm.birth && day(firm.birth)], ['E-mail', firm.email], ['Telefón', firm.phone || user.phone]]
  const rows = all.filter((x) => x[1])
  return (
    <>
      <PageHead title="Účet" text={user.name} />
      <Panel className="p-5 sm:p-6">
        <h2 className="text-xl font-semibold">{firm.name}</h2>
        <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}</dl>
        {helping && <Button variant="plain" icon={Pencil} className="mt-5" onClick={() => setFixing(true)}>Upraviť údaje</Button>}
      </Panel>
      <SheetTitle>Vaše firmy</SheetTitle>
      <Panel>
        <ul className="divide-y divide-line">{ownFirms(state, firm).map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-3 px-5 py-4 sm:px-6">
            <span className="min-w-44 flex-1"><b className="block text-lg">{x.name}</b><span className="text-muted">{x.type === 'private' ? 'Súkromná osoba' : x.card ? `Firemná karta ${maskCard(x.card)}` : 'Bez firemnej karty'}</span></span>
            {x.type !== 'private' && <Button variant="plain" icon={CreditCard} onClick={() => setCard(x)}>{x.card ? 'Zmeniť kartu' : 'Zadať kartu'}</Button>}
            {x.id === firm.id ? <Badge tone="green">Otvorená</Badge> : <Button variant="dark" onClick={() => onSwitch(x)}>Prepnúť</Button>}
          </li>
        ))}</ul>
        {!helping && <div className="border-t border-line p-5 sm:px-6"><Button variant="plain" icon={Plus} onClick={onAdd}>Pridať firmu</Button></div>}
      </Panel>
      {!helping && <><SheetTitle>Prihlasovanie</SheetTitle>
      <Panel className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
        <Select label="Overovací kód posielať" value={user.channel} options={channels} onChange={(x) => actions.setChannel(user.id, x)} />
        <p className="self-end text-muted">Pri nečinnosti vás odhlásime po {plural(state.settings.idleMinutes, 'minúte', 'minútach', 'minútach')}.</p>
      </Panel>
      <Colors value={user.theme} onPick={(x) => actions.setTheme(user.id, x)} />
      <OwnData user={user} /></>}
      <AccessLog firmIds={ownFirms(state, firm).map((x) => x.id)} />
      {!helping && <>
      <Button variant="plain" icon={LogOut} className="mt-6" onClick={() => actions.logout()}>Odhlásiť sa</Button></>}
      {fixing && <FixFirm firm={firm} onClose={() => setFixing(false)} />}
      {card && <CardModal firm={card} onClose={() => setCard(null)} />}
    </>
  )
}

function AddFirm({ owner, onClose }: { owner: string; onClose: () => void }) {
  const [type, setType] = useState<FirmType | null>(null)
  const navigate = useNavigate()
  const save = (data: FirmData) => {
    actions.addFirm(owner, data)
    toast(`Pridaná firma ${data.name}`)
    onClose()
    navigate('/klient')
  }
  return <Modal title={type ? 'Údaje firmy' : 'Pridať firmu'} onClose={onClose}>{type ? <FirmForm type={type} action="Pridať firmu" onBack={() => setType(null)} onSave={save} /> : <TypeChoice business onPick={setType} />}</Modal>
}

const Helping = ({ firm }: { firm: Firm }) => (
  <div className="sticky top-0 z-30 bg-signal text-onsignal">
    <div className="mx-auto flex max-w-[76rem] flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-2 xwide:px-0">
      <p className="min-w-0 flex-1 basis-40 leading-snug"><b className="block">Ste v účte klienta {firm.name}</b><span className="hidden wide:block">Môžete všetko opraviť, klient to uvidí v oznámeniach.</span></p>
      <Link to={`/admin/klienti/${firm.id}`} onClick={() => setHelper(null)} className="flex min-h-11 items-center gap-2 rounded-lg bg-night px-4 font-bold text-white hover:bg-coal-2"><ArrowLeft size={19} aria-hidden />Späť do adminu</Link>
    </div>
  </div>
)

export default function ClientApp() {
  const state = useStore()
  const [params] = useSearchParams()
  const helperId = useHelper()
  const helping = state.firms.find((x) => x.id === helperId)
  const firm = helping || state.firms.find((x) => x.id === state.session && !x.closed)
  const invite = params.get('pozvanka')
  const pending = invite && state.invites.some((x) => x.code === invite && !x.used)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [adding, setAdding] = useState(false)
  const owner = !helping && !pending && firm ? state.users.find((x) => x.id === firm.owner) : null
  useTheme(helping ? state.settings.theme : owner?.theme)
  if (!firm || (pending && !helping)) return <Welcome />
  const pick = (x: Firm) => {
    if (helping) {
      actions.enterAs(x.id)
      setHelper(x.id)
    } else actions.login(x.id)
    navigate(pathname)
    toast(`Otvorená firma: ${x.name}`)
  }
  const unread = state.messages.filter((x) => x.firmId === firm.id && x.from === 'admin' && !x.read).length
  const items = [
    { to: '', label: 'Prehľad', icon: House },
    { to: '/doklady', label: 'Doklady', icon: FileStack },
    ...(staffOf(state, firm) ? [{ to: '/zamestnanci', label: 'Zamestnanci', short: 'Mzdy', icon: Users }] : []),
    { to: '/spravy', label: 'Správy', icon: MessageSquare, count: helping ? 0 : unread },
    { to: '/ucet', label: 'Účet', icon: UserRound },
  ]
  return (
    <Shell base="/klient" items={items} menu={<FirmMenu firm={firm} onPick={pick} onAdd={helping ? null : () => setAdding(true)} />} banner={helping && <Helping firm={firm} />} notesTo={helping ? null : firm.id}>
      <Routes key={firm.id}>
        <Route index element={<Home firm={firm} />} />
        <Route path="doklady" element={<Docs firm={firm} />} />
        {staffOf(state, firm) && <Route path="zamestnanci" element={<Staff firm={firm} />} />}
        <Route path="spravy" element={<><PageHead title="Správy" text={`${firm.name}, priamo s účtovníčkou`} /><Panel><Chat firmId={firm.id} me="client" /></Panel></>} />
        <Route path="ucet" element={<Account firm={firm} onSwitch={pick} onAdd={() => setAdding(true)} />} />
        <Route path="*" element={<Navigate to="/klient" replace />} />
      </Routes>
      {adding && <AddFirm owner={firm.owner} onClose={() => setAdding(false)} />}
      {!helping && <Idle minutes={state.settings.idleMinutes} />}
    </Shell>
  )
}
