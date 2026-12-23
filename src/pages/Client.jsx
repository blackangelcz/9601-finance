import { useState } from 'react'
import { Navigate, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom'
import { CreditCard, FileStack, House, LogOut, MessageSquare, Plus, Send, Smartphone, UserRound } from 'lucide-react'
import { actions, firmStatus, isLate, now, toast, unpaidLate, useStore } from '../lib/store'
import { CATEGORIES, docCount, fold, money, monthName, plural } from '../lib/format'
import { REGISTRY } from '../lib/seed'
import { Badge, Button, Field, Modal, PageHead, Panel, Shell } from '../components/ui'
import { CAT_ICONS, DocList, DocModal, UploadModal } from '../components/docs'
import Chat from '../components/Chat'

function Ticket({ status, count, onClose }) {
  const { sub, ahead } = status
  return (
    <div className="ticket-edge rise rounded-2xl bg-late px-8 py-6 text-white">
      <p className="font-semibold">{status.key === 'working' ? 'Práve ste na rade' : 'Prosím počkajte, ste v poradí'}</p>
      <div className="mt-2 flex items-end justify-between gap-4">
        <p className="text-7xl font-bold leading-none tabular-nums" aria-label={`Vaše číslo je ${sub.ticket}`}>{sub.ticket}</p>
        <p className="text-right text-sm">{status.key === 'working' ? 'Účtovníčka spracúva vaše doklady.' : ahead ? `Pred vami: ${plural(ahead, 'klient', 'klienti', 'klientov')}` : 'Pred vami už nikto nie je.'}{count ? <><br />Odoslané: {docCount(count)}</> : null}</p>
      </div>
      {onClose && <button type="button" onClick={onClose} className="mt-5 min-h-11 w-full rounded-[10px] bg-white text-sm font-semibold text-late">Rozumiem</button>}
    </div>
  )
}

const MESSAGES = {
  open: ['Termín ešte beží', 'Keď doklady odošlete načas, poradovník sa vás netýka.'],
  missing: ['Termín už uplynul', 'Doklady môžete odoslať, dostanete však poradové číslo.'],
  sent: ['Odoslané načas', 'Účtovníčka má vaše doklady, netreba nič ďalšie.'],
  working: ['Doklady sa spracúvajú', 'Účtovníčka na nich práve pracuje.'],
  done: ['Tento mesiac je hotový', 'Všetky odoslané doklady sú zaúčtované.'],
}

function Home({ firm }) {
  const state = useStore()
  const navigate = useNavigate()
  const [upload, setUpload] = useState(null)
  const [sent, setSent] = useState(null)
  const [pay, setPay] = useState(false)
  const [open, setOpen] = useState(null)
  const docs = state.docs.filter((x) => x.firmId === firm.id)
  const drafts = docs.filter((x) => x.status === 'draft')
  const status = firmStatus(state, firm.id)
  const unpaid = unpaidLate(state, firm.id)
  const ticket = status.sub?.late && status.key !== 'done'
  const { deadlineDay, lateFee } = state.settings
  const left = deadlineDay - now(state).getDate()
  const submit = () => {
    const count = drafts.length
    const sub = actions.submit(firm.id)
    if (sub?.late) setSent(count)
    else toast('Doklady sú odoslané načas')
  }
  const [title, text] = MESSAGES[status.key] || []

  return (
    <>
      <PageHead title={firm.name} text={`Doklady za ${monthName(now(state))}`}>
        <Button icon={Plus} onClick={() => setUpload('invoices')}>Nahrať doklad</Button>
      </PageHead>
      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <Panel className="flex flex-col p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Pripravené na odoslanie</h2>
            <span className="text-3xl font-bold tabular-nums">{drafts.length}</span>
          </div>
          {drafts.length ? (
            <>
              <ul className="my-4 grid gap-1 text-sm text-muted">{drafts.slice(0, 4).map((x) => <li key={x.id} className="truncate">{x.name}</li>)}{drafts.length > 4 && <li>a ďalšie: {drafts.length - 4}</li>}</ul>
              <Button icon={Send} variant={isLate(state) ? 'late' : 'primary'} className="mt-auto w-full" onClick={submit}>Odoslať účtovníčke</Button>
            </>
          ) : <p className="mt-3 text-muted">Všetko, čo ste nahrali, je už odoslané.</p>}
        </Panel>
        {ticket ? <Ticket status={status} /> : (
          <Panel className={`p-5 sm:p-6 ${status.key === 'missing' ? 'border-late/40 bg-late-soft' : ''}`}>
            <p className="text-sm font-semibold text-muted">Termín: do {deadlineDay}. dňa v mesiaci</p>
            <h2 className={`mt-2 text-2xl font-semibold ${status.key === 'missing' ? 'text-late' : ''}`}>{title}</h2>
            <p className="mt-1">{text}</p>
            {status.key === 'open' && <p className="mt-4 text-lg font-semibold text-brand">{left === 0 ? 'Dnes je posledný deň' : `Zostáva: ${plural(left, 'deň', 'dni', 'dní')}`}</p>}
          </Panel>
        )}
      </div>
      {unpaid.length > 0 && lateFee > 0 && (
        <Panel className="mt-4 flex flex-wrap items-center justify-between gap-4 p-5">
          <div><h2 className="font-semibold">Poplatok za neskoré doklady: {money(unpaid.length * lateFee)}</h2><p className="text-sm text-muted">{docCount(unpaid.length)} po {money(lateFee)}</p></div>
          <Button variant="plain" icon={CreditCard} onClick={() => setPay(true)}>Zaplatiť</Button>
        </Panel>
      )}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Object.entries(CATEGORIES).map(([id, label]) => {
          const Icon = CAT_ICONS[id]
          return (
            <button key={id} type="button" onClick={() => navigate(`/klient/doklady?typ=${id}`)} className="flex min-h-24 items-center gap-3 rounded-2xl border border-line bg-white p-4 text-left hover:border-brand">
              <Icon size={22} className="shrink-0 text-brand" aria-hidden /><span><b className="block">{label}</b><span className="text-sm text-muted">{docCount(docs.filter((x) => x.cat === id).length)}</span></span>
            </button>
          )
        })}
      </div>
      <h2 className="mb-3 mt-8 text-xl font-semibold">Posledné doklady</h2>
      <Panel className="overflow-hidden"><DocList docs={docs.slice(0, 5)} onOpen={setOpen} /></Panel>
      {upload && <UploadModal firmId={firm.id} cat={upload} onClose={() => setUpload(null)} />}
      {open && <DocModal id={open} role="client" onClose={() => setOpen(null)} />}
      {sent && ticket && <Modal title="Doklady sú odoslané" onClose={() => setSent(null)}><Ticket status={status} count={sent} onClose={() => setSent(null)} /></Modal>}
      {pay && (
        <Modal title="Zaplatiť poplatok" onClose={() => setPay(false)}>
          <p className="text-4xl font-bold">{money(unpaid.length * lateFee)}</p>
          <p className="mb-5 mt-2 text-muted">Toto je ukážka. Nič sa nezaplatí a žiadne údaje karty nepotrebujeme.</p>
          <div className="grid gap-2">
            {[['Apple Pay', Smartphone], ['Platobná karta', CreditCard]].map(([label, icon]) => <Button key={label} variant="plain" icon={icon} onClick={() => { actions.payFees(firm.id); setPay(false); toast('Ukážka: platba by prebehla teraz') }}>{label}</Button>)}
          </div>
        </Modal>
      )}
    </>
  )
}

