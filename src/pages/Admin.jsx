import { useState } from 'react'
import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Copy, Download, FileStack, House, ListOrdered, MessageSquare, Play, Plug, Plus, RotateCcw, Settings, Smartphone, Users } from 'lucide-react'
import { actions, firmStatus, now, queueOf, toast, unpaidLate, useStore } from '../lib/store'
import { day, dayTime, docCount, fold, money, monthName } from '../lib/format'
import { downloadZip } from '../lib/files'
import { Badge, Button, Empty, Field, Modal, PageHead, Panel, Shell } from '../components/ui'
import { DocList, DocModal, UploadModal } from '../components/docs'
import Chat from '../components/Chat'
import { Tabs } from './Client'

const STATUS = {
  open: ['grey', 'Čaká sa na doklady'],
  missing: ['late', 'Chýbajú doklady'],
  sent: ['green', 'Odoslané načas'],
  queue: ['late', 'V poradí'],
  working: ['green', 'Spracúva sa'],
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
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); actions.remind(firm.id, text); toast('Ukážka: SMS sa zapísala, nič sa neodoslalo'); onClose() }}>
        <Field label="Text správy"><textarea className="field min-h-32" required value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <p className="text-sm text-muted">V ukážke sa skutočná SMS neodošle. Klient uvidí oznámenie v aplikácii.</p>
        <Button type="submit" icon={Smartphone}>Pripomenúť</Button>
      </form>
    </Modal>
  )
}

function Home() {
  const state = useStore()
  const navigate = useNavigate()
  const [remind, setRemind] = useState(null)
  const queue = queueOf(state)
  const rows = state.firms.map((firm) => ({ firm, status: firmStatus(state, firm.id) }))
  const missing = rows.filter((x) => ['missing', 'open'].includes(x.status.key))
  const stats = [
    ['Čaká na spracovanie', queue.late.length + queue.onTime.length, '/admin/poradovnik'],
    ['Z toho po termíne', queue.late.length, '/admin/poradovnik'],
    ['Ešte neposlali nič', missing.length, '/admin/klienti'],
    ['Hotovo', rows.filter((x) => x.status.key === 'done').length, '/admin/klienti'],
  ]
  return (
    <>
      <PageHead title="Prehľad" text={`Obdobie ${monthName(now(state))}, termín do ${state.settings.deadlineDay}. dňa`}><Button icon={ListOrdered} onClick={() => navigate('/admin/poradovnik')}>Spracovať doklady</Button></PageHead>
      <Panel className="grid grid-cols-2 overflow-hidden lg:grid-cols-4">
        {stats.map(([label, value, to]) => <Link key={label} to={to} className="p-5 hover:bg-paper"><span className="block text-4xl font-bold tabular-nums">{value}</span><span className="text-sm text-muted">{label}</span></Link>)}
      </Panel>
      <h2 className="mb-3 mt-8 text-xl font-semibold">Kto ešte neposlal doklady</h2>
      <Panel>
        {!missing.length && <Empty title="Všetci klienti už doklady poslali" />}
        <ul className="divide-y divide-line">{missing.map(({ firm, status }) => (
          <li key={firm.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <Link to={`/admin/klienti/${firm.id}`} className="min-w-40 flex-1 font-semibold hover:text-brand">{firm.name}</Link>
            <FirmBadge status={status} /><Button variant="plain" icon={Smartphone} onClick={() => setRemind(firm)}>Pripomenúť</Button>
          </li>
        ))}</ul>
      </Panel>
      {remind && <RemindModal firm={remind} onClose={() => setRemind(null)} />}
    </>
  )
}

function QueueRow({ sub }) {
  const state = useStore()
  const firm = state.firms.find((x) => x.id === sub.firmId)
  const docs = state.docs.filter((x) => x.subId === sub.id)
  return (
    <li className="flex flex-wrap items-center gap-4 px-5 py-4">
      {sub.late && <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-late text-2xl font-bold tabular-nums text-white" aria-label={`Poradie ${sub.ticket}`}>{sub.ticket}</span>}
      <div className="min-w-40 flex-1">
        <Link to={`/admin/klienti/${firm.id}`} className="font-semibold hover:text-brand">{firm.name}</Link>
        <p className="text-sm text-muted">{docCount(docs.length)}, odoslané {dayTime(sub.at)}</p>
      </div>
      {sub.status === 'waiting'
        ? <Button variant="plain" icon={Play} onClick={() => actions.startSub(sub.id)}>Začať</Button>
        : <><Badge tone="green">Spracúva sa</Badge><Button icon={Check} onClick={() => { actions.finishSub(sub.id); toast(`${firm.name}: zaúčtované`) }}>Zaúčtované</Button></>}
    </li>
  )
}

function Queue() {
  const { late, onTime } = queueOf(useStore())
  return (
    <>
      <PageHead title="Poradovník" text="Kto poslal načas, má prednosť. Ostatní idú podľa čísla." />
      <h2 className="mb-3 text-xl font-semibold">Načas</h2>
      <Panel>{onTime.length ? <ul className="divide-y divide-line">{onTime.map((x) => <QueueRow key={x.id} sub={x} />)}</ul> : <Empty title="Nikto tu nečaká" />}</Panel>
      <h2 className="mb-3 mt-8 text-xl font-semibold">Po termíne</h2>
      <Panel>{late.length ? <ul className="divide-y divide-line">{late.map((x) => <QueueRow key={x.id} sub={x} />)}</ul> : <Empty title="Poradovník je prázdny" />}</Panel>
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
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); setLink(`${window.location.origin}/klient?pozvanka=${actions.invite(email)}`) }}><Field label="E-mail klienta"><input className="field" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field><Button type="submit">Vytvoriť pozvánku</Button></form>
      )}
    </Modal>
  )
}

