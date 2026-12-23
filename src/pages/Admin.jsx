import { useState } from 'react'
import { Link, Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Clock, Copy, Download, FileStack, House, ListOrdered, MessageSquare, Plug, Plus, RotateCcw, Settings, Smartphone, TriangleAlert, Users } from 'lucide-react'
import { actions, firmStatus, flowOf, now, queueOf, toast, unpaidLate, useStore } from '../lib/store'
import { day, dayTime, docCount, fold, money, monthName } from '../lib/format'
import { downloadZip } from '../lib/files'
import { Badge, Button, Confirm, Empty, Modal, PageHead, Panel, SheetTitle, Shell } from '../components/ui'
import { Field, Form, Select } from '../components/fields'
import { DocList, DocModal, UploadModal } from '../components/docs'
import { ArrivalChart, MoneyHero } from '../components/charts'
import Chat from '../components/Chat'
import { Tabs } from './Client'
import { Binder } from '../components/binder'
import Palette from '../components/Palette'
import { useGlide } from '../lib/motion'
import Roll from '../components/Roll'
import Work from './Work'

const STATUS = {
  open: ['grey', 'Čaká sa na doklady'],
  missing: ['late', 'Chýbajú doklady'],
  sent: ['wait', 'Odoslané načas'],
  queue: ['wait', 'V poradí'],
  working: ['wait', 'Spracúva sa'],
  done: ['green', 'Hotovo'],
}
const FirmBadge = ({ status }) => {
  const [tone, label] = STATUS[status.key]
  return <Badge tone={tone}>{label}{status.key === 'queue' ? `: ${status.sub.ticket}` : ''}</Badge>
}

function RemindModal({ firm, onClose }) {
  const { settings } = useStore()
  const [text, setText] = useState(`Dobrý deň, chýbajú nám vaše doklady za tento mesiac. Termín je do ${settings.deadlineDay}. dňa. 9601`)
  return (
    <Modal title={`SMS pre: ${firm.name}`} onClose={onClose}>
      <Form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); actions.remind(firm.id, text); toast('Ukážka: SMS sa zapísala, nič sa neodoslalo'); onClose() }}>
        <Field label="Text správy"><textarea className="field min-h-32" required value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <p className="text-sm text-muted">V ukážke sa skutočná SMS neodošle. Klient uvidí oznámenie v aplikácii.</p>
        <Button type="submit" icon={Smartphone}>Pripomenúť</Button>
      </Form>
    </Modal>
  )
}

const SEGMENTS = [
  ['done', 'Hotovo', '#2fae74', Check],
  ['wait', 'Čaká', '#f0b429', Clock],
  ['missing', 'Chýba', '#ee5a63', TriangleAlert],
]
const groupOf = (key) => (key === 'done' ? 'done' : ['missing', 'open'].includes(key) ? 'missing' : 'wait')

