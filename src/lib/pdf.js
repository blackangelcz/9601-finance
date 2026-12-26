import { zipSync } from 'fflate'
import { CATEGORIES } from './format'
import { clean, docImage, isDrawn, saveBlob } from './files'

const PAGE = [595.28, 841.89]
const MARGIN = 24
const DRAWN_SCALE = (PAGE[0] - 2 * MARGIN) / 1600

const fromUrl = (url) => Uint8Array.from(atob(url.split(',')[1]), (x) => x.charCodeAt(0))
const isPdf = (doc) => !isDrawn(doc) && (doc.file.type === 'application/pdf' || /\.pdf$/i.test(doc.file.name))
const baseName = (doc) => clean(`${doc.name}-${doc.number || doc.id}`)

async function toJpeg(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const g = canvas.getContext('2d')
  g.fillStyle = '#fff'
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.drawImage(image, 0, 0)
  return { width: canvas.width, height: canvas.height, data: fromUrl(canvas.toDataURL('image/jpeg', 0.92)) }
}

function wrap({ width, height, data }, limit) {
  const [w, h] = PAGE
  const scale = Math.min(limit, (w - 2 * MARGIN) / width, (h - 2 * MARGIN) / height)
  const [iw, ih] = [width * scale, height * scale]
  const draw = `q ${iw.toFixed(2)} 0 0 ${ih.toFixed(2)} ${((w - iw) / 2).toFixed(2)} ${(h - MARGIN - ih).toFixed(2)} cm /Im0 Do Q`
  const encoder = new TextEncoder()
  const parts = []
  const offsets = []
  let size = 0
  const add = (part) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part
    parts.push(bytes)
    size += bytes.length
  }
  const object = (...body) => {
    offsets.push(size)
    add(`${offsets.length} 0 obj\n`)
    body.forEach(add)
    add('\nendobj\n')
  }
  add('%PDF-1.4\n')
  object('<< /Type /Catalog /Pages 2 0 R >>')
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`)
  object(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`)
  object(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${data.length} >>\nstream\n`, data, '\nendstream')
  const start = size
  add(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${offsets.map((x) => `${String(x).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`)
  const out = new Uint8Array(size)
  parts.reduce((at, part) => {
    out.set(part, at)
    return at + part.length
  }, 0)
  return out
}

async function pdfOf(doc, firmName) {
  if (!isDrawn(doc) && !doc.file.url) return null
  if (isPdf(doc)) return fromUrl(doc.file.url)
  if (!isDrawn(doc) && !doc.file.type.startsWith('image/')) return null
  try {
    return wrap(await toJpeg(docImage(doc, firmName)), isDrawn(doc) ? DRAWN_SCALE : Infinity)
  } catch {
    return null
  }
}

export async function downloadPdf(doc, firmName) {
  const data = await pdfOf(doc, firmName)
  if (!data) return false
  saveBlob(new Blob([data], { type: 'application/pdf' }), `${baseName(doc)}.pdf`)
  return true
}

export async function downloadPdfs(docs, firms, name) {
  const files = {}
  let skipped = 0
  for (const doc of docs) {
    const firm = firms.find((x) => x.id === doc.firmId)?.name || ''
    const data = await pdfOf(doc, firm)
    if (data) files[`${clean(firm)}/${clean(CATEGORIES[doc.cat])}/${doc.id}-${baseName(doc)}.pdf`] = data
    else skipped += 1
  }
  if (Object.keys(files).length) saveBlob(new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' }), `${clean(name)}.zip`)
  return skipped
}
