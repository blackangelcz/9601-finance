import { useState } from 'react'
import type { Role } from '../types'
import { useStore } from '../lib/store'
import { dayTime } from '../lib/format'
import { Button, Empty, Panel, SheetTitle } from './ui'

const WHO: Record<Role, string> = { admin: 'Účtovníčka', client: 'Klient' }

export default function AccessLog({ firmIds, title = 'Kto si pozeral vaše údaje' }: { firmIds: string[]; title?: string }) {
  const { access, firms } = useStore()
  const [all, setAll] = useState(false)
  const rows = access.filter((x) => firmIds.includes(x.firmId))
  return (
    <>
      <SheetTitle>{title}</SheetTitle>
      <Panel className="overflow-hidden">
        {rows.length ? <ul className="divide-y divide-line">{rows.slice(0, all ? undefined : 4).map((x) => (
          <li key={x.id} className="flex flex-wrap items-baseline justify-between gap-x-5 px-5 py-3.5 sm:px-6"><span className="min-w-44 flex-1"><b className="block break-words">{x.text}</b><span className="text-muted">{WHO[x.who]}{firmIds.length > 1 ? `, ${firms.find((f) => f.id === x.firmId)?.name}` : ''}</span></span><span className="text-muted">{dayTime(x.at)}</span></li>
        ))}</ul> : <Empty title="Zatiaľ nikto" />}
        {!all && rows.length > 4 && <div className="border-t border-line px-5 py-2 sm:px-6"><Button variant="quiet" className="px-0!" onClick={() => setAll(true)}>Zobraziť všetko ({rows.length})</Button></div>}
      </Panel>
    </>
  )
}
