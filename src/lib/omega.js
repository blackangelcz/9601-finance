import { splitVat } from './format'

const OMEGA_RATES = { 23: { code: 'V', base: 8, vat: 14, in: 'bA', out: '03' }, 19: { code: 'N', base: 7, vat: 13, in: 'A', out: '01' }, 5: { code: 'Y', base: 95, vat: 96, in: 'aA', out: '01a' } }
const NO_CODE = ['X', '(Nedefinované)']
const HEAD = { 0: 'R01', 11: '19', 12: '23', 15: '0', 37: 'Prevodný príkaz', 39: 'EUR', 40: '1', 41: '1', 47: 'SK', 60: '-2', 61: '3', 62: '0', 63: '-2', 65: '0.0000', 66: '0', 67: '0', 69: '0', 84: '0', 85: '0', 88: '0', 92: '0', 93: '0', 94: '5', 97: '0', 98: '0', 99: '0', 104: '-1' }
const LINE = { 0: 'R02', 2: '1', 3: 'ks', 6: '0', 8: '0', 9: 'V', 30: '0', 31: '0', 32: '0', 33: '0', 34: '0', 35: '0', 36: '0', 37: 'ks', 38: '1', 44: '-2', 45: '3', 46: '2', 49: '0', 51: '0', 52: '0', 57: '0,0000', 58: '0' }

const safe = (v, max = 100) => String(v ?? '').replace(/[\t\r\n]+/g, ' ').trim().slice(0, max)
const num = (n) => String(Math.round(n * 100) / 100)
const date = (v) => (v ? v.split('-').reverse().join('.') : '')
const row = (size, values) => Array.from({ length: size }, (_, i) => values[i] ?? '').join('\t')

export const fitsOmega = (doc) => doc.cat === 'invoices' && !!doc.number?.trim() && !!doc.partner?.trim() && !!doc.date && doc.amount > 0

function rowsOf(doc, firm) {
  const out = doc.kind === 'out'
  const rate = firm.vat ? OMEGA_RATES[doc.rate] : null
  const { base, vat } = splitVat(doc.amount, rate ? doc.rate : 0)
  const total = num(doc.amount)
  const series = out ? 'OF' : 'DF'
  const partner = safe(doc.partner)
  const sums = { 7: '0', 8: '0', 9: '0', 10: '0', 13: '0', 14: '0', 95: '0', 96: '0', ...(rate ? { [rate.base]: num(base), [rate.vat]: num(vat) } : { 10: total }) }
  const head = {
    ...HEAD, ...sums,
    1: out ? safe(doc.number) : '', 2: partner, 3: safe(doc.partnerIco), 4: date(doc.date), 5: date(doc.due || doc.date), 6: date(doc.supply || doc.date),
    16: total, 17: out ? '0' : '14', 18: series, 19: series, 42: total, 43: out ? '' : safe(doc.number), 45: safe(doc.name), 54: partner.slice(0, 15).trim(),
    68: out ? '' : date(doc.date), 70: safe(doc.vs || doc.number).replace(/\s+/g, ''), 72: partner,
  }
  const price = num(base)
  const full = total.replace('.', ',')
  const codes = Object.fromEntries([20, 22, 24, 26].flatMap((i) => [[i, NO_CODE[0]], [i + 1, NO_CODE[1]]]))
  const line = { ...LINE, ...codes, 1: safe(doc.name), 4: price, 5: rate?.code || '', 7: price, 29: rate ? rate[out ? 'out' : 'in'] : 'V', 48: full, 50: full, 53: rate ? '' : 'X' }
  return [row(105, head), row(59, line)]
}

export const omegaText = (docs, firm) => `\ufeff${['R00\tT01', ...docs.flatMap((x) => rowsOf(x, firm))].join('\r\n')}\r\n`
