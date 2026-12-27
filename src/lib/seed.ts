import type { Category, Contract, Doc, Employee, Firm, FirmData, FirmType, Run, State } from '../types'
import { isoDay } from './format'
import { LEGAL_VERSION } from './legal'
import { contractName, countRow, workDaysOf } from './payroll'

const FIRMS: [id: string, name: string, type: FirmType, contact: string, ico: string][] = [
  ['javor', 'Stolárstvo Javor s. r. o.', 'company', 'Martin Ukážkový', '99000001'],
  ['lipka', 'Kaviareň Lipka s. r. o.', 'company', 'Jana Vzorová', '99000002'],
  ['elektro', 'Peter Vzorový – elektro', 'person', 'Peter Vzorový', '99000003'],
  ['servis', 'Autoservis Ukážka s. r. o.', 'company', 'Tomáš Príklad', '99000004'],
  ['kvety', 'Kvety Nela', 'person', 'Nela Skúšobná', '99000005'],
  ['pekaren', 'Pekáreň Klas s. r. o.', 'company', 'Eva Ukážková', '99000006'],
  ['foto', 'Ateliér Svetlo', 'person', 'Martin Ukážkový', '99000007'],
]
const OWNERS: Partial<Record<string, string>> = { foto: 'javor' }
const STAFF = ['javor', 'pekaren', 'servis']
const CARDS: Partial<Record<string, string>> = { javor: '4821', foto: '7755', lipka: '3304', servis: '9012', kvety: '6148' }

const HISTORY = [[2150, 1480], [2620, 1710], [1890, 1320], [3140, 1560], [2780, 1930]]

export type Company = Pick<FirmData, 'type' | 'name' | 'ico' | 'dic' | 'address'> & { country: string; first?: string; last?: string }

export const REGISTRY: Company[] = [
  { type: 'company', name: 'Záhrady Breza s. r. o.', ico: '99000101', dic: '9900000101', address: 'Vzorová 12, 010 01 Žilina', country: 'SK' },
  { type: 'company', name: 'Stavby Dub s. r. o.', ico: '99000102', dic: '9900000102', address: 'Ukážková 5, 811 01 Bratislava', country: 'SK' },
  { type: 'company', name: 'Reštaurácia Smrek s. r. o.', ico: '99000103', dic: '9900000103', address: 'Skúšobná 8, 040 01 Košice', country: 'SK' },
  { type: 'company', name: 'Truhlářství Ořech s. r. o.', ico: '99000104', dic: 'CZ99000104', address: 'Příkladná 3, 702 00 Ostrava', country: 'CZ' },
  { type: 'person', name: 'Ján Vzorný – maliar', first: 'Ján', last: 'Vzorný', ico: '99000105', dic: '9900000105', address: 'Farebná 2, 036 01 Martin', country: 'SK' },
  { type: 'person', name: 'Lucia Príkladná – kaderníctvo', first: 'Lucia', last: 'Príkladná', ico: '99000106', dic: '9900000106', address: 'Vzorová 21, 949 01 Nitra', country: 'SK' },
]

