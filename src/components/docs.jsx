import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, Download, FileText, Landmark, Lock, Pencil, Receipt, ScanLine, Send, Trash2, Upload, Users } from 'lucide-react'
import { actions, now, signed, toast, useStore } from '../lib/store'
import { CATEGORIES, day, isoDay, money } from '../lib/format'
import { canPreview, docImage, downloadDoc, readFile } from '../lib/files'
import { AmountField, DateField, Field, Form, Select, parseAmount } from './fields'
import { useGlide } from '../lib/motion'
import Scanner from './Scanner'
import { Badge, Button, Confirm, Empty, Modal } from './ui'

export const CAT_ICONS = { invoices: FileText, receipts: Receipt, bank: Landmark, payroll: Users }

export function DocStatus({ doc }) {
  if (doc.status === 'posted') return <Badge tone="green">{doc.by === 'admin' ? 'Od účtovníčky' : 'Zaúčtované'}</Badge>
  if (doc.status === 'draft') return <Badge>Neodoslané</Badge>
  return <Badge tone="wait">{doc.late ? 'Po termíne' : 'Odoslané'}</Badge>
}

export function DocList({ docs, onOpen, showFirm, empty = 'Zatiaľ tu nie sú žiadne doklady' }) {
  const { firms } = useStore()
  const rows = [...docs].sort((a, b) => b.date.localeCompare(a.date))
  const list = useGlide(rows.map((x) => x.id).join())
  if (!docs.length) return <Empty title={empty} />
  return (
    <ul ref={list} className="relative divide-y divide-line">
      {rows.map((doc) => {
        const date = new Date(doc.date)
        const value = signed(doc)
        return (
          <li key={doc.id} data-id={doc.id} className="bg-surface">
            <button type="button" data-doc={doc.id} onClick={() => onOpen(doc.id)} className="grid w-full grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3.5 text-left hover:bg-paper sm:grid-cols-[2.75rem_minmax(0,1fr)_10.5rem_9rem] sm:px-6">
              <span className="row-span-2 text-center sm:row-span-1"><span className="block text-2xl font-bold leading-none tabular-nums">{date.getDate()}</span><span className="text-sm text-muted">{date.toLocaleDateString('sk-SK', { month: 'short' })}</span></span>
              <span className="min-w-0">
                <span className="block truncate font-bold">{doc.name}</span>
                <span className="block truncate text-[0.9375rem] text-muted">{showFirm ? firms.find((x) => x.id === doc.firmId)?.name : doc.partner || CATEGORIES[doc.cat]}</span>
              </span>
              <span className="order-last col-span-2 col-start-2 sm:order-none sm:col-span-1 sm:col-start-auto"><DocStatus doc={doc} /></span>
              <span className={`whitespace-nowrap text-right text-lg font-bold tabular-nums ${value > 0 ? 'text-ok' : ''}`}>{value === null ? <span className="text-[0.9375rem] font-semibold text-muted">{CATEGORIES[doc.cat]}</span> : `${value > 0 ? '+' : ''}${money(value)}`}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

const CAT_OPTIONS = Object.entries(CATEGORIES)
const KIND_OPTIONS = [['in', 'Prijatá (platím ja)'], ['out', 'Vystavená (platí mi zákazník)']]

export function DocFields({ value, onChange, linked, fresh = [] }) {
  const put = (key) => (next) => onChange({ ...value, [key]: next })
  const set = (key) => (e) => put(key)(e.target.value)
  const cell = (key, extra = '') => ({ 'data-key': key, className: `${extra} ${linked === key ? 'linked' : ''} ${fresh.includes(key) ? 'filled' : ''}` })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div {...cell('cat')}><Select label="Typ dokladu" value={value.cat} options={CAT_OPTIONS} onChange={put('cat')} /></div>
      {value.cat === 'invoices' && <Select label="Faktúra je" value={value.kind || 'in'} options={KIND_OPTIONS} onChange={put('kind')} />}
      <div {...cell('name', 'sm:col-span-2')}><Field label="Názov"><input className="field" required value={value.name} onChange={set('name')} /></Field></div>
      <div {...cell('partner')}><Field label="Obchodný partner"><input className="field" value={value.partner} onChange={set('partner')} /></Field></div>
      <div {...cell('number')}><Field label="Číslo dokladu"><input className="field" value={value.number} onChange={set('number')} /></Field></div>
      <div {...cell('date')}><DateField label="Dátum" required value={value.date} onChange={put('date')} /></div>
      <div {...cell('amount')}><AmountField label="Suma v EUR" value={value.amount} onChange={put('amount')} /></div>
    </div>
  )
}

export const normalize = (v) => ({ ...v, kind: v.cat === 'invoices' ? v.kind || 'in' : null, amount: parseAmount(v.amount) })

const SCANNED = { name: 'Bloček – kancelárske potreby', partner: 'Papiernictvo Ukážka', number: 'B-7780', amount: 24.6 }
const SCAN_KEYS = ['name', 'partner', 'number', 'date', 'amount']

export function UploadModal({ firmId, by = 'client', cat = 'invoices', onClose }) {
  const today = isoDay(now(useStore()))
  const blank = { cat, kind: 'in', name: '', partner: '', number: '', date: today, amount: '', file: null }
  const [form, setForm] = useState(null)
  const [scanning, setScanning] = useState(false)
  const [filled, setFilled] = useState(null)
  const [busy, setBusy] = useState(false)
  const slip = useMemo(() => ({ ...SCANNED, cat: 'receipts', kind: null, date: today }), [today])
  const reading = filled !== null && filled < SCAN_KEYS.length
  const pick = useRef(null)
  const camera = useRef(null)

  useEffect(() => {
    if (filled === null || filled >= SCAN_KEYS.length) return
    const timer = setTimeout(() => {
      const key = SCAN_KEYS[filled]
      setForm((x) => ({ ...x, [key]: slip[key] }))
      setFilled(filled + 1)
    }, 280)
    return () => clearTimeout(timer)
  }, [filled])

  const take = async (list) => {
    const files = [...list]
    if (!files.length) return
    setBusy(true)
    try {
      const read = await Promise.all(files.map(readFile))
      if (read.some((x) => !x.url)) toast('Veľký súbor sa v ukážke uloží len ako názov.')
      if (read.length === 1) setForm({ ...blank, file: read[0], name: read[0].name.replace(/\.\w+$/, '') })
      else {
        actions.addDocs(firmId, read.map((file) => normalize({ ...blank, file, name: file.name.replace(/\.\w+$/, '') })), by)
        toast(`Nahrané súbory: ${read.length}`)
        onClose()
      }
    } catch {
      toast('Súbor sa nepodarilo načítať. Skúste iný.')
    }
    setBusy(false)
  }

  const save = (e) => {
    e.preventDefault()
    actions.addDocs(firmId, [normalize(form)], by)
    toast(by === 'admin' ? 'Doklad je u klienta' : 'Doklad je uložený, ešte ho odošlite')
    onClose()
  }

  if (scanning) return <Scanner doc={slip} onClose={() => setScanning(false)} onDone={() => { setScanning(false); setForm({ ...blank, cat: 'receipts', date: '' }); setFilled(0) }} />

  return (
    <Modal title={form ? 'Skontrolujte údaje' : 'Nahrať doklad'} onClose={onClose}>
      {form ? (
        <Form onSubmit={save} className="grid gap-5">
          {form.file ? <p className="rounded-lg bg-paper px-3 py-2 text-sm">Súbor: <b className="break-all">{form.file.name}</b></p> : <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm " role="status">{reading ? 'Vypĺňam údaje z bločku' : 'Údaje sú vyplnené zo vzorového bločku.'}</p>}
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
          <div className="grid gap-3 sm:grid-cols-2">
            <Button variant="plain" icon={Camera} disabled={busy} onClick={() => camera.current.click()}>Odfotiť doklad</Button>
            <Button variant="plain" icon={ScanLine} onClick={() => setScanning(true)}>Skúsiť vzorový bloček</Button>
          </div>
          <input ref={pick} type="file" hidden multiple accept="image/*,.pdf,.csv,.xlsx,.xls,.xml" onChange={(e) => take(e.target.files)} />
          <input ref={camera} type="file" hidden accept="image/*" capture="environment" onChange={(e) => take(e.target.files)} />
        </div>
      )}
    </Modal>
  )
}

export function DocModal({ id, role, onClose }) {
  const state = useStore()
  const doc = state.docs.find((x) => x.id === id)
  const firm = state.firms.find((x) => x.id === doc?.firmId)
  const [form, setForm] = useState(null)
  const [asking, setAsking] = useState(null)
  const image = useMemo(() => (doc && canPreview(doc) ? docImage(doc, firm.name) : null), [doc, firm])
  if (!doc) return null
  const admin = role === 'admin'
  const editable = admin || doc.status === 'draft'

  const save = (e) => {
    e.preventDefault()
    actions.editDoc(id, normalize(form))
    setForm(null)
    toast('Zmeny sú uložené')
  }
  const remove = () => {
    onClose()
    actions.removeDoc(id)
  }

  if (asking) return <Confirm key="ask" title="Odstrániť doklad?" text={`${doc.name} sa natrvalo vymaže.`} action="Odstrániť" onYes={remove} onClose={() => setAsking(false)} />

  return (
    <Modal key="doc" origin={asking === null ? `[data-doc="${id}"]` : undefined} title={form ? 'Upraviť doklad' : doc.name} onClose={onClose} wide={!form}>
      {form ? (
        <Form onSubmit={save} className="grid gap-5">
          <DocFields value={form} onChange={setForm} />
          <div className="flex gap-2"><Button type="submit">Uložiť zmeny</Button><Button variant="plain" onClick={() => setForm(null)}>Zrušiť</Button></div>
        </Form>
      ) : (
        <div className="grid gap-6 sm:grid-cols-[1fr_260px]">
          <div className="grid min-h-48 place-items-center overflow-hidden rounded-xl border border-line bg-paper p-3">
            {image ? <img src={image} alt={`Náhľad: ${doc.name}`} className="max-h-[52dvh] rounded border border-line" /> : <p className="break-all p-4 text-center text-sm text-muted">{doc.file.name}<br />Náhľad tohto typu súboru ukážka nezobrazuje.</p>}
          </div>
          <div className="grid content-start gap-4">
            <div className="flex flex-wrap gap-2"><DocStatus doc={doc} />{doc.einvoice && <Badge tone="green">e-faktúra (ukážka)</Badge>}{admin && doc.transferred && <Badge tone="green">ALFA plus (ukážka)</Badge>}</div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              {[['Klient', admin ? firm.name : null], ['Typ', CATEGORIES[doc.cat]], ['Partner', doc.partner], ['Číslo', doc.number], ['Dátum', day(doc.date)], ['Suma', doc.amount === null ? null : money(doc.amount)]].filter((x) => x[1]).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}
            </dl>
            <div className="grid gap-2">
              {admin && doc.status === 'sent' && <Button onClick={() => { actions.postDoc(id); toast('Doklad je zaúčtovaný') }}>Označiť ako zaúčtované</Button>}
              {!admin && doc.kind === 'out' && !doc.einvoice && <Button icon={Send} onClick={() => { actions.editDoc(id, { einvoice: true }); toast('Ukážka: takto by odišla e-faktúra zákazníkovi') }}>Poslať ako e-faktúru</Button>}
              <Button variant="plain" icon={Download} onClick={() => downloadDoc(doc, firm.name) || toast('Tento súbor je v ukážke uložený len ako názov.')}>Stiahnuť</Button>
              {editable && <Button variant="plain" icon={Pencil} onClick={() => setForm({ ...doc })}>Upraviť</Button>}
              {!admin && doc.status === 'draft' && <Button variant="quiet" icon={Trash2} onClick={() => setAsking(true)}>Odstrániť</Button>}
            </div>
            {!editable && <p className="flex gap-2 text-sm text-muted"><Lock size={16} className="mt-0.5 shrink-0" />{doc.by === 'admin' ? 'Doklad od účtovníčky sa dá len stiahnuť.' : 'Odoslaný doklad už môže upraviť len účtovníčka.'}</p>}
          </div>
        </div>
      )}
    </Modal>
  )
}
