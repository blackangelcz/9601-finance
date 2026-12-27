import { useRef, useState, type ReactNode } from 'react'
import { Download, FileText, Upload } from 'lucide-react'
import type { Order, OrderSum, Role } from '../types'
import { actions, toast } from '../lib/store'
import { money, plural } from '../lib/format'
import { readFile, saveAs } from '../lib/files'
import { EXPRESS, ORDER_STATUS } from '../lib/shop'
import Roll from './Roll'
import { Badge, Button, Empty } from './ui'

export function OrderStatus({ order }: { order: Order }) {
  const [tone, label] = ORDER_STATUS[order.status]
  return <Badge tone={tone}>{label}</Badge>
}

export function Receipt({ title, order, children }: { title: string; order: OrderSum; children?: ReactNode }) {
  const { lines, express, total } = order
  return (
    <div className="receipt rounded-t-lg bg-white text-night">
      <div className="p-5 sm:p-6">
        <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        {!lines.length && <p className="mt-3 text-night/75">Vyberte službu a cena sa spočíta tu.</p>}
        <ul className="mt-3 divide-y divide-dashed divide-black/20">
          {lines.map((x) => (
            <li key={x.id} className="py-3">
              <p className="flex justify-between gap-4 font-bold"><span className="min-w-0 break-words">{x.name}</span><span className="whitespace-nowrap tabular-nums">{money(x.total)}</span></p>
              {x.unit && <p className="text-[0.9375rem] text-night/75">{plural(x.count, ...x.unit)} po {money(x.price)}</p>}
              {x.extras.map(([label, price]) => <p key={label} className="flex justify-between gap-4 text-[0.9375rem] text-night/75"><span>{label}</span><span className="whitespace-nowrap tabular-nums">+{money(price)}</span></p>)}
            </li>
          ))}
          {express && lines.length > 0 && <li className="flex justify-between gap-4 py-3 font-bold"><span>Prednostné spracovanie</span><span className="whitespace-nowrap tabular-nums">{money(EXPRESS.price)}</span></li>}
        </ul>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 border-t-2 border-night pt-3"><b className="text-lg">Spolu</b><b className="text-[2rem] leading-tight tracking-tight tabular-nums"><Roll text={money(total)} /></b></div>
        {children}
      </div>
    </div>
  )
}

export function OrderFiles({ order, by }: { order: Order; by: Role }) {
  const input = useRef<HTMLInputElement>(null!)
  const [busy, setBusy] = useState(false)
  const take = async (list: FileList | null) => {
    const files = [...(list ?? [])]
    if (!files.length) return
    setBusy(true)
    try {
      actions.addFiles(order.id, await Promise.all(files.map(readFile)), by)
      toast(`Nahrané súbory: ${files.length}`)
    } catch {
      toast('Súbor sa nepodarilo načítať. Skúste iný.')
    }
    setBusy(false)
  }
  return (
    <>
      {order.files.length ? (
        <ul className="divide-y divide-line">{order.files.map((x) => (
          <li key={x.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
            <FileText size={22} className="shrink-0" aria-hidden />
            <span className="min-w-0 flex-1"><b className="block break-all">{x.name}</b><span className="text-sm text-muted">{x.by === 'admin' ? 'Od účtovníčky' : 'Od zákazníka'}</span></span>
            <button type="button" aria-label={`Stiahnuť: ${x.name}`} onClick={() => (x.url ? saveAs(x.url, x.name) : toast('Tento súbor je v ukážke uložený len ako názov.'))} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-brand-soft"><Download size={20} /></button>
          </li>
        ))}</ul>
      ) : <Empty title="Zatiaľ žiadne súbory" />}
      <div hidden={!!order.withdrawn} className="border-t border-line p-5 sm:px-6">
        <Button variant="plain" icon={Upload} disabled={busy} onClick={() => input.current.click()}>{busy ? 'Načítavam' : by === 'admin' ? 'Pridať hotový súbor' : 'Nahrať podklady'}</Button>
        <input ref={input} type="file" hidden multiple onChange={(e) => { take(e.target.files); e.target.value = '' }} />
      </div>
    </>
  )
}
