import { useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Clock, Copy, Download, FileCode2, FileStack, House, Inbox, LogIn, ListOrdered, MessageSquare, Plug, Plus, RotateCcw, Settings, ShoppingBag, Smartphone, Trash2, TriangleAlert, Undo2, Users, UserX, Wallet, type LucideIcon } from 'lucide-react'
import type { Category, Doc, Firm, Option, Row, Sub, Tone, User } from '../types'
import { type FirmStatus, actions, firmStatus, flowOf, liveFirms, now, ownFirms, queueOf, toast, unpaidLate, useStore } from '../lib/store'
import { day, dayTime, docCount, entries, fold, maskCard, isoDay, money, monthName, plural } from '../lib/format'
import { downloadZip } from '../lib/files'
import { Badge, Button, Confirm, Empty, Modal, PageHead, Panel, SheetTitle, Shell } from '../components/ui'
import { DateField, Field, Form, Select } from '../components/fields'
import { DocList, DocModal, UploadModal } from '../components/docs'
import { ArrivalChart, MoneyHero } from '../components/charts'
import Chat from '../components/Chat'
import { Tabs } from './Client'
import { Binder, type Look } from '../components/binder'
import Palette from '../components/Palette'
import { useGlide } from '../lib/motion'
import Roll from '../components/Roll'
import { incoming } from '../lib/einvoice'
import { setHelper } from '../lib/helper'
import Work from './Work'
import { NewOrders, Order, Orders } from './Orders'
import Connections from './Connections'
import Payroll, { PayrollAlert } from './Payroll'
import { FirmMark, stripe } from '../components/FirmMark'
import MarkButton from '../components/MarkButton'
import Colors from '../components/Colors'
import { useTheme } from '../lib/theme'
import AccessLog from '../components/AccessLog'
import { BOOKS, booksOf, programOf, PROGRAMS, staffOf } from '../lib/programs'

const STATUS: Record<FirmStatus['key'], [Tone, string]> = {
  open: ['grey', 'Čaká sa na doklady'],
  missing: ['late', 'Chýbajú doklady'],
  sent: ['wait', 'Odoslané načas'],
  queue: ['wait', 'V poradí'],
  working: ['wait', 'Spracúva sa'],
  done: ['green', 'Hotovo'],
}
const FirmBadge = ({ status }: { status: FirmStatus }) => {
  const [tone, label] = STATUS[status.key]
  return <Badge tone={tone}>{label}{status.key === 'queue' ? `: ${status.sub.ticket}` : ''}</Badge>
}

function RemindModal({ firm, onClose }: { firm: Firm; onClose: () => void }) {
  const { settings } = useStore()
  const [text, setText] = useState(`Dobrý deň, chýbajú nám vaše doklady za tento mesiac. Termín je do ${settings.deadlineDay}. dňa. 9601`)
  return (
    <Modal title={`SMS pre: ${firm.name}`} onClose={onClose}>
      <Form className="grid gap-4" onSubmit={() => { actions.remind(firm.id, text); toast('Ukážka: SMS sa zapísala, nič sa neodoslalo'); onClose() }}>
        <Field label="Text správy"><textarea className="field min-h-32" required value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <p className="text-sm text-muted">V ukážke sa skutočná SMS neodošle. Klient uvidí oznámenie v aplikácii.</p>
        <Button type="submit" icon={Smartphone}>Pripomenúť</Button>
      </Form>
    </Modal>
  )
}

const SEGMENTS: [id: Look, label: string, color: string, icon: LucideIcon][] = [
  ['done', 'Hotovo', 'var(--color-income)', Check],
  ['wait', 'Čaká', 'var(--color-mint)', Clock],
  ['missing', 'Chýba', 'var(--color-expense)', TriangleAlert],
]
const groupOf = (key: FirmStatus['key']): Look => (key === 'done' ? 'done' : ['missing', 'open'].includes(key) ? 'missing' : 'wait')

interface ClosingHeroProps {
  rows: { firm: Firm; status: FirmStatus }[]
  counts: number[]
  deadline: number
}

function ClosingHero({ rows, counts, deadline }: ClosingHeroProps) {
  const size = (id: Look) => rows.filter((x) => groupOf(x.status.key) === id).length
  const groups: Record<Look, number> = { done: size('done'), wait: size('wait'), missing: size('missing') }
  return (
    <div className="mt-8 grid gap-10 wide:grid-cols-[1fr_1.25fr]">
      <div>
        <p className="font-semibold text-fog">Hotoví klienti</p>
        <p className="mt-1 text-[3.75rem] font-bold leading-tight tracking-tight tabular-nums"><Roll text={String(groups.done)} /> <span className="text-fog">z {rows.length}</span></p>
        <div className="mt-4 flex gap-1" aria-hidden>{SEGMENTS.flatMap(([id, , color]) => Array.from({ length: groups[id] }, (_, i) => <span key={id + i} className="h-4 flex-1 rounded-sm transition-colors duration-500" style={{ background: color }} />))}</div>
        <dl className="mt-5 grid grid-cols-3 gap-4">{SEGMENTS.map(([id, label, color, Icon]) => <div key={id}><dt className="flex items-center gap-2 text-fog"><Icon size={18} style={{ color }} aria-hidden />{label}</dt><dd className="text-3xl font-bold tabular-nums">{groups[id]}</dd></div>)}</dl>
      </div>
      <ArrivalChart counts={counts} deadline={deadline} />
    </div>
  )
}

