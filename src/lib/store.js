import { useSyncExternalStore } from 'react'
import { createSeed } from './seed'
import { docCount, periodOf } from './format'

const KEY = '9601-demo-v2'
const listeners = new Set()
const toastListeners = new Set()

export const toast = (text) => toastListeners.forEach((fn) => fn(text))
export const onToast = (fn) => {
  toastListeners.add(fn)
  return () => toastListeners.delete(fn)
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    if (saved?.version === 2) return saved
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
  state = JSON.parse(e.newValue)
  emit()
})

export function useStore() {
  return useSyncExternalStore((fn) => {
    listeners.add(fn)
    return () => listeners.delete(fn)
  }, () => state)
}

function update(change) {
  const next = structuredClone(state)
  const result = change(next)
  state = next
  save()
  emit()
  return result
}

const nextId = (d) => `x${++d.seq}`
const byId = (list, id) => list.find((x) => x.id === id)

export function now(s = state) {
  const real = new Date()
  if (s.settings.simDay) real.setDate(s.settings.simDay)
  return real
}

export const isLate = (s) => now(s).getDate() > s.settings.deadlineDay
const notify = (d, to, text) => d.notes.unshift({ id: nextId(d), to, text, at: now(d).toISOString(), read: false })

export function queueOf(s) {
  const period = periodOf(now(s))
  const subs = s.subs.filter((x) => x.period === period)
  const open = subs.filter((x) => x.status !== 'done')
  const late = open.filter((x) => x.late).sort((a, b) => a.ticket - b.ticket)
  const onTime = open.filter((x) => !x.late).sort((a, b) => a.at.localeCompare(b.at))
  return { period, subs, late, onTime }
}

export function firmStatus(s, firmId) {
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

export const unpaidLate = (s, firmId) => s.docs.filter((x) => x.firmId === firmId && x.late && !x.feePaid)

function finishIfPosted(d, subId) {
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
  setSettings: (patch) => update((d) => Object.assign(d.settings, patch)),
  login: (firmId) => update((d) => void (d.session = firmId)),
  logout: () => update((d) => void (d.session = null)),
  register: (data, code) => update((d) => {
    const id = nextId(d)
    d.firms.push({ id, ...data })
    const invite = d.invites.find((x) => x.code === code)
    if (invite) invite.used = true
    d.session = id
    notify(d, 'admin', `Nový klient: ${data.name}.`)
  }),
  invite: (email) => update((d) => {
    const code = Math.random().toString(36).slice(2, 8).toUpperCase()
    d.invites.unshift({ code, email, used: false })
    return code
  }),
  addDocs: (firmId, items, by = 'client') => update((d) => {
    items.forEach((item) => d.docs.unshift({
      kind: null, partner: '', number: '', amount: null, file: null, ...item,
      id: nextId(d), firmId, by, status: by === 'admin' ? 'posted' : 'draft', subId: null, late: false, feePaid: false,
      einvoice: false, transferred: false, at: now(d).toISOString(),
    }))
    if (by === 'admin') notify(d, firmId, `Účtovníčka vám nahrala ${docCount(items.length)}.`)
  }),
  editDoc: (id, patch) => update((d) => void Object.assign(byId(d.docs, id), patch)),
  removeDoc: (id) => update((d) => void (d.docs = d.docs.filter((x) => x.id !== id))),
  submit: (firmId) => update((d) => {
    const drafts = d.docs.filter((x) => x.firmId === firmId && x.status === 'draft')
    if (!drafts.length) return null
    const period = periodOf(now(d))
    const late = isLate(d)
    const ticket = late ? Math.max(0, ...d.subs.filter((x) => x.period === period).map((x) => x.ticket || 0)) + 1 : null
    const sub = { id: nextId(d), firmId, period, at: now(d).toISOString(), late, ticket, status: 'waiting' }
    d.subs.push(sub)
    drafts.forEach((x) => Object.assign(x, { status: 'sent', subId: sub.id, late }))
    const firm = byId(d.firms, firmId)
    notify(d, 'admin', `${firm.name}: ${docCount(drafts.length)}${late ? ` po termíne, číslo ${ticket}` : ' v termíne'}.`)
    return sub
  }),
  startSub: (id) => update((d) => {
    const sub = byId(d.subs, id)
    sub.status = 'working'
    notify(d, sub.firmId, 'Účtovníčka práve spracúva vaše doklady.')
  }),
  finishSub: (id) => update((d) => {
    d.docs.forEach((x) => { if (x.subId === id) x.status = 'posted' })
    finishIfPosted(d, id)
  }),
  postDoc: (id) => update((d) => {
    const doc = byId(d.docs, id)
    doc.status = 'posted'
    if (doc.subId) finishIfPosted(d, doc.subId)
  }),
  transfer: (ids) => update((d) => d.docs.forEach((x) => { if (ids.includes(x.id)) x.transferred = true })),
  payFees: (firmId) => update((d) => {
    d.docs.forEach((x) => { if (x.firmId === firmId && x.late) x.feePaid = true })
    notify(d, 'admin', `${byId(d.firms, firmId).name}: poplatok za neskoré doklady uhradený (ukážka).`)
  }),
  sendMessage: (firmId, from, text) => update((d) => {
    d.messages.push({ id: nextId(d), firmId, from, text, at: now(d).toISOString(), read: false })
    if (from === 'admin') {
      notify(d, firmId, 'Máte novú správu od účtovníčky.')
      d.outbox.unshift({ id: nextId(d), type: 'E-mail', firmId, text: 'V aplikácii 9601 vám prišla nová správa.', at: now(d).toISOString() })
    } else notify(d, 'admin', `${byId(d.firms, firmId).name} vám píše.`)
  }),
  readMessages: (firmId, reader) => {
    if (!state.messages.some((x) => x.firmId === firmId && x.from !== reader && !x.read)) return
    update((d) => d.messages.forEach((x) => { if (x.firmId === firmId && x.from !== reader) x.read = true }))
  },
  readNotes: (to) => {
    if (!state.notes.some((x) => x.to === to && !x.read)) return
    update((d) => d.notes.forEach((x) => { if (x.to === to) x.read = true }))
  },
  remind: (firmId, text) => update((d) => {
    d.outbox.unshift({ id: nextId(d), type: 'SMS', firmId, text, at: now(d).toISOString() })
    notify(d, firmId, text)
  }),
}

export const signed = (doc) => (doc.amount === null || doc.cat === 'bank' || doc.cat === 'payroll' ? null : doc.kind === 'out' ? doc.amount : -doc.amount)

export function flowOf(s, firm) {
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
