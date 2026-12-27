import { useState } from 'react'
import { FirmMark, stripe } from '../components/FirmMark'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Send } from 'lucide-react'
import type { Employee, Firm, Run, State, Tone } from '../types'
import { actions, liveFirms, now, toast, useStore } from '../lib/store'
import { day, money, periodOf, plural } from '../lib/format'
import { daysLeft, periodName, runOf, workersOf } from '../lib/payroll'
import { staffOf } from '../lib/programs'
import { Badge, Button, Empty, Modal, PageHead, Panel, SheetTitle } from '../components/ui'
import { PersonList, PersonModal } from '../components/people'

const waitingPeople = (s: State) => s.employees.filter((x) => ['new', 'leaving'].includes(x.status) && liveFirms(s).some((f) => f.id === x.firmId)).sort((a, b) => (a.end || a.start).localeCompare(b.end || b.start))

export function PayrollAlert() {
  const state = useStore()
  const people = waitingPeople(state)
  const runs = state.runs.filter((x) => x.status === 'sent' && liveFirms(state).some((f) => f.id === x.firmId))
  if (!people.length && !runs.length) return null
  const text = [people.length && plural(people.length, 'zamestnanec čaká na poisťovňu', 'zamestnanci čakajú na poisťovňu', 'zamestnancov čaká na poisťovňu'), runs.length && plural(runs.length, 'firma poslala podklady', 'firmy poslali podklady', 'firiem poslalo podklady')].filter(Boolean).join(', ')
  return (
    <>
      <SheetTitle>Mzdy</SheetTitle>
      <Panel className="overflow-hidden"><Link to="/admin/mzdy" className="flex items-center gap-4 px-5 py-5 hover:bg-paper sm:px-7"><b className="min-w-0 flex-1 text-lg">{text}</b><ArrowRight size={24} className="shrink-0" aria-hidden /></Link></Panel>
    </>
  )
}

function Deadline({ person, today }: { person: Employee; today: Date }) {
  if (person.status === 'leaving') return <Badge tone="wait">Posledný deň {day(person.end!)}</Badge>
  const left = daysLeft(person.start, today)
  return <Badge tone={left < 1 ? 'late' : 'wait'}>{left < 1 ? 'Prihlásenie mešká' : left === 1 ? 'Prihlásiť dnes, zajtra nastupuje' : `Nastupuje o ${plural(left, 'deň', 'dni', 'dní')}`}</Badge>
}

function RunModal({ run, firm, onClose }: { run: Run; firm: Firm; onClose: () => void }) {
  const send = () => {
    onClose()
    actions.finishRun(run.id)
    toast('Klient vidí pásky aj platby')
  }
  return (
    <Modal wide title={firm.name} onClose={onClose}>
      <p className="mb-4 text-muted">Podklady za {periodName(run.period)}</p>
      <ul className="divide-y divide-line rounded-xl border border-line">{run.rows.map((x) => (
        <li key={x.employeeId} className="p-4"><b className="block text-lg">{x.name}</b><span className="text-muted">{x.contract}, {money(x.pay)}</span>
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{([['Odpracované', x.days], ['Dovolenka', x.holiday], ['Nemoc', x.sick], ['Odmena', money(x.bonus)]] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="text-lg font-bold tabular-nums">{v}</dd></div>)}</dl></li>
      ))}</ul>
      <p className="mt-4 text-muted">Mzdy sa vypočítajú v OLYMPE. V ukážke ich nahradí vymyslený výpočet.</p>
      <Button icon={Send} className="mt-4" onClick={send}>Poslať pásky a platby klientovi</Button>
    </Modal>
  )
}

const RUN: Record<Run['status'] | 'none', [Tone, string]> = { none: ['late', 'Chýbajú podklady'], sent: ['wait', 'Čaká na výpočet'], done: ['green', 'Hotovo'] }

export default function Payroll() {
  const state = useStore()
  const [open, setOpen] = useState<string | null>(null)
  const [person, setPerson] = useState<string | null>(null)
  const today = now(state)
  const period = periodOf(today)
  const people = waitingPeople(state)
  const firms = liveFirms(state).filter((x) => staffOf(state, x))
  const run = state.runs.find((x) => x.id === open)
  const look = (item: Run) => {
    actions.logAccess(item.firmId, 'admin', `Mzdové podklady, ${periodName(item.period)}`)
    setOpen(item.id)
  }
  const confirm = (x: Employee) => {
    toast(`${x.name}: ${x.status === 'new' ? 'prihlásenie' : 'odhlásenie'} je vybavené (ukážka)`)
    actions.confirmEmployee(x.id)
  }
  return (
    <>
      <PageHead title="Mzdy" text={periodName(period)} back={<Link to="/admin/klienti" className="mb-2 inline-flex min-h-11 items-center gap-2 font-semibold text-fog hover:text-white"><ArrowLeft size={19} />Klienti</Link>} />
      <h2 className="mb-3 text-2xl font-bold tracking-tight">Prihlásiť a odhlásiť</h2>
      <Panel className="overflow-hidden">{people.length ? <ul className="divide-y divide-line">{people.map((x) => (
        <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 sm:px-7"><button type="button" onClick={() => setPerson(x.id)} className="min-w-44 flex-1 text-left hover:underline"><b className="block break-words text-lg">{x.name}</b><span className="text-muted"><FirmMark id={x.firmId} />{state.firms.find((f) => f.id === x.firmId)!.name}</span></button><Deadline person={x} today={today} /><Button variant="dark" icon={Check} onClick={() => confirm(x)}>{x.status === 'new' ? 'Prihlásenie hotové' : 'Odhlásenie hotové'}</Button></li>
      ))}</ul> : <Empty title="Nikto nečaká" />}</Panel>
      <p className="mt-2 px-1 text-sm text-muted">Nový zamestnanec musí byť v Sociálnej poisťovni prihlásený skôr, ako začne pracovať.</p>
      <SheetTitle>Podklady za mesiac</SheetTitle>
      <Panel className="overflow-hidden"><ul className="divide-y divide-line">{firms.map((firm) => {
        const item = runOf(state, firm.id, period)
        const [tone, label] = RUN[item?.status || 'none']
        return <li key={firm.id} style={stripe(state.settings.marks?.[firm.id])} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 sm:px-7"><span className="min-w-44 flex-1"><Link to={`/admin/klienti/${firm.id}`} className="text-lg font-bold hover:underline"><FirmMark id={firm.id} />{firm.name}</Link><span className="block text-muted">{plural(workersOf(state, firm.id, period).length, 'zamestnanec', 'zamestnanci', 'zamestnancov')}</span></span><Badge tone={tone}>{label}</Badge>{item?.status === 'sent' && <Button variant="dark" onClick={() => look(item)}>Pozrieť podklady</Button>}</li>
      })}</ul></Panel>
      <p className="mt-3"><Link to="/admin/prepojenia" className="inline-flex min-h-11 items-center gap-2 px-1 font-bold hover:underline">Pripraviť podklady pre OLYMP<ArrowRight size={19} aria-hidden /></Link></p>
      {firms.map((firm) => <div key={firm.id}><SheetTitle><FirmMark id={firm.id} />{firm.name}</SheetTitle><Panel className="overflow-hidden"><PersonList people={state.employees.filter((x) => x.firmId === firm.id)} onOpen={setPerson} /></Panel></div>)}
      {run && <RunModal run={run} firm={state.firms.find((x) => x.id === run.firmId)!} onClose={() => setOpen(null)} />}
      {person && <PersonModal id={person} role="admin" onClose={() => setPerson(null)} />}
    </>
  )
}