function Clients() {
  const state = useStore()
  const [query, setQuery] = useState('')
  const [invite, setInvite] = useState(false)
  const firms = state.firms.filter((x) => fold(`${x.name} ${x.ico} ${x.contact}`).includes(fold(query)))
  return (
    <>
      <PageHead title="Klienti"><Button icon={Plus} onClick={() => setInvite(true)}>Pozvať klienta</Button></PageHead>
      <input className="field mb-4 max-w-md" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Hľadať podľa mena alebo IČO" aria-label="Hľadať klienta" />
      <Panel className="overflow-hidden">
        {!firms.length && <Empty title="Žiadny klient nezodpovedá hľadaniu" />}
        <ul className="divide-y divide-line">{firms.map((firm) => (
          <li key={firm.id}><Link to={`/admin/klienti/${firm.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3.5 hover:bg-paper"><span className="min-w-40 flex-1"><b className="block font-semibold">{firm.name}</b><span className="text-sm text-muted">{firm.contact}{firm.ico ? `, IČO ${firm.ico}` : ''}</span></span><FirmBadge status={firmStatus(state, firm.id)} /></Link></li>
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
      <Link to="/admin/klienti" className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft size={17} />Klienti</Link>
      <PageHead title={firm.name}><Button icon={Plus} onClick={() => setUpload(true)}>Nahrať klientovi</Button></PageHead>
      <Panel className="mb-6 p-5">
        <div className="mb-4 flex flex-wrap items-center gap-2"><FirmBadge status={firmStatus(state, id)} /><Button variant="quiet" icon={MessageSquare} onClick={() => navigate(`/admin/spravy/${id}`)}>Napísať</Button><Button variant="quiet" icon={Smartphone} onClick={() => setRemind(true)}>Pripomenúť</Button><Button variant="quiet" icon={Download} disabled={!docs.length} onClick={() => downloadZip(docs, state.firms, `${firm.name}-doklady`)}>Stiahnuť doklady</Button></div>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{info.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-sm text-muted">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}</dl>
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
  const [open, setOpen] = useState(null)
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
      <h2 className="mb-3 mt-8 text-xl font-semibold">Upozornenia z ukážky</h2>
      <Panel>{state.outbox.length ? <ul className="divide-y divide-line">{state.outbox.map((x) => <li key={x.id} className="px-5 py-3"><p><b>{x.type}</b> pre {state.firms.find((f) => f.id === x.firmId)?.name}, {dayTime(x.at)}</p><p className="text-sm text-muted">{x.text}</p></li>)}</ul> : <Empty title="Zatiaľ žiadne">Objavia sa tu SMS a e-maily, ktoré by odišli.</Empty>}</Panel>
    </>
  )
}

function Options() {
  const state = useStore()
  const { deadlineDay, lateFee, simDay } = state.settings
  return (
    <>
      <PageHead title="Nastavenia" />
      <Panel className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
        <Field label="Termín na doklady (deň v mesiaci)"><select className="field" value={deadlineDay} onChange={(e) => actions.setSettings({ deadlineDay: Number(e.target.value) })}>{Array.from({ length: 28 }, (_, i) => <option key={i} value={i + 1}>{i + 1}.</option>)}</select></Field>
        <Field label="Poplatok za neskorý doklad"><select className="field" value={lateFee} onChange={(e) => actions.setSettings({ lateFee: Number(e.target.value) })}>{[0, 0.01, 0.1, 0.5, 1].map((x) => <option key={x} value={x}>{x ? money(x) : 'Bez poplatku'}</option>)}</select></Field>
      </Panel>
      <h2 className="mb-3 mt-8 text-xl font-semibold">Predvádzanie ukážky</h2>
      <Panel className="p-5 sm:p-6">
        <p className="mb-3 text-muted">Aplikácia sa teraz správa, akoby bolo {day(now(state))}.</p>
        <div className="flex flex-wrap gap-2">{[[10, 'Pred termínom (10.)'], [18, 'Po termíne (18.)'], [null, 'Skutočný dátum']].map(([value, label]) => <Button key={label} variant={simDay === value ? 'primary' : 'plain'} aria-pressed={simDay === value} onClick={() => actions.setSettings({ simDay: value })}>{label}</Button>)}</div>
        <Button variant="quiet" icon={RotateCcw} className="mt-5" onClick={() => { if (window.confirm('Vrátiť ukážku na začiatok? Všetko, čo ste v nej pridali, sa vymaže.')) { actions.reset(); toast('Ukážka je znova na začiatku') } }}>Vrátiť ukážku na začiatok</Button>
      </Panel>
    </>
  )
}

export default function AdminApp() {
  const state = useStore()
  const queue = queueOf(state)
  const items = [
    { to: '', label: 'Prehľad', icon: House },
    { to: '/poradovnik', label: 'Poradovník', icon: ListOrdered, count: queue.late.length + queue.onTime.length },
    { to: '/klienti', label: 'Klienti', icon: Users },
    { to: '/doklady', label: 'Doklady', icon: FileStack },
    { to: '/spravy', label: 'Správy', icon: MessageSquare, count: new Set(state.messages.filter((x) => x.from === 'client' && !x.read).map((x) => x.firmId)).size },
    { to: '/prepojenia', label: 'Prepojenia', icon: Plug },
    { to: '/nastavenia', label: 'Nastavenia', icon: Settings },
  ]
  return (
    <Shell base="/admin" items={items} who="Účtovníčka" notesTo="admin" strip>
      <Routes>
        <Route index element={<Home />} />
        <Route path="poradovnik" element={<Queue />} />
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
