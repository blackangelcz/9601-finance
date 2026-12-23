import { useEffect, useRef, useState } from 'react'
import { SendHorizontal } from 'lucide-react'
import { actions, useStore } from '../lib/store'
import { dayTime } from '../lib/format'
import { Empty } from './ui'

export default function Chat({ firmId, me }) {
  const messages = useStore().messages.filter((x) => x.firmId === firmId)
  const [text, setText] = useState('')
  const list = useRef(null)
  useEffect(() => {
    actions.readMessages(firmId, me)
    list.current.scrollTop = list.current.scrollHeight
  }, [firmId, me, messages.length])
  const send = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    actions.sendMessage(firmId, me, text.trim())
    setText('')
  }
  return (
    <div className="flex h-[60dvh] min-h-80 flex-col">
      <div ref={list} className="flex flex-1 flex-col gap-3 overflow-y-auto p-4 sm:p-5">
        {!messages.length && <Empty title="Zatiaľ žiadne správy">Napíšte prvú správu.</Empty>}
        {messages.map((x) => (
          <div key={x.id} className={`max-w-[82%] ${x.from === me ? 'self-end' : 'self-start'}`}>
            <p className={`whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 ${x.from === me ? 'bg-brand text-onbrand' : 'bg-paper'}`}>{x.text}</p>
            <p className={`mt-1 text-[0.8125rem] text-muted ${x.from === me ? 'text-right' : ''}`}>{dayTime(x.at)}</p>
          </div>
        ))}
      </div>
      <form onSubmit={send} className="flex gap-2 border-t border-line p-3">
        <input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="Napíšte správu" aria-label="Správa" />
        <button type="submit" aria-label="Odoslať správu" className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-brand text-onbrand hover:bg-brand-dark"><SendHorizontal size={19} /></button>
      </form>
    </div>
  )
}