function Docs({ firm }) {
  const [params, setParams] = useSearchParams()
  const cat = params.get('typ') || 'all'
  const [upload, setUpload] = useState(false)
  const [open, setOpen] = useState(null)
  const docs = useStore().docs.filter((x) => x.firmId === firm.id && (cat === 'all' || x.cat === cat))
  return (
    <>
      <PageHead title="Doklady"><Button icon={Plus} onClick={() => setUpload(true)}>Nahrať doklad</Button></PageHead>
      <Tabs value={cat} onChange={(id) => setParams(id === 'all' ? {} : { typ: id })} />
      <Panel className="overflow-hidden"><DocList docs={docs} onOpen={setOpen} /></Panel>
      {upload && <UploadModal firmId={firm.id} cat={CATEGORIES[cat] ? cat : 'invoices'} onClose={() => setUpload(false)} />}
      {open && <DocModal id={open} role="client" onClose={() => setOpen(null)} />}
    </>
  )
}

export function Tabs({ value, onChange }) {
  return (
    <div className="mb-4 flex gap-2 overflow-x-auto p-1">
      {[['all', 'Všetko'], ...Object.entries(CATEGORIES)].map(([id, label]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={`min-h-11 shrink-0 rounded-[10px] px-4 text-sm font-semibold ${value === id ? 'bg-ink text-white' : 'border border-line bg-white hover:border-brand'}`}>{label}</button>)}
    </div>
  )
}

function Account({ firm }) {
  const rows = [['Kontakt', firm.contact], ['IČO', firm.ico], ['DIČ', firm.dic], ['Platiteľ DPH', firm.vat ? 'Áno' : 'Nie'], ['Adresa', firm.address], ['Dátum narodenia', firm.birth], ['E-mail', firm.email], ['Telefón', firm.phone]].filter((x) => x[1])
  return (
    <>
      <PageHead title="Účet" />
      <Panel className="p-5 sm:p-6">
        <h2 className="text-xl font-semibold">{firm.name}</h2>
        <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}</dl>
      </Panel>
      <Button variant="plain" icon={LogOut} className="mt-4" onClick={actions.logout}>Odhlásiť sa</Button>
    </>
  )
}

