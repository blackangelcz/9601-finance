import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, Download, FileText, Landmark, Lock, Pencil, QrCode, Receipt, Send, Trash2, Upload, Users } from 'lucide-react'
import { actions, now, signed, toast, useStore } from '../lib/store'
import { CATEGORIES, day, isoDay, money } from '../lib/format'
import { canPreview, docImage, downloadDoc, readFile } from '../lib/files'
import { Badge, Button, Empty, Field, Modal } from './ui'

export const CAT_ICONS = { invoices: FileText, receipts: Receipt, bank: Landmark, payroll: Users }

export function DocStatus({ doc }) {
  if (doc.status === 'posted') return <Badge tone="green">{doc.by === 'admin' ? 'Od účtovníčky' : 'Zaúčtované'}</Badge>
  if (doc.status === 'draft') return <Badge>Neodoslané</Badge>
  return <Badge tone="wait">{doc.late ? 'Po termíne' : 'Odoslané'}</Badge>
}

export function DocList({ docs, onOpen, showFirm, empty = 'Zatiaľ tu nie sú žiadne doklady' }) {
  const { firms } = useStore()
  if (!docs.length) return <Empty title={empty} />
  return (
    <ul className="divide-y divide-line">
      {[...docs].sort((a, b) => b.date.localeCompare(a.date)).map((doc) => {
        const date = new Date(doc.date)
        const value = signed(doc)
        return (
          <li key={doc.id}>
            <button type="button" onClick={() => onOpen(doc.id)} className="grid w-full grid-cols-[2.75rem_1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3.5 text-left hover:bg-paper sm:grid-cols-[2.75rem_1fr_10.5rem_9rem] sm:px-6">
              <span className="row-span-2 text-center sm:row-span-1"><span className="block text-2xl font-bold leading-none tabular-nums">{date.getDate()}</span><span className="text-sm text-muted">{date.toLocaleDateString('sk-SK', { month: 'short' })}</span></span>
              <span className="min-w-0">
                <span className="block truncate font-bold">{doc.name}</span>
                <span className="block truncate text-[15px] text-muted">{showFirm ? firms.find((x) => x.id === doc.firmId)?.name : doc.partner || CATEGORIES[doc.cat]}</span>
              </span>
              <span className="order-last col-start-2 sm:order-none sm:col-start-auto"><DocStatus doc={doc} /></span>
              <span className={`text-right text-lg font-bold tabular-nums ${value > 0 ? 'text-ok' : ''}`}>{value === null ? <span className="text-[15px] font-semibold text-muted">{CATEGORIES[doc.cat]}</span> : `${value > 0 ? '+' : ''}${money(value)}`}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function DocFields({ value, onChange }) {
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Typ dokladu">
        <select className="field" value={value.cat} onChange={set('cat')}>
          {Object.entries(CATEGORIES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </Field>
      {value.cat === 'invoices' && (
        <Field label="Faktúra je">
          <select className="field" value={value.kind || 'in'} onChange={set('kind')}>
            <option value="in">Prijatá (platím ja)</option>
            <option value="out">Vystavená (platí mi zákazník)</option>
          </select>
        </Field>
      )}
      <div className="sm:col-span-2"><Field label="Názov"><input className="field" required value={value.name} onChange={set('name')} /></Field></div>
      <Field label="Obchodný partner"><input className="field" value={value.partner} onChange={set('partner')} /></Field>
      <Field label="Číslo dokladu"><input className="field" value={value.number} onChange={set('number')} /></Field>
      <Field label="Dátum"><input className="field" type="date" required value={value.date} onChange={set('date')} /></Field>
      <Field label="Suma v EUR"><input className="field" type="number" step="0.01" min="0" inputMode="decimal" value={value.amount ?? ''} onChange={set('amount')} /></Field>
    </div>
  )
}

export const normalize = (v) => ({ ...v, kind: v.cat === 'invoices' ? v.kind || 'in' : null, amount: v.amount === '' || v.amount === null ? null : Number(v.amount) })

export function UploadModal({ firmId, by = 'client', cat = 'invoices', onClose }) {
  const today = isoDay(now(useStore()))
  const blank = { cat, kind: 'in', name: '', partner: '', number: '', date: today, amount: '', file: null }
  const [form, setForm] = useState(null)
  const [scanning, setScanning] = useState(false)
  const [busy, setBusy] = useState(false)
  const pick = useRef(null)
  const camera = useRef(null)

  useEffect(() => {
    if (!scanning) return
    const timer = setTimeout(() => {
      setScanning(false)
      setForm({ ...blank, cat: 'receipts', name: 'Bloček – kancelárske potreby', partner: 'Papiernictvo Ukážka', number: 'B-7780', amount: 24.6 })
    }, 1900)
    return () => clearTimeout(timer)
  }, [scanning])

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

  return (
    <Modal title={form ? 'Skontrolujte údaje' : scanning ? 'Skenujem bloček' : 'Nahrať doklad'} onClose={onClose}>
      {form ? (
        <form onSubmit={save} className="grid gap-5">
          {form.file ? <p className="rounded-lg bg-paper px-3 py-2 text-sm">Súbor: <b className="break-all">{form.file.name}</b></p> : <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">Údaje sa vyplnili z QR kódu vzorového bločku.</p>}
          <DocFields value={form} onChange={setForm} />
          <Button type="submit">Uložiť doklad</Button>
        </form>
      ) : scanning ? (
        <div className="relative mx-auto grid h-72 max-w-60 place-items-center overflow-hidden rounded-xl bg-ink text-white" role="status">
          <QrCode size={120} strokeWidth={1.2} />
          <span className="scanline absolute inset-x-4 h-0.5 bg-signal" />
          <span className="absolute bottom-4 text-sm font-semibold">Čítam QR kód</span>
        </div>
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
            <Button variant="plain" icon={QrCode} onClick={() => setScanning(true)}>Skúsiť vzorový bloček</Button>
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
    if (!window.confirm(`Odstrániť doklad „${doc.name}“?`)) return
    onClose()
    actions.removeDoc(id)
  }

  return (
    <Modal title={form ? 'Upraviť doklad' : doc.name} onClose={onClose} wide={!form}>
      {form ? (
        <form onSubmit={save} className="grid gap-5">
          <DocFields value={form} onChange={setForm} />
          <div className="flex gap-2"><Button type="submit">Uložiť zmeny</Button><Button variant="plain" onClick={() => setForm(null)}>Zrušiť</Button></div>
        </form>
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
              {!admin && doc.status === 'draft' && <Button variant="quiet" icon={Trash2} onClick={remove}>Odstrániť</Button>}
            </div>
            {!editable && <p className="flex gap-2 text-sm text-muted"><Lock size={16} className="mt-0.5 shrink-0" />{doc.by === 'admin' ? 'Doklad od účtovníčky sa dá len stiahnuť.' : 'Odoslaný doklad už môže upraviť len účtovníčka.'}</p>}
          </div>
        </div>
      )}
    </Modal>
  )
}
