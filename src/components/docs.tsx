import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, Check, ChevronDown, Download, FileCode2, FileText, Landmark, Lock, MessageSquare, NotebookText, Pencil, Receipt, ScanLine, Send, Sparkles, Trash2, TriangleAlert, Undo2, Upload, Users, Wallet, type LucideIcon } from 'lucide-react'
import type { Category, Doc, DocForm, Firm, Kind, Option, Role, Row, Slip } from '../types'
import { actions, now, ownFirms, signed, toast, useStore } from '../lib/store'
import { CATEGORIES, day, entries, isoDay, maskCard, money, splitVat } from '../lib/format'
import { recognise, samplesFor } from '../lib/recognise'
import { canPreview, docImage, downloadDoc, readFile, saveAs } from '../lib/files'
import { readXml, xmlFile } from '../lib/einvoice'
import { downloadOmega, fitsOmega } from '../lib/omega'
import { FirmMark } from './FirmMark'
import { programOf, PROGRAMS, RATES } from '../lib/programs'
import { useHelper } from '../lib/helper'
import { AmountField, DateField, Field, Form, Select, parseAmount } from './fields'
import { useGlide } from '../lib/motion'
import Scanner from './Scanner'
import { Badge, Button, Confirm, Empty, Modal } from './ui'

export const CAT_ICONS: Record<Category, LucideIcon> = { invoices: FileText, receipts: Receipt, cash: Wallet, bank: Landmark, internal: NotebookText, payroll: Users }

export function DocStatus({ doc }: { doc: Doc }) {
  if (doc.removal) return <Badge tone="late">Žiadosť o zmazanie</Badge>
  if (doc.status === 'posted') return <Badge tone="green">{doc.by === 'admin' ? 'Od účtovníčky' : 'Zaúčtované'}</Badge>
  if (doc.status === 'draft') return <Badge>Neodoslané</Badge>
  return <Badge tone="wait">{doc.late ? 'Po termíne' : 'Odoslané'}</Badge>
}

interface DocListProps {
  docs: Doc[]
  onOpen: (id: string) => void
  showFirm?: boolean
  empty?: string
}

