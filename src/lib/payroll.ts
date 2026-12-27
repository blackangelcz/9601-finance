import type { Contract, CountedRow, Employee, Option, PayRow, State, Tone } from '../types'
import { isoDay, monthName } from './format'

export const CONTRACTS: Option<Contract>[] = [['full', 'Pracovná zmluva'], ['part', 'Kratší úväzok'], ['deal', 'Dohoda']]
export const contractName = (id: Contract) => CONTRACTS.find((x) => x[0] === id)?.[1] || CONTRACTS[0][1]
export const PERSON_STATUS: Record<Employee['status'], [Tone, string]> = { new: ['wait', 'Čaká na prihlásenie'], active: ['green', 'Prihlásenie hotové'], leaving: ['wait', 'Čaká na odhlásenie'], left: ['grey', 'Odhlásenie hotové'] }
export const periodName = (period: string) => monthName(new Date(`${period}-01T00:00`))
export const maskBirth = (x: string) => (x ? `••••••/${x.replace(/\D/g, '').slice(6)}` : '')
export const maskIban = (x: string) => (x ? `•••• •••• ${x.replace(/\s/g, '').slice(-4)}` : '')

const cents = (n: number) => Math.round(n * 100) / 100
const SAMPLE = { social: 0.1, health: 0.04, tax: 0.15, firmSocial: 0.25, firmHealth: 0.11 }

export const workersOf = (s: State, firmId: string, period: string) => s.employees.filter((x) => x.firmId === firmId && x.start.slice(0, 7) <= period && (!x.end || x.end.slice(0, 7) >= period))
export const runOf = (s: State, firmId: string, period: string) => s.runs.find((x) => x.firmId === firmId && x.period === period)

export function workDaysOf(period: string, { start = '', end }: { start?: string; end?: string | null } = {}) {
  const [y, m] = period.split('-').map(Number)
  return Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => new Date(y, m - 1, i + 1)).filter((x) => x.getDay() % 6 && isoDay(x) >= start && (!end || isoDay(x) <= end)).length
}

export function countRow(row: PayRow): CountedRow {
  const gross = cents((row.pay * Math.min(row.days + row.holiday, row.work)) / row.work + row.bonus)
  const [social, health] = [cents(gross * SAMPLE.social), cents(gross * SAMPLE.health)]
  const tax = cents((gross - social - health) * SAMPLE.tax)
  return { ...row, gross, social, health, tax, net: cents(gross - social - health - tax) }
}

export function paymentsOf(rows: CountedRow[]): [string, number][] {
  const sum = (fn: (x: CountedRow) => number) => cents(rows.reduce((a, x) => a + fn(x), 0))
  return [
    ['Zamestnanci na účet', sum((x) => x.net)],
    ['Sociálna poisťovňa', sum((x) => x.social + x.gross * SAMPLE.firmSocial)],
    ['Zdravotné poisťovne', sum((x) => x.health + x.gross * SAMPLE.firmHealth)],
    ['Daňový úrad', sum((x) => x.tax)],
  ]
}

export const daysLeft = (date: string, today: Date) => Math.round((new Date(`${date}T00:00`).getTime() - new Date(`${isoDay(today)}T00:00`).getTime()) / 864e5)
