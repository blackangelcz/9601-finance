import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type RefObject, type SyntheticEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react'
import type { Doc, DocForm, Firm } from '../types'
import { actions, now, queueOf, useStore } from '../lib/store'
import { day, docCount, entries } from '../lib/format'
import { canPreview, docImage, isDrawn, layoutOf, type Region } from '../lib/files'
import { Button, PageHead, Panel } from '../components/ui'
import { Form } from '../components/fields'
import { DocFields, Downloads, normalize } from '../components/docs'

const LENS = 210
const ZOOM = 2.2
const REGION_NAMES: Record<Region, string> = { cat: 'Typ', name: 'Názov', partner: 'Partner', number: 'Číslo', date: 'Dátum', amount: 'Suma' }
const TILTS = ['translate(7px, 6px) rotate(1.6deg)', 'translate(-7px, 9px) rotate(-1.8deg)', 'translate(12px, 12px) rotate(3deg)']

function fly(paper: HTMLElement, tray: HTMLElement) {
  const from = paper.getBoundingClientRect()
  const to = tray.getBoundingClientRect()
  const copy = paper.cloneNode(true) as HTMLElement
  copy.removeAttribute('class')
  copy.inert = true
  copy.dataset.flying = ''
  copy.setAttribute('aria-hidden', 'true')
  Object.assign(copy.style, { position: 'fixed', zIndex: 60, left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, pointerEvents: 'none', background: '#fff', boxShadow: '0 18px 40px rgb(0 0 0 / 0.35)' })
  document.body.append(copy)
  const x = to.left + to.width / 2 - from.left - from.width / 2
  const y = to.top + to.height / 2 - from.top - from.height / 2
  copy.animate([{ transform: 'none' }, { transform: `translate(${x * 0.35}px, ${y * 0.35 - 30}px) scale(0.6) rotate(-4deg)`, offset: 0.5 }, { transform: `translate(${x}px, ${y}px) scale(0.07)`, opacity: 0.6 }], { duration: 520, easing: 'ease-in-out', fill: 'forwards' })
  setTimeout(() => copy.remove(), 530)
}

interface PaperProps {
  doc: Doc
  firm: Firm
  active: string | null
  onHover: (key: string | null) => void
  onPick: (key: string) => void
}

function Paper({ doc, firm, active, onHover, onPick }: PaperProps) {
  const image = useMemo(() => docImage(doc, firm.name), [doc.id])
  const { width, height, boxes } = useMemo(() => layoutOf(doc), [doc.id])
  const [lens, setLens] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const box = e.currentTarget.getBoundingClientRect()
    setLens({ x: e.clientX - box.left, y: e.clientY - box.top, w: box.width, h: box.height })
  }
  return (
    <div onPointerMove={move} onPointerLeave={() => { setLens(null); onHover(null) }} className="relative">
      <img src={image} width={isDrawn(doc) ? width : undefined} height={isDrawn(doc) ? height : undefined} alt={`Doklad: ${doc.name}`} className="block h-auto max-h-[68dvh] w-auto max-w-full bg-white shadow-lg" />
      {isDrawn(doc) && entries(boxes).map(([key, [x, y, w, h]]) => (
        <button key={key} type="button" data-region={key} aria-label={`${REGION_NAMES[key]} na doklade`} onPointerEnter={() => onHover(key)} onClick={() => onPick(key)} style={{ left: `${(x / width) * 100}%`, top: `${(y / height) * 100}%`, width: `${(w / width) * 100}%`, height: `${(h / height) * 100}%` }} className={`absolute rounded transition-[background,box-shadow] ${active === key ? 'bg-signal/22 shadow-[0_0_0_2.5px_var(--color-signal)]' : ''}`} />
      ))}
      {lens && <span aria-hidden className="pointer-events-none absolute z-10 hidden rounded-full border-4 border-white bg-white bg-no-repeat shadow-[0_8px_30px_rgb(0_0_0/0.45)] wide:block" style={{ width: LENS, height: LENS, left: lens.x - LENS / 2, top: lens.y - LENS - 18, backgroundImage: `url(${image})`, backgroundSize: `${lens.w * ZOOM}px ${lens.h * ZOOM}px`, backgroundPosition: `${LENS / 2 - 4 - lens.x * ZOOM}px ${LENS / 2 - 4 - lens.y * ZOOM}px` }} />}
    </div>
  )
}