export function DocList({ docs, onOpen, showFirm, empty = 'Zatiaľ tu nie sú žiadne doklady' }: DocListProps) {
  const { firms } = useStore()
  const rows = [...docs].sort((a, b) => b.date.localeCompare(a.date))
  const list = useGlide(rows.map((x) => x.id).join())
  if (!docs.length) return <Empty title={empty} />
  return (
    <ul ref={list} className="relative divide-y divide-line">
      {rows.map((doc) => {
        const date = new Date(doc.date)
        const value = signed(doc)
        const plus = value !== null && value > 0
        return (
          <li key={doc.id} data-id={doc.id} className="bg-surface">
            <button type="button" data-doc={doc.id} onClick={() => onOpen(doc.id)} className="grid w-full grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3.5 text-left hover:bg-paper sm:grid-cols-[2.75rem_minmax(0,1fr)_10.5rem_9rem] sm:px-6">
              <span className="row-span-2 text-center sm:row-span-1"><span className="block text-2xl font-bold leading-none tabular-nums">{date.getDate()}</span><span className="text-sm text-muted">{date.toLocaleDateString('sk-SK', { month: 'short' })}</span></span>
              <span className="min-w-0">
                <span className="block truncate font-bold">{doc.name}</span>
                <span className="block truncate text-[0.9375rem] text-muted">{showFirm ? <><FirmMark id={doc.firmId} />{firms.find((x) => x.id === doc.firmId)?.name}</> : doc.partner || CATEGORIES[doc.cat]}</span>
              </span>
              <span className="order-last col-span-2 col-start-2 sm:order-none sm:col-span-1 sm:col-start-auto"><DocStatus doc={doc} /></span>
              <span className={`whitespace-nowrap text-right text-lg font-bold tabular-nums ${plus ? 'text-ok' : ''}`}>{value === null ? <span className="text-[0.9375rem] font-semibold text-muted">{CATEGORIES[doc.cat]}</span> : `${plus ? '+' : ''}${money(value)}`}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

const CAT_OPTIONS = entries(CATEGORIES)
const KIND_OPTIONS: Partial<Record<Category, [label: string, options: Option<Kind>[]]>> = {
  invoices: ['Faktúra je', [['in', 'Prijatá (platím ja)'], ['out', 'Vystavená (platí mi zákazník)']]],
  cash: ['Pohyb v pokladni', [['in', 'Výdavok'], ['out', 'Príjem']]],
}

type TextKey = 'name' | 'partner' | 'number' | 'partnerIco' | 'vs'
type Put = <K extends keyof DocForm>(key: K) => (next: DocForm[K]) => void
type SetText = (key: TextKey) => (e: ChangeEvent<HTMLInputElement>) => void

function InvoiceFields({ value, put, set }: { value: DocForm; put: Put; set: SetText }) {
  const amount = parseAmount(value.amount)
  const { base, vat } = splitVat(amount || 0, value.rate)
  const known = !!value.rate && value.rate > 0 && amount !== null && amount > 0
  return (
    <>
      <Field label="IČO partnera"><input className="field tabular-nums" inputMode="numeric" autoComplete="off" value={value.partnerIco || ''} onChange={set('partnerIco')} /></Field>
      <Field label="Variabilný symbol"><input className="field tabular-nums" inputMode="numeric" autoComplete="off" pattern="\d{1,10}" data-problem="Variabilný symbol má najviac 10 číslic." value={value.vs || ''} onChange={set('vs')} /></Field>
      <DateField label="Dátum dodania" value={value.supply || ''} onChange={put('supply')} />
      <DateField label="Splatnosť" value={value.due || ''} onChange={put('due')} />
      <Select label="Sadzba DPH" value={value.rate ?? 0} options={RATES} onChange={put('rate')} />
      <p className="self-end rounded-lg bg-paper px-4 py-2.5 tabular-nums" data-vat>{known ? <>Základ <b className="whitespace-nowrap">{money(base)}</b>, DPH <b className="whitespace-nowrap">{money(vat)}</b></> : 'Základ a DPH sa vypočítajú zo sumy.'}</p>
    </>
  )
}

interface DocFieldsProps<T> {
  value: T
  onChange: (value: T) => void
  linked?: string | null
  fresh?: readonly string[]
  full?: boolean
}

export function DocFields<T extends DocForm>({ value, onChange, linked, fresh = [], full }: DocFieldsProps<T>) {
  const [more, setMore] = useState(full)
  const kind = KIND_OPTIONS[value.cat]
  const put: Put = (key) => (next) => onChange({ ...value, [key]: next })
  const set: SetText = (key) => (e) => put(key)(e.target.value)
  const cell = (key: string, extra = '') => ({ 'data-key': key, className: `${extra} ${linked === key ? 'linked' : ''} ${fresh.includes(key) ? 'filled' : ''}` })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div {...cell('cat')}><Select label="Typ dokladu" value={value.cat} options={CAT_OPTIONS} onChange={put('cat')} /></div>
      {kind && <Select label={kind[0]} value={value.kind || 'in'} options={kind[1]} onChange={put('kind')} />}
      <div {...cell('name', 'sm:col-span-2')}><Field label="Názov"><input className="field" required value={value.name} onChange={set('name')} /></Field></div>
      <div {...cell('partner')}><Field label="Obchodný partner"><input className="field" value={value.partner} onChange={set('partner')} /></Field></div>
      <div {...cell('number')}><Field label="Číslo dokladu"><input className="field" value={value.number} onChange={set('number')} /></Field></div>
      <div {...cell('date')}><DateField label="Dátum" required value={value.date} onChange={put('date')} /></div>
      <div {...cell('amount')}><AmountField label="Suma v EUR" value={value.amount} onChange={put('amount')} /></div>
      {value.cat === 'invoices' && (more ? <InvoiceFields value={value} put={put} set={set} /> : <Button variant="plain" icon={ChevronDown} className="sm:col-span-2" onClick={() => setMore(true)}>DPH, splatnosť a variabilný symbol</Button>)}
    </div>
  )
}

export const normalize = <T extends DocForm>(v: T): Omit<T, 'amount'> & { amount: number | null } => ({ ...v, kind: KIND_OPTIONS[v.cat] ? v.kind || 'in' : null, amount: parseAmount(v.amount), ...(v.cat === 'invoices' ? {} : { partnerIco: '', vs: '', supply: '', due: '', rate: null }) })

const SCAN_KEYS = ['name', 'partner', 'number', 'date', 'amount', 'cat', 'kind', 'pay', 'card'] as const

export function UploadModal({ firmId, by = 'client', cat = 'invoices', onClose }: { firmId: string; by?: Role; cat?: Category; onClose: () => void }) {
  const state = useStore()
  const today = isoDay(now(state))
  const firm = state.firms.find((x) => x.id === firmId)!
  const firms = ownFirms(state, firm)
  const [target, setTarget] = useState(firmId)
  const samples = useMemo(() => samplesFor(state, firm, now(state)), [])
  const blank: DocForm = { cat, kind: 'in', name: '', partner: '', number: '', date: today, amount: '', file: null }
  const [form, setForm] = useState<DocForm | null>(null)
  const [slip, setSlip] = useState<Slip | null>(null)
  const [scanning, setScanning] = useState(false)
  const [filled, setFilled] = useState<number | null>(null)
  const [foreign, setForeign] = useState(false)
  const [busy, setBusy] = useState(false)
  const result = useMemo(() => slip && recognise(state, firm, slip, now(state)), [slip])
  const reading = filled !== null && filled < SCAN_KEYS.length
  const pick = useRef<HTMLInputElement>(null!)
  const camera = useRef<HTMLInputElement>(null!)

  useEffect(() => {
    if (filled === null || filled >= SCAN_KEYS.length) return
    const timer = setTimeout(() => {
      const key = SCAN_KEYS[filled]
      setForm((x) => x && { ...x, [key]: slip![key] })
      setFilled(filled + 1)
      if (filled + 1 === SCAN_KEYS.length) setTarget(result!.firmId)
    }, 230)
    return () => clearTimeout(timer)
  }, [filled])

  const take = async (list: FileList | null) => {
    const files = [...(list ?? [])]
    if (!files.length) return
    setBusy(true)
    try {
      const read = await Promise.all(files.map(readFile))
      const parsed = await Promise.all(files.map(async (x) => (/\.xml$/i.test(x.name) ? readXml(await x.text(), firms, firm) : null)))
      if (read.some((x) => !x.url)) toast('Veľký súbor sa v ukážke uloží len ako názov.')
      const forms = read.map((file, i) => ({ ...blank, name: file.name.replace(/\.\w+$/, ''), ...parsed[i]?.data, file }))
      if (read.length === 1) {
        setForm(forms[0])
        if (parsed[0]) {
          setTarget(parsed[0].firmId)
          setForeign(parsed[0].foreign)
        }
      } else {
        forms.forEach((x, i) => actions.addDocs(parsed[i]?.firmId || firmId, [normalize(x)], by))
        toast(`Nahrané súbory: ${read.length}`)
        onClose()
      }
    } catch {
      toast('Súbor sa nepodarilo načítať. Skúste iný.')
    }
    setBusy(false)
  }

  const save = () => {
    actions.addDocs(target, [{ ...normalize(form!), ai: !!slip }], by)
    const other = target !== firmId && firms.find((x) => x.id === target)
    toast(by === 'admin' ? 'Doklad je u klienta' : other ? `Doklad je uložený vo firme ${other.name}` : 'Doklad je uložený, ešte ho odošlite')
    onClose()
  }

  if (scanning && slip) return <Scanner doc={slip} onClose={() => { setScanning(false); setSlip(null) }} onDone={() => { setScanning(false); setForm({ ...blank, cat: 'receipts', date: '' }); setFilled(0) }} />

  return (
    <Modal title={form ? 'Skontrolujte údaje' : 'Nahrať doklad'} onClose={onClose}>
      {form ? (
        <Form onSubmit={save} className="grid gap-5">
          {form.file ? <p className="rounded-lg bg-paper px-3 py-2 text-sm">Súbor: <b className="break-all">{form.file.name}</b><span className={`block ${foreign ? 'font-semibold text-late' : 'text-muted'}`}>{form.xml ? (foreign ? 'Údaje sú z e-faktúry, ale IČO nepatrí vašej firme. Skontrolujte ich.' : 'Údaje sme prečítali z e-faktúry.') : 'Tento súbor ukážka nečíta, údaje doplňte ručne.'}</span></p> : (
            <div role="status" className={`flex items-start gap-3 rounded-lg p-4 ${!reading && result?.unknown ? 'bg-late-soft text-late' : 'bg-brand-soft'}`}>
              {!reading && result?.unknown ? <TriangleAlert size={22} className="mt-0.5 shrink-0" aria-hidden /> : <Sparkles size={22} className="mt-0.5 shrink-0" aria-hidden />}
              <div><b>{reading ? 'AI číta bloček (ukážka)' : 'Údaje sú vyplnené (ukážka AI)'}</b>{!reading && result?.notes.map((x) => <p key={x}>{x}</p>)}{!reading && <p>AI sa môže pomýliť, údaje pred uložením porovnajte s dokladom.</p>}</div>
            </div>
          )}
          {by === 'client' && firms.length > 1 && <Select label="Firma" value={target} options={firms.map((x): Option<string> => [x.id, x.name])} onChange={setTarget} />}
          <DocFields value={form} onChange={setForm} fresh={filled === null ? [] : SCAN_KEYS.slice(0, filled)} />
          <Button type="submit" disabled={reading}>Uložiť doklad</Button>
        </Form>
      ) : (
        <div className="grid gap-3">
          <button type="button" disabled={busy} onClick={() => pick.current.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); take(e.dataTransfer.files) }} className="grid min-h-44 place-items-center rounded-xl border-2 border-dashed border-line bg-paper p-5 text-center hover:border-brand">
            <span>
              <Upload className="mx-auto mb-2 text-brand" aria-hidden />
              <b className="block">{busy ? 'Načítavam' : 'Vyberte súbory alebo ich sem presuňte'}</b>
              <span className="text-sm text-muted">PDF, fotka alebo tabuľka, pokojne viac naraz</span>
            </span>
          </button>
          <Button variant="plain" icon={Camera} disabled={busy} onClick={() => camera.current.click()}>Odfotiť doklad</Button>
          {by === 'client' && (
            <div className="mt-2 border-t border-line pt-4">
              <p className="font-bold">Vyskúšať, ako AI prečíta bloček</p>
              <p className="mb-3 text-sm text-muted">Ukážka so vzorovými bločkami</p>
              <div className="grid gap-2">{samples.map((x) => <Button key={x.id} variant="plain" icon={ScanLine} className="justify-start!" onClick={() => { setSlip(x.slip); setScanning(true) }}>{x.label}</Button>)}</div>
            </div>
          )}
          <input ref={pick} type="file" hidden multiple accept="image/*,.pdf,.csv,.xlsx,.xls,.xml" onChange={(e) => take(e.target.files)} />
          <input ref={camera} type="file" hidden accept="image/*" capture="environment" onChange={(e) => take(e.target.files)} />
        </div>
      )}
    </Modal>
  )
}

const TRACE: Record<Kind, string[]> = {
  out: ['Odoslaná cez digitálneho poštára', 'Doručená odberateľovi', 'Nahlásená finančnej správe'],
  in: ['Prijatá cez digitálneho poštára', 'Nahlásená finančnej správe'],
}

export function Downloads({ doc, firm }: { doc: Doc; firm: Firm }) {
  const options: (false | [label: string, run: () => void])[] = [
    programOf(firm) === 'omega' && fitsOmega(doc, firm) && ['OMEGA', () => { downloadOmega(doc, firm); toast('V OMEGE otvorte Firma, Import, Import z textového súboru') }],
    ['Originál', () => downloadDoc(doc, firm.name) || toast('Tento súbor je v ukážke uložený len ako názov.')],
  ]
  return (
    <div role="group" aria-label="Stiahnuť doklad" className="rounded-2xl border border-edge p-2">
      <p className="flex items-center justify-center gap-2 pb-2 pt-1 font-bold"><Download size={20} aria-hidden />Stiahnuť</p>
      <div className="flex flex-wrap gap-1.5">{options.filter((x) => x !== false).map(([label, run]) => <button key={label} type="button" aria-label={`Stiahnuť ${label}`} onClick={run} className="min-h-11 flex-1 rounded-full bg-brand-soft px-2 text-[0.9375rem] font-bold hover:bg-brand hover:text-onbrand">{label}</button>)}</div>
    </div>
  )
}

export function DocModal({ id, role, onClose }: { id: string; role: Role; onClose: () => void }) {
  const helping = useHelper() && role === 'client'
  const navigate = useNavigate()
  const state = useStore()
  const doc = state.docs.find((x) => x.id === id)
  const firm = state.firms.find((x) => x.id === doc?.firmId)
  const [form, setForm] = useState<DocForm | null>(null)
  const [asking, setAsking] = useState<boolean | null>(null)
  const image = useMemo(() => (doc && firm && canPreview(doc) ? docImage(doc, firm.name) : null), [doc, firm])
  const secret = doc?.cat === 'payroll'
  useEffect(() => { if (doc && secret) actions.logAccess(doc.firmId, role === 'admin' || helping ? 'admin' : 'client', doc.name) }, [secret, id])
  if (!doc || !firm) return null
  const admin = role === 'admin'
  const edits = admin || helping
  const invoice = doc.cat === 'invoices'
  const vat = doc.rate && doc.amount ? splitVat(doc.amount, doc.rate) : null
  const removable = doc.by === 'client' && doc.status !== 'posted'

  const save = () => {
    actions.fixDoc(id, normalize(form!))
    setForm(null)
    toast('Zmeny sú uložené')
  }
  const remove = () => {
    onClose()
    actions.removeDoc(id)
    toast('Doklad je zmazaný')
  }
  const request = () => {
    setAsking(false)
    actions.askRemoval(id)
    toast('Žiadosť je u účtovníčky')
  }
  const einvoice = () => {
    if (!doc.number.trim() || !doc.partner.trim() || !doc.amount) return toast('Najprv treba doplniť partnera, číslo a sumu')
    actions.sendEinvoice(id)
    toast('Ukážka: takto by odišla e-faktúra zákazníkovi')
  }
  const xml = () => {
    const file = doc.xml && doc.file?.url ? doc.file : xmlFile(doc, firm)
    saveAs(file.url!, file.name)
  }
  const write = () => {
    onClose()
    navigate(admin ? `/admin/spravy/${doc.firmId}?doklad=${id}` : `/klient/spravy?doklad=${id}`)
  }

  if (asking) return edits
    ? <Confirm key="ask" title="Zmazať doklad?" text={`${doc.name} sa natrvalo vymaže a klient dostane oznámenie.`} action="Zmazať" onYes={remove} onClose={() => setAsking(false)} />
    : <Confirm key="ask" title="Požiadať o zmazanie?" text={`${doc.name} zmaže účtovníčka, keď vašu žiadosť potvrdí.`} action="Požiadať" onYes={request} onClose={() => setAsking(false)} />

  return (
    <Modal key="doc" origin={asking === null ? `[data-doc="${id}"]` : undefined} title={form ? 'Upraviť doklad' : doc.name} onClose={onClose} wide={!form}>
      {form ? (
        <Form onSubmit={save} className="grid gap-5">
          <DocFields full value={form} onChange={setForm} />
          <div className="flex gap-2"><Button type="submit">Uložiť zmeny</Button><Button variant="plain" onClick={() => setForm(null)}>Zrušiť</Button></div>
        </Form>
      ) : (
        <div className="grid gap-6 sm:grid-cols-[1fr_260px]">
          <div className="grid min-h-48 place-items-center overflow-hidden rounded-xl border border-line bg-paper p-3">
            {image ? <img src={image} alt={`Náhľad: ${doc.name}`} className="max-h-[52dvh] rounded border border-line" /> : <p className="break-all p-4 text-center text-sm text-muted">{doc.file?.name}<br />Náhľad tohto typu súboru ukážka nezobrazuje.</p>}
          </div>
          <div className="grid content-start gap-4">
            <div className="flex flex-wrap gap-2"><DocStatus doc={doc} />{doc.einvoice && <Badge tone="green">e-faktúra (ukážka)</Badge>}{admin && doc.transferred && <Badge tone="green">{PROGRAMS[programOf(firm) || 'omega'].name} (ukážka)</Badge>}</div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              {([['Klient', admin ? <><FirmMark id={firm.id} />{firm.name}</> : null], ['Typ', CATEGORIES[doc.cat]], ['Partner', doc.partner], ['Číslo', doc.number], ['Dátum', day(doc.date)], ['Dodanie', doc.supply && day(doc.supply)], ['Splatnosť', doc.due && day(doc.due)], ['Var. symbol', doc.vs], ['IČO partnera', doc.partnerIco], ['Základ DPH', vat && money(vat.base)], ['DPH', vat && `${money(vat.vat)} (${doc.rate} %)`], ['Suma', doc.amount === null ? null : money(doc.amount)], ['Platba', doc.pay && (doc.pay === 'cash' ? 'V hotovosti' : `Karta ${maskCard(doc.card)}`)], ['Predvyplnila', doc.ai && 'AI (ukážka)'], ['Upravila účtovníčka', doc.fixed && day(doc.fixed)]] as Row[]).filter((x) => x[1]).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}
            </dl>
            {doc.einvoice && <ul className="grid gap-1.5 rounded-lg bg-ok-soft p-3 text-sm font-semibold text-ok">{TRACE[doc.kind || 'in'].map((x) => <li key={x} className="flex gap-2"><Check size={17} strokeWidth={2.6} className="mt-0.5 shrink-0" aria-hidden />{x}</li>)}</ul>}
            <div className="grid gap-2">
              {admin && doc.status === 'sent' && <Button onClick={() => { actions.postDoc(id); toast('Doklad je zaúčtovaný') }}>Označiť ako zaúčtované</Button>}
              {invoice && doc.kind === 'out' && !doc.einvoice && <Button variant={admin && doc.status === 'sent' ? 'plain' : 'primary'} icon={Send} onClick={einvoice}>Poslať ako e-faktúru</Button>}
              {admin ? <Downloads doc={doc} firm={firm} /> : <Button variant="plain" icon={Download} onClick={() => downloadDoc(doc, firm.name) || toast('Tento súbor je v ukážke uložený len ako názov.')}>Stiahnuť</Button>}
              {!admin && invoice && doc.number && (doc.amount ?? 0) > 0 && (doc.einvoice || doc.xml || doc.kind === 'out') && <Button variant="plain" icon={FileCode2} onClick={xml}>XML súbor</Button>}
              {!helping && <Button variant="plain" icon={MessageSquare} onClick={write}>{admin ? 'Napísať klientovi' : 'Opýtať sa na doklad'}</Button>}
              {edits && <Button variant="plain" icon={Pencil} onClick={() => setForm({ ...doc })}>Upraviť</Button>}
              {admin && doc.removal && <Button variant="plain" icon={Undo2} onClick={() => { actions.keepDoc(id); toast('Doklad zostáva') }}>Ponechať doklad</Button>}
              {edits && <Button variant="quiet" icon={Trash2} onClick={() => setAsking(true)}>Zmazať</Button>}
              {!edits && removable && (doc.removal ? <Button variant="quiet" icon={Undo2} onClick={() => { actions.cancelRemoval(id); toast('Žiadosť je zrušená') }}>Zrušiť žiadosť</Button> : <Button variant="quiet" icon={Trash2} onClick={() => setAsking(true)}>Požiadať o zmazanie</Button>)}
            </div>
            {!edits && <p className="flex gap-2 text-sm text-muted"><Lock size={16} className="mt-0.5 shrink-0" />{removable ? 'Nahraný doklad môže upraviť a zmazať len účtovníčka.' : 'Tento doklad si môžete pozrieť a stiahnuť.'}</p>}
          </div>
        </div>
      )}
    </Modal>
  )
}
