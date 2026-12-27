import { useState, type ElementType } from 'react'
import type { Doc } from '../types'
import { now, useStore } from '../lib/store'
import { docCount, isoDay, money, monthName, plural } from '../lib/format'
import { Panel } from './ui'

const WEEK = ['po', 'ut', 'st', 'št', 'pi', 'so', 'ne']

export default function Month({ docs, onOpen }: { docs: Doc[]; onOpen: (id: string) => void }) {
  const state = useStore()
  const today = now(state)
  const { deadlineDay } = state.settings
  const [picked, setPicked] = useState<number | null>(null)
  const year = today.getFullYear()
  const month = today.getMonth()
  const offset = (new Date(year, month, 1).getDay() + 6) % 7
  const left = deadlineDay - today.getDate()
  const on = (n: number) => docs.filter((x) => x.date === isoDay(new Date(year, month, n)))
  const chosen = picked ? on(picked) : []
  return (
    <Panel className="p-4 sm:p-5">
      <p className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3"><b className="text-lg">{monthName(today)}</b><span className={`font-semibold ${left < 0 ? 'text-late' : 'text-wait'}`}>{left > 0 ? `Do termínu ${plural(left, 'deň', 'dni', 'dní')}` : left === 0 ? 'Termín je dnes' : 'Termín uplynul'}</span></p>
      <div className="grid grid-cols-7 gap-1 text-center tabular-nums">
        {WEEK.map((x) => <span key={x} className="text-sm font-semibold text-muted">{x}</span>)}
        {Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => {
          const n = i + 1
          const count = on(n).length
          const isDeadline = n === deadlineDay
          const isToday = n === today.getDate()
          const Tag: ElementType = count ? 'button' : 'span'
          const label = [`${n}.`, count && docCount(count), isDeadline && 'termín', isToday && 'dnes'].filter(Boolean).join(', ')
          return (
            <Tag key={n} {...(count ? { type: 'button', 'aria-pressed': picked === n, onClick: () => setPicked(picked === n ? null : n) } : {})} aria-label={label} style={i ? undefined : { gridColumnStart: offset + 1 }} className={`relative grid min-h-12 content-center justify-items-center rounded-lg leading-tight ${isDeadline ? 'bg-signal font-bold text-onsignal' : picked === n ? 'bg-brand font-bold text-onbrand' : count ? 'bg-brand-soft font-bold hover:shadow-[inset_0_0_0_2px_var(--color-edge)]' : n < today.getDate() ? 'text-muted' : ''} ${isToday ? 'shadow-[inset_0_0_0_2px_var(--color-ink)]' : ''}`}>
              {n}
              {count > 0 && <span className="mt-0.5 flex gap-0.5" aria-hidden>{Array.from({ length: Math.min(count, 4) }, (_, x) => <span key={x} className="size-1.5 rounded-full bg-current" />)}</span>}
            </Tag>
          )
        })}
      </div>
      {chosen.length > 0 ? (
        <ul className="rise mt-4 divide-y divide-line border-t border-line">{chosen.map((x) => <li key={x.id}><button type="button" onClick={() => onOpen(x.id)} className="flex min-h-13 w-full items-center justify-between gap-3 py-2 text-left hover:underline"><b className="min-w-0">{x.name}</b>{x.amount !== null && <span className="shrink-0 tabular-nums">{money(x.amount)}</span>}</button></li>)}</ul>
      ) : (
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted"><span className="flex items-center gap-2"><span className="size-3.5 rounded bg-signal" aria-hidden />termín</span><span className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-ink" aria-hidden />doklad</span><span className="flex items-center gap-2"><span className="size-3.5 rounded shadow-[inset_0_0_0_2px_var(--color-ink)]" aria-hidden />dnes</span></p>
      )}
    </Panel>
  )
}
