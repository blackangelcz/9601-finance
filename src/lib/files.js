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

export function sampleImage(doc, firmName) {
  const c = document.createElement('canvas')
  const slip = doc.cat === 'receipts'
  c.width = slip ? 520 : 800
  c.height = slip ? 720 : 1040
  const g = c.getContext('2d')
  const font = (size, weight = 400) => { g.font = `${weight} ${size}px "Plus Jakarta Sans Variable", Arial, sans-serif` }
  g.fillStyle = '#fff'
  g.fillRect(0, 0, c.width, c.height)
  g.save()
  g.translate(c.width / 2, c.height / 2)
  g.rotate(-0.5)
  g.textAlign = 'center'
  g.fillStyle = '#edf2ef'
  font(slip ? 90 : 140, 700)
  g.fillText('UKÁŽKA', 0, 0)
  g.restore()
  g.fillStyle = '#17231f'
  font(slip ? 25 : 34, 700)
  g.fillText(doc.name, 48, 90, c.width - 96)
  font(20)
  const rows = [['Vystavil', doc.kind === 'out' ? firmName : doc.partner], ['Odberateľ', doc.kind === 'out' ? doc.partner : firmName], ['Číslo', doc.number], ['Dátum', day(doc.date)]]
  rows.forEach(([label, value], i) => {
    const y = 160 + i * 48
    g.fillStyle = '#5a6963'
    g.fillText(label, 48, y)
    g.fillStyle = '#17231f'
    g.fillText(value || '–', 190, y, c.width - 238)
  })
  g.fillStyle = '#d9e2dd'
  g.fillRect(48, 350, c.width - 96, 2)
  if (doc.amount !== null) {
    g.fillStyle = '#17231f'
    font(24, 700)
    g.fillText('Spolu', 48, 410)
    g.textAlign = 'right'
    g.fillText(money(doc.amount), c.width - 48, 410)
    g.textAlign = 'left'
  }
  g.fillStyle = '#5a6963'
  font(16)
  g.fillText('Vymyslený doklad pre ukážku aplikácie 9601.', 48, c.height - 50, c.width - 96)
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