export function createSeed(): State {
  const real = new Date()
  const y = real.getFullYear()
  const m = real.getMonth()
  const at = (d: number, h = 9, min = 0) => new Date(y, m, d, h, min).toISOString()
  const date = (d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const period = date(1).slice(0, 7)
  let n = 0
  const invoice = (number: string, d: number) => ({ partnerIco: `990002${String(d).padStart(2, '0')}`, vs: number.replace(/\D/g, ''), supply: date(d), due: isoDay(new Date(y, m, d + 14)), rate: 23 })
  const doc = (firmId: string, cat: Category, name: string, partner: string, number: string, d: number, amount: number | null, extra: Partial<Doc> = {}): Doc => ({
    id: `d${++n}`, firmId, cat, kind: cat === 'invoices' ? 'in' : null, name, partner, number, date: date(d), amount,
    status: 'draft', by: 'client', subId: null, late: false, feePaid: false, file: null, pay: null, card: '', removal: null, einvoice: false, transferred: false, at: at(d), ...(cat === 'invoices' ? invoice(number, d) : {}), ...extra,
  })
  const sent = (subId: string, late = false): Partial<Doc> => ({ status: 'sent', subId, late })
  const posted = (subId: string, extra: Partial<Doc> = {}): Partial<Doc> => ({ status: 'posted', subId, transferred: true, ...extra })
  const last = isoDay(new Date(y, m - 1, 1)).slice(0, 7)
  const consent = { version: LEGAL_VERSION, at: new Date(y, m - 2, 6, 10, 15).toISOString() }
  const people: [id: string, firmId: string, name: string, contract: Contract, pay: number, start: string][] = [
    ['e1', 'javor', 'Karol Vzorný', 'full', 1450, `${y - 3}-04-01`],
    ['e2', 'javor', 'Miroslava Skúšobná', 'part', 720, `${y - 1}-09-01`],
    ['e3', 'pekaren', 'Dana Príkladná', 'full', 1280, `${y - 5}-01-01`],
    ['e4', 'pekaren', 'Juraj Vzorový', 'full', 1310, `${y - 2}-06-01`],
    ['e5', 'pekaren', 'Iveta Ukážková', 'deal', 340, `${y - 1}-10-01`],
    ['e6', 'servis', 'Róbert Vzorný', 'full', 1390, `${y - 4}-02-01`],
    ['e7', 'servis', 'Adam Skúšobný', 'full', 1250, isoDay(new Date(y, m, Math.max(18, real.getDate()) + 3))],
  ]
  const employees = people.map(([id, firmId, name, contract, pay, start], i): Employee => ({ id, firmId, name, contract, pay, start, end: null, status: id === 'e7' ? 'new' : 'active', birth: `000000/000${i + 1}`, iban: `SK00 0000 0000 0000 0000 000${i + 1}` }))
  const run = (id: string, firmId: string, month: string, status: Run['status'], inputs: [holiday: number, sick: number, bonus: number][]): Run => {
    const rows = employees.filter((x) => x.firmId === firmId && x.start.slice(0, 7) <= month).map((x, i) => {
      const [holiday, sick, bonus] = inputs[i]
      return { employeeId: x.id, name: x.name, contract: contractName(x.contract), pay: x.pay, work: workDaysOf(month), days: workDaysOf(month) - holiday - sick, holiday, sick, bonus }
    })
    const base = { id, firmId, period: month, at: at(12, 9, 30) }
    return status === 'done' ? { ...base, status, exported: true, rows: rows.map(countRow) } : { ...base, status, exported: false, rows }
  }
  const byAdmin: Partial<Doc> = { by: 'admin', status: 'posted' }

  return {
    version: 3,
    seq: 1000,
    session: 'javor',
    left: null,
    settings: { deadlineDay: 15, lateFee: 0.1, idleMinutes: 15, marks: { javor: '#2fa35b', kvety: '#f2c230' }, simDay: real.getDate() < 18 ? 18 : null },
    users: FIRMS.filter(([id]) => !OWNERS[id]).map(([id, , , contact], i) => ({ id: `u-${id}`, name: contact, email: `${id}@example.com`, phone: `+421 000 000 00${i + 1}`, channel: 'email', consent })),
    firms: FIRMS.map(([id, name, type, contact, ico], i): Firm => ({
      id, name, type, contact, ico, dic: `99${ico}`, owner: `u-${OWNERS[id] || id}`, card: CARDS[id] || '', email: `${OWNERS[id] || id}@example.com`, phone: '',
      address: `Vzorová ${i + 1}, 010 01 Žilina`, vat: i % 2 === 0, books: type === 'company' ? 'double' : 'single', staff: STAFF.includes(id),
      history: HISTORY.map(([income, expense]) => ({ income: Math.round(income * (1 + i * 0.17)), expense: Math.round(expense * (1 + ((i * 3) % 7) * 0.12)) })),
    })),
    subs: [
      { id: 's1', firmId: 'lipka', period, at: at(8, 10, 12), late: false, ticket: null, status: 'done' },
      { id: 's2', firmId: 'pekaren', period, at: at(13, 16, 40), late: false, ticket: null, status: 'waiting' },
      { id: 's3', firmId: 'elektro', period, at: at(16, 8, 5), late: true, ticket: 1, status: 'working' },
      { id: 's4', firmId: 'servis', period, at: at(16, 14, 31), late: true, ticket: 2, status: 'waiting' },
      { id: 's5', firmId: 'kvety', period, at: at(17, 9, 18), late: true, ticket: 3, status: 'waiting' },
    ],
    docs: [
      doc('javor', 'invoices', 'Faktúra – rezivo', 'Drevo Vzor s. r. o.', '2026118', 4, 842.4),
      doc('javor', 'invoices', 'Faktúra – kuchynská linka', 'Dom Ukážka s. r. o.', 'FV-041', 7, 2380, { kind: 'out' }),
      doc('javor', 'receipts', 'Bloček – spojovací materiál', 'Železiarstvo Ukážka', 'B-5521', 9, 37.85, { pay: 'card', card: '4821' }),
      doc('javor', 'bank', 'Výpis z účtu', 'Vzorová banka', 'V-11', 2, null, { status: 'posted', transferred: true }),
      doc('javor', 'payroll', 'Výplatné pásky', '9601 s. r. o.', 'M-11', 5, null, byAdmin),
      doc('lipka', 'invoices', 'Faktúra – káva', 'Pražiareň Vzor', '77120', 3, 415.2, posted('s1')),
      doc('lipka', 'receipts', 'Bloček – mlieko', 'Potraviny Ukážka', 'B-101', 6, 28.4, { ...posted('s1'), pay: 'card', card: '3304' }),
      doc('lipka', 'bank', 'Výpis z účtu', 'Vzorová banka', 'V-11', 2, null, posted('s1')),
      doc('pekaren', 'invoices', 'Faktúra – múka', 'Mlyn Príklad s. r. o.', '9912', 8, 1240, sent('s2')),
      doc('pekaren', 'payroll', 'Dochádzka', 'Pekáreň Klas s. r. o.', 'D-11', 10, null, sent('s2')),
      doc('elektro', 'invoices', 'Faktúra – káble', 'Elektro Sklad Vzor', '4410', 6, 318.9, sent('s3', true)),
      doc('elektro', 'receipts', 'Bloček – nafta', 'Čerpacia stanica Ukážka', 'B-900', 11, 62.1, { ...sent('s3', true), pay: 'cash' }),
      doc('servis', 'invoices', 'Faktúra – brzdové dosky', 'Autodiely Vzor', '20331', 9, 506.7, sent('s4', true)),
      doc('servis', 'bank', 'Výpis z účtu', 'Vzorová banka', 'V-11', 2, null, sent('s4', true)),
      doc('kvety', 'receipts', 'Bloček – ruže', 'Veľkoobchod Ukážka', 'B-412', 12, 96.3, { ...sent('s5', true), pay: 'card', card: '6148' }),
      doc('javor', 'cash', 'Pokladničný doklad – poštovné', 'Pošta Ukážka', 'P-014', 3, 12.4, { kind: 'in', status: 'posted', transferred: true, pay: 'cash' }),
      doc('javor', 'internal', 'Interný doklad – cestovný príkaz', 'Stolárstvo Javor s. r. o.', 'ID-07', 3, null, { status: 'posted', transferred: true }),
    ],
    employees,
    runs: [
      run('r1', 'javor', last, 'done', [[2, 0, 100], [0, 1, 0]]),
      run('r2', 'pekaren', last, 'done', [[0, 0, 0], [1, 0, 50], [0, 0, 0]]),
      run('r3', 'pekaren', period, 'sent', [[3, 0, 80], [0, 2, 0], [0, 0, 0]]),
    ],
    imports: [],
    access: [{ id: 'a1', firmId: 'javor', who: 'admin', text: 'Výplatné pásky', at: at(5, 14, 20) }],
    messages: [
      { id: 'm1', firmId: 'javor', from: 'admin', text: 'Dobrý deň, chýbajú mi ešte faktúry za tento mesiac. Pošlete ich, prosím?', at: at(16, 11), read: false },
      { id: 'm2', firmId: 'pekaren', from: 'client', text: 'Dobrý deň, dochádzku som nahrala. Je to takto v poriadku?', at: at(13, 16, 45), read: false },
    ],
    notes: [
      { id: 'n1', to: 'javor', text: 'Termín na nahranie dokladov už uplynul.', at: at(16, 7), read: false },
      { id: 'n2', to: 'admin', text: 'Kvety Nela odoslali doklady po termíne, poradie 3.', at: at(17, 9, 18), read: false },
    ],
    invites: [{ code: 'UKAZKA', email: 'novy.klient@example.com', used: false }],
    outbox: [],
    prices: {},
    cart: { items: {}, express: false, note: '' },
    buyer: null,
    buyers: [{ id: 'b1', name: 'Zuzana Vzorová', email: 'zuzana@example.com', phone: '+421 000 000 099', channel: 'email', consent, firm: { type: 'private', name: 'Zuzana Vzorová', address: 'Ukážková 14, 010 01 Žilina' } }],
    orders: [{
      id: 'o1', number: `${y}-001`, buyerId: 'b1', at: at(14, 18, 20), due: at(21), status: 'new', express: false, early: true, note: 'Mala som dvoch zamestnávateľov.', total: 55, files: [],
      lines: [{ id: 'tax-employee', name: 'Daňové priznanie zamestnanca', unit: null, count: 1, price: 35, extras: [['Príjem z prenájmu', 20]], total: 55 }],
    }],
  }
}