function useThread(box: RefObject<HTMLElement>, active: string | null) {
  const [path, setPath] = useState<string | null>(null)
  useLayoutEffect(() => {
    const draw = () => {
      const region = active && box.current.querySelector(`[data-region="${active}"]`)
      const field = active && box.current.querySelector(`[data-key="${active}"] .field`)
      if (!region || !field) return setPath(null)
      const base = box.current.getBoundingClientRect()
      const a = region.getBoundingClientRect()
      const b = field.getBoundingClientRect()
      if (b.left < a.right) return setPath(null)
      const x1 = a.right - base.left
      const y1 = a.top + a.height / 2 - base.top
      const x2 = b.left - base.left
      const y2 = b.top + b.height / 2 - base.top
      const mid = (x1 + x2) / 2
      setPath(`M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2 - 3} ${y2}`)
    }
    draw()
    window.addEventListener('resize', draw)
    return () => window.removeEventListener('resize', draw)
  }, [active])
  return path
}

type DeskForm = Omit<Doc, 'amount'> & Pick<DocForm, 'amount'>

function Desk({ doc, firm, open, total }: { doc: Doc; firm: Firm; open: number; total: number }) {
  const state = useStore()
  const last = open === 1
  const box = useRef<HTMLDivElement>(null!)
  const paper = useRef<HTMLDivElement>(null)
  const tray = useRef<HTMLSpanElement>(null!)
  const [form, setForm] = useState<DeskForm>({ ...doc })
  const [hover, setHover] = useState<string | null>(null)
  const [focus, setFocus] = useState<string | null>(null)
  const [phase, setPhase] = useState<'stamp' | 'gone' | null>(null)
  const active = hover || focus
  const path = useThread(box, active)
  const keyOf = (e: SyntheticEvent) => (e.target as Element).closest<HTMLElement>('[data-key]')?.dataset.key || null
  const post = () => {
    const { status, subId, ...patch } = normalize(form)
    const finish = () => {
      actions.editDoc(doc.id, patch)
      actions.postDoc(doc.id)
    }
    setPhase('stamp')
    setTimeout(() => {
      if (!paper.current) return finish()
      fly(paper.current, tray.current)
      if (!last) return finish()
      setPhase('gone')
      setTimeout(finish, 540)
    }, 620)
  }
  const pick = (key: string) => box.current.querySelector<HTMLElement>(`[data-key="${key}"] .field`)?.focus()
  return (
    <div ref={box} className="relative grid wide:grid-cols-[1.1fr_1fr]">
      <div className="flex flex-col bg-desk p-4 sm:p-6 wide:rounded-bl-xl">
        <div className="mb-6 flex items-center justify-between gap-4 font-bold">
          <span className="flex items-center gap-3">
            <span ref={tray} className={`relative block h-13 w-10 rounded-t-md bg-signal shadow-[inset_4px_0_6px_rgb(255_255_255/0.15)] ${total > open ? 'bump' : ''}`} aria-hidden><span className="absolute inset-x-1.5 top-2 h-4 rounded-sm bg-white" /><span className="absolute bottom-2 left-1/2 size-3 -translate-x-1/2 rounded-full border-2 border-white" /></span>
            V šanóne: {total - open} z {total}
          </span>
          <span className="text-right">{last ? 'Posledný doklad' : `Ešte v kôpke: ${open - 1}`}</span>
        </div>
        <div className="grid min-h-72 flex-1 place-items-center pb-3">
          <div className={`relative ${phase === 'gone' ? 'invisible' : ''}`}>
            {TILTS.slice(0, open - 1).map((x) => <span key={x} aria-hidden className="absolute inset-0 border border-black/10 bg-[#f6faf6] shadow" style={{ transform: x }} />)}
            <div ref={paper} className="deal relative">
              {canPreview(doc) ? <Paper doc={doc} firm={firm} active={active} onHover={setHover} onPick={pick} /> : <p className="grid h-96 w-72 max-w-full place-items-center break-all bg-white p-5 text-center text-night shadow-lg">{doc.file?.name}<br />Náhľad tohto súboru ukážka nezobrazuje.</p>}
              {phase && <span className="pointer-events-none absolute inset-0 grid place-items-center"><span className="stamp">Zaúčtované<small>{day(now(state))}</small></span></span>}
            </div>
          </div>
        </div>
      </div>
      {path && !phase && <svg className="pointer-events-none absolute inset-0 size-full overflow-visible text-signal" aria-hidden><path d={path} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>}
      <Form onSubmit={post} onFocus={(e) => setFocus(keyOf(e))} onPointerOver={(e) => setHover(keyOf(e))} onPointerLeave={() => setHover(null)} className="relative flex flex-col gap-6 p-5 sm:p-7">
        {isDrawn(doc) && <p className="flex items-start gap-3 rounded-lg bg-brand-soft px-4 py-3"><Sparkles size={21} className="mt-0.5 shrink-0" aria-hidden />{doc.xml ? 'Údaje prišli priamo z e-faktúry.' : 'Údaje predvyplnila AI (ukážka). Skontrolujte ich podľa dokladu.'}</p>}
        <DocFields full value={form} onChange={setForm} linked={active} />
        <div className="mt-auto grid gap-3">
          <Button big type="submit" icon={Check} disabled={!!phase} className="w-full">{last ? 'Zaúčtovať a dokončiť' : 'Zaúčtovať a ďalší'}</Button>
          <Downloads doc={normalize(form)} firm={firm} />
        </div>
      </Form>
    </div>
  )
}

