import { CATEGORIES, splitVat } from './format'
import { buildXml } from './einvoice'
import { clean, downloadZip, saveBlob } from './files'
import { fitsOmega, omegaText } from './omega'
import { programOf } from './programs'

const esc = (v) => String(v).replace(/[<>&"']/g, (x) => `&#${x.charCodeAt(0)};`)
const tag = (name, value) => (value === null || value === undefined || value === '' ? '' : `<${name}>${esc(value)}</${name}>`)
const group = (name, tags) => {
  const inner = tags.filter(Boolean)
  return inner.length ? `  <${name}>\n${inner.map((x) => `    ${x}`).join('\n')}\n  </${name}>` : ''
}
const eur = (n) => (n === null || n === undefined ? '' : n.toFixed(2))

function plainXml(doc, firm) {
  const vat = doc.rate && doc.amount ? splitVat(doc.amount, doc.rate) : null
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Doklad>',
    ...[tag('Typ', CATEGORIES[doc.cat]), tag('Smer', doc.kind && (doc.kind === 'out' ? 'Príjem' : 'Výdavok')), tag('Nazov', doc.name), tag('Cislo', doc.number), tag('Datum', doc.date), tag('DatumDodania', doc.supply), tag('DatumSplatnosti', doc.due), tag('VariabilnySymbol', doc.vs)].filter(Boolean).map((x) => `  ${x}`),
    group('Klient', [tag('Nazov', firm.name), tag('ICO', firm.ico), tag('DIC', firm.dic), tag('Adresa', firm.address)]),
    group('Partner', [tag('Nazov', doc.partner), tag('ICO', doc.partnerIco)]),
    group('Suma', [tag('Mena', doc.amount === null ? '' : 'EUR'), tag('ZakladDPH', vat && eur(vat.base)), tag('SadzbaDPH', vat && doc.rate), tag('DPH', vat && eur(vat.vat)), tag('Spolu', eur(doc.amount))]),
    group('Platba', [tag('Sposob', doc.pay && (doc.pay === 'cash' ? 'Hotovosť' : 'Karta')), tag('KoniecKarty', doc.pay === 'card' ? doc.card : '')]),
    '</Doklad>',
  ].filter(Boolean).join('\n')
}

const xmlOf = (doc, firm) => (fitsOmega(doc) ? buildXml(doc, firm) : plainXml(doc, firm))
const nameOf = (doc) => clean(`${doc.name}-${doc.number}`)
export const omegaReady = (doc, firm) => programOf(firm) === 'omega' && fitsOmega(doc)

export const downloadXml = (doc, firm) => saveBlob(new Blob([xmlOf(doc, firm)], { type: 'application/xml' }), `${nameOf(doc)}.xml`)
export const downloadOmega = (doc, firm) => saveBlob(new Blob([omegaText([doc], firm)], { type: 'text/plain' }), `omega-${nameOf(doc)}.txt`)

export function downloadAll(docs, firms, name) {
  const more = {}
  firms.forEach((firm) => {
    const own = docs.filter((x) => x.firmId === firm.id)
    own.forEach((x) => { more[`${clean(firm.name)}/xml/${x.id}-${nameOf(x)}.xml`] = xmlOf(x, firm) })
    const ready = own.filter((x) => omegaReady(x, firm))
    if (ready.length) more[`${clean(firm.name)}/omega-faktury.txt`] = omegaText(ready, firm)
  })
  downloadZip(docs, firms, name, null, more)
}