function ClosingHero({ rows, counts, deadline }) {
  const groups = Object.fromEntries(SEGMENTS.map(([id]) => [id, rows.filter((x) => groupOf(x.status.key) === id).length]))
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

function Home() {
  const state = useStore()
  const navigate = useNavigate()
  const [remind, setRemind] = useState(null)
  const queue = queueOf(state)
  const today = now(state)
  const rows = state.firms.map((firm) => ({ firm, status: firmStatus(state, firm.id) }))
  const missing = rows.filter((x) => groupOf(x.status.key) === 'missing')
  const waiting = useGlide(missing.map((x) => x.firm.id).join())
  const line = [...queue.onTime, ...queue.late]
  const next = line.find((x) => x.status === 'working') || line[0]
  const nextDocs = state.docs.filter((x) => x.subId === next?.id && x.status !== 'posted')
  const counts = Array(new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()).fill(0)
  queue.subs.forEach((x) => { counts[new Date(x.at).getDate() - 1] += state.docs.filter((d) => d.subId === x.id).length })
  return (
    <>
      <PageHead title="Mesačná uzávierka" text={monthName(today)} hero={<ClosingHero rows={rows} counts={counts} deadline={state.settings.deadlineDay} />} />
      <Panel className="flex flex-wrap items-center justify-between gap-6 p-5 sm:p-8">
        {next ? (
          <>
            <div><p className="font-semibold text-muted">{next.status === 'working' ? 'Rozpracované' : 'Na rade je'}</p><h2 className="text-[2rem] font-bold leading-tight tracking-tight">{state.firms.find((x) => x.id === next.firmId).name}</h2><p className="mt-1 text-muted">{docCount(nextDocs.length)} na zaúčtovanie, odoslané {dayTime(next.at)}</p></div>
            <Button big icon={ArrowRight} onClick={() => navigate(`/admin/spracovanie/${next.id}`)}>{next.status === 'working' ? 'Pokračovať' : 'Spracovať'}</Button>
          </>
        ) : <div><h2 className="text-[1.75rem] font-bold tracking-tight">Nikto nečaká</h2><p className="text-muted">Všetky odoslané doklady sú zaúčtované.</p></div>}
      </Panel>
      <SheetTitle>Šanóny za tento mesiac</SheetTitle>
      <Panel className="px-4 pb-5 pt-2 sm:px-6">
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(8.25rem,44%),1fr))] gap-x-0">{rows.map(({ firm, status }) => {
          const docs = state.docs.filter((x) => queue.subs.some((s) => s.id === x.subId && s.firmId === firm.id))
          const look = groupOf(status.key)
          return <li key={firm.id} className="border-b-[10px] border-[#b9a287] px-1.5"><Link to={look === 'wait' ? `/admin/spracovanie/${status.sub.id}` : `/admin/klienti/${firm.id}`} className="block rounded-lg"><Binder id={firm.id} name={firm.name} look={look} total={docs.length} posted={docs.filter((x) => x.status === 'posted').length} /></Link></li>
        })}</ul>
      </Panel>
      <SheetTitle>Komu chýbajú doklady</SheetTitle>
      <Panel>
        {!missing.length && <Empty title="Všetci klienti už doklady poslali" />}
        <ul ref={waiting} className="relative divide-y divide-line">{missing.map(({ firm, status }) => (
          <li key={firm.id} data-id={firm.id} className="flex flex-wrap items-center gap-3 px-5 py-4 sm:px-7">
            <span className="min-w-44 flex-1"><Link to={`/admin/klienti/${firm.id}`} className="text-lg font-bold hover:underline">{firm.name}</Link><span className="block text-muted">{firm.contact}</span></span>
            <FirmBadge status={status} /><Button variant="plain" icon={Smartphone} onClick={() => setRemind(firm)}>Pripomenúť</Button>
          </li>
        ))}</ul>
      </Panel>
      {remind && <RemindModal firm={remind} onClose={() => setRemind(null)} />}
    </>
  )
}

