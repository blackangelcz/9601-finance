import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom'
import { CreditCard, FileStack, House, LogOut, MessageSquare, Plus, Send, Smartphone, UserRound } from 'lucide-react'
import { actions, firmStatus, flowOf, now, toast, unpaidLate, useStore } from '../lib/store'
import { CATEGORIES, docCount, fold, money, monthName, plural } from '../lib/format'
import { REGISTRY } from '../lib/seed'
import { Badge, Button, Modal, PageHead, Panel, SheetTitle, Shell } from '../components/ui'
import { Checkbox, DateField, Field, Form, Problem } from '../components/fields'
import { CAT_ICONS, DocList, DocModal, UploadModal } from '../components/docs'
import { MoneyHero } from '../components/charts'
import Chat from '../components/Chat'
import Flip from '../components/Flip'
import Month from '../components/Month'

function Ticket({ status, onClose }) {
  const { sub, ahead, serving } = status
  const working = status.key === 'working'
  return (
    <div className="ticket print flex h-full flex-col rounded-xl bg-signal text-night">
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

const MESSAGES = {
  open: ['Termín ešte beží', 'Keď doklady odošlete načas, na nič nečakáte.'],
  missing: ['Termín už uplynul', 'Doklady odoslať môžete, dostanete však poradové číslo.'],
  sent: ['Odoslané načas', 'Účtovníčka má vaše doklady, netreba nič ďalšie.'],
  working: ['Doklady sa spracúvajú', 'Účtovníčka na nich práve pracuje.'],
  done: ['Tento mesiac je hotový', 'Všetky odoslané doklady sú zaúčtované.'],
}
const STEPS = ['Nahrané', 'Odoslané', 'Spracúva sa', 'Zaúčtované']

function Steps({ current }) {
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

function Home({ firm }) {
  const state = useStore()
  const navigate = useNavigate()
  const [upload, setUpload] = useState(false)
  const [sent, setSent] = useState(false)
  const [pay, setPay] = useState(false)
  const [open, setOpen] = useState(null)
  const docs = state.docs.filter((x) => x.firmId === firm.id)
  const drafts = docs.filter((x) => x.status === 'draft')
  const status = firmStatus(state, firm.id)
  const unpaid = unpaidLate(state, firm.id)
  const ticket = status.sub?.late && status.key !== 'done'
  const { deadlineDay, lateFee } = state.settings
  const left = deadlineDay - now(state).getDate()
  const step = drafts.length || !status.sub ? 0 : { queue: 1, sent: 1, working: 2, done: 3 }[status.key]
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
        {ticket ? <Ticket key={status.sub.id} status={status} /> : (
          <Panel className="p-5 sm:p-7">
            <Badge tone={{ missing: 'late', open: 'wait', working: 'wait' }[status.key] || 'green'}>Termín do {deadlineDay}. dňa</Badge>
            <h2 className="mt-4 text-[1.75rem] font-bold leading-tight tracking-tight">{title}</h2>
            <p className="mt-2 text-muted">{text}</p>
            {status.key === 'open' && <p className="mt-4 text-xl font-bold">{left === 0 ? 'Dnes je posledný deň' : `Zostáva: ${plural(left, 'deň', 'dni', 'dní')}`}</p>}
          </Panel>
        )}
      </div>
      {unpaid.length > 0 && lateFee > 0 && (
        <Panel className="mt-4 flex flex-wrap items-center justify-between gap-4 p-5 sm:px-7">
          <div><h2 className="text-lg font-bold">Poplatok za neskoré doklady: {money(unpaid.length * lateFee)}</h2><p className="text-muted">{docCount(unpaid.length)} po {money(lateFee)}</p></div>
          <Button variant="dark" icon={CreditCard} onClick={() => setPay(true)}>Zaplatiť</Button>
        </Panel>
      )}
      <div className="grid gap-x-4 wide:grid-cols-[1.7fr_1fr]">
        <div className="min-w-0">
          <SheetTitle>Posledné pohyby</SheetTitle>
          <Panel className="overflow-hidden"><DocList docs={docs.slice(0, 6)} onOpen={setOpen} /></Panel>
          <SheetTitle>Podľa druhu</SheetTitle>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Object.entries(CATEGORIES).map(([id, label]) => {
            const Icon = CAT_ICONS[id]
            return <li key={id}><button type="button" onClick={() => navigate(`/klient/doklady?typ=${id}`)} className="w-full rounded-xl bg-surface p-4 text-left shadow-[0_1px_2px_rgb(20_25_30/0.12)] hover:shadow-[inset_0_0_0_2px_var(--color-edge)]"><span className="flex items-center justify-between"><Icon size={25} aria-hidden /><span className="text-3xl font-bold tabular-nums">{docs.filter((x) => x.cat === id).length}</span></span><b className="mt-3 block text-lg">{label}</b></button></li>
          })}</ul>
        </div>
        <div className="min-w-0"><SheetTitle>Kalendár</SheetTitle><Month docs={docs} onOpen={setOpen} /></div>
      </div>
      {upload && <UploadModal firmId={firm.id} onClose={() => setUpload(false)} />}
      {open && <DocModal id={open} role="client" onClose={() => setOpen(null)} />}
      {sent && ticket && <Modal title="Doklady sú odoslané" onClose={() => setSent(false)}><Ticket status={status} onClose={() => setSent(false)} /></Modal>}
      {pay && (
        <Modal title="Zaplatiť poplatok" onClose={() => setPay(false)}>
          <p className="text-5xl font-bold tracking-tight">{money(unpaid.length * lateFee)}</p>
          <p className="mb-5 mt-2 text-muted">Toto je ukážka. Nič sa nezaplatí a žiadne údaje karty nepotrebujeme.</p>
          <div className="grid gap-2">
            {[['Apple Pay', Smartphone, 'dark'], ['Platobná karta', CreditCard, 'plain']].map(([label, icon, variant]) => <Button key={label} big className="w-full" variant={variant} icon={icon} onClick={() => { actions.payFees(firm.id); setPay(false); toast('Ukážka: platba by prebehla teraz') }}>{label}</Button>)}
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
      {[['all', 'Všetko'], ...Object.entries(CATEGORIES)].map(([id, label]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={`min-h-12 shrink-0 rounded-lg px-5 font-bold ${value === id ? 'bg-brand text-onbrand' : 'bg-surface hover:bg-brand-soft'}`}>{label}</button>)}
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
      <div className="mt-6 grid gap-3">{TYPES.map(([id, label, text]) => <button key={id} type="button" onClick={() => setType(id)} className="rounded-lg border-[1.5px] border-edge p-4 text-left hover:border-brand"><b className="block text-lg">{label}</b><span className="text-sm text-muted">{text}</span></button>)}</div>
      <Button variant="quiet" className="mt-4" onClick={onBack}>Späť</Button>
    </>
  )
  return (
    <Form onSubmit={submit} className="grid gap-4">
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
          <Checkbox label="Platiteľ DPH" checked={form.vat} onChange={(vat) => setForm({ ...form, vat })} />
        </>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Meno"><input className="field" required value={form.first} onChange={set('first')} /></Field>
        <Field label="Priezvisko"><input className="field" required value={form.last} onChange={set('last')} /></Field>
        {type !== 'company' && <DateField label="Dátum narodenia" value={form.birth} onChange={(birth) => setForm({ ...form, birth })} />}
        <Field label="Telefón"><input className="field" type="tel" value={form.phone} onChange={set('phone')} /></Field>
      </div>
      <Field label="Adresa"><input className="field" value={form.address} onChange={set('address')} /></Field>
      <Field label="E-mail"><input className="field" type="email" required value={form.email} onChange={set('email')} /></Field>
      <div className="flex gap-2"><Button type="submit">Vytvoriť účet</Button><Button variant="plain" onClick={() => setType(null)}>Späť</Button></div>
    </Form>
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
    <main className="min-h-dvh bg-coal px-4 py-7">
      <div className="mx-auto max-w-xl">
      <Link to="/" className="mb-8 inline-block text-[1.625rem] font-extrabold tracking-tight text-white">9601</Link>
      <Panel className="p-5 sm:p-8">
        {accepted ? <Register code={code.trim().toUpperCase()} onBack={() => setAccepted(false)} /> : (
          <>
            <h1 className="text-3xl font-bold">Prístup len na pozvánku</h1>
            <p className="mt-2 text-muted">Kód ste dostali od svojej účtovníčky. Na vyskúšanie použite UKAZKA.</p>
            <Form onSubmit={check} className="mt-6 grid gap-3">
              <Field label="Kód pozvánky"><input className="field uppercase" value={code} onChange={(e) => { setCode(e.target.value); setError('') }} required aria-invalid={!!error} /></Field>
              {error && <Problem>{error}</Problem>}
              <Button type="submit">Registrovať sa</Button>
            </Form>
            <Button variant="plain" className="mt-3 w-full" onClick={() => actions.login('javor')}>Otvoriť ukážkový účet</Button>
          </>
        )}
      </Panel>
      </div>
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
