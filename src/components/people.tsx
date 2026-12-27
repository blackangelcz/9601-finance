import { useState } from 'react'
import { UserMinus } from 'lucide-react'
import type { Contract, Employee, Role, Row } from '../types'
import { actions, now, toast, useStore } from '../lib/store'
import { day, isoDay, money } from '../lib/format'
import { CONTRACTS, contractName, maskBirth, maskIban, PERSON_STATUS } from '../lib/payroll'
import { AmountField, DateField, Field, Form, parseAmount, Problem, Select, type InputProps } from './fields'
import { Badge, Button, Empty, Modal } from './ui'
import Secret from './Secret'

export function PersonStatus({ person }: { person: Employee }) {
  const [tone, label] = PERSON_STATUS[person.status]
  return <Badge tone={tone}>{label}</Badge>
}

export const PersonList = ({ people, onOpen }: { people: Employee[]; onOpen: (id: string) => void }) => (people.length ? (
  <ul className="divide-y divide-line">{people.map((x) => (
    <li key={x.id}><button type="button" onClick={() => onOpen(x.id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 text-left hover:bg-paper sm:px-6"><span className="min-w-44 flex-1"><b className="block break-words text-lg">{x.name}</b><span className="text-muted">{contractName(x.contract)}, od {day(x.start)}{x.end ? ` do ${day(x.end)}` : ''}</span></span><PersonStatus person={x} /></button></li>
  ))}</ul>
) : <Empty title="Zatiaľ tu nie je žiadny zamestnanec" />)

export function PersonModal({ id, role, onClose }: { id: string; role: Role; onClose: () => void }) {
  const state = useStore()
  const person = state.employees.find((x) => x.id === id)
  const [end, setEnd] = useState<string | null>(null)
  if (!person) return null
  const reveal = (what: string) => () => actions.logAccess(person.firmId, role, `${what}: ${person.name}`)
  const finish = () => {
    if (end === null) return
    if (end < person.start) return toast('Koniec nemôže byť pred nástupom')
    actions.endEmployee(id, end)
    toast('Účtovníčka dostala oznámenie')
    onClose()
  }
  const drop = () => {
    onClose()
    actions.endEmployee(id)
    toast('Nahlásenie je zrušené')
  }
  return (
    <Modal title={person.name} onClose={onClose}>
      <PersonStatus person={person} />
      <dl className="mt-5 grid gap-4 sm:grid-cols-2">
        {([['Zmluva', contractName(person.contract)], ['Mesačná mzda', money(person.pay)], ['Nástup', day(person.start)], ['Koniec', person.end && day(person.end)]] as Row[]).filter((x) => x[1]).map(([k, v]) => <div key={k}><dt className="text-[0.9375rem] text-muted">{k}</dt><dd className="font-bold">{v}</dd></div>)}
        <Secret label="Rodné číslo" value={person.birth} masked={maskBirth(person.birth)} onReveal={reveal('Rodné číslo')} />
        <Secret label="Číslo účtu" value={person.iban} masked={maskIban(person.iban)} onReveal={reveal('Číslo účtu')} />
      </dl>
      <p className="mt-4 text-sm text-muted">Každé zobrazenie zakrytých údajov sa zapíše.</p>
      {role === 'client' && person.status === 'new' && <Button variant="quiet" className="mt-4 px-0!" onClick={drop}>Zrušiť nahlásenie</Button>}
      {role === 'client' && person.status === 'active' && (end === null ? <Button variant="plain" icon={UserMinus} className="mt-5" onClick={() => setEnd(isoDay(now(state)))}>Ukončiť pracovný pomer</Button> : (
        <Form onSubmit={finish} className="mt-5 grid gap-4 border-t border-line pt-5"><DateField label="Posledný deň" required value={end} onChange={setEnd} /><div className="flex flex-wrap gap-2"><Button type="submit">Oznámiť účtovníčke</Button><Button variant="plain" onClick={() => setEnd(null)}>Zrušiť</Button></div></Form>
      ))}
    </Modal>
  )
}

type HireForm = Pick<Employee, 'name' | 'start' | 'birth' | 'iban'> & { contract: Contract; pay: string }

export function HireModal({ firmId, onClose }: { firmId: string; onClose: () => void }) {
  const today = isoDay(now(useStore()))
  const [form, setForm] = useState<HireForm>({ name: '', contract: 'full', pay: '', start: '', birth: '', iban: '' })
  const [error, setError] = useState('')
  const put = <K extends keyof HireForm>(key: K) => (value: HireForm[K]) => { setError(''); setForm((x) => ({ ...x, [key]: value })) }
  const text = (key: 'name' | 'birth' | 'iban', label: string, props?: InputProps) => <Field label={label}><input className="field" required autoComplete="off" value={form[key]} onChange={(e) => put(key)(e.target.value)} {...props} /></Field>
  const save = () => {
    const pay = parseAmount(form.pay)
    if (!pay) return setError('Zadajte mesačnú mzdu.')
    actions.addEmployee(firmId, { ...form, pay, name: form.name.trim() })
    toast('Účtovníčka dostala oznámenie')
    onClose()
  }
  return (
    <Modal title="Nový zamestnanec" onClose={onClose}>
      <Form onSubmit={save} className="grid gap-4">
        {text('name', 'Meno a priezvisko')}
        <div className="grid gap-4 sm:grid-cols-2">
          <DateField label="Deň nástupu" required value={form.start} onChange={put('start')} />
          <Select label="Zmluva" value={form.contract} options={CONTRACTS} onChange={put('contract')} />
          <AmountField label="Mesačná mzda v EUR" value={form.pay} onChange={put('pay')} />
          {text('birth', 'Rodné číslo', { inputMode: 'numeric', placeholder: '000000/0000', pattern: '\\d{6}/?\\d{3,4}', 'data-problem': 'Rodné číslo má tvar 000000/0000.' })}
        </div>
        {text('iban', 'Číslo účtu', { placeholder: 'SK00 0000 0000 0000 0000 0000', pattern: '[A-Za-z]{2}\\d{2}[\\dA-Za-z\\s]{11,34}', 'data-problem': 'Číslo účtu začína krajinou, napríklad SK00.' })}
        {form.start && form.start <= today && <p className="rounded-lg bg-late-soft p-4 font-semibold text-late">Zamestnanec musí byť prihlásený skôr, ako začne pracovať. Zavolajte účtovníčke ešte dnes.</p>}
        {error && <Problem>{error}</Problem>}
        <p className="text-sm text-muted">Toto je ukážka. Zadávajte len vymyslené údaje.</p>
        <Button type="submit">Oznámiť účtovníčke</Button>
      </Form>
    </Modal>
  )
}
