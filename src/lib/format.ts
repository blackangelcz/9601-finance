import type { Category } from '../types'

export const CATEGORIES: Record<Category, string> = {
  invoices: 'Faktúry',
  receipts: 'Bločky',
  cash: 'Pokladňa',
  bank: 'Banka',
  internal: 'Interné doklady',
  payroll: 'Mzdy',
}

const eur = new Intl.NumberFormat('sk-SK', { style: 'currency', currency: 'EUR' })
export const money = (n: number | null | undefined) => (n === null || n === undefined ? '–' : eur.format(n))
export const day = (v: string | Date) => new Date(v).toLocaleDateString('sk-SK', { day: 'numeric', month: 'numeric', year: 'numeric' })
export const dayTime = (v: string | Date) => new Date(v).toLocaleString('sk-SK', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const periodOf = (d: Date) => isoDay(d).slice(0, 7)
export const monthName = (d: Date) => d.toLocaleDateString('sk-SK', { month: 'long', year: 'numeric' })
export const maskCard = (card: string) => `•••• ${card}`
export const plural = (n: number, one: string, few: string, many: string) => `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`
export const docCount = (n: number) => plural(n, 'doklad', 'doklady', 'dokladov')
export const fold = (s: string | undefined) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const entries = Object.entries as <K extends string, V>(map: Partial<Record<K, V>>) => [K, V][]
export function splitVat(amount: number, rate: number | null | undefined) {
  const base = Math.round((amount / (1 + (rate || 0) / 100)) * 100) / 100
  return { base, vat: Math.round((amount - base) * 100) / 100 }
}
