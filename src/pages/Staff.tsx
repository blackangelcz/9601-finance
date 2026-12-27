import { useState } from 'react'
import { Check, ClipboardList, Download, Plus } from 'lucide-react'
import type { DoneRun, Employee, Firm, PayRow, Role, Run, Tone } from '../types'
import { actions, now, toast, useStore } from '../lib/store'
import { money, periodOf, plural } from '../lib/format'
import { contractName, paymentsOf, periodName, runOf, workDaysOf, workersOf } from '../lib/payroll'
import { downloadPayslip } from '../lib/files'
import { useHelper } from '../lib/helper'
import { AmountField, Field, Form, parseAmount } from '../components/fields'
import { Badge, Button, Modal, PageHead, Panel, SheetTitle } from '../components/ui'
import { HireModal, PersonList, PersonModal } from '../components/people'

const people = (n: number) => plural(n, 'zamestnanec', 'zamestnanci', 'zamestnancov')

type NumberKey = 'days' | 'holiday' | 'sick' | 'bonus'
type PayDraft = Omit<PayRow, NumberKey> & Record<NumberKey, number | string>

const DAY_FIELDS: [key: NumberKey, label: string][] = [['days', 'Odpracované'], ['holiday', 'Dovolenka'], ['sick', 'Nemoc']]

interface InputsProps {
  firm: Firm
  period: string
  workers: Employee[]
  run?: Run
  onClose: () => void
}

function InputsModal({ firm, period, workers, run, onClose }: InputsProps) {
  const work = workDaysOf(period)
  const [rows, setRows] = useState<PayDraft[]>(() => workers.map((x) => {
    const old = run?.rows.find((r) => r.employeeId === x.id)
    return { employeeId: x.id, name: x.name, contract: contractName(x.contract), pay: x.pay, work, days: old?.days ?? workDaysOf(period, x), holiday: old?.holiday ?? 0, sick: old?.sick ?? 0, bonus: old?.bonus ?? 0 }
  }))
  const put = (i: number, key: NumberKey, value: string) => setRows(rows.map((x, n) => (n === i ? { ...x, [key]: value } : x)))
  const save = () => {
    const ready = rows.map((x) => ({ ...x, days: Number(x.days), holiday: Number(x.holiday), sick: Number(x.sick), bonus: parseAmount(x.bonus) || 0 }))
    const wrong = ready.find((x) => x.days + x.holiday + x.sick > 31)
    if (wrong) return toast(`${wrong.name}: dní je viac ako v mesiaci`)
    actions.sendRun(firm.id, period, ready)
    toast('Podklady sú u účtovníčky')
    onClose()
  }
  return (
    <Modal wide title={`Podklady za ${periodName(period)}`} onClose={onClose}>
      <p className="mb-5 text-muted">V mesiaci je {plural(work, 'pracovný deň', 'pracovné dni', 'pracovných dní')} bez ohľadu na sviatky. Zadávajte počet dní. Pri nemoci stačí počet dní, dôvod nepíšte.</p>
      <Form onSubmit={save} className="grid gap-4">
        {rows.map((x, i) => (
          <fieldset key={x.employeeId} className="rounded-xl bg-paper p-4 sm:p-5">
            <legend className="float-left mb-3 w-full text-lg font-bold">{x.name}</legend>
            <div className="clear-both grid grid-cols-2 gap-4 sm:grid-cols-4">
              {DAY_FIELDS.map(([key, label]) => <Field key={key} label={label}><input className="field tabular-nums" inputMode="numeric" autoComplete="off" required pattern="\d{1,2}" data-problem="Zadajte počet dní." value={x[key]} onChange={(e) => put(i, key, e.target.value)} /></Field>)}
              <AmountField label="Odmena v EUR" value={x.bonus} onChange={(v) => put(i, 'bonus', v)} />
            </div>
          </fieldset>
        ))}
        <Button type="submit" big>Odoslať účtovníčke</Button>
      </Form>
    </Modal>
  )
}

const TONE_OF: Partial<Record<Run['status'] | 'none', Tone>> = { sent: 'wait', done: 'green' }
const TEXTS: Record<Run['status'] | 'none', [title: string, text: string]> = {
  none: ['Vyplňte podklady k mzdám', 'Stačia odpracované dni, dovolenka, nemoc a odmeny.'],
  sent: ['Podklady má účtovníčka', 'Kým ich nespracuje, môžete ich ešte opraviť.'],
  done: ['Mzdy sú hotové', 'Výplatné pásky a platby nájdete nižšie.'],
}