const TYPES = [
  ['company', 'Firma', 's. r. o., a. s. a podobne'],
  ['person', 'Podnikateľ', 'fyzická osoba s IČO'],
  ['private', 'Súkromná osoba', 'fyzická osoba bez IČO'],
]

function Register({ code, onBack }) {
  const [type, setType] = useState(null)
  const [query, setQuery] = useState('')
  const [form, setForm] = useState({ name: '', first: '', last: '', birth: '', ico: '', dic: '', address: '', email: '', phone: '', vat: false })
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const found = query.length > 1 ? REGISTRY.filter((x) => fold(`${x.name} ${x.ico}`).includes(fold(query))) : []
  const submit = (e) => {
    e.preventDefault()
    const { first, last, ...data } = form
    const contact = `${first} ${last}`.trim()
    actions.register({ ...data, type, contact, name: type === 'private' ? contact : data.name || contact }, code)
    toast('Účet je vytvorený')
  }
  if (!type) return (
    <>
      <h1 className="text-3xl font-bold">Kto ste?</h1>
      <div className="mt-6 grid gap-3">{TYPES.map(([id, label, text]) => <button key={id} type="button" onClick={() => setType(id)} className="rounded-xl border border-line p-4 text-left hover:border-brand"><b className="block text-lg">{label}</b><span className="text-sm text-muted">{text}</span></button>)}</div>
      <Button variant="quiet" className="mt-4" onClick={onBack}>Späť</Button>
    </>
  )
  return (
    <form onSubmit={submit} className="grid gap-4">
      <h1 className="text-3xl font-bold">Vaše údaje</h1>
      {type === 'company' && (
        <div>
          <Field label="Nájsť firmu podľa názvu alebo IČO"><input className="field" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Skúste: Breza, Dub, Ořech" /></Field>
          {found.length > 0 && <ul className="mt-2 divide-y divide-line rounded-xl border border-line">{found.map(({ country, ...x }) => <li key={x.ico}><button type="button" className="flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-paper" onClick={() => { setForm({ ...form, ...x }); setQuery('') }}><span><b className="block">{x.name}</b><span className="text-sm text-muted">IČO {x.ico}</span></span><Badge>{country}</Badge></button></li>)}</ul>}
          <p className="mt-1 text-sm text-muted">V ukážke je zoznam vymyslený. Údaje môžete vyplniť aj ručne.</p>
        </div>
      )}
      {type !== 'private' && (
        <>
          <Field label={type === 'company' ? 'Názov firmy' : 'Obchodné meno'}><input className="field" required value={form.name} onChange={set('name')} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="IČO"><input className="field" required inputMode="numeric" value={form.ico} onChange={set('ico')} /></Field>
            <Field label="DIČ"><input className="field" value={form.dic} onChange={set('dic')} /></Field>
          </div>
          <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" className="size-5 accent-brand" checked={form.vat} onChange={(e) => setForm({ ...form, vat: e.target.checked })} />Platiteľ DPH</label>
        </>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Meno"><input className="field" required value={form.first} onChange={set('first')} /></Field>
        <Field label="Priezvisko"><input className="field" required value={form.last} onChange={set('last')} /></Field>
        {type !== 'company' && <Field label="Dátum narodenia"><input className="field" type="date" value={form.birth} onChange={set('birth')} /></Field>}
        <Field label="Telefón"><input className="field" type="tel" value={form.phone} onChange={set('phone')} /></Field>
      </div>
      <Field label="Adresa"><input className="field" value={form.address} onChange={set('address')} /></Field>
      <Field label="E-mail"><input className="field" type="email" required value={form.email} onChange={set('email')} /></Field>
      <div className="flex gap-2"><Button type="submit">Vytvoriť účet</Button><Button variant="plain" onClick={() => setType(null)}>Späť</Button></div>
    </form>
  )
}

function Welcome() {
  const { invites } = useStore()
  const [params] = useSearchParams()
  const [code, setCode] = useState(params.get('pozvanka') || '')
  const [accepted, setAccepted] = useState(false)
  const [error, setError] = useState('')
  const check = (e) => {
    e.preventDefault()
    const invite = invites.find((x) => x.code === code.trim().toUpperCase())
    if (!invite) return setError('Tento kód nepoznáme. V ukážke funguje kód UKAZKA.')
    if (invite.used && invite.code !== 'UKAZKA') return setError('Táto pozvánka už bola použitá.')
    setAccepted(true)
  }
  return (
    <main className="mx-auto min-h-dvh max-w-xl px-4 py-8">
      <p className="mb-8 text-2xl font-bold">9601</p>
      <Panel className="p-5 sm:p-8">
        {accepted ? <Register code={code.trim().toUpperCase()} onBack={() => setAccepted(false)} /> : (
          <>
            <h1 className="text-3xl font-bold">Prístup len na pozvánku</h1>
            <p className="mt-2 text-muted">Kód ste dostali od svojej účtovníčky. Na vyskúšanie použite UKAZKA.</p>
            <form onSubmit={check} className="mt-6 grid gap-3">
              <Field label="Kód pozvánky"><input className="field uppercase" value={code} onChange={(e) => { setCode(e.target.value); setError('') }} required aria-invalid={!!error} /></Field>
              {error && <p role="alert" className="text-sm font-semibold text-late">{error}</p>}
              <Button type="submit">Registrovať sa</Button>
            </form>
            <Button variant="plain" className="mt-3 w-full" onClick={() => actions.login('javor')}>Otvoriť ukážkový účet</Button>
          </>
        )}
      </Panel>
    </main>
  )
}

export default function ClientApp() {
  const state = useStore()
  const [params] = useSearchParams()
  const firm = state.firms.find((x) => x.id === state.session)
  const invite = params.get('pozvanka')
  const pending = invite && state.invites.some((x) => x.code === invite && !x.used)
  if (!firm || pending) return <Welcome />
  const unread = state.messages.filter((x) => x.firmId === firm.id && x.from === 'admin' && !x.read).length
  const items = [
    { to: '', label: 'Prehľad', icon: House },
    { to: '/doklady', label: 'Doklady', icon: FileStack },
    { to: '/spravy', label: 'Správy', icon: MessageSquare, count: unread },
    { to: '/ucet', label: 'Účet', icon: UserRound },
  ]
  return (
    <Shell base="/klient" items={items} who={firm.name} notesTo={firm.id}>
      <Routes>
        <Route index element={<Home firm={firm} />} />
        <Route path="doklady" element={<Docs firm={firm} />} />
        <Route path="spravy" element={<><PageHead title="Správy" text="Priama komunikácia s účtovníčkou" /><Panel><Chat firmId={firm.id} me="client" /></Panel></>} />
        <Route path="ucet" element={<Account firm={firm} />} />
        <Route path="*" element={<Navigate to="/klient" replace />} />
      </Routes>
    </Shell>
  )
}