function Removals() {
  const state = useStore()
  const [open, setOpen] = useState<string | null>(null)
  const [asking, setAsking] = useState<Doc | null>(null)
  const docs = state.docs.filter((x) => x.removal)
  const list = useGlide(docs.map((x) => x.id).join())
  const remove = () => {
    if (!asking) return
    actions.removeDoc(asking.id)
    setAsking(null)
    toast('Doklad je zmazaný')
  }
  return (
    <>
      {docs.length > 0 && (
        <>
          <SheetTitle>Žiadosti o zmazanie</SheetTitle>
          <Panel className="overflow-hidden"><ul ref={list} className="relative divide-y divide-line">{docs.map((x) => (
            <li key={x.id} data-id={x.id} className="flex flex-wrap items-center gap-3 bg-surface px-5 py-4 sm:px-7">
              <button type="button" data-doc={x.id} onClick={() => setOpen(x.id)} className="min-w-44 flex-1 text-left hover:underline"><b className="block break-words text-lg">{x.name}</b><span className="text-muted"><FirmMark id={x.firmId} />{[state.firms.find((f) => f.id === x.firmId)?.name, x.amount === null ? null : money(x.amount)].filter(Boolean).join(', ')}</span></button>
              <Button variant="plain" icon={Undo2} onClick={() => { actions.keepDoc(x.id); toast('Doklad zostáva') }}>Ponechať</Button>
              <Button variant="dark" icon={Trash2} onClick={() => setAsking(x)}>Zmazať</Button>
            </li>
          ))}</ul></Panel>
        </>
      )}
      {open && <DocModal id={open} role="admin" onClose={() => setOpen(null)} />}
      {asking && <Confirm title="Zmazať doklad?" text={`${asking.name} sa natrvalo vymaže a klient dostane oznámenie.`} action="Zmazať doklad" onYes={remove} onClose={() => setAsking(null)} />}
    </>
  )
}

function Closings() {
  const state = useStore()
  const [asking, setAsking] = useState<User | null>(null)
  const users = state.users.filter((x) => x.closing)
  const firmsOf = (user: User) => state.firms.filter((x) => x.owner === user.id)
  const start = (user: User) => {
    const ids = firmsOf(user).map((x) => x.id)
    if (state.subs.some((x) => ids.includes(x.firmId) && x.status !== 'done') || state.runs.some((x) => ids.includes(x.firmId) && x.status === 'sent')) return toast('Najprv dokončite odoslané doklady a mzdy tohto klienta')
    setAsking(user)
  }
  if (!users.length) return null
  return (
    <>
      <SheetTitle>Žiadosti o zrušenie účtu</SheetTitle>
      <Panel><ul className="divide-y divide-line">{users.map((x) => (
        <li key={x.id} className="flex flex-wrap items-center gap-3 px-5 py-4 sm:px-7"><span className="min-w-44 flex-1"><b className="block text-lg">{x.name}</b><span className="text-muted">{firmsOf(x).map((f) => f.name).join(', ')}, {day(x.closing!)}</span></span><Button variant="dark" icon={UserX} onClick={() => start(x)}>Zrušiť účet</Button></li>
      ))}</ul></Panel>
      {asking && <Confirm title={`Zrušiť účet: ${asking.name}?`} text="Klient sa už neprihlási. Vymažú sa jeho kontakty, karta, správy a neodoslané doklady. Odoslané doklady a mzdy zostanú v archíve." action="Zrušiť účet" onYes={() => { actions.closeAccount(asking.id); setAsking(null); toast('Účet je zrušený, doklady sú v archíve') }} onClose={() => setAsking(null)} />}
    </>
  )
}

