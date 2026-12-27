import { useSyncExternalStore } from 'react'
import type { Buyer, CartItem, Channel, Cart, Contact, Doc, Firm, FirmData, Flow, ImportEntry, LeaveReason, NewDoc, NewEmployee, Order, PayRow, Program, Role, Run, Settings, State, StoredFile, Sub, Theme, User } from '../types'
import { createSeed } from './seed'
import { dayTime, docCount, periodOf } from './format'
import { cartOf, WITHDRAW_DAYS } from './shop'
import { LEGAL_VERSION } from './legal'
import { countRow, periodName } from './payroll'

const KEY = '9601-demo-v3'
const listeners = new Set<() => void>()
const toastListeners = new Set<(text: string) => void>()

export const toast = (text: string) => toastListeners.forEach((fn) => fn(text))
export const onToast = (fn: (text: string) => void) => {
  toastListeners.add(fn)
  return () => { toastListeners.delete(fn) }
}

function load(): State {
  try {
    localStorage.removeItem('9601-demo-v2')
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (saved?.version === 3) return { ...createSeed(), ...saved }
  } catch {
    return createSeed()
  }
  return createSeed()
}

let state = load()
const emit = () => listeners.forEach((fn) => fn())

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    toast('Pamäť ukážky je plná. Zmeny zostanú len do zatvorenia stránky.')
  }
}

window.addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue) return
  state = { ...createSeed(), ...JSON.parse(e.newValue) }
  emit()
})

export function useStore() {
  return useSyncExternalStore((fn) => {
    listeners.add(fn)
    return () => listeners.delete(fn)
  }, () => state)
}

function update<R>(change: (d: State) => R) {
  const next = structuredClone(state)
  const result = change(next)
  state = next
  save()
  emit()
  return result
}

const nextId = (d: State) => `x${++d.seq}`
const byId = <T extends { id: string }>(list: T[], id: string | null) => list.find((x) => x.id === id)!

export function now(s = state) {
  const real = new Date()
  if (s.settings.simDay) real.setDate(s.settings.simDay)
  return real
}

export const isLate = (s: State) => now(s).getDate() > s.settings.deadlineDay
const notify = (d: State, to: string, text: string) => d.notes.unshift({ id: nextId(d), to, text, at: now(d).toISOString(), read: false })

const consent = (d: State) => ({ version: LEGAL_VERSION, at: now(d).toISOString() })
const log = (d: State, firmId: string, who: Role, text: string) => {
  const at = now(d).toISOString()
  const same = d.access.find((x) => x.firmId === firmId && x.who === who && x.text === text)
  if (same && Math.abs(new Date(at).getTime() - new Date(same.at).getTime()) < 60000) return
  d.access = [{ id: nextId(d), firmId, who, text, at }, ...d.access].slice(0, 300)
}
export const liveFirms = (s: State) => s.firms.filter((x) => !x.closed)

export function queueOf(s: State) {
  const period = periodOf(now(s))
  const subs = s.subs.filter((x) => x.period === period)
  const open = subs.filter((x) => x.status !== 'done')
  const late = open.filter((x) => x.late).sort((a, b) => a.ticket! - b.ticket!)
  const onTime = open.filter((x) => !x.late).sort((a, b) => a.at.localeCompare(b.at))
  return { period, subs, late, onTime }
}

export type FirmStatus =
  | { key: 'queue' | 'working'; sub: Sub; ahead: number; serving?: number | null }
  | { key: 'sent' | 'done'; sub: Sub; ahead: number; serving?: undefined }
  | { key: 'open' | 'missing'; sub: null; ahead: number; serving?: undefined }

export function firmStatus(s: State, firmId: string): FirmStatus {
  const { subs, late } = queueOf(s)
  const mine = subs.filter((x) => x.firmId === firmId)
  const waiting = late.find((x) => x.firmId === firmId)
  const serving = late[0]?.ticket
  if (waiting) return { key: waiting.status === 'working' ? 'working' : 'queue', sub: waiting, ahead: late.indexOf(waiting), serving }
  const open = mine.find((x) => x.status !== 'done')
  if (open) return { key: open.status === 'working' ? 'working' : 'sent', sub: open, ahead: 0 }
  if (mine.length) return { key: 'done', sub: mine[0], ahead: 0 }
  return { key: isLate(s) ? 'missing' : 'open', sub: null, ahead: 0 }
}