export default function Work() {
  const { id = '' } = useParams()
  const state = useStore()
  const navigate = useNavigate()
  const [picked, setPicked] = useState<string | null>(null)
  const sub = state.subs.find((x) => x.id === id)
  const status = sub?.status
  useEffect(() => { if (status === 'waiting') actions.startSub(id) }, [id, status])
  if (!sub) return <Navigate to="/admin/poradovnik" replace />
  const firm = state.firms.find((x) => x.id === sub.firmId)!
  const docs = state.docs.filter((x) => x.subId === id)
  const open = docs.filter((x) => x.status !== 'posted')
  const doc = open.find((x) => x.id === picked) || open[0]
  const queue = queueOf(state)
  const next = [...queue.onTime, ...queue.late].find((x) => x.id !== id)
  const back = <Link to="/admin/poradovnik" className="mb-2 inline-flex min-h-11 items-center gap-2 font-semibold text-fog hover:text-white"><ArrowLeft size={19} />Poradovník</Link>
  return (
    <>
      <PageHead firmId={firm.id} title={firm.name} back={back} text={doc ? `Zostáva zaúčtovať: ${docCount(open.length)}` : 'Všetko je zaúčtované'} hero={<div className="h-2" />} />
      <Panel>
        {doc ? (
          <>
            <div className="flex gap-2 overflow-x-auto border-b border-line p-3">{docs.map((x) => <button key={x.id} type="button" disabled={x.status === 'posted'} aria-pressed={x.id === doc.id} onClick={() => setPicked(x.id)} className={`flex min-h-12 shrink-0 items-center gap-2 rounded-lg px-4 font-semibold ${x.id === doc.id ? 'bg-brand text-onbrand' : x.status === 'posted' ? 'text-ok' : 'hover:bg-paper'}`}>{x.status === 'posted' && <Check size={18} aria-label="Zaúčtované" />}{x.name}</button>)}</div>
            <Desk key={doc.id} doc={doc} firm={firm} open={open.length} total={docs.length} />
          </>
        ) : (
          <div className="rise grid justify-items-center px-5 py-16 text-center">
            <span className="grid size-24 place-items-center rounded-full bg-ok-soft text-ok"><svg viewBox="0 0 48 48" className="size-14" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path className="draw" d="M11 25l9 9 17-20" /></svg></span>
            <h2 className="mt-5 text-3xl font-bold tracking-tight">Hotovo</h2>
            <p className="mb-7 mt-1 text-muted">{firm.name} má doklady zaúčtované a dostane oznámenie.</p>
            {next ? <Button big icon={ArrowRight} className="justify-self-center" onClick={() => navigate(`/admin/spracovanie/${next.id}`)}>Ďalší: {state.firms.find((x) => x.id === next.firmId)!.name}</Button> : <Button big className="justify-self-center" onClick={() => navigate('/admin')}>Späť na prehľad</Button>}
          </div>
        )}
      </Panel>
    </>
  )
}