function Home() {
  const state = useStore()
  const navigate = useNavigate()
  const [remind, setRemind] = useState<Firm | null>(null)
  const queue = queueOf(state)
  const today = now(state)
  const rows = liveFirms(state).map((firm) => ({ firm, status: firmStatus(state, firm.id) }))
  const missing = rows.filter((x) => groupOf(x.status.key) === 'missing')
  const waiting = useGlide(missing.map((x) => x.firm.id).join())
  const line = [...queue.onTime, ...queue.late]
  const next = line.find((x) => x.status === 'working') || line[0]
  const nextDocs = state.docs.filter((x) => x.subId === next?.id && x.status !== 'posted')
  const counts: number[] = Array(new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()).fill(0)
  queue.subs.forEach((x) => { counts[new Date(x.at).getDate() - 1] += state.docs.filter((d) => d.subId === x.id).length })
  return (
    <>
      <PageHead title="Mesačná uzávierka" text={monthName(today)} hero={<ClosingHero rows={rows} counts={counts} deadline={state.settings.deadlineDay} />} />
      <Panel className="flex flex-wrap items-center justify-between gap-6 p-5 sm:p-8">
        {next ? (
          <>
            <div><p className="font-semibold text-muted">{next.status === 'working' ? 'Rozpracované' : 'Na rade je'}</p><h2 className="text-[2rem] font-bold leading-tight tracking-tight"><FirmMark id={next.firmId} />{state.firms.find((x) => x.id === next.firmId)!.name}</h2><p className="mt-1 text-muted">{docCount(nextDocs.length)} na zaúčtovanie, odoslané {dayTime(next.at)}</p></div>
            <Button big icon={ArrowRight} onClick={() => navigate(`/admin/spracovanie/${next.id}`)}>{next.status === 'working' ? 'Pokračovať' : 'Spracovať'}</Button>
          </>
        ) : <div><h2 className="text-[1.75rem] font-bold tracking-tight">Nikto nečaká</h2><p className="text-muted">Všetky odoslané doklady sú zaúčtované.</p></div>}
      </Panel>
      <NewOrders />
      <PayrollAlert />
      <Removals />
      <Closings />
      <SheetTitle>Šanóny za tento mesiac</SheetTitle>
      <Panel className="px-4 pb-5 pt-2 sm:px-6">
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(8.25rem,44%),1fr))] gap-x-0">{rows.map(({ firm, status }) => {
          const docs = state.docs.filter((x) => queue.subs.some((s) => s.id === x.subId && s.firmId === firm.id))
          const look = groupOf(status.key)
          return <li key={firm.id} className="border-b-[10px] border-mid px-1.5"><Link to={look === 'wait' && status.sub ? `/admin/spracovanie/${status.sub.id}` : `/admin/klienti/${firm.id}`} className="block rounded-lg"><Binder mark={state.settings.marks?.[firm.id]} id={firm.id} name={firm.name} look={look} total={docs.length} posted={docs.filter((x) => x.status === 'posted').length} /></Link></li>
        })}</ul>
      </Panel>
      <SheetTitle>Komu chýbajú doklady</SheetTitle>
      <Panel className="overflow-hidden">
        {!missing.length && <Empty title="Všetci klienti už doklady poslali" />}
        <ul ref={waiting} className="relative divide-y divide-line">{missing.map(({ firm, status }) => (
          <li key={firm.id} data-id={firm.id} style={stripe(state.settings.marks?.[firm.id])} className="flex flex-wrap items-center gap-3 px-5 py-4 sm:px-7">
            <span className="min-w-44 flex-1"><Link to={`/admin/klienti/${firm.id}`} className="text-lg font-bold hover:underline"><FirmMark id={firm.id} />{firm.name}</Link><span className="block text-muted">{firm.contact}</span></span>
            <FirmBadge status={status} /><Button variant="plain" icon={Smartphone} onClick={() => setRemind(firm)}>Pripomenúť</Button>
          </li>
        ))}</ul>
      </Panel>
      {remind && <RemindModal firm={remind} onClose={() => setRemind(null)} />}
    </>
  )
}

function QueueList({ subs, empty }: { subs: Sub[]; empty: string }) {
  const state = useStore()
  const navigate = useNavigate()
  const list = useGlide(subs.map((x) => x.id).join())
  if (!subs.length) return <Panel><Empty title={empty} /></Panel>
  return (
    <Panel className="overflow-hidden"><ul ref={list} className="relative divide-y divide-line">{subs.map((sub) => {
      const firm = state.firms.find((x) => x.id === sub.firmId)!
      const docs = state.docs.filter((x) => x.subId === sub.id)
      return (
        <li key={sub.id} data-id={sub.id} style={stripe(state.settings.marks?.[firm.id])} className="flex flex-wrap items-center gap-x-5 gap-y-3 bg-surface px-5 py-4 sm:px-7">
          {sub.late && <span className="w-10 text-center text-[2.625rem] font-extrabold leading-none tabular-nums" aria-label={`Poradie ${sub.ticket}`}>{sub.ticket}</span>}
          <div className="min-w-44 flex-1"><Link to={`/admin/klienti/${firm.id}`} className="text-lg font-bold hover:underline"><FirmMark id={firm.id} />{firm.name}</Link><p className="text-muted">{docCount(docs.length)}, odoslané {dayTime(sub.at)}</p></div>
          {sub.status === 'working' && <Button variant="plain" icon={Check} onClick={() => { actions.finishSub(sub.id); toast(`${firm.name}: zaúčtované`) }}>Všetko zaúčtované</Button>}
          <Button variant={sub.status === 'working' ? 'primary' : 'dark'} icon={ArrowRight} onClick={() => navigate(`/admin/spracovanie/${sub.id}`)}>{sub.status === 'working' ? 'Pokračovať' : 'Spracovať'}</Button>
        </li>
      )
    })}</ul></Panel>
  )
}