export const ownFirms = (s: State, firm: Firm) => s.firms.filter((x) => x.owner === firm.owner)
export const unreadOf = (s: State, firmId: string) => s.messages.filter((x) => x.firmId === firmId && x.from === 'admin' && !x.read).length + s.notes.filter((x) => x.to === firmId && !x.read).length

export const unpaidLate = (s: State, firmId: string) => s.docs.filter((x) => x.firmId === firmId && x.late && !x.feePaid)

function finishIfPosted(d: State, subId: string) {
  const sub = byId(d.subs, subId)
  if (!sub || sub.status === 'done') return
  if (d.docs.some((x) => x.subId === subId && x.status !== 'posted')) return
  sub.status = 'done'
  notify(d, sub.firmId, 'Vaše doklady sú zaúčtované.')
}

export const actions = {
  reset: () => {
    state = createSeed()
    save()
    emit()
  },
  setSettings: (patch: Partial<Settings>) => update((d) => Object.assign(d.settings, patch)),
  setMark: (firmId: string, color: string | null) => update((d) => {
    const { [firmId]: old, ...rest } = d.settings.marks || {}
    d.settings.marks = color ? { ...rest, [firmId]: color } : rest
  }),
  login: (firmId: string) => update((d) => void Object.assign(d, { session: firmId, left: null })),
  signIn: (userId: string, channel: Channel, phone: string) => update((d) => {
    Object.assign(byId(d.users, userId), { channel, phone })
    Object.assign(d, { session: d.firms.find((x) => x.owner === userId)!.id, left: null })
  }),
  logout: (reason: LeaveReason | null = null) => update((d) => void Object.assign(d, { session: null, left: reason })),
  setChannel: (userId: string, channel: Channel) => update((d) => void (byId(d.users, userId).channel = channel)),
  setTheme: (userId: string, theme: Theme) => update((d) => void (byId(d.users, userId).theme = theme)),
  setCard: (firmId: string, card: string) => update((d) => void (byId(d.firms, firmId).card = card)),
  register: (person: Contact & Pick<User, 'channel'>, firms: FirmData[], code: string) => update((d) => {
    const owner = nextId(d)
    d.users.push({ id: owner, ...person, consent: consent(d) })
    const added = firms.map((x) => ({ ...x, id: nextId(d), owner, contact: person.name, email: person.email, phone: person.phone }))
    d.firms.push(...added)
    const invite = d.invites.find((x) => x.code === code)
    if (invite) invite.used = true
    Object.assign(d, { session: added[0].id, left: null })
    added.forEach((x) => notify(d, 'admin', `Nový klient: ${x.name}.`))
  }),
  addFirm: (owner: string, data: FirmData) => update((d) => {
    const user = byId(d.users, owner)
    const id = nextId(d)
    d.firms.push({ ...data, id, owner, contact: user.name, email: user.email, phone: user.phone })
    d.session = id
    notify(d, 'admin', `${user.name} má ďalšiu firmu: ${data.name}.`)
  }),
  invite: (email: string) => update((d) => {
    const code = Math.random().toString(36).slice(2, 8).toUpperCase()
    d.invites.unshift({ code, email, used: false })
    return code
  }),
  addDocs: (firmId: string, items: NewDoc[], by: Role = 'client') => update((d) => {
    items.forEach((item) => d.docs.unshift({
      kind: null, partner: '', number: '', amount: null, file: null, pay: null, card: '', removal: null, ...item,
      id: nextId(d), firmId, by, status: by === 'admin' ? 'posted' : 'draft', subId: null, late: false, feePaid: false,
      einvoice: !!item.einvoice, transferred: false, at: now(d).toISOString(),
    }))
    if (by === 'admin') notify(d, firmId, `Účtovníčka vám nahrala ${docCount(items.length)}.`)
  }),
  editDoc: (id: string, patch: Partial<Doc>) => update((d) => void Object.assign(byId(d.docs, id), patch)),
  fixDoc: (id: string, patch: Partial<Doc>) => update((d) => {
    const doc = Object.assign(byId(d.docs, id), patch, { fixed: now(d).toISOString() })
    notify(d, doc.firmId, `Účtovníčka upravila doklad: ${doc.name}.`)
  }),
  fixFirm: (id: string, patch: Partial<Firm>) => update((d) => {
    Object.assign(byId(d.firms, id), patch)
    notify(d, id, 'Účtovníčka upravila údaje vašej firmy.')
  }),
  enterAs: (id: string) => update((d) => {
    notify(d, id, 'Účtovníčka otvorila váš účet, aby vám pomohla.')
    log(d, id, 'admin', 'Váš účet')
  }),
  logAccess: (firmId: string, who: Role, text: string) => update((d) => log(d, firmId, who, text)),
  askClosing: (userId: string) => update((d) => {
    const user = byId(d.users, userId)
    user.closing = now(d).toISOString()
    notify(d, 'admin', `${user.name} žiada o zrušenie účtu.`)
  }),
  keepAccount: (userId: string) => update((d) => void (byId(d.users, userId).closing = null)),
  closeAccount: (userId: string) => update((d) => {
    const user = byId(d.users, userId)
    const ids = d.firms.filter((x) => x.owner === userId).map((x) => x.id)
    Object.assign(user, { closed: now(d).toISOString(), closing: null, email: '', phone: '', theme: null })
    d.firms.forEach((x) => { if (ids.includes(x.id)) Object.assign(x, { closed: user.closed, email: '', phone: '', card: '' }) })
    d.messages = d.messages.filter((x) => !ids.includes(x.firmId))
    d.notes = d.notes.filter((x) => !ids.includes(x.to))
    d.outbox = d.outbox.filter((x) => !x.firmId || !ids.includes(x.firmId))
    d.docs = d.docs.filter((x) => !ids.includes(x.firmId) || x.status !== 'draft')
    if (d.session && ids.includes(d.session)) Object.assign(d, { session: null, left: 'closed' })
  }),
  addEmployee: (firmId: string, person: NewEmployee) => update((d) => {
    d.employees.push({ ...person, id: nextId(d), firmId, end: null, status: 'new' })
    notify(d, 'admin', `${byId(d.firms, firmId).name}: nový zamestnanec, treba ho prihlásiť.`)
  }),
  endEmployee: (id: string, end?: string) => update((d) => {
    const person = byId(d.employees, id)
    if (person.status === 'new') {
      d.employees = d.employees.filter((x) => x.id !== id)
      return
    }
    Object.assign(person, { end, status: 'leaving' })
    notify(d, 'admin', `${byId(d.firms, person.firmId).name}: odchádza zamestnanec, treba ho odhlásiť.`)
  }),
  confirmEmployee: (id: string) => update((d) => {
    const person = byId(d.employees, id)
    const joined = person.status === 'new'
    person.status = joined ? 'active' : 'left'
    notify(d, person.firmId, `${person.name}: ${joined ? 'prihlásenie' : 'odhlásenie'} je vybavené (ukážka).`)
  }),
  sendRun: (firmId: string, period: string, rows: PayRow[]) => update((d) => {
    const run = d.runs.find((x) => x.firmId === firmId && x.period === period)
    if (run?.status === 'done') return
    const data = { rows, at: now(d).toISOString(), status: 'sent' as const, exported: false }
    if (run) Object.assign(run, data)
    else d.runs.push({ id: nextId(d), firmId, period, ...data })
    notify(d, 'admin', `${byId(d.firms, firmId).name}: ${run ? 'opravené ' : ''}podklady k mzdám za ${periodName(period)}.`)
  }),
  finishRun: (id: string) => update((d) => {
    const run = byId(d.runs, id)
    Object.assign(run, { status: 'done', rows: run.rows.map(countRow) })
    notify(d, run.firmId, `Výplatné pásky za ${periodName(run.period)} sú hotové.`)
  }),
  sendEinvoice: (id: string) => update((d) => {
    const doc = Object.assign(byId(d.docs, id), { einvoice: true })
    notify(d, doc.firmId, `e-faktúra ${doc.number} odišla odberateľovi (ukážka).`)
  }),
  receiveEinvoice: (firmId: string, item: NewDoc) => {
    actions.addDocs(firmId, [item])
    update((d) => {
      notify(d, firmId, `Prišla e-faktúra od ${item.partner} (ukážka).`)
      notify(d, 'admin', `${byId(d.firms, firmId).name}: prišla e-faktúra od ${item.partner} (ukážka).`)
    })
  },
  askRemoval: (id: string) => update((d) => {
    const doc = byId(d.docs, id)
    doc.removal = now(d).toISOString()
    notify(d, 'admin', `${byId(d.firms, doc.firmId).name} žiada o zmazanie: ${doc.name}.`)
  }),
  cancelRemoval: (id: string) => update((d) => void (byId(d.docs, id).removal = null)),
  keepDoc: (id: string) => update((d) => {
    const doc = byId(d.docs, id)
    doc.removal = null
    notify(d, doc.firmId, `Účtovníčka si doklad ponechala: ${doc.name}.`)
  }),
  removeDoc: (id: string) => update((d) => {
    const doc = byId(d.docs, id)
    d.docs = d.docs.filter((x) => x.id !== id)
    notify(d, doc.firmId, `Účtovníčka zmazala doklad: ${doc.name}.`)
    if (!doc.subId) return
    if (d.docs.some((x) => x.subId === doc.subId)) finishIfPosted(d, doc.subId)
    else d.subs = d.subs.filter((x) => x.id !== doc.subId)
  }),
  submit: (firmId: string) => update((d) => {
    const drafts = d.docs.filter((x) => x.firmId === firmId && x.status === 'draft' && !x.removal)
    if (!drafts.length) return null
    const period = periodOf(now(d))
    const late = isLate(d)
    const ticket = late ? Math.max(0, ...d.subs.filter((x) => x.period === period).map((x) => x.ticket || 0)) + 1 : null
    const sub: Sub = { id: nextId(d), firmId, period, at: now(d).toISOString(), late, ticket, status: 'waiting' }
    d.subs.push(sub)
    drafts.forEach((x) => Object.assign(x, { status: 'sent', subId: sub.id, late }))
    const firm = byId(d.firms, firmId)
    notify(d, 'admin', `${firm.name}: ${docCount(drafts.length)}${late ? ` po termíne, číslo ${ticket}` : ' v termíne'}.`)
    return sub
  }),
  startSub: (id: string) => update((d) => {
    const sub = byId(d.subs, id)
    sub.status = 'working'
    notify(d, sub.firmId, 'Účtovníčka práve spracúva vaše doklady.')
  }),
  finishSub: (id: string) => update((d) => {
    d.docs.forEach((x) => { if (x.subId === id) Object.assign(x, { status: 'posted', removal: null }) })
    finishIfPosted(d, id)
  }),
  postDoc: (id: string) => update((d) => {
    const doc = byId(d.docs, id)
    Object.assign(doc, { status: 'posted', removal: null })
    if (doc.subId) finishIfPosted(d, doc.subId)
  }),
  setItem: (id: string, item: CartItem | null) => update((d) => {
    if (item) d.cart.items[id] = item
    else delete d.cart.items[id]
  }),
  setCart: (patch: Partial<Cart>) => update((d) => void Object.assign(d.cart, patch)),
  setPrice: (id: string, price: number) => update((d) => void (d.prices[id] = price)),
  addBuyer: (person: Contact & Pick<Buyer, 'channel'>, firm: FirmData) => update((d) => {
    d.buyer = nextId(d)
    d.buyers.push({ id: d.buyer, ...person, firm })
  }),
  buyerIn: (id: string, patch: Pick<Buyer, 'channel' | 'phone'>) => update((d) => {
    Object.assign(byId(d.buyers, id), patch)
    d.buyer = id
  }),
  buyerOut: () => update((d) => void (d.buyer = null)),
  placeOrder: (early: boolean) => update((d) => {
    const { days, ...order } = cartOf(d)
    const today = now(d)
    const id = nextId(d)
    const number = `${today.getFullYear()}-${String(d.orders.length + 1).padStart(3, '0')}`
    const due = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days + (early ? 0 : WITHDRAW_DAYS)).toISOString()
    d.orders.unshift({ ...order, id, number, due, buyerId: d.buyer!, at: today.toISOString(), status: 'new', files: [], early, consent: consent(d) })
    d.cart = { items: {}, express: false, note: '' }
    notify(d, 'admin', `Nová objednávka ${number}: ${byId(d.buyers, d.buyer).name}.`)
    return id
  }),
  withdraw: (id: string) => update((d) => {
    const order = byId(d.orders, id)
    const buyer = byId(d.buyers, order.buyerId)
    const at = now(d).toISOString()
    Object.assign(order, { withdrawn: { at, started: order.status !== 'new' }, status: 'withdrawn' })
    d.outbox.unshift({ id: nextId(d), type: 'E-mail', name: buyer.name, text: `Potvrdzujeme, že ste ${dayTime(at)} odstúpili od zmluvy k objednávke ${order.number}.`, at })
    notify(d, 'admin', `Objednávka ${order.number}: zákazník odstúpil od zmluvy.`)
  }),
  refund: (id: string) => update((d) => void (byId(d.orders, id).withdrawn!.refunded = now(d).toISOString())),
  addFiles: (orderId: string, files: StoredFile[], by: Role) => update((d) => {
    const order = byId(d.orders, orderId)
    order.files.push(...files.map((x) => ({ ...x, id: nextId(d), by })))
    if (by === 'client') notify(d, 'admin', `Objednávka ${order.number}: pribudli podklady.`)
  }),
  setOrder: (id: string, status: Order['status']) => update((d) => {
    const order = byId(d.orders, id)
    const buyer = byId(d.buyers, order.buyerId)
    order.status = status
    d.outbox.unshift({ id: nextId(d), type: 'E-mail', name: buyer.name, text: status === 'done' ? `Objednávka ${order.number} je hotová.` : `Na objednávke ${order.number} už pracujeme.`, at: now(d).toISOString() })
  }),
  transfer: (program: Program, ids: string[]) => update((d) => {
    const payroll = program === 'olymp'
    const items: (Run | Doc)[] = (payroll ? d.runs : d.docs).filter((x) => ids.includes(x.id))
    items.forEach((x) => {
      if ('cat' in x) x.transferred = true
      else x.exported = true
    })
    const entry: ImportEntry = { id: nextId(d), program, ids, at: now(d).toISOString() }
    d.imports.unshift(entry)
    if (payroll) items.forEach((x) => log(d, x.firmId, 'admin', 'Mzdové podklady pre OLYMP'))
    return entry
  }),
  payFees: (firmId: string) => update((d) => {
    d.docs.forEach((x) => { if (x.firmId === firmId && x.late) x.feePaid = true })
    notify(d, 'admin', `${byId(d.firms, firmId).name}: poplatok za neskoré doklady uhradený (ukážka).`)
  }),
  sendMessage: (firmId: string, from: Role, text: string, docId: string | null = null) => update((d) => {
    d.messages.push({ id: nextId(d), firmId, from, text, docId, at: now(d).toISOString(), read: false })
    if (from === 'admin') {
      notify(d, firmId, 'Máte novú správu od účtovníčky.')
      d.outbox.unshift({ id: nextId(d), type: 'E-mail', firmId, text: 'V aplikácii 9601 vám prišla nová správa.', at: now(d).toISOString() })
    } else notify(d, 'admin', `${byId(d.firms, firmId).name} vám píše.`)
  }),
  readMessages: (firmId: string, reader: Role) => {
    if (!state.messages.some((x) => x.firmId === firmId && x.from !== reader && !x.read)) return
    update((d) => d.messages.forEach((x) => { if (x.firmId === firmId && x.from !== reader) x.read = true }))
  },
  readNotes: (to: string) => {
    if (!state.notes.some((x) => x.to === to && !x.read)) return
    update((d) => d.notes.forEach((x) => { if (x.to === to) x.read = true }))
  },
  remind: (firmId: string, text: string) => update((d) => {
    d.outbox.unshift({ id: nextId(d), type: 'SMS', firmId, text, at: now(d).toISOString() })
    notify(d, firmId, text)
  }),
}

export const signed = (doc: Doc) => (doc.amount === null || ['bank', 'payroll', 'internal'].includes(doc.cat) ? null : doc.kind === 'out' ? doc.amount : -doc.amount)

export function flowOf(s: State, firm: Firm): Flow {
  const today = now(s)
  const period = periodOf(today)
  const amounts = s.docs.filter((x) => x.firmId === firm.id && x.date.startsWith(period)).map(signed).filter((x) => x !== null)
  const current = {
    income: amounts.filter((x) => x > 0).reduce((a, b) => a + b, 0),
    expense: amounts.filter((x) => x < 0).reduce((a, b) => a - b, 0),
  }
  const months = [...(firm.history || []), current]
  return {
    ...current,
    result: current.income - current.expense,
    months: months.map((x, i) => ({ ...x, date: new Date(today.getFullYear(), today.getMonth() - (months.length - 1 - i), 1) })),
  }
}
