import type { Doc, DocData, Firm, StoredFile } from '../types'
import { splitVat } from './format'

type Party = Pick<Firm, 'name'> & Partial<Pick<Firm, 'ico' | 'dic' | 'address' | 'vat'>>

const NS = 'urn:oasis:names:specification:ubl:schema:xsd'
const VAT = 23
const esc = (v: string | undefined) => String(v ?? '').replace(/[<>&"']/g, (x) => `&#${x.charCodeAt(0)};`)
const fixed = (n: number) => n.toFixed(2)

function party(tag: string, { name, ico, dic, address, vat }: Party) {
  return `<cac:${tag}><cac:Party><cac:PartyName><cbc:Name>${esc(name)}</cbc:Name></cac:PartyName><cac:PostalAddress>${address ? `<cbc:StreetName>${esc(address)}</cbc:StreetName>` : ''}<cac:Country><cbc:IdentificationCode>SK</cbc:IdentificationCode></cac:Country></cac:PostalAddress>${vat && dic ? `<cac:PartyTaxScheme><cbc:CompanyID>SK${esc(dic)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ''}<cac:PartyLegalEntity><cbc:RegistrationName>${esc(name)}</cbc:RegistrationName>${ico ? `<cbc:CompanyID>${esc(ico)}</cbc:CompanyID>` : ''}</cac:PartyLegalEntity></cac:Party></cac:${tag}>`
}

export function buildXml(doc: DocData, firm: Firm) {
  const amount = doc.amount ?? 0
  const partner: Party = { name: doc.partner, ico: doc.partnerIco, vat: doc.kind !== 'out' && (doc.rate ?? 0) > 0 }
  const [seller, buyer] = doc.kind === 'out' ? [firm, partner] : [partner, firm]
  const rate = seller.vat ? doc.rate ?? VAT : 0
  const { base: net, vat: tax } = splitVat(amount, rate)
  const category = `<cbc:ID>${rate ? 'S' : seller.vat ? 'E' : 'O'}</cbc:ID>${seller.vat ? `<cbc:Percent>${rate}</cbc:Percent>` : ''}`
  const scheme = '<cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>'
  const eur = (tag: string, n: number) => `<cbc:${tag} currencyID="EUR">${fixed(n)}</cbc:${tag}>`
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<Invoice xmlns="${NS}:Invoice-2" xmlns:cac="${NS}:CommonAggregateComponents-2" xmlns:cbc="${NS}:CommonBasicComponents-2">`,
    '<cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0</cbc:CustomizationID>',
    '<cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>',
    `<cbc:ID>${esc(doc.number)}</cbc:ID>`,
    `<cbc:IssueDate>${doc.date}</cbc:IssueDate>`,
    doc.due ? `<cbc:DueDate>${doc.due}</cbc:DueDate>` : '',
    '<cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>',
    '<cbc:Note>Vymyslená faktúra z ukážky 9601</cbc:Note>',
    '<cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>',
    `<cbc:BuyerReference>${esc(doc.number)}</cbc:BuyerReference>`,
    party('AccountingSupplierParty', seller),
    party('AccountingCustomerParty', buyer),
    doc.supply ? `<cac:Delivery><cbc:ActualDeliveryDate>${doc.supply}</cbc:ActualDeliveryDate></cac:Delivery>` : '',
    doc.vs ? `<cac:PaymentMeans><cbc:PaymentMeansCode>30</cbc:PaymentMeansCode><cbc:PaymentID>${esc(doc.vs)}</cbc:PaymentID></cac:PaymentMeans>` : '',
    `<cac:TaxTotal>${eur('TaxAmount', tax)}<cac:TaxSubtotal>${eur('TaxableAmount', net)}${eur('TaxAmount', tax)}<cac:TaxCategory>${category}${rate ? '' : `<cbc:TaxExemptionReason>${seller.vat ? 'Oslobodené od dane' : 'Dodávateľ nie je platiteľ DPH'}</cbc:TaxExemptionReason>`}${scheme}</cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal>`,
    `<cac:LegalMonetaryTotal>${eur('LineExtensionAmount', net)}${eur('TaxExclusiveAmount', net)}${eur('TaxInclusiveAmount', amount)}${eur('PayableAmount', amount)}</cac:LegalMonetaryTotal>`,
    `<cac:InvoiceLine><cbc:ID>1</cbc:ID><cbc:InvoicedQuantity unitCode="C62">1</cbc:InvoicedQuantity>${eur('LineExtensionAmount', net)}<cac:Item><cbc:Name>${esc(doc.name)}</cbc:Name><cac:ClassifiedTaxCategory>${category}${scheme}</cac:ClassifiedTaxCategory></cac:Item><cac:Price>${eur('PriceAmount', net)}</cac:Price></cac:InvoiceLine>`,
    '</Invoice>',
  ].filter(Boolean).join('\n')
}

export function readXml(text: string, firms: Firm[], firm: Firm): { data: DocData; firmId: string; foreign: boolean } | null {
  const root = new DOMParser().parseFromString(text, 'application/xml').documentElement
  if (root.localName !== 'Invoice' || !root.namespaceURI?.endsWith(':Invoice-2')) return null
  const top = (name: string) => [...root.children].find((x) => x.localName === name)
  const inside = (el: Element | undefined, name: string) => el?.getElementsByTagNameNS('*', name)[0]
  const value = (el?: Element) => el?.textContent.trim() || ''
  const side = (name: string) => {
    const el = top(name)
    return { name: value(inside(el, 'RegistrationName')) || value(inside(inside(el, 'PartyName'), 'Name')), ico: value(inside(inside(el, 'PartyLegalEntity'), 'CompanyID')) }
  }
  const seller = side('AccountingSupplierParty')
  const buyer = side('AccountingCustomerParty')
  const date = value(top('IssueDate'))
  const number = value(top('ID'))
  const payable = inside(top('LegalMonetaryTotal'), 'PayableAmount')
  const amount = Number(value(payable))
  if (!number || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !value(payable) || !Number.isFinite(amount) || amount < 0 || payable?.getAttribute('currencyID') !== 'EUR') return null
  const mine = (x: { ico: string }) => firms.find((f) => f.ico && f.ico === x.ico)
  const owner = mine(seller) || mine(buyer)
  const out = !!mine(seller)
  const { name: partner, ico: partnerIco } = out ? buyer : seller
  const optional = (el?: Element) => (/^\d{4}-\d{2}-\d{2}$/.test(value(el)) ? value(el) : '')
  const rate = Number(value(inside(top('TaxTotal'), 'Percent')))
  const more = { partnerIco, due: optional(top('DueDate')), supply: optional(inside(top('Delivery'), 'ActualDeliveryDate')), vs: value(inside(top('PaymentMeans'), 'PaymentID')), rate: [23, 19, 5].includes(rate) ? rate : 0 }
  return { data: { cat: 'invoices', kind: out ? 'out' : 'in', name: `Faktúra – ${partner}`, partner, number, date, amount, ...more, xml: true }, firmId: owner?.id || firm.id, foreign: !owner }
}

export const xmlFile = (doc: DocData, firm: Firm): StoredFile & { url: string } => ({ name: `faktura-${doc.number.replace(/[^\w-]+/g, '-')}.xml`, type: 'application/xml', url: `data:application/xml;base64,${btoa(String.fromCharCode(...new TextEncoder().encode(buildXml(doc, firm))))}` })

const SENDERS: [partner: string, thing: string, amount: number][] = [['Energie Vzor s. r. o.', 'elektrina', 96.4], ['Telekom Ukážka s. r. o.', 'internet', 29.9], ['Nájomné Príklad s. r. o.', 'nájom', 450]]

export function incoming(firm: Firm, index: number, date: string): DocData & Pick<Doc, 'einvoice'> {
  const [partner, thing, amount] = SENDERS[index % SENDERS.length]
  const doc: DocData = { cat: 'invoices', kind: 'in', name: `Faktúra – ${thing}`, partner, number: `EF-${101 + index}`, date, amount }
  return { ...doc, xml: true, einvoice: true, file: xmlFile(doc, firm) }
}