function Queue() {
  const { late, onTime } = queueOf(useStore())
  return (
    <>
      <PageHead title="Poradovník" text="Kto poslal načas, má prednosť. Ostatní idú podľa čísla." />
      <h2 className="mb-3 text-2xl font-bold tracking-tight">Načas</h2>
      <QueueList subs={onTime} empty="Nikto tu nečaká" />
      <SheetTitle>Po termíne</SheetTitle>
      <QueueList subs={late} empty="Poradovník je prázdny" />
    </>
  )
}

function InviteModal({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState('')
  const [link, setLink] = useState('')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast('Odkaz je skopírovaný')
    } catch {
      toast('Odkaz označte a skopírujte ručne')
    }
  }
  return (
    <Modal title="Pozvať klienta" onClose={onClose}>
      {link ? (
        <div className="grid gap-4"><Field label="Odkaz na registráciu"><input className="field" readOnly value={link} onFocus={(e) => e.target.select()} /></Field><p className="text-sm text-muted">V ukážke odkaz funguje len v tomto prehliadači. E-mail sa neodoslal.</p><Button icon={Copy} onClick={copy}>Kopírovať odkaz</Button></div>
      ) : (
        <Form className="grid gap-4" onSubmit={() => { setLink(`${window.location.origin}/klient?pozvanka=${actions.invite(email)}`) }}><Field label="E-mail klienta"><input className="field" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field><Button type="submit">Vytvoriť pozvánku</Button></Form>
      )}
    </Modal>
  )
}

function Clients() {
  const navigate = useNavigate()
  const state = useStore()
  const [query, setQuery] = useState('')
  const [invite, setInvite] = useState(false)
  const firms = state.firms.filter((x) => fold(`${x.name} ${x.ico} ${x.contact}`).includes(fold(query)))
  const list = useGlide(firms.map((x) => x.id).join())
  return (
    <>
      <PageHead title="Klienti"><Button variant="plain" icon={Wallet} onClick={() => navigate('/admin/mzdy')}>Mzdy</Button><Button variant="plain" icon={ShoppingBag} onClick={() => navigate('/admin/objednavky')}>Objednávky služieb</Button><Button icon={Plus} onClick={() => setInvite(true)}>Pozvať klienta</Button></PageHead>
      <input className="field mb-4 max-w-md" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Hľadať podľa mena alebo IČO" aria-label="Hľadať klienta" />
      <Panel className="overflow-hidden">
        {!firms.length && <Empty title="Žiadny klient nezodpovedá hľadaniu" />}
        <ul ref={list} className="relative divide-y divide-line">{firms.map((firm) => (
          <li key={firm.id} data-id={firm.id} className="flex items-center border-l-[6px] pl-2" style={{ borderLeftColor: state.settings.marks?.[firm.id] || 'transparent' }}><MarkButton firm={firm} /><Link to={`/admin/klienti/${firm.id}`} className="flex min-w-0 flex-1 flex-wrap items-center gap-3 py-3.5 pl-3 pr-5 hover:bg-paper"><span className="min-w-40 flex-1"><b className="block text-lg">{firm.name}</b><span className="text-muted">{firm.contact}{firm.ico ? `, IČO ${firm.ico}` : ''}{programOf(firm) ? `, ${PROGRAMS[programOf(firm)!].name}` : ''}</span></span><span className="hidden w-44 text-right md:block"><b className="block text-lg tabular-nums">{money(flowOf(state, firm).income + flowOf(state, firm).expense)}</b><span className="text-sm text-muted">suma dokladov</span></span><span className="flex w-52 md:justify-end">{firm.closed ? <Badge>Archív</Badge> : <FirmBadge status={firmStatus(state, firm.id)} />}</span></Link></li>
        ))}</ul>
      </Panel>
      {invite && <InviteModal onClose={() => setInvite(false)} />}
    </>
  )
}

