import { useState, type ChangeEvent } from 'react'
import { Building2, Check, ChevronDown, Plus } from 'lucide-react'
import type { Contact, Firm, FirmData, FirmType } from '../types'
import { ownFirms, unreadOf, useStore } from '../lib/store'
import { fold, maskCard } from '../lib/format'
import { REGISTRY, type Company } from '../lib/seed'
import { BOOKS } from '../lib/programs'
import { Checkbox, DateField, DigitsField, Field, Form, Problem, Select, usePopup } from './fields'
import { Badge, Button } from './ui'

const TYPES: [id: FirmType, label: string, text: string][] = [
  ['company', 'Firma', 's. r. o., a. s. a podobne'],
  ['person', 'Podnikateľ', 'fyzická osoba s IČO'],
  ['private', 'Súkromná osoba', 'fyzická osoba bez IČO'],
]

export const TypeChoice = ({ onPick, business }: { onPick: (type: FirmType) => void; business?: boolean }) => (
  <div className="grid gap-3">{TYPES.filter(([id]) => !business || id !== 'private').map(([id, label, text]) => <button key={id} type="button" onClick={() => onPick(id)} className="rounded-lg border-[1.5px] border-edge p-4 text-left hover:border-brand"><b className="block text-lg">{label}</b><span className="text-sm text-muted">{text}</span></button>)}</div>
)

export function CardField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <DigitsField label="Firemná karta, posledné 4 číslice" length={4} problem="Zadajte presne 4 číslice." value={value} onChange={onChange} />
      <p className="mt-1 text-sm text-muted">Podľa nich spoznáme bločky platené firmou. Celé číslo karty nikdy nezadávajte.</p>
    </div>
  )
}

interface FirmFormProps {
  type: FirmType
  person?: boolean
  email?: string
  taken?: FirmData[]
  once?: boolean
  action: string
  onSave: (firm: FirmData, person: Contact) => void
  onBack: () => void
}

type FirmDraft = Required<Omit<FirmData, 'type'>> & { first: string; last: string; phone: string; email: string }
type TextKey = 'name' | 'dic' | 'address' | 'first' | 'last' | 'phone' | 'email'

export function FirmForm({ type, person, email = '', taken = [], once, action, onSave, onBack }: FirmFormProps) {
  const state = useStore()
  const firms = once ? [] : state.firms
  const users: Contact[] = once ? state.buyers : state.users
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [form, setForm] = useState<FirmDraft>({ name: '', ico: '', dic: '', address: '', vat: false, staff: false, books: type === 'company' ? 'double' : 'single', card: '', first: '', last: '', birth: '', phone: '', email })
  const put = <K extends keyof FirmDraft>(key: K) => (value: FirmDraft[K]) => { setError(''); setForm((x) => ({ ...x, [key]: value })) }
  const set = (key: TextKey) => (e: ChangeEvent<HTMLInputElement>) => put(key)(e.target.value)
  const found = query.trim().length > 1 ? REGISTRY.filter((x) => x.type === type && fold(`${x.name} ${x.ico}`).includes(fold(query.trim()))) : null
  const pick = ({ country, type: _, first = '', last = '', ...x }: Company) => {
    setForm({ ...form, ...x, first: form.first || first, last: form.last || last })
    setQuery('')
    setError('')
  }
  const submit = () => {
    const { first, last, email: mail, phone, ...data } = form
    const name = `${first} ${last}`.trim()
    if (data.ico && [...firms, ...taken].some((x) => x.ico === data.ico)) return setError('Firma s týmto IČO už v aplikácii je.')
    if (person && users.some((x) => x.email.toLowerCase() === mail.trim().toLowerCase())) return setError('Tento e-mail už má účet. Prihláste sa ním.')
    onSave({ ...data, type, name: type === 'private' ? name : data.name.trim() }, { name, phone: phone.trim(), email: mail.trim() })
  }
  return (
    <Form onSubmit={submit} className="grid gap-4">
      {type !== 'private' && (
        <>
          <div>
            <Field label="Nájsť podľa názvu alebo IČO"><input className="field" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={type === 'company' ? 'Skúste: Breza, Dub, Ořech' : 'Skúste: Vzorný, Lucia'} /></Field>
            {found && found.length > 0 && <ul className="mt-2 divide-y divide-line rounded-xl border border-line">{found.map((x) => <li key={x.ico}><button type="button" className="flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-paper" onClick={() => pick(x)}><span><b className="block">{x.name}</b><span className="text-sm text-muted">IČO {x.ico}</span></span><Badge>{x.country}</Badge></button></li>)}</ul>}
            <p className="mt-1 text-sm text-muted">{found?.length === 0 ? 'Nič sme nenašli. Vyplňte údaje ručne.' : 'V ukážke je zoznam vymyslený. Údaje môžete vyplniť aj ručne.'}</p>
          </div>
          <Field label={type === 'company' ? 'Názov firmy' : 'Obchodné meno'}><input className="field" required value={form.name} onChange={set('name')} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <DigitsField label="IČO" required length={8} problem="IČO má 8 číslic." value={form.ico} onChange={put('ico')} />
            <Field label="DIČ"><input className="field" value={form.dic} onChange={set('dic')} /></Field>
          </div>
          <Checkbox label="Platiteľ DPH" checked={form.vat} onChange={put('vat')} />
          {!once && <Checkbox label="Mám zamestnancov" checked={form.staff} onChange={put('staff')} />}
          {!once && type === 'person' && <Select label="Účtovníctvo" value={form.books} options={BOOKS} onChange={put('books')} />}
        </>
      )}
      {person && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Meno"><input className="field" required value={form.first} onChange={set('first')} /></Field>
          <Field label="Priezvisko"><input className="field" required value={form.last} onChange={set('last')} /></Field>
        </div>
      )}
      {type !== 'company' && <DateField label="Dátum narodenia" value={form.birth} onChange={put('birth')} />}
      <Field label="Adresa"><input className="field" value={form.address} onChange={set('address')} /></Field>
      {type !== 'private' && !once && <CardField value={form.card} onChange={put('card')} />}
      {person && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="E-mail"><input className="field" type="email" required value={form.email} onChange={set('email')} /></Field>
          <Field label="Telefón"><input className="field" type="tel" value={form.phone} onChange={set('phone')} /></Field>
        </div>
      )}
      {error && <Problem>{error}</Problem>}
      <div className="flex flex-wrap gap-2"><Button type="submit">{action}</Button><Button variant="plain" onClick={onBack}>Späť</Button></div>
    </Form>
  )
}

