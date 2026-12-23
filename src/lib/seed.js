const FIRMS = [
  ['javor', 'Stolárstvo Javor s. r. o.', 'company', 'Martin Ukážkový', '99000001'],
  ['lipka', 'Kaviareň Lipka s. r. o.', 'company', 'Jana Vzorová', '99000002'],
  ['elektro', 'Peter Vzorový – elektro', 'person', 'Peter Vzorový', '99000003'],
  ['servis', 'Autoservis Ukážka s. r. o.', 'company', 'Tomáš Príklad', '99000004'],
  ['kvety', 'Kvety Nela', 'person', 'Nela Skúšobná', '99000005'],
  ['pekaren', 'Pekáreň Klas s. r. o.', 'company', 'Eva Ukážková', '99000006'],
  ['foto', 'Ateliér Svetlo', 'person', 'Adam Príkladný', '99000007'],
]

const HISTORY = [[2150, 1480], [2620, 1710], [1890, 1320], [3140, 1560], [2780, 1930]]

export const REGISTRY = [
  { name: 'Záhrady Breza s. r. o.', ico: '99000101', dic: '9900000101', address: 'Vzorová 12, 010 01 Žilina', country: 'SK' },
  { name: 'Stavby Dub s. r. o.', ico: '99000102', dic: '9900000102', address: 'Ukážková 5, 811 01 Bratislava', country: 'SK' },
  { name: 'Reštaurácia Smrek s. r. o.', ico: '99000103', dic: '9900000103', address: 'Skúšobná 8, 040 01 Košice', country: 'SK' },
  { name: 'Truhlářství Ořech s. r. o.', ico: '99000104', dic: 'CZ99000104', address: 'Příkladná 3, 702 00 Ostrava', country: 'CZ' },
]

export function createSeed() {
  const real = new Date()
  const y = real.getFullYear()
  const m = real.getMonth()
  const at = (d, h = 9, min = 0) => new Date(y, m, d, h, min).toISOString()
  const date = (d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const period = date(1).slice(0, 7)
  let n = 0
  const doc = (firmId, cat, name, partner, number, d, amount, extra = {}) => ({
    id: `d${++n}`, firmId, cat, kind: cat === 'invoices' ? 'in' : null, name, partner, number, date: date(d), amount,
    status: 'draft', by: 'client', subId: null, late: false, feePaid: false, file: null, einvoice: false, transferred: false, at: at(d), ...extra,
  })
  const sent = (subId, late = false) => ({ status: 'sent', subId, late })
  const posted = (subId, extra = {}) => ({ status: 'posted', subId, transferred: true, ...extra })
  const byAdmin = { by: 'admin', status: 'posted' }

  return {
    version: 2,
    seq: 1000,
    session: 'javor',
    settings: { deadlineDay: 15, lateFee: 0.1, simDay: real.getDate() < 18 ? 18 : null },
    firms: FIRMS.map(([id, name, type, contact, ico], i) => ({
      id, name, type, contact, ico, dic: `99${ico}`, email: `${id}@example.com`, phone: '',
      address: `Vzorová ${i + 1}, 010 01 Žilina`, vat: i % 2 === 0,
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
      doc('javor', 'receipts', 'Bloček – spojovací materiál', 'Železiarstvo Ukážka', 'B-5521', 9, 37.85),
      doc('javor', 'bank', 'Výpis z účtu', 'Vzorová banka', 'V-11', 2, null, { status: 'posted', transferred: true }),
      doc('javor', 'payroll', 'Výplatné pásky', '9601 s. r. o.', 'M-11', 5, null, byAdmin),
      doc('lipka', 'invoices', 'Faktúra – káva', 'Pražiareň Vzor', '77120', 3, 415.2, posted('s1')),
      doc('lipka', 'receipts', 'Bloček – mlieko', 'Potraviny Ukážka', 'B-101', 6, 28.4, posted('s1')),
      doc('lipka', 'bank', 'Výpis z účtu', 'Vzorová banka', 'V-11', 2, null, posted('s1')),
      doc('pekaren', 'invoices', 'Faktúra – múka', 'Mlyn Príklad s. r. o.', '9912', 8, 1240, sent('s2')),
      doc('pekaren', 'payroll', 'Dochádzka', 'Pekáreň Klas s. r. o.', 'D-11', 10, null, sent('s2')),
      doc('elektro', 'invoices', 'Faktúra – káble', 'Elektro Sklad Vzor', '4410', 6, 318.9, sent('s3', true)),
      doc('elektro', 'receipts', 'Bloček – nafta', 'Čerpacia stanica Ukážka', 'B-900', 11, 62.1, sent('s3', true)),
      doc('servis', 'invoices', 'Faktúra – brzdové dosky', 'Autodiely Vzor', '20331', 9, 506.7, sent('s4', true)),
      doc('servis', 'bank', 'Výpis z účtu', 'Vzorová banka', 'V-11', 2, null, sent('s4', true)),
      doc('kvety', 'receipts', 'Bloček – ruže', 'Veľkoobchod Ukážka', 'B-412', 12, 96.3, sent('s5', true)),
    ],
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
  }
}