function Result({ firm, run, role }: { firm: Firm; run: DoneRun; role: Role }) {
  const pays = paymentsOf(run.rows)
  const total = pays.reduce((a, x) => a + x[1], 0)
  const slip = (row: DoneRun['rows'][number]) => {
    actions.logAccess(firm.id, role, `Výplatná páska: ${row.name}`)
    downloadPayslip(row, firm.name, periodName(run.period))
  }
  return (
    <Panel className="mb-4 grid gap-7 p-5 sm:p-7 wide:grid-cols-2">
      <div className="min-w-0">
        <h3 className="text-xl font-bold tracking-tight">Koľko a kam zaplatiť</h3>
        <dl className="mt-3 divide-y divide-line">{pays.map(([label, sum]) => <div key={label} className="flex justify-between gap-4 py-3"><dt>{label}</dt><dd className="whitespace-nowrap font-bold tabular-nums">{money(sum)}</dd></div>)}<div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t-2 border-t-ink! pt-3"><dt className="text-lg font-bold">Spolu</dt><dd className="text-[2rem] font-bold leading-tight tracking-tight tabular-nums">{money(total)}</dd></div></dl>
        <p className="mt-2 text-sm text-muted">Ukážka s vymyslenými sadzbami.</p>
      </div>
      <div className="min-w-0">
        <h3 className="text-xl font-bold tracking-tight">Výplatné pásky</h3>
        <ul className="mt-3 divide-y divide-line">{run.rows.map((x) => <li key={x.employeeId} className="flex items-center gap-3 py-2"><span className="min-w-0 flex-1"><b className="block break-words">{x.name}</b><span className="text-muted">Na účet {money(x.net)}</span></span><button type="button" aria-label={`Stiahnuť pásku: ${x.name}`} onClick={() => slip(x)} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-brand-soft"><Download size={20} /></button></li>)}</ul>
      </div>
    </Panel>
  )
}

export default function Staff({ firm }: { firm: Firm }) {
  const state = useStore()
  const role = useHelper() ? 'admin' : 'client'
  const [filling, setFilling] = useState(false)
  const [hiring, setHiring] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const period = periodOf(now(state))
  const everyone = state.employees.filter((x) => x.firmId === firm.id)
  const current = everyone.filter((x) => x.status !== 'left')
  const workers = workersOf(state, firm.id, period)
  const run = runOf(state, firm.id, period)
  const done = state.runs.filter((x) => x.firmId === firm.id).filter((x) => x.status === 'done').sort((a, b) => b.period.localeCompare(a.period))
  const [shown, setShown] = useState<string | null>(null)
  const result = done.find((x) => x.id === shown) || done[0]
  const [title, text] = TEXTS[run?.status || 'none']
  return (
    <>
      <PageHead title="Zamestnanci" text={firm.name}><Button icon={Plus} onClick={() => setHiring(true)}>Nový zamestnanec</Button></PageHead>
      <Panel className="flex flex-wrap items-center justify-between gap-5 p-5 sm:p-7">
        <div className="min-w-52 flex-1"><Badge tone={TONE_OF[run?.status || 'none'] || 'grey'}>{periodName(period)}</Badge><h2 className="mt-3 text-[1.75rem] font-bold leading-tight tracking-tight">{workers.length ? title : 'Tento mesiac nikto nepracuje'}</h2><p className="mt-1 text-muted">{workers.length ? text : 'Najprv pridajte zamestnanca.'}</p></div>
        {workers.length > 0 && run?.status !== 'done' && <Button big variant={run ? 'plain' : 'primary'} icon={ClipboardList} onClick={() => setFilling(true)}>{run ? 'Opraviť podklady' : 'Vyplniť podklady'}</Button>}
        {run?.status === 'done' && <Check size={44} strokeWidth={2.6} className="text-ok" aria-hidden />}
      </Panel>
      {result && (
        <>
          <SheetTitle>Mzdy a platby</SheetTitle>
          <div className="mb-3 flex gap-2 overflow-x-auto p-1">{done.map((x) => <button key={x.id} type="button" aria-pressed={x === result} onClick={() => setShown(x.id)} className={`min-h-12 shrink-0 rounded-lg px-5 font-bold ${x === result ? 'bg-brand text-onbrand' : 'bg-surface hover:bg-brand-soft'}`}>{periodName(x.period)}</button>)}</div>
          <Result firm={firm} run={result} role={role} />
        </>
      )}
      <SheetTitle>{current.length ? people(current.length) : 'Zoznam'}</SheetTitle>
      <Panel className="overflow-hidden"><PersonList people={current} onOpen={setOpen} /></Panel>
      {everyone.length > current.length && <><SheetTitle>Bývalí zamestnanci</SheetTitle><Panel className="overflow-hidden"><PersonList people={everyone.filter((x) => x.status === 'left')} onOpen={setOpen} /></Panel></>}
      {!everyone.length && !run && <p className="mt-4 text-muted">Zamestnanca nahláste vždy skôr, ako začne pracovať.</p>}
      {filling && <InputsModal firm={firm} period={period} workers={workers} run={run} onClose={() => setFilling(false)} />}
      {hiring && <HireModal firmId={firm.id} onClose={() => setHiring(false)} />}
      {open && <PersonModal id={open} role={role} onClose={() => setOpen(null)} />}
    </>
  )
}
