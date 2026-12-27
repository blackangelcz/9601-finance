import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, FileText, Search, UserRound, type LucideIcon } from 'lucide-react'
import type { Doc, State } from '../types'
import { useStore } from '../lib/store'
import { day, fold, money } from '../lib/format'
import { FirmMark } from './FirmMark'
import { Badge } from './ui'
import { DocStatus } from './docs'

interface Item {
  id: string
  group: string
  icon: LucideIcon
  title: string
  to: string
  firmId?: string
  text?: string
  badge?: Doc
}

const PAGES: [label: string, to: string][] = [['Prehľad', ''], ['Poradovník', '/poradovnik'], ['Klienti', '/klienti'], ['Doklady', '/doklady'], ['Správy', '/spravy'], ['e-faktúry', '/efaktury'], ['Objednávky služieb', '/objednavky'], ['Mzdy a zamestnanci', '/mzdy'], ['Prepojenia', '/prepojenia'], ['Nastavenia', '/nastavenia']]
const digits = (s: string) => s.replace(/\s/g, '').replace(',', '.')

function find(state: State, query: string): Item[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  const has = (text: string) => words.every((x) => fold(text).includes(x))
  const number = /^[\d\s.,]+$/.test(query) ? digits(query) : null
  const firms = state.firms.filter((x) => has(`${x.name} ${x.contact} ${x.ico}`)).slice(0, 5)
  const docs = !words.length ? [] : state.docs.filter((x) => x.status !== 'draft' && (has(`${x.name} ${x.partner} ${x.number} ${state.firms.find((f) => f.id === x.firmId)?.name}`) || (number && x.amount !== null && x.amount.toFixed(2).startsWith(number)))).slice(0, 7)
  const pages = PAGES.filter(([label]) => has(label)).slice(0, words.length ? 7 : 0)
  return [
    ...firms.map((x) => ({ id: `f${x.id}`, group: 'Klienti', icon: UserRound, title: x.name, firmId: x.id, text: x.contact, to: `/klienti/${x.id}` })),
    ...docs.map((x) => ({ id: `d${x.id}`, group: 'Doklady', icon: FileText, title: x.name, firmId: x.firmId, text: [state.firms.find((f) => f.id === x.firmId)?.name, day(x.date), x.amount === null ? null : money(x.amount)].filter(Boolean).join(', '), badge: x, to: `/doklady?doklad=${x.id}` })),
    ...pages.map(([label, to]) => ({ id: `p${label}`, group: 'Stránky', icon: ArrowRight, title: label, to })),
  ]
}

function Panel({ onClose }: { onClose: () => void }) {
  const state = useStore()
  const navigate = useNavigate()
  const box = useRef<HTMLDialogElement>(null!)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const items = find(state, query)
  useEffect(() => {
    const el = box.current
    if (!el.open) el.showModal()
    return () => el.close()
  }, [])
  useEffect(() => { box.current.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [active])
  const go = (item: Item) => {
    onClose()
    navigate(`/admin${item.to}`)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((active + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % Math.max(items.length, 1))
    }
    if (e.key === 'Enter' && items[active]) {
      e.preventDefault()
      go(items[active])
    }
  }
  return (
    <dialog ref={box} onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => e.target === box.current && onClose()} aria-label="Hľadanie" className="mt-[8dvh]! w-[calc(100%-24px)] max-w-2xl overflow-hidden rounded-xl bg-surface text-ink">
      <label className="flex items-center gap-3 border-b border-line px-5">
        <Search size={24} aria-hidden />
        <input autoFocus role="combobox" aria-expanded aria-controls="palette-list" aria-activedescendant={items[active] ? `palette-${items[active].id}` : undefined} aria-label="Hľadať klienta, doklad alebo sumu" value={query} onChange={(e) => { setQuery(e.target.value); setActive(0) }} onKeyDown={onKeyDown} placeholder="Klient, doklad alebo suma" className="min-h-17 w-full bg-transparent text-xl font-semibold outline-none placeholder:text-muted" />
      </label>
      <div id="palette-list" role="listbox" aria-label="Výsledky" className="max-h-[60dvh] overflow-y-auto p-2">
        {items.map((x, i) => (
          <div key={x.id}>
            {x.group !== items[i - 1]?.group && <p className="px-3 pb-1 pt-3 text-sm font-semibold text-muted">{x.group}</p>}
            <div id={`palette-${x.id}`} role="option" aria-selected={i === active} onMouseMove={() => setActive(i)} onClick={() => go(x)} className={`flex min-h-14 cursor-pointer items-center gap-4 rounded-lg px-3 py-2 ${i === active ? 'bg-brand-soft' : ''}`}>
              <x.icon size={22} className="shrink-0" aria-hidden />
              <span className="min-w-0 flex-1"><b className="block truncate">{x.firmId && <FirmMark id={x.firmId} />}{x.title}</b>{x.text && <span className="block truncate text-[0.9375rem] text-muted">{x.text}</span>}</span>
              {x.badge && <span className="hidden sm:block"><DocStatus doc={x.badge} /></span>}
            </div>
          </div>
        ))}
        {!items.length && <p className="px-5 py-10 text-center font-semibold">Nič sme nenašli. Skúste kratšie slovo.</p>}
      </div>
      <p className="hidden gap-4 border-t border-line px-5 py-3 text-sm text-muted sm:flex"><span><Badge>↑ ↓</Badge> výber</span><span><Badge>Enter</Badge> otvoriť</span><span><Badge>Esc</Badge> zavrieť</span></p>
    </dialog>
  )
}

export default function Palette() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k') return
      e.preventDefault()
      if (!document.querySelector('dialog[open]')) setOpen(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Hľadať" className="grid size-[44px] place-items-center rounded-lg hover:bg-coal-2 xwide:flex xwide:w-auto xwide:gap-2.5 xwide:border xwide:border-coal-line xwide:px-3.5 xwide:text-fog"><Search size={20} /><span className="hidden xwide:inline">Hľadať <span className="ml-3 text-sm">Ctrl K</span></span></button>
      {open && <Panel onClose={() => setOpen(false)} />}
    </>
  )
}
