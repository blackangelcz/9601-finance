import type { Books, Doc, Firm, ImportEntry, Option, Program, State } from '../types'
import { strToU8, zipSync } from 'fflate'
import { CATEGORIES, splitVat } from './format'
import { cell, clean, saveBlob } from './files'
import { fitsOmega, omegaFile } from './omega'

type Cell = string | number | undefined

export const PROGRAMS: Record<Program, { name: string; use: string; text: string; action: string }> = {
  omega: { name: 'OMEGA', use: 'Podvojné účtovníctvo', text: 'Faktúry s DPH, banka, pokladňa a interné doklady.', action: 'Pripraviť pre OMEGU' },
  alfa: { name: 'ALFA plus', use: 'Jednoduché účtovníctvo', text: 'Príjmy a výdavky, pokladňa a banka.', action: 'Pripraviť pre ALFU' },
  olymp: { name: 'OLYMP', use: 'Mzdy a personalistika', text: 'Mesačné podklady k mzdám.', action: 'Pripraviť pre OLYMP' },
}
export const BOOKS: Option<Books>[] = [['double', 'Podvojné'], ['single', 'Jednoduché']]
export const RATES: Option<number>[] = [[23, '23 %'], [19, '19 %'], [5, '5 %'], [0, 'Bez DPH']]

export const booksOf = (firm: Firm): Books | null => (firm.type === 'private' ? null : firm.type === 'company' ? 'double' : firm.books || 'single')
const BOOK_PROGRAMS: Record<Books, Program> = { double: 'omega', single: 'alfa' }
export const programOf = (firm: Firm): Program | null => {
  const books = booksOf(firm)
  return books && BOOK_PROGRAMS[books]
}
export const staffOf = (s: State, firm: Firm) => firm.type !== 'private' && (firm.staff ?? s.employees.some((x) => x.firmId === firm.id))

export const readyDocs = (s: State, program: Program) => s.docs.filter((x) => x.status === 'posted' && x.by === 'client' && !x.transferred && x.cat !== 'payroll' && programOf(s.firms.find((f) => f.id === x.firmId)!) === program)
export const readyRuns = (s: State) => s.runs.filter((x) => x.status === 'sent' && !x.exported)

const eur = (n: number | null | undefined) => (n === null || n === undefined ? '' : n.toFixed(2).replace('.', ','))
const omegaRow = (x: Doc): Cell[] => {
  const invoice = x.cat === 'invoices'
  const { base, vat }: { base?: number; vat?: number } = invoice && x.amount !== null ? splitVat(x.amount, x.rate) : {}
  return [x.number, invoice ? (x.kind === 'out' ? 'Vystavená faktúra' : 'Prijatá faktúra') : CATEGORIES[x.cat], x.partner, x.partnerIco, x.vs, x.date, x.supply, x.due, eur(base), invoice ? x.rate ?? '' : '', eur(vat), eur(x.amount), x.name]
}
const alfaRow = (x: Doc): Cell[] => [x.date, x.kind === 'out' ? 'Príjem' : 'Výdavok', x.cat === 'cash' || x.pay === 'cash' ? 'Pokladňa' : 'Banka', x.number, x.partner, x.partnerIco, x.vs, eur(x.amount), x.name]
const HEADS: Record<Program, string[]> = {
  omega: ['Číslo dokladu', 'Typ', 'Partner', 'IČO partnera', 'Variabilný symbol', 'Dátum vystavenia', 'Dátum dodania', 'Dátum splatnosti', 'Základ DPH', 'Sadzba DPH', 'DPH', 'Spolu EUR', 'Text'],
  alfa: ['Dátum', 'Príjem alebo výdavok', 'Kde', 'Číslo dokladu', 'Partner', 'IČO partnera', 'Variabilný symbol', 'Suma EUR', 'Text'],
  olymp: ['Zamestnanec', 'Zmluva', 'Mzda EUR', 'Odpracované dni', 'Dovolenka', 'Nemoc', 'Odmena EUR'],
}

export function downloadImport(s: State, { program, ids }: Pick<ImportEntry, 'program' | 'ids'>) {
  const rows: Record<string, Cell[][]> = {}
  const ready: Record<string, Doc[]> = {}
  const push = (firmId: string, row: Cell[]) => { (rows[firmId] ||= []).push(row) }
  if (program === 'olymp') s.runs.filter((x) => ids.includes(x.id)).forEach((run) => run.rows.forEach((x) => push(run.firmId, [x.name, x.contract, eur(x.pay), x.days, x.holiday, x.sick, eur(x.bonus)])))
  else s.docs.filter((x) => ids.includes(x.id)).forEach((x) => {
    const firm = s.firms.find((f) => f.id === x.firmId)!
    if (program === 'omega' && fitsOmega(x, firm)) (ready[x.firmId] ||= []).push(x)
    else push(x.firmId, (program === 'omega' ? omegaRow : alfaRow)(x))
  })
  const files = Object.fromEntries(Object.entries(rows).map(([firmId, list]) => {
    const firm = s.firms.find((x) => x.id === firmId)!
    return [`${clean(firm.name)}-${program}-ukazka.csv`, strToU8('\ufeff' + [HEADS[program], ...list].map((x) => x.map(cell).join(';')).join('\r\n'))]
  }))
  Object.entries(ready).forEach(([firmId, list]) => {
    const firm = s.firms.find((x) => x.id === firmId)!
    files[`${clean(firm.name)}-omega-import.txt`] = omegaFile(list, firm)
  })
  if (!Object.keys(files).length) return false
  saveBlob(new Blob([zipSync(files)], { type: 'application/zip' }), `import-${program}.zip`)
  return true
}
