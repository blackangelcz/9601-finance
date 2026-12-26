export const CATEGORIES = {
  invoices: 'Faktúry',
  receipts: 'Bločky',
  cash: 'Pokladňa',
  bank: 'Banka',
  internal: 'Interné doklady',
  payroll: 'Mzdy',
}

const eur = new Intl.NumberFormat('sk-SK', { style: 'currency', currency: 'EUR' })
export const money = (n) => (n === null || n === undefined || n === '' ? '–' : eur.format(n))
export const day = (v) => new Date(v).toLocaleDateString('sk-SK', { day: 'numeric', month: 'numeric', year: 'numeric' })
export const dayTime = (v) => new Date(v).toLocaleString('sk-SK', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })
export const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const periodOf = (d) => isoDay(d).slice(0, 7)
export const monthName = (d) => d.toLocaleDateString('sk-SK', { month: 'long', year: 'numeric' })
export const maskCard = (card) => `•••• ${card}`
export const plural = (n, one, few, many) => `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`
export const docCount = (n) => plural(n, 'doklad', 'doklady', 'dokladov')
export const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function splitVat(amount, rate) {
  const base = Math.round((amount / (1 + (rate || 0) / 100)) * 100) / 100
  return { base, vat: Math.round((amount - base) * 100) / 100 }
}
