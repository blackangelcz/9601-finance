import type { Doc, Firm } from '../types'
import { splitVat } from './format'
import { clean, saveBlob } from './files'

interface Rate {
  base: number
  vat: number
  account: string
  codes: [string, string]
}
type Cells = Record<number, string>

const ZERO = '0.0000'
const NONE = '(Nedefinované)'
const RATES: Partial<Record<number, Rate>> = { 23: { base: 24, vat: 28, account: '223', codes: ['03', '04'] } }

const num = (n: number) => (n ? String(Math.round(n * 100) / 100) : ZERO)
const safe = (v: string | undefined, max: number) => String(v ?? '').replace(/[\t\r\n]+/g, ' ').trim().slice(0, max).trim()
const date = (v: string) => (v ? v.split('-').reverse().join('.') : '')
const row = (size: number, values: Cells) => Array.from({ length: size }, (_, i) => values[i + 1] ?? '').join('\t')
const rateOf = (doc: Doc, firm: Firm) => (firm.vat ? doc.rate || 0 : 0)
const line = (values: Cells, taxed?: boolean) => row(33, { 1: 'R02', 2: '0', 13: 'X', 14: NONE, 15: 'X', 16: NONE, 17: 'X', 18: NONE, 19: 'X', 20: NONE, 26: taxed ? '' : 'X', 30: ZERO, 31: '0', ...values })

export const fitsOmega = (doc: Doc, firm: Firm) => doc.cat === 'invoices' && doc.kind === 'out' && !!doc.number?.trim() && !!doc.partner?.trim() && !!doc.date && (doc.amount ?? 0) > 0 && (!rateOf(doc, firm) || !!RATES[rateOf(doc, firm)])

function rowsOf(doc: Doc, firm: Firm) {
  const amount = doc.amount ?? 0
  const rate = rateOf(doc, firm)
  const tax = RATES[rate]
  const { base, vat } = splitVat(amount, rate)
  const due = doc.due || doc.date
  const supply = date(doc.supply || doc.date)
  const total = num(amount)
  const number = safe(doc.number, 20)
  const text = safe(doc.name, 60)
  const head = row(73, {
    1: 'R01', 2: '100', 3: 'OF', 4: 'OF', 5: number, 6: safe(doc.vs || doc.number, 20), 7: safe(doc.partner, 75), 8: safe(doc.partnerIco, 12),
    10: date(doc.date), 12: date(due), 13: supply, 14: supply, 15: 'EUR', 16: '1', 17: '1', 18: '1', 19: total, 20: total, 21: '19', 22: '23',
    23: ZERO, 24: ZERO, 25: ZERO, 26: tax ? ZERO : total, 27: ZERO, 28: ZERO, 29: ZERO, ...(tax ? { [tax.base]: num(base), [tax.vat]: num(vat) } : {}),
    30: NONE, 41: text, 42: String(Math.max(0, Math.round((new Date(due).getTime() - new Date(doc.date).getTime()) / 864e5))), 46: ZERO, 47: '0', 48: 'X', 49: NONE, 50: 'X', 51: '0', 52: 'X', 53: NONE,
    54: number, 57: '/', 58: '0', 61: '0', 63: '0', 67: '0', 68: '0', 69: '5', 70: ZERO, 71: ZERO, 72: '0', 73: '0',
  })
  const amounts = (n: number) => ({ 7: num(n), 8: num(n) })
  return [
    head,
    line({ 3: '311', 4: '000', ...amounts(amount), 9: safe(doc.partner, 60), 10: 'S' }),
    line({ 5: '602', 6: '000', ...amounts(base), 9: text, 10: tax ? tax.codes[0] : 'V' }, !!tax),
    ...(tax ? [line({ 5: '343', 6: tax.account, ...amounts(vat), 9: `DPH ${rate} %`, 10: tax.codes[1] }, true)] : []),
  ]
}

let table: Map<string, number> | undefined
function encode(text: string) {
  const codes = table ||= new Map(Array.from({ length: 256 }, (_, i): [string, number] => [new TextDecoder('windows-1250').decode(Uint8Array.of(i)), i]))
  const byte = (c: string) => codes.get(c) ?? codes.get(c.normalize('NFD')[0]) ?? 63
  return Uint8Array.from([...text.normalize('NFC')], byte)
}

export const omegaFile = (docs: Doc[], firm: Firm) => encode(`${['R00\tT00', ...docs.flatMap((x) => rowsOf(x, firm))].join('\r\n')}\r\n`)
export const downloadOmega = (doc: Doc, firm: Firm) => saveBlob(new Blob([omegaFile([doc], firm)], { type: 'text/plain' }), `omega-${clean(doc.number)}.txt`)