function QueueList({ subs, empty }) {
  const state = useStore()
  const navigate = useNavigate()
  const list = useGlide(subs.map((x) => x.id).join())
  if (!subs.length) return <Panel><Empty title={empty} /></Panel>
  return (
    <Panel className="overflow-hidden"><ul ref={list} className="relative divide-y divide-line">{subs.map((sub) => {
      const firm = state.firms.find((x) => x.id === sub.firmId)
      const docs = state.docs.filter((x) => x.subId === sub.id)
      return (
        <li key={sub.id} data-id={sub.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 bg-surface px-5 py-4 sm:px-7">
          {sub.late && <span className="w-10 text-center text-[2.625rem] font-extrabold leading-none tabular-nums" aria-label={`Poradie ${sub.ticket}`}>{sub.ticket}</span>}
          <div className="min-w-44 flex-1"><Link to={`/admin/klienti/${firm.id}`} className="text-lg font-bold hover:underline">{firm.name}</Link><p className="text-muted">{docCount(docs.length)}, odoslané {dayTime(sub.at)}</p></div>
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

function InviteModal({ onClose }) {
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
        <Form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); setLink(`${window.location.origin}/klient?pozvanka=${actions.invite(email)}`) }}><Field label="E-mail klienta"><input className="field" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field><Button type="submit">Vytvoriť pozvánku</Button></Form>
      )}
    </Modal>
  )
}

function Clients() {
  const state = useStore()
  const [query, setQuery] = useState('')
  const [invite, setInvite] = useState(false)
  const firms = state.firms.filter((x) => fold(`${x.name} ${x.ico} ${x.contact}`).includes(fold(query)))
  const list = useGlide(firms.map((x) => x.id).join())
  return (
    <>
      <PageHead title="Klienti"><Button icon={Plus} onClick={() => setInvite(true)}>Pozvať klienta</Button></PageHead>
      <input className="field mb-4 max-w-md" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Hľadať podľa mena alebo IČO" aria-label="Hľadať klienta" />
      <Panel className="overflow-hidden">
        {!firms.length && <Empty title="Žiadny klient nezodpovedá hľadaniu" />}
        <ul ref={list} className="relative divide-y divide-line">{firms.map((firm) => (
          <li key={firm.id} data-id={firm.id}><Link to={`/admin/klienti/${firm.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3.5 hover:bg-paper"><span className="min-w-40 flex-1"><b className="block text-lg">{firm.name}</b><span className="text-muted">{firm.contact}{firm.ico ? `, IČO ${firm.ico}` : ''}</span></span><span className="hidden w-44 text-right md:block"><b className="block text-lg tabular-nums">{money(flowOf(state, firm).income + flowOf(state, firm).expense)}</b><span className="text-sm text-muted">suma dokladov</span></span><span className="flex w-52 md:justify-end"><FirmBadge status={firmStatus(state, firm.id)} /></span></Link></li>
        ))}</ul>
      </Panel>
      {invite && <InviteModal onClose={() => setInvite(false)} />}
    </>
  )
}

function Client() {
  const { id } = useParams()
  const state = useStore()
  const navigate = useNavigate()
  const firm = state.firms.find((x) => x.id === id)
  const [cat, setCat] = useState('all')
  const [open, setOpen] = useState(null)
  const [upload, setUpload] = useState(false)
  const [remind, setRemind] = useState(false)
  if (!firm) return <Navigate to="/admin/klienti" replace />
  const visible = state.docs.filter((x) => x.firmId === id && x.status !== 'draft')
  const docs = visible.filter((x) => cat === 'all' || x.cat === cat)
  const fees = unpaidLate(state, id).length * state.settings.lateFee
  const info = [['Kontakt', firm.contact], ['E-mail', firm.email], ['Telefón', firm.phone], ['IČO', firm.ico], ['DIČ', firm.dic], ['Platiteľ DPH', firm.vat ? 'Áno' : 'Nie'], ['Adresa', firm.address], ['Neuhradený poplatok', fees ? money(fees) : null]].filter((x) => x[1])
  return (
    <>
      <PageHead title={firm.name} text={monthName(now(state))} hero={<MoneyHero flow={flowOf(state, firm)} />} back={<Link to="/admin/klienti" className="mb-2 inline-flex min-h-11 items-center gap-2 font-semibold text-fog hover:text-white"><ArrowLeft size={19} />Klienti</Link>}><Button icon={Plus} onClick={() => setUpload(true)}>Nahrať klientovi</Button></PageHead>
      <Panel className="mb-6 p-5 sm:p-7">
        <div className="mb-6 flex flex-wrap items-center gap-3"><FirmBadge status={firmStatus(state, id)} /><span className="grow" /><Button variant="plain" icon={MessageSquare} onClick={() => navigate(`/admin/spravy/${id}`)}>Napísať</Button><Button variant="plain" icon={Smartphone} onClick={() => setRemind(true)}>Pripomenúť</Button><Button variant="plain" icon={Download} disabled={!docs.length} onClick={() => downloadZip(docs, state.firms, `${firm.name}-doklady`)}>Stiahnuť doklady</Button></div>
        <dl className="grid gap-4 sm:grid-cols-2 wide:grid-cols-4">{info.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-[0.9375rem] text-muted">{k}</dt><dd className="break-words font-bold">{v}</dd></div>)}</dl>
      </Panel>
      <Tabs value={cat} onChange={setCat} />
      <Panel className="overflow-hidden"><DocList docs={docs} onOpen={setOpen} empty="Klient sem zatiaľ nič neposlal" /></Panel>
      {open && <DocModal id={open} role="admin" onClose={() => setOpen(null)} />}
      {upload && <UploadModal firmId={id} by="admin" cat="payroll" onClose={() => setUpload(false)} />}
      {remind && <RemindModal firm={firm} onClose={() => setRemind(false)} />}
    </>
  )
}

function Docs() {
  const state = useStore()
  const [cat, setCat] = useState('all')
  const [query, setQuery] = useState('')
  const [params, setParams] = useSearchParams()
  const open = params.get('doklad')
  const setOpen = (id) => setParams(id ? { doklad: id } : {})
  const docs = state.docs.filter((x) => x.status !== 'draft' && (cat === 'all' || x.cat === cat) && fold(`${x.name} ${x.partner} ${x.number} ${state.firms.find((f) => f.id === x.firmId)?.name}`).includes(fold(query)))
  return (
    <>
      <PageHead title="Doklady" text="Od všetkých klientov"><Button icon={Download} disabled={!docs.length} onClick={() => downloadZip(docs, state.firms, '9601-doklady')}>Stiahnuť zobrazené</Button></PageHead>
      <input className="field mb-3 max-w-md" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Hľadať klienta, partnera alebo číslo" aria-label="Hľadať doklad" />
      <Tabs value={cat} onChange={setCat} />
      <Panel className="overflow-hidden"><DocList docs={docs} onOpen={setOpen} showFirm empty="Žiadny doklad nezodpovedá výberu" /></Panel>
      {open && <DocModal id={open} role="admin" onClose={() => setOpen(null)} />}
    </>
  )
}

function Messages() {
  const { id } = useParams()
  const state = useStore()
  const last = (firm) => state.messages.filter((x) => x.firmId === firm.id).at(-1)
  const firms = [...state.firms].sort((a, b) => (last(b)?.at || '').localeCompare(last(a)?.at || ''))
  const active = state.firms.find((x) => x.id === id)
  return (
    <>
      <PageHead title="Správy" />
      <Panel className="grid overflow-hidden md:grid-cols-[280px_1fr]">
        <ul className={`max-h-[60dvh] divide-y divide-line overflow-y-auto border-line md:block md:border-r ${active ? 'hidden' : ''}`}>{firms.map((firm) => {
          const unread = state.messages.some((x) => x.firmId === firm.id && x.from === 'client' && !x.read)
          return <li key={firm.id}><Link to={`/admin/spravy/${firm.id}`} className={`block px-4 py-3 ${id === firm.id ? 'bg-brand-soft' : 'hover:bg-paper'}`}><span className="flex items-center justify-between gap-2 font-semibold"><span className="truncate">{firm.name}</span>{unread && <Badge tone="late">Nová</Badge>}</span><span className="block truncate text-sm text-muted">{last(firm)?.text || 'Bez správ'}</span></Link></li>
        })}</ul>
        {active ? <div className="min-w-0"><div className="flex items-center gap-2 border-b border-line px-4 py-3 font-semibold"><Link to="/admin/spravy" aria-label="Späť na zoznam" className="grid size-9 place-items-center md:hidden"><ArrowLeft size={18} /></Link>{active.name}</div><Chat key={id} firmId={id} me="admin" /></div> : <div className="hidden place-items-center md:grid"><Empty title="Vyberte klienta">Otvorí sa vám spoločná konverzácia.</Empty></div>}
      </Panel>
    </>
  )
}

const LINKS = [
  ['ALFA plus', 'Prijaté faktúry cez KROS Digitálnu kanceláriu, odtiaľ import do ALFA plus.', 'Overiť na vašej verzii'],
  ['KROS Fakturácia', 'Faktúry klientov, ktorí ju používajú, cez oficiálne rozhranie KROS.', 'Dá sa napojiť'],
  ['e-faktúra', 'Odoslanie a príjem cez certifikovaného digitálneho poštára.', 'Dá sa napojiť'],
  ['OLYMP', 'Podklady k mzdám ako súbor na import.', 'Len cez súbor'],
  ['Finančná správa', 'Pripravený súbor XML, ktorý skontrolujete a odošlete v eDane.', 'Odosielate vy'],
  ['SMS a e-mail', 'Pripomienky termínu a upozornenia na správy.', 'Dá sa napojiť'],
]

function Connections() {
  const state = useStore()
  const ready = state.docs.filter((x) => x.status === 'posted' && x.by === 'client' && !x.transferred)
  return (
    <>
      <PageHead title="Prepojenia" text="V ukážke nie je nič skutočne napojené. Takto by to fungovalo." />
      <Panel className="mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
        <div><h2 className="text-xl font-semibold">Preniesť do ALFA plus</h2><p className="text-muted">{ready.length ? `Pripravené: ${docCount(ready.length)}` : 'Všetky zaúčtované doklady sú prenesené.'}</p></div>
        <Button disabled={!ready.length} onClick={() => { actions.transfer(ready.map((x) => x.id)); toast('Ukážka: doklady by sa teraz preniesli') }}>Preniesť doklady</Button>
      </Panel>
      <Panel><ul className="divide-y divide-line">{LINKS.map(([name, text, label]) => <li key={name} className="flex flex-wrap items-center gap-3 px-5 py-4"><div className="min-w-56 flex-1"><b className="font-semibold">{name}</b><p className="text-sm text-muted">{text}</p></div><Badge tone={label === 'Dá sa napojiť' ? 'green' : 'grey'}>{label}</Badge></li>)}</ul></Panel>
      <SheetTitle>Upozornenia z ukážky</SheetTitle>
      <Panel>{state.outbox.length ? <ul className="divide-y divide-line">{state.outbox.map((x) => <li key={x.id} className="px-5 py-3"><p><b>{x.type}</b> pre {state.firms.find((f) => f.id === x.firmId)?.name}, {dayTime(x.at)}</p><p className="text-sm text-muted">{x.text}</p></li>)}</ul> : <Empty title="Zatiaľ žiadne">Objavia sa tu SMS a e-maily, ktoré by odišli.</Empty>}</Panel>
    </>
  )
}

const DAY_OPTIONS = Array.from({ length: 28 }, (_, i) => [i + 1, `${i + 1}.`])
const FEE_OPTIONS = [0, 0.01, 0.1, 0.5, 1].map((x) => [x, x ? money(x) : 'Bez poplatku'])

function Options() {
  const [asking, setAsking] = useState(false)
  const state = useStore()
  const navigate = useNavigate()
  const { deadlineDay, lateFee, simDay } = state.settings
  return (
    <>
      <PageHead title="Nastavenia"><Button variant="plain" icon={Plug} onClick={() => navigate('/admin/prepojenia')}>Prepojenia s KROS a ďalšími</Button></PageHead>
      <Panel className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
        <Select label="Termín na doklady (deň v mesiaci)" value={deadlineDay} options={DAY_OPTIONS} onChange={(x) => actions.setSettings({ deadlineDay: x })} />
        <Select label="Poplatok za neskorý doklad" value={lateFee} options={FEE_OPTIONS} onChange={(x) => actions.setSettings({ lateFee: x })} />
      </Panel>
      <SheetTitle>Predvádzanie ukážky</SheetTitle>
      <Panel className="p-5 sm:p-6">
        <p className="mb-3 text-muted">Aplikácia sa teraz správa, akoby bolo {day(now(state))}.</p>
        <div className="flex flex-wrap gap-2">{[[10, 'Pred termínom (10.)'], [18, 'Po termíne (18.)'], [null, 'Skutočný dátum']].map(([value, label]) => <Button key={label} variant={simDay === value ? 'primary' : 'plain'} aria-pressed={simDay === value} onClick={() => actions.setSettings({ simDay: value })}>{label}</Button>)}</div>
        <Button variant="quiet" icon={RotateCcw} className="mt-5" onClick={() => setAsking(true)}>Vrátiť ukážku na začiatok</Button>
      </Panel>
      {asking && <Confirm title="Vrátiť ukážku na začiatok?" text="Všetko, čo ste v nej pridali, sa vymaže." action="Áno, vrátiť" onYes={() => { actions.reset(); setAsking(false); toast('Ukážka je znova na začiatku') }} onClose={() => setAsking(false)} />}
    </>
  )
}

export default function AdminApp() {
  const state = useStore()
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
        <Route path="doklady" element={<Docs />} />
        <Route path="spravy/:id?" element={<Messages />} />
        <Route path="prepojenia" element={<Connections />} />
        <Route path="nastavenia" element={<Options />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Shell>
  )
}