export function FirmMenu({ firm, onPick, onAdd }: { firm: Firm; onPick: (firm: Firm) => void; onAdd: (() => void) | null }) {
  const state = useStore()
  const firms = ownFirms(state, firm)
  const { anchor, panel, open, popup } = usePopup(Math.min(firms.length * 68 + 86, 430), 330)
  const others = firms.some((x) => x.id !== firm.id && unreadOf(state, x.id) > 0)
  const run = (fn: () => unknown) => () => { panel.current.hidePopover(); fn() }
  return (
    <>
      <button ref={anchor} type="button" popoverTarget="firm-menu" aria-expanded={open} aria-label={`Firma: ${firm.name}. Prepnúť firmu`} className="relative flex h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg px-2 font-semibold hover:bg-coal-2 xwide:mr-1 xwide:border xwide:border-coal-line xwide:px-3">
        <Building2 size={20} className="shrink-0" aria-hidden />
        <span className="hidden max-w-52 truncate xwide:block">{firm.name}</span>
        <ChevronDown size={18} className={`hidden transition-transform xwide:block ${open ? 'rotate-180' : ''}`} aria-hidden />
        {others && <span className="absolute right-1 top-1 size-3 rounded-full bg-signal" aria-hidden />}
      </button>
      <div {...popup} id="firm-menu" role="dialog" aria-label="Vaše firmy" className="popup">
        <div className="p-2">
          <ul>{firms.map((x) => {
            const on = x.id === firm.id
            const unread = unreadOf(state, x.id)
            return (
              <li key={x.id}><button type="button" aria-pressed={on} onClick={run(() => on || onPick(x))} className={`flex min-h-16 w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-brand-soft ${on ? 'bg-brand-soft' : ''}`}>
                <span className="min-w-0 flex-1"><b className="block truncate">{x.name}</b><span className="block truncate text-sm text-muted">{x.card ? `Karta ${maskCard(x.card)}` : x.ico ? `IČO ${x.ico}` : 'Súkromná osoba'}</span></span>
                {on ? <Check size={21} strokeWidth={2.6} className="shrink-0 text-ok" aria-label="Otvorená" /> : unread > 0 && <Badge tone="late">{`Nové: ${unread}`}</Badge>}
              </button></li>
            )
          })}</ul>
          {onAdd && <Button variant="plain" icon={Plus} className="mt-2 w-full" onClick={run(onAdd)}>Pridať firmu</Button>}
        </div>
      </div>
    </>
  )
}