function Client() {
  const { id = '' } = useParams()
  const state = useStore()
  const navigate = useNavigate()
  const firm = state.firms.find((x) => x.id === id)
  const [cat, setCat] = useState<Category | 'all'>('all')
  const [open, setOpen] = useState<string | null>(null)
  const [upload, setUpload] = useState(false)
  const [remind, setRemind] = useState(false)
  if (!firm) return <Navigate to="/admin/klienti" replace />
  const visible = state.docs.filter((x) => x.firmId === id && x.status !== 'draft')
  const docs = visible.filter((x) => cat === 'all' || x.cat === cat)
  const consent = state.users.find((x) => x.id === firm.owner)?.consent
  const fees = unpaidLate(state, id).length * state.settings.lateFee
  const program = programOf(firm)
  const all: Row[] = [['Kontakt', firm.contact], ['E-mail', firm.email], ['Telefón', firm.phone], ['IČO', firm.ico], ['DIČ', firm.dic], ['Platiteľ DPH', firm.type === 'private' ? null : firm.vat ? 'Áno' : 'Nie'], ['Účtovníctvo', program && `${BOOKS.find((x) => x[0] === booksOf(firm))![1]}, ${PROGRAMS[program].name}`], ['Zamestnanci', staffOf(state, firm) && `${state.employees.filter((x) => x.firmId === id && x.status !== 'left').length}, OLYMP`], ['Podmienky', consent && `Potvrdené ${day(consent.at)}, verzia ${consent.version}`], ['Adresa', firm.address], ['Firemná karta', firm.card && maskCard(firm.card)], ['Ďalšie firmy klienta', ownFirms(state, firm).filter((x) => x.id !== id).map((x) => x.name).join(', ')], ['Neuhradený poplatok', fees ? money(fees) : null]]
  const info = all.filter((x) => x[1])
  return (
    <>
      <PageHead firmId={firm.id} title={firm.name} text={monthName(now(state))} hero={<MoneyHero flow={flowOf(state, firm)} />} back={<Link to="/admin/klienti" className="mb-2 inline-flex min-h-11 items-center gap-2 font-semibold text-fog hover:text-white"><ArrowLeft size={19} />Klienti</Link>}>{!firm.closed && <Button icon={Plus} onClick={() => setUpload(true)}>Nahrať klientovi</Button>}</PageHead>
      <Panel className="mb-6 p-5 sm:p-7">
        <div className="mb-6 flex flex-wrap items-center gap-3">{firm.closed ? <Badge>Účet zrušený {day(firm.closed)}, archív</Badge> : <FirmBadge status={firmStatus(state, id)} />}<span className="grow" />{!firm.closed && <><Button variant="dark" icon={LogIn} onClick={() => { actions.enterAs(id); setHelper(id); navigate('/klient') }}>Otvoriť účet klienta</Button><Button variant="plain" icon={MessageSquare} onClick={() => navigate(`/admin/spravy/${id}`)}>Napísať</Button><Button variant="plain" icon={Smartphone} onClick={() => setRemind(true)}>Pripomenúť</Button></>}<MarkButton firm={firm} label="Farba" /><Button variant="plain" icon={Download} disabled={!docs.length} onClick={() => downloadZip(docs, state.firms, `${firm.name}-doklady`)}>Stiahnuť doklady</Button></div>
        <dl className="grid gap-4 sm:grid-cols-2 wide:grid-cols-4">{info.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-[0.9375rem] text-muted">{k}</dt><dd className="break-words font-bold">{v}</dd></div>)}</dl>
      </Panel>
      <Tabs value={cat} onChange={setCat} />
      <Panel className="overflow-hidden"><DocList docs={docs} onOpen={setOpen} empty="Klient sem zatiaľ nič neposlal" /></Panel>
      <AccessLog firmIds={[id]} title="Kto si pozeral údaje" />
      {open && <DocModal id={open} role="admin" onClose={() => setOpen(null)} />}
      {upload && <UploadModal firmId={id} by="admin" cat="payroll" onClose={() => setUpload(false)} />}
      {remind && <RemindModal firm={firm} onClose={() => setRemind(false)} />}
    </>
  )
}

type InvoiceTab = 'ready' | 'sent' | 'received'

const INVOICE_TABS: [id: InvoiceTab, label: string, empty: string][] = [
  ['ready', 'Na odoslanie', 'Všetky vystavené faktúry už odišli'],
  ['sent', 'Odoslané', 'Zatiaľ ste nič neposlali'],
  ['received', 'Prijaté', 'Zatiaľ nič neprišlo'],
]

function Einvoices() {
  const state = useStore()
  const [tab, setTab] = useState<InvoiceTab>('ready')
  const [firmId, setFirmId] = useState(liveFirms(state)[0]?.id)
  const [open, setOpen] = useState<string | null>(null)
  const invoices = state.docs.filter((x) => x.cat === 'invoices')
  const groups: Record<InvoiceTab, Doc[]> = {
    ready: invoices.filter((x) => x.kind === 'out' && !x.einvoice),
    sent: invoices.filter((x) => x.kind === 'out' && x.einvoice),
    received: invoices.filter((x) => x.kind === 'in' && x.einvoice),
  }
  const receive = () => {
    const firm = state.firms.find((x) => x.id === firmId)!
    actions.receiveEinvoice(firmId, incoming(firm, groups.received.length, isoDay(now(state))))
    setTab('received')
    toast('Ukážka: prišla e-faktúra')
  }
  return (
    <>
      <PageHead title="e-faktúry" text="Odosielanie a príjem v XML cez digitálneho poštára, ktorý ich hlási finančnej správe. V ukážke sa nič neposiela." />
      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">{INVOICE_TABS.map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`min-w-0 rounded-xl p-3 text-left sm:p-4 ${tab === id ? 'bg-brand text-onbrand' : 'bg-surface hover:shadow-[inset_0_0_0_2px_var(--color-edge)]'}`}><b className="block text-2xl tabular-nums">{groups[id].length}</b><b className="block text-[min(1.0625rem,3.5vw)] leading-tight">{label}</b></button>)}</div>
      <Panel className="overflow-hidden"><DocList docs={groups[tab]} onOpen={setOpen} showFirm empty={INVOICE_TABS.find((x) => x[0] === tab)![2]} /></Panel>
      <SheetTitle>Vyskúšať príjem</SheetTitle>
      <Panel className="grid items-end gap-4 p-5 sm:grid-cols-[1fr_auto] sm:p-6">
        <Select label="Komu má e-faktúra prísť" value={firmId} options={liveFirms(state).map((x): Option<string> => [x.id, x.name, state.settings.marks?.[x.id]])} onChange={setFirmId} />
        <Button icon={Inbox} onClick={receive}>Prijať skúšobnú</Button>
      </Panel>
      {open && <DocModal id={open} role="admin" onClose={() => setOpen(null)} />}
    </>
  )
}

const NO_FILTER = { query: '', from: '', to: '', card: 'all' }

function DocFirms() {
  const navigate = useNavigate()
  const state = useStore()
  const [query, setQuery] = useState('')
  const [params] = useSearchParams()
  const linked = state.docs.find((x) => x.id === params.get('doklad'))
  const firms = state.firms.filter((x) => fold(`${x.name} ${x.ico} ${x.contact}`).includes(fold(query)))
  const list = useGlide(firms.map((x) => x.id).join())
  if (linked) return <Navigate to={`/admin/doklady/${linked.firmId}?doklad=${linked.id}`} replace />
  return (
    <>
      <PageHead title="Doklady" text="Vyberte firmu"><Button variant="plain" icon={FileCode2} onClick={() => navigate('/admin/efaktury')}>e-faktúry</Button></PageHead>
      <input className="field mb-4 max-w-md" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Hľadať podľa mena alebo IČO" aria-label="Hľadať firmu" />
      {!firms.length && <Panel><Empty title="Žiadna firma nezodpovedá hľadaniu" /></Panel>}
      <ul ref={list} className="relative grid gap-4 sm:grid-cols-2 wide:grid-cols-3">{firms.map((firm) => {
        const docs = state.docs.filter((x) => x.firmId === firm.id && x.status !== 'draft')
        const waiting = docs.filter((x) => x.status === 'sent').length
        const done = docs.length - waiting
        const [count, word] = docCount(docs.length).split(' ')
        return (
          <li key={firm.id} data-id={firm.id} className="min-w-0">
            <Link to={`/admin/doklady/${firm.id}`} className="group relative flex h-full flex-col overflow-hidden rounded-xl bg-surface p-5 shadow-[0_1px_2px_rgb(6_31_24/0.12)] transition-shadow hover:shadow-[inset_0_0_0_2px_var(--color-brand)] sm:p-6">
              {state.settings.marks?.[firm.id] && <span className="absolute inset-x-0 top-0 h-2" style={{ background: state.settings.marks[firm.id] }} aria-hidden />}
              <span className="flex items-start justify-between gap-3"><b className="min-w-0 break-words text-lg leading-snug">{firm.name}</b><ArrowRight size={21} className="mt-0.5 shrink-0 text-muted transition-transform group-hover:translate-x-1" aria-hidden /></span>
              <span className="mb-5 mt-6 flex items-baseline gap-2.5"><span className="text-5xl font-bold tracking-tight tabular-nums">{count}</span><span className="text-lg text-muted">{word}</span></span>
              <span className="mt-auto block h-2 overflow-hidden rounded-full bg-brand-soft" aria-hidden><span className="block h-full rounded-full bg-brand" style={{ width: `${docs.length ? (done / docs.length) * 100 : 0}%`, background: state.settings.marks?.[firm.id] }} /></span>
              <span className="mt-3 flex min-h-8 flex-wrap items-center justify-between gap-2"><span className="text-muted">{docs.length ? `Zaúčtované: ${done} z ${docs.length}` : 'Zatiaľ nič neposlali'}</span>{firm.closed ? <Badge>Archív</Badge> : waiting > 0 && <Badge tone="wait">Čaká: {waiting}</Badge>}</span>
            </Link>
          </li>
        )
      })}</ul>
    </>
  )
}

function FirmDocs() {
  const { id = '' } = useParams()
  const state = useStore()
  const firm = state.firms.find((x) => x.id === id)
  const [cat, setCat] = useState<Category | 'all'>('all')
  const [filter, setFilter] = useState(NO_FILTER)
  const [round, setRound] = useState(0)
  const [params, setParams] = useSearchParams()
  if (!firm) return <Navigate to="/admin/doklady" replace />
  const open = state.docs.find((x) => x.id === params.get('doklad') && x.firmId === id)?.id
  const set = (key: keyof typeof NO_FILTER) => (value: string) => setFilter((x) => ({ ...x, [key]: value }))
  const active = entries(NO_FILTER).some(([key, none]) => filter[key] !== none)
  const clear = () => {
    setFilter(NO_FILTER)
    setRound(round + 1)
  }
  const [from, to] = filter.from && filter.to ? [filter.from, filter.to].sort() : [filter.from, filter.to]
  const setOpen = (doc: string | null) => setParams(doc ? { doklad: doc } : {})
  const sent = state.docs.filter((x) => x.firmId === id && x.status !== 'draft')
  const cards = [...new Set([firm.card, ...sent.map((x) => x.card)].filter(Boolean))].sort()
  const cardOptions: Option<string>[] = [['all', 'Všetky karty'], ...cards.map((x): Option<string> => [x, x === firm.card ? maskCard(x) : `${maskCard(x)}, iná karta`])]
  const docs = sent.filter((x) => (cat === 'all' || x.cat === cat) && (!from || x.date >= from) && (!to || x.date <= to) && (filter.card === 'all' || x.card === filter.card) && fold(`${x.name} ${x.partner} ${x.number}`).includes(fold(filter.query)))
  return (
    <>
      <PageHead firmId={firm.id} title={firm.name} text="Doklady" back={<Link to="/admin/doklady" className="mb-2 inline-flex min-h-11 items-center gap-2 font-semibold text-fog hover:text-white"><ArrowLeft size={19} />Všetky firmy</Link>}><Button icon={Download} disabled={!docs.length} onClick={() => downloadZip(docs, state.firms, `${firm.name}-doklady`)}>Stiahnuť zobrazené</Button></PageHead>
      <div key={round} role="search" aria-label="Filter dokladov" className="mb-5 grid items-start gap-3 sm:grid-cols-2 wide:grid-cols-[1.5fr_1.5fr_1fr_1fr]">
        <Field label="Hľadať doklad"><input className="field" value={filter.query} onChange={(e) => set('query')(e.target.value)} placeholder="Názov, partner alebo číslo" /></Field>
        <Select label="Firemná karta" value={filter.card} options={cardOptions} onChange={set('card')} />
        <DateField label="Vystavené od" placeholder="Bez obmedzenia" value={filter.from} onChange={set('from')} />
        <DateField label="Vystavené do" placeholder="Bez obmedzenia" value={filter.to} onChange={set('to')} />
      </div>
      <Tabs value={cat} onChange={setCat} />
      {active && <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 px-1"><p role="status" className="font-semibold">Nájdené: {docCount(docs.length)}</p><Button variant="quiet" icon={RotateCcw} onClick={clear}>Zrušiť filtre</Button></div>}
      <Panel className="overflow-hidden"><DocList docs={docs} onOpen={setOpen} empty={sent.length ? 'Žiadny doklad nezodpovedá výberu' : 'Klient sem zatiaľ nič neposlal'} /></Panel>
      {open && <DocModal id={open} role="admin" onClose={() => setOpen(null)} />}
    </>
  )
}

function Messages() {
  const { id = '' } = useParams()
  const state = useStore()
  const last = (firm: Firm) => state.messages.filter((x) => x.firmId === firm.id).at(-1)
  const firms = liveFirms(state).sort((a, b) => (last(b)?.at || '').localeCompare(last(a)?.at || ''))
  const active = firms.find((x) => x.id === id)
  return (
    <>
      <PageHead title="Správy" />
      <Panel className="grid overflow-hidden md:grid-cols-[280px_1fr]">
        <ul className={`max-h-[60dvh] divide-y divide-line overflow-y-auto border-line md:block md:border-r ${active ? 'hidden' : ''}`}>{firms.map((firm) => {
          const unread = state.messages.some((x) => x.firmId === firm.id && x.from === 'client' && !x.read)
          return <li key={firm.id}><Link to={`/admin/spravy/${firm.id}`} style={stripe(state.settings.marks?.[firm.id])} className={`block py-3 pl-5 pr-4 ${id === firm.id ? 'bg-brand-soft' : 'hover:bg-paper'}`}><span className="flex items-center justify-between gap-2 font-semibold"><span className="truncate"><FirmMark id={firm.id} />{firm.name}</span>{unread && <Badge tone="late">Nová</Badge>}</span><span className="block truncate text-sm text-muted">{last(firm) ? last(firm)!.text || 'Priložený doklad' : 'Bez správ'}</span></Link></li>
        })}</ul>
        {active ? <div className="min-w-0"><div className="flex items-center gap-2 border-b border-line px-4 py-3 font-semibold"><Link to="/admin/spravy" aria-label="Späť na zoznam" className="grid size-9 place-items-center md:hidden"><ArrowLeft size={18} /></Link><span><FirmMark id={active.id} />{active.name}</span></div><Chat key={id} firmId={id} me="admin" /></div> : <div className="hidden place-items-center md:grid"><Empty title="Vyberte klienta">Otvorí sa vám spoločná konverzácia.</Empty></div>}
      </Panel>
    </>
  )
}

const DAY_OPTIONS = Array.from({ length: 28 }, (_, i): Option<number> => [i + 1, `${i + 1}.`])
const FEE_OPTIONS = [0, 0.01, 0.1, 0.5, 1].map((x): Option<number> => [x, x ? money(x) : 'Bez poplatku'])

const IDLE_OPTIONS = [1, 5, 10, 15, 30].map((x): Option<number> => [x, plural(x, 'minúta', 'minúty', 'minút')])

function Options() {
  const [asking, setAsking] = useState(false)
  const state = useStore()
  const navigate = useNavigate()
  const { deadlineDay, lateFee, simDay, idleMinutes } = state.settings
  return (
    <>
      <PageHead title="Nastavenia"><Button variant="plain" icon={Plug} onClick={() => navigate('/admin/prepojenia')}>Prepojenia s programami</Button></PageHead>
      <Panel className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
        <Select label="Termín na doklady (deň v mesiaci)" value={deadlineDay} options={DAY_OPTIONS} onChange={(x) => actions.setSettings({ deadlineDay: x })} />
        <Select label="Poplatok za neskorý doklad" value={lateFee} options={FEE_OPTIONS} onChange={(x) => actions.setSettings({ lateFee: x })} />
        <Select label="Odhlásenie klienta pri nečinnosti" value={idleMinutes} options={IDLE_OPTIONS} onChange={(x) => actions.setSettings({ idleMinutes: x })} />
      </Panel>
      <Colors value={state.settings.theme} onPick={(theme) => actions.setSettings({ theme })} />
      <SheetTitle>Predvádzanie ukážky</SheetTitle>
      <Panel className="p-5 sm:p-6">
        <p className="mb-3 text-muted">Aplikácia sa teraz správa, akoby bolo {day(now(state))}.</p>
        <div className="flex flex-wrap gap-2">{([[10, 'Pred termínom (10.)'], [18, 'Po termíne (18.)'], [null, 'Skutočný dátum']] as const).map(([value, label]) => <Button key={label} variant={simDay === value ? 'primary' : 'plain'} aria-pressed={simDay === value} onClick={() => actions.setSettings({ simDay: value })}>{label}</Button>)}</div>
        <Button variant="quiet" icon={RotateCcw} className="mt-5" onClick={() => setAsking(true)}>Vrátiť ukážku na začiatok</Button>
      </Panel>
      {asking && <Confirm title="Vrátiť ukážku na začiatok?" text="Všetko, čo ste v nej pridali, sa vymaže." action="Áno, vrátiť" onYes={() => { actions.reset(); setAsking(false); toast('Ukážka je znova na začiatku') }} onClose={() => setAsking(false)} />}
    </>
  )
}

export default function AdminApp() {
  useEffect(() => setHelper(null), [])
  const state = useStore()
  useTheme(state.settings.theme)
  const queue = queueOf(state)
  const items = [
    { to: '', label: 'Prehľad', icon: House },
    { to: '/poradovnik', label: 'Poradovník', short: 'Poradie', icon: ListOrdered, count: queue.late.length + queue.onTime.length },
    { to: '/klienti', label: 'Klienti', icon: Users },
    { to: '/doklady', label: 'Doklady', icon: FileStack },
    { to: '/spravy', label: 'Správy', icon: MessageSquare, count: new Set(state.messages.filter((x) => x.from === 'client' && !x.read).map((x) => x.firmId)).size },
  ]
  return (
    <Shell base="/admin" items={items} who="Účtovníčka" notesTo="admin" search={<Palette />} tools={<Link to="/admin/nastavenia" aria-label="Nastavenia" data-tip="Nastavenia" className="tip grid size-[44px] place-items-center rounded-lg hover:bg-coal-2"><Settings size={20} /></Link>}>
      <Routes>
        <Route index element={<Home />} />
        <Route path="poradovnik" element={<Queue />} />
        <Route path="spracovanie/:id" element={<Work />} />
        <Route path="klienti" element={<Clients />} />
        <Route path="klienti/:id" element={<Client />} />
        <Route path="doklady" element={<DocFirms />} />
        <Route path="doklady/:id" element={<FirmDocs />} />
        <Route path="efaktury" element={<Einvoices />} />
        <Route path="spravy/:id?" element={<Messages />} />
        <Route path="objednavky" element={<Orders />} />
        <Route path="objednavky/:id" element={<Order />} />
        <Route path="mzdy" element={<Payroll />} />
        <Route path="prepojenia" element={<Connections />} />
        <Route path="nastavenia" element={<Options />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Shell>
  )
}
