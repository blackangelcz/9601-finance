import { zipSync, strToU8 } from 'fflate'
import { CATEGORIES, day, fold, money } from './format'

const MAX_FILE = 900 * 1024

const readUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = reject
  reader.readAsDataURL(file)
})

export async function readFile(file) {
  if (file.type.startsWith('image/')) {
    try {
      const bitmap = await createImageBitmap(file)
      const scale = Math.min(1, 1300 / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(bitmap.width * scale)
      canvas.height = Math.round(bitmap.height * scale)
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      return { name: file.name.replace(/\.\w+$/, '') + '.jpg', type: 'image/jpeg', url: canvas.toDataURL('image/jpeg', 0.78) }
    } catch {
      return { name: file.name, type: file.type, url: file.size <= MAX_FILE ? await readUrl(file) : null }
    }
  }
  return { name: file.name, type: file.type, url: file.size <= MAX_FILE ? await readUrl(file) : null }
}

const SHEETS = { invoices: 'Faktúra', receipts: 'Pokladničný doklad', bank: 'Výpis z účtu', payroll: 'Mzdové podklady' }
const rowTop = (i) => 172 + i * 46

export function layoutOf(doc) {
  const slip = doc.cat === 'receipts'
  const width = slip ? 520 : 800
  const height = slip ? 720 : 1040
  const wide = width - 72
  const total = slip ? 448 : 560
  const boxes = {
    cat: [36, 40, 330, 36],
    name: [36, 84, wide, 50],
    partner: [36, rowTop(doc.kind === 'out' ? 1 : 0), wide, 40],
    number: [36, rowTop(2), wide, 40],
    date: [36, rowTop(3), wide, 40],
  }
  if (doc.amount !== null) boxes.amount = [36, total, wide, 54]
  return { width, height, total, slip, boxes }
}

export function sampleImage(doc, firmName) {
  const { width, height, total, slip } = layoutOf(doc)
  const c = document.createElement('canvas')
  c.width = width * 2
  c.height = height * 2
  const g = c.getContext('2d')
  g.scale(2, 2)
  const text = (value, x, y, size, { weight = 400, color = '#14191e', align = 'left', max = width - 96 } = {}) => {
    g.font = `${weight} ${size}px "Plus Jakarta Sans Variable", Arial, sans-serif`
    g.fillStyle = color
    g.textAlign = align
    g.fillText(value, x, y, max)
  }
  const rule = (y, color = '#d3dade') => {
    g.fillStyle = color
    g.fillRect(48, y, width - 96, 2)
  }
  const grey = '#55616b'
  g.fillStyle = '#fff'
  g.fillRect(0, 0, width, height)
  g.save()
  g.translate(width / 2, slip ? 600 : 800)
  g.rotate(-0.3)
  text('UKÁŽKA', 0, 0, slip ? 84 : 130, { weight: 700, color: '#eef1f3', align: 'center' })
  g.restore()
  text(SHEETS[doc.cat], 48, 65, 20, { weight: 700, color: '#b8441a' })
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
    if (!slip) rule(536, '#14191e')
    text('Na úhradu', 48, total + 36, 24, { weight: 700 })
    text(money(doc.amount), width - 48, total + 36, 26, { weight: 700, align: 'right' })
  } else {
    text('Podrobnosti sú v ukážke vynechané.', 48, 410, 19, { color: grey })
  }
  text('Vymyslený doklad pre ukážku aplikácie 9601.', 48, height - 40, 15, { color: grey })
  return c.toDataURL('image/png')
}

export const canPreview = (doc) => !doc.file || (doc.file.url && doc.file.type.startsWith('image/'))
export const docImage = (doc, firmName) => doc.file?.url || sampleImage(doc, firmName)
const clean = (s) => fold(s).replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '')
const fileName = (doc) => (doc.file ? doc.file.name : `${clean(`${doc.name}-${doc.number}`)}.png`)

function saveAs(url, name) {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
}

export function downloadDoc(doc, firmName) {
  if (doc.file && !doc.file.url) return false
  saveAs(docImage(doc, firmName), fileName(doc))
  return true
}

const bytes = (url) => Uint8Array.from(atob(url.split(',')[1]), (x) => x.charCodeAt(0))
const cell = (v) => {
  const text = String(v ?? '')
  return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`
}

export function downloadZip(docs, firms, name) {
  const files = {}
  const lines = [['Klient', 'Typ', 'Názov', 'Partner', 'Číslo', 'Dátum', 'Suma EUR', 'Súbor']]
  docs.forEach((doc) => {
    const firm = firms.find((x) => x.id === doc.firmId)?.name || ''
    const path = `${clean(firm)}/${clean(CATEGORIES[doc.cat])}/${doc.id}-${fileName(doc)}`
    const available = !doc.file || doc.file.url
    if (available) files[path] = bytes(docImage(doc, firm))
    lines.push([firm, CATEGORIES[doc.cat], doc.name, doc.partner, doc.number, doc.date, doc.amount === null ? '' : String(doc.amount).replace('.', ','), available ? path : 'súbor nie je uložený'])
  })
  files['zoznam.csv'] = strToU8('\ufeff' + lines.map((x) => x.map(cell).join(';')).join('\r\n'))
  const url = URL.createObjectURL(new Blob([zipSync(files)], { type: 'application/zip' }))
  saveAs(url, `${clean(name)}.zip`)
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
