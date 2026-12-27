import type { Buyer, Order, OrderLine, OrderSum, State, Tone, Unit } from '../types'

export type Group = 'tax' | 'books' | 'people' | 'advice'

export interface Service {
  id: string
  group: Group
  name: string
  text: string
  price: number
  days: number
  needs: string[]
  unit?: Unit
  start?: number
  extras?: [id: string, label: string, price: number][]
}

export const GROUPS: Record<Group, string> = { tax: 'Dane', books: 'Účtovníctvo', people: 'Zamestnanci', advice: 'Poradenstvo' }

export const SERVICES: Service[] = [
  { id: 'tax-employee', group: 'tax', name: 'Daňové priznanie zamestnanca', text: 'Mzda od jedného alebo viacerých zamestnávateľov.', price: 35, days: 7, extras: [['rent', 'Príjem z prenájmu', 20], ['abroad', 'Príjem zo zahraničia', 30]], needs: ['Potvrdenie o príjmoch od zamestnávateľa', 'Potvrdenie o zaplatených úrokoch, ak máte hypotéku'] },
  { id: 'tax-trade', group: 'tax', name: 'Daňové priznanie živnostníka', text: 'Priznanie k dani z príjmov fyzickej osoby s IČO.', price: 90, days: 10, extras: [['real', 'Skutočné výdavky namiesto paušálu', 45], ['abroad', 'Príjem zo zahraničia', 30]], needs: ['Prehľad príjmov za rok', 'Zaplatené poistné do Sociálnej a zdravotnej poisťovne'] },
  { id: 'tax-company', group: 'tax', name: 'Daňové priznanie firmy', text: 'Priznanie k dani z príjmov a účtovná závierka.', price: 240, days: 14, extras: [['notes', 'Poznámky k účtovnej závierke', 40]], needs: ['Hlavná kniha za celý rok', 'Posledná účtovná závierka'] },
  { id: 'vat', group: 'tax', name: 'Priznanie k DPH', text: 'Jedno obdobie vrátane kontrolného výkazu.', price: 45, unit: ['obdobie', 'obdobia', 'období'], days: 5, needs: ['Prijaté a vystavené faktúry za obdobie'] },
  { id: 'posting', group: 'books', name: 'Zaúčtovanie dokladov', text: 'Faktúry, bločky a výpisy z účtu, ktoré sa vám nakopili.', price: 0.9, unit: ['doklad', 'doklady', 'dokladov'], start: 20, days: 7, needs: ['Doklady ako fotky alebo PDF'] },
  { id: 'cleanup', group: 'books', name: 'Kontrola účtovníctva', text: 'Prejdeme účtovníctvo a napíšeme, čo treba opraviť.', price: 120, days: 10, needs: ['Účtovný denník a hlavná kniha'] },
  { id: 'payroll', group: 'people', name: 'Mzdy za mesiac', text: 'Výplatné pásky a výkazy do poisťovní.', price: 16, unit: ['zamestnanec', 'zamestnanci', 'zamestnancov'], days: 4, needs: ['Dochádzka', 'Pracovné zmluvy'] },
  { id: 'hire', group: 'people', name: 'Prihlásenie zamestnanca', text: 'Pracovná zmluva a prihlásenie do poisťovní.', price: 25, unit: ['zamestnanec', 'zamestnanci', 'zamestnancov'], days: 2, needs: ['Osobné údaje zamestnanca', 'Dohodnutá mzda a deň nástupu'] },
  { id: 'consult', group: 'advice', name: 'Konzultácia', text: 'Osobne, telefonicky alebo cez videohovor.', price: 40, unit: ['hodina', 'hodiny', 'hodín'], days: 3, needs: ['Krátky popis toho, čo riešite'] },
]

export const EXPRESS = { price: 30, days: 2 }
export const ORDER_STATUS: Record<Order['status'], [Tone, string]> = { new: ['wait', 'Prijatá'], working: ['wait', 'Pracuje sa na nej'], done: ['green', 'Hotová'], withdrawn: ['late', 'Odstúpenie od zmluvy'] }
export const WITHDRAW_DAYS = 14
const cents = (n: number) => Math.round(n * 100) / 100

export const priceOf = (s: State, service: Service) => s.prices[service.id] ?? service.price

export function cartOf(s: State): OrderSum & { days: number } {
  const lines = SERVICES.filter((x) => s.cart.items[x.id]).map((x): OrderLine => {
    const { count, extras } = s.cart.items[x.id]!
    const price = priceOf(s, x)
    const chosen = (x.extras || []).filter(([id]) => extras.includes(id)).map(([, label, extra]): [string, number] => [label, extra])
    return { id: x.id, name: x.name, unit: x.unit || null, count, price, extras: chosen, total: cents(price * count + chosen.reduce((sum, [, extra]) => sum + extra, 0)) }
  })
  const { express, note } = s.cart
  const days = Math.max(0, ...SERVICES.filter((x) => s.cart.items[x.id]).map((x) => x.days))
  return { lines, express, note, days: express ? Math.min(days, EXPRESS.days) : days, total: cents(lines.reduce((sum, x) => sum + x.total, 0) + (express && lines.length ? EXPRESS.price : 0)) }
}

export const needsOf = (lines: OrderLine[]) => [...new Set(lines.flatMap((x) => SERVICES.find((s) => s.id === x.id)?.needs || []))]

export function withdrawBlock(order: Order, buyer: Buyer, today: Date) {
  if (order.status === 'withdrawn') return 'Od tejto zmluvy ste už odstúpili.'
  if (buyer.firm.type !== 'private') return 'Odstúpiť bez uvedenia dôvodu môžu len spotrebitelia. Ako firma napíšte, prosím, priamo účtovníčke.'
  const until = new Date(order.at)
  until.setHours(23, 59, 59)
  until.setDate(until.getDate() + WITHDRAW_DAYS)
  if (today > until) return 'Lehota 14 dní už uplynula.'
  if (order.status === 'done' && order.early) return 'Služba je už celá dodaná, preto od zmluvy nemožno odstúpiť.'
  return null
}
