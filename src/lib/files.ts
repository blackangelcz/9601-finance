import type { Category, CountedRow, Doc, DocData, Firm, Slip, StoredFile } from '../types'
import { zipSync, strToU8 } from 'fflate'
import { CATEGORIES, day, fold, maskCard, money, splitVat } from './format'

export type Region = 'cat' | 'name' | 'partner' | 'number' | 'date' | 'amount'
type Box = [x: number, y: number, width: number, height: number]
type Pair = [label: string, value: string]
interface Style {
  weight?: number
  color?: string
  align?: CanvasTextAlign
  max?: number
}

const MAX_FILE = 900 * 1024

const readUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result as string)
  reader.onerror = reject
  reader.readAsDataURL(file)
})

export async function readFile(file: File): Promise<StoredFile> {
  if (file.type.startsWith('image/')) {
    try {
      const bitmap = await createImageBitmap(file)
      const scale = Math.min(1, 1300 / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(bitmap.width * scale)
      canvas.height = Math.round(bitmap.height * scale)
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      return { name: file.name.replace(/\.\w+$/, '') + '.jpg', type: 'image/jpeg', url: canvas.toDataURL('image/jpeg', 0.78) }
    } catch {
      return { name: file.name, type: file.type, url: file.size <= MAX_FILE ? await readUrl(file) : null }
    }
  }
  return { name: file.name, type: file.type, url: file.size <= MAX_FILE ? await readUrl(file) : null }
}

const SHEETS: Record<Category, string> = { invoices: 'Faktúra', receipts: 'Pokladničný doklad', cash: 'Pokladničný doklad', internal: 'Interný doklad', bank: 'Výpis z účtu', payroll: 'Mzdové podklady' }
const rowTop = (i: number) => 172 + i * 46

export function layoutOf(doc: DocData) {
  const slip = ['receipts', 'cash'].includes(doc.cat)
  const width = slip ? 520 : 800
  const height = slip ? 720 : 1040
  const wide = width - 72
  const total = slip ? 448 : 560
  const boxes: Partial<Record<Region, Box>> = {
    cat: [36, 40, 330, 36],
    name: [36, 84, wide, 50],
    partner: [36, rowTop(doc.kind === 'out' ? 1 : 0), wide, 40],
    number: [36, rowTop(2), wide, 40],
    date: [36, rowTop(3), wide, 40],
  }
  if (doc.amount !== null) boxes.amount = [36, total, wide, 54]
  return { width, height, total, slip, boxes }
}

export function sampleImage(doc: Slip, firmName: string) {
  const { width, height, total, slip } = layoutOf(doc)
  const c = document.createElement('canvas')
  c.width = width * 2
  c.height = height * 2
  const g = c.getContext('2d')!
  g.scale(2, 2)
  const text = (value: string, x: number, y: number, size: number, { weight = 400, color = '#061f18', align = 'left', max = width - 96 }: Style = {}) => {
    g.font = `${weight} ${size}px "Poppins", Arial, sans-serif`
    g.fillStyle = color
    g.textAlign = align
    g.fillText(value, x, y, max)
  }
  const rule = (y: number, color = '#d0e3d8') => {
    g.fillStyle = color
    g.fillRect(48, y, width - 96, 2)
  }
  const grey = '#41604f'
  g.fillStyle = '#fff'
  g.fillRect(0, 0, width, height)
  g.save()
  g.translate(width / 2, slip ? 600 : 800)
  g.rotate(-0.3)
  text('UKÁŽKA', 0, 0, slip ? 84 : 130, { weight: 700, color: '#eef6ef', align: 'center' })
  g.restore()
  text(SHEETS[doc.cat], 48, 65, 20, { weight: 700, color: '#061f18' })
  text(doc.name, 48, 119, slip ? 25 : 32, { weight: 700 })
  const rows = [['Vystavil', doc.kind === 'out' ? firmName : doc.partner], ['Odberateľ', doc.kind === 'out' ? doc.partner : firmName], ['Číslo', doc.number], ['Dátum', day(doc.date)]]
  rows.forEach(([label, value], i) => {
    text(label, 48, rowTop(i) + 27, 19, { color: grey })
    text(value || '–', 180, rowTop(i) + 27, 19, { weight: 600, max: width - 228 })
  })
  rule(368)
  if (doc.amount !== null) {
    const line = doc.name.replace(/^[^–]*– /, '')
    text('Položka', 48, 402, 16, { color: grey })
    text('Spolu', width - 48, 402, 16, { color: grey, align: 'right' })
    text(line, 48, 434, 19, { max: width - 260 })
    text(money(doc.amount), width - 48, 434, 19, { align: 'right' })
    if (!slip) rule(536, '#061f18')
    text('Na úhradu', 48, total + 36, 24, { weight: 700 })
    text(money(doc.amount), width - 48, total + 36, 26, { weight: 700, align: 'right' })
    const more: (Pair | '' | null | undefined)[] = slip ? [] : [doc.rate ? ['Základ DPH', money(splitVat(doc.amount, doc.rate).base)] : null, doc.rate ? [`DPH ${doc.rate} %`, money(splitVat(doc.amount, doc.rate).vat)] : null, doc.supply && ['Dátum dodania', day(doc.supply)], doc.due && ['Splatnosť', day(doc.due)], doc.vs && ['Variabilný symbol', doc.vs]]
    more.filter((x) => !!x).forEach(([label, value], i) => {
      text(label, 48, total + 92 + i * 32, 17, { color: grey })
      text(value, 250, total + 92 + i * 32, 17, { weight: 600, max: width - 298 })
    })
    if (slip && doc.pay) text(doc.pay === 'cash' ? 'Platba: hotovosť' : `Platba: karta ${maskCard(doc.card)}`, 48, total + 84, 19, { weight: 600 })
  } else {
    text('Podrobnosti sú v ukážke vynechané.', 48, 410, 19, { color: grey })
  }
  text('Vymyslený doklad pre ukážku aplikácie 9601.', 48, height - 40, 15, { color: grey })
  return c.toDataURL('image/png')
}

export const isDrawn = (doc: DocData) => !doc.file || !!doc.xml
export const canPreview = (doc: DocData) => isDrawn(doc) || (!!doc.file?.url && doc.file.type.startsWith('image/'))
export const docImage = (doc: Slip, firmName: string) => (isDrawn(doc) ? sampleImage(doc, firmName) : doc.file!.url!)
const docUrl = (doc: Doc, firmName: string) => doc.file?.url || sampleImage(doc, firmName)
export const clean = (s: string) => fold(s).replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '')
const fileName = (doc: Doc) => (doc.file ? doc.file.name : `${clean(`${doc.name}-${doc.number}`)}.png`)

