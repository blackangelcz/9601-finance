import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Paperclip, SendHorizontal, X } from 'lucide-react'
import type { Doc, Role } from '../types'
import { actions, useStore } from '../lib/store'
import { day, dayTime, money } from '../lib/format'
import { useHelper } from '../lib/helper'
import { CAT_ICONS, DocModal } from './docs'
import { usePopup } from './fields'
import { Empty } from './ui'

const details = (doc: Doc) => [day(doc.date), doc.amount === null ? null : money(doc.amount)].filter(Boolean).join(', ')

function DocLine({ doc }: { doc: Doc }) {
  const Icon = CAT_ICONS[doc.cat]
  return <><Icon size={22} className="shrink-0" aria-hidden /><span className="min-w-0 flex-1"><b className="block truncate">{doc.name}</b><span className="block truncate text-sm opacity-80">{details(doc)}</span></span></>
}

function Attach({ docs, onPick }: { docs: Doc[]; onPick: (id: string) => void }) {
  const { anchor, panel, open, popup } = usePopup(Math.min(docs.length * 64 + 60, 380), 340)
  return (
    <>
      <button ref={anchor} type="button" popoverTarget="attach-menu" aria-expanded={open} aria-label="Pripojiť doklad" className="grid size-11 shrink-0 place-items-center rounded-[10px] border-[1.5px] border-edge hover:border-ink"><Paperclip size={20} /></button>
      <div {...popup} id="attach-menu" role="dialog" aria-label="Vyberte doklad" className="popup">
        <div className="p-2">
          <p className="px-3 py-2 font-bold">{docs.length ? 'Ku ktorému dokladu píšete?' : 'Zatiaľ tu nie sú žiadne doklady'}</p>
          {docs.map((x) => <button key={x.id} type="button" data-attach={x.id} onClick={() => { panel.current.hidePopover(); onPick(x.id) }} className="flex min-h-15 w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-brand-soft"><DocLine doc={x} /></button>)}
        </div>
      </div>
    </>
  )
}

export default function Chat({ firmId, me }: { firmId: string; me: Role }) {
  const state = useStore()
  const helping = useHelper() && me === 'client'
  const messages = state.messages.filter((x) => x.firmId === firmId)
  const docs = state.docs.filter((x) => x.firmId === firmId && (me === 'client' || x.status !== 'draft')).sort((a, b) => b.date.localeCompare(a.date))
  const [params, setParams] = useSearchParams()
  const asked = params.get('doklad')
  const [text, setText] = useState('')
  const [docId, setDocId] = useState(asked)
  const [open, setOpen] = useState<string | null>(null)
  const list = useRef<HTMLDivElement>(null!)
  const input = useRef<HTMLInputElement>(null)
  const picked = state.docs.find((x) => x.id === docId && x.firmId === firmId)
  const attach = (id: string) => {
    setDocId(id)
    input.current?.focus()
  }
  useEffect(() => {
    if (!asked) return
    attach(asked)
    setParams({}, { replace: true })
  }, [asked])
  useEffect(() => {
    if (!helping) actions.readMessages(firmId, me)
    list.current.scrollTop = list.current.scrollHeight
  }, [firmId, me, messages.length])
  const send = (e: SubmitEvent) => {
    e.preventDefault()
    if (!text.trim() && !picked) return
    actions.sendMessage(firmId, me, text.trim(), picked?.id)
    setText('')
    setDocId(null)
  }
  return (
    <div className="flex h-[60dvh] min-h-80 flex-col">
      <div ref={list} className="flex flex-1 flex-col gap-3 overflow-y-auto p-4 sm:p-5">
        {!messages.length && <Empty title="Zatiaľ žiadne správy">Napíšte prvú správu.</Empty>}
        {messages.map((x) => {
          const doc = x.docId && state.docs.find((d) => d.id === x.docId)
          return (
            <div key={x.id} className={`max-w-[82%] ${x.from === me ? 'self-end' : 'self-start'}`}>
              <div className={`rounded-2xl p-2 ${x.from === me ? 'bg-brand text-onbrand' : 'bg-paper'}`}>
                {doc && <button type="button" data-message-doc={doc.id} onClick={() => setOpen(doc.id)} className="flex w-full min-w-0 items-center gap-3 rounded-xl border-[1.5px] border-current/35 px-3 py-2 text-left hover:border-current"><DocLine doc={doc} /></button>}
                {x.docId && !doc && <p className="px-2 py-0.5 italic opacity-80">Priložený doklad bol zmazaný.</p>}
                {x.text && <p className="whitespace-pre-wrap break-words px-2 py-0.5">{x.text}</p>}
              </div>
              <p className={`mt-1 text-[0.8125rem] text-muted ${x.from === me ? 'text-right' : ''}`}>{dayTime(x.at)}</p>
            </div>
          )
        })}
      </div>
      {helping ? <p className="border-t border-line p-5 text-muted">Za klienta sa písať nedá. <Link to={`/admin/spravy/${firmId}`} className="font-bold text-ink underline underline-offset-4">Napísať mu ako účtovníčka</Link></p> : <form onSubmit={send} className="border-t border-line p-3">
        {picked && <div className="mb-2 flex items-center gap-3 rounded-lg bg-brand-soft py-1.5 pl-3 pr-1.5" data-picked><DocLine doc={picked} /><button type="button" aria-label="Odobrať prílohu" onClick={() => setDocId(null)} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-surface"><X size={20} /></button></div>}
        <div className="flex gap-2">
          <Attach docs={docs} onPick={attach} />
          <input ref={input} className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="Napíšte správu" aria-label="Správa" />
          <button type="submit" aria-label="Odoslať správu" className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-brand text-onbrand hover:bg-brand-dark"><SendHorizontal size={19} /></button>
        </div>
      </form>}
      {open && <DocModal id={open} role={me} onClose={() => setOpen(null)} />}
    </div>
  )
}