export function saveAs(url: string, name: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
}

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  saveAs(url, name)
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

export function downloadDoc(doc: Doc, firmName: string) {
  if (doc.file && !doc.file.url) return false
  saveAs(docUrl(doc, firmName), fileName(doc))
  return true
}

const bytes = (url: string) => Uint8Array.from(atob(url.split(',')[1]), (x) => x.charCodeAt(0))
export const cell = (v: string | number | null | undefined) => {
  const text = String(v ?? '')
  return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`
}

export function downloadZip(docs: Doc[], firms: Firm[], name: string, data?: object) {
  const files: Record<string, Uint8Array> = data ? { 'udaje.json': strToU8(JSON.stringify(data, null, 2)) } : {}
  const lines = [['Klient', 'Typ', 'Názov', 'Partner', 'Číslo', 'Dátum', 'Suma EUR', 'Súbor']]
  docs.forEach((doc) => {
    const firm = firms.find((x) => x.id === doc.firmId)?.name || ''
    const path = `${clean(firm)}/${clean(CATEGORIES[doc.cat])}/${doc.id}-${fileName(doc)}`
    const available = !doc.file || doc.file.url
    if (available) files[path] = bytes(docUrl(doc, firm))
    lines.push([firm, CATEGORIES[doc.cat], doc.name, doc.partner, doc.number, doc.date, doc.amount === null ? '' : String(doc.amount).replace('.', ','), available ? path : 'súbor nie je uložený'])
  })
  files['zoznam.csv'] = strToU8('\ufeff' + lines.map((x) => x.map(cell).join(';')).join('\r\n'))
  saveBlob(new Blob([zipSync(files)], { type: 'application/zip' }), `${clean(name)}.zip`)
}

export function downloadPayslip(row: CountedRow, firmName: string, month: string) {
  const c = document.createElement('canvas')
  c.width = 1400
  c.height = 1300
  const g = c.getContext('2d')!
  g.scale(2, 2)
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 700, 650)
  const text = (value: string, x: number, y: number, size: number, weight = 400, align: CanvasTextAlign = 'left', color = '#061f18') => {
    g.font = `${weight} ${size}px "Poppins", Arial, sans-serif`
    g.textAlign = align
    g.fillStyle = color
    g.fillText(value, x, y, 600)
  }
  text('Výplatná páska', 48, 72, 30, 700)
  text(`${firmName}, ${month}`, 48, 104, 18, 400, 'left', '#41604f')
  text(row.name, 48, 156, 24, 700)
  const rows: [string, string | number][] = [['Odpracované dni', row.days], ['Dovolenka', row.holiday], ['Nemoc', row.sick], ['Odmena', money(row.bonus)], ['Hrubá mzda', money(row.gross)], ['Sociálne poistenie', money(-row.social)], ['Zdravotné poistenie', money(-row.health)], ['Daň', money(-row.tax)]]
  rows.forEach(([label, value], i) => {
    text(label, 48, 206 + i * 38, 18, 400, 'left', '#41604f')
    text(String(value), 652, 206 + i * 38, 18, 600, 'right')
  })
  g.fillRect(48, 498, 604, 2)
  text('Na účet', 48, 544, 26, 700)
  text(money(row.net), 652, 544, 28, 700, 'right')
  text('Ukážka s vymyslenými sadzbami. Nie je to skutočný výpočet mzdy.', 48, 610, 15, 400, 'left', '#41604f')
  saveAs(c.toDataURL('image/png'), `${clean(`vyplatna-paska-${row.name}-${month}`)}.png`)
}
