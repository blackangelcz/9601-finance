import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Copy, ExternalLink, Pencil, Play } from 'lucide-react'
import type { Order as OrderData, Row, State } from '../types'
import { actions, toast, useStore } from '../lib/store'
import { day, dayTime, money } from '../lib/format'
import { GROUPS, priceOf, SERVICES, type Service } from '../lib/shop'
import { AmountField, Form, parseAmount } from '../components/fields'
import { Button, Empty, Modal, PageHead, Panel, SheetTitle } from '../components/ui'
import { OrderFiles, OrderStatus, Receipt } from '../components/order'

const buyerOf = (state: State, order: OrderData) => state.buyers.find((x) => x.id === order.buyerId)!

function OrderRows({ orders }: { orders: OrderData[] }) {
  const state = useStore()
  return (
    <ul className="divide-y divide-line">{orders.map((x) => (
      <li key={x.id}><Link to={`/admin/objednavky/${x.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 hover:bg-paper sm:px-7">
        <span className="min-w-44 flex-1"><b className="block text-lg">{buyerOf(state, x).firm.name}</b><span className="text-muted">{x.lines.map((l) => l.name).join(', ')}</span></span>
        <span className="text-muted">Do {day(x.due)}</span><OrderStatus order={x} /><b className="w-28 text-right text-lg tabular-nums">{money(x.total)}</b>
      </Link></li>
    ))}</ul>
  )
}

export function NewOrders() {
  const orders = useStore().orders.filter((x) => x.status === 'new')
  if (!orders.length) return null
  return <><SheetTitle>Nové objednávky služieb</SheetTitle><Panel className="overflow-hidden"><OrderRows orders={orders} /></Panel></>
}

function PriceModal({ service, onClose }: { service: Service; onClose: () => void }) {
  const [price, setPrice] = useState<number | string>(priceOf(useStore(), service))
  const save = () => {
    const value = parseAmount(price)
    if (!value) return toast('Cena musí byť vyššia ako nula')
    actions.setPrice(service.id, value)
    toast('Nová cena platí pre ďalšie objednávky')
    onClose()
  }
  return <Modal title={service.name} onClose={onClose}><Form className="grid gap-5" onSubmit={save}><AmountField label={service.unit ? `Cena v EUR za ${service.unit[0]}` : 'Cena v EUR'} value={price} onChange={setPrice} /><Button type="submit">Uložiť cenu</Button></Form></Modal>
}

export function Orders() {
  const state = useStore()
  const [editing, setEditing] = useState<Service | null>(null)
  const link = `${window.location.origin}/sluzby`
  const closed = (x: OrderData) => x.status === 'done' || !!x.withdrawn?.refunded
  const open = state.orders.filter((x) => !closed(x))
  const done = state.orders.filter(closed)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast('Odkaz je skopírovaný')
    } catch {
      toast('Odkaz označte a skopírujte ručne')
    }
  }
  return (
    <>
      <PageHead title="Objednávky služieb" text="Jednorazoví klienti, ktorí si službu vybrali a zaplatili sami" />
      <Panel className="flex flex-wrap items-center gap-3 p-5 sm:px-7">
        <div className="min-w-52 flex-1"><h2 className="text-lg font-bold">Odkaz pre jednorazových klientov</h2><p className="select-all break-all text-muted">{link}</p></div>
        <Button variant="plain" icon={Copy} onClick={copy}>Kopírovať</Button>
        <Button variant="plain" icon={ExternalLink} onClick={() => window.open('/sluzby', '_blank', 'noopener')}>Otvoriť</Button>
      </Panel>
      <SheetTitle>Otvorené</SheetTitle>
      <Panel className="overflow-hidden">{open.length ? <OrderRows orders={open} /> : <Empty title="Žiadna objednávka nečaká" />}</Panel>
      {done.length > 0 && <><SheetTitle>Vybavené</SheetTitle><Panel className="overflow-hidden"><OrderRows orders={done} /></Panel></>}
      <SheetTitle>Cenník</SheetTitle>
      <Panel><ul className="divide-y divide-line">{SERVICES.map((x) => (
        <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 sm:px-7"><span className="min-w-44 flex-1"><b className="block">{x.name}</b><span className="text-sm text-muted">{GROUPS[x.group]}</span></span><b className="tabular-nums">{money(priceOf(state, x))}{x.unit && <span className="font-medium text-muted"> / {x.unit[0]}</span>}</b><button type="button" aria-label={`Zmeniť cenu: ${x.name}`} onClick={() => setEditing(x)} className="grid size-11 place-items-center rounded-lg hover:bg-brand-soft"><Pencil size={19} /></button></li>
      ))}</ul></Panel>
      {editing && <PriceModal service={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

export function Order() {
  const { id = '' } = useParams()
  const state = useStore()
  const navigate = useNavigate()
  const order = state.orders.find((x) => x.id === id)
  if (!order) return <Navigate to="/admin/objednavky" replace />
  const { firm, ...buyer } = buyerOf(state, order)
  const all: Row[] = [['Kontakt', buyer.name], ['E-mail', buyer.email], ['Telefón', buyer.phone], ['IČO', firm.ico], ['DIČ', firm.dic], ['Adresa', firm.address], ['Dátum narodenia', firm.birth && day(firm.birth)], ['Objednané', dayTime(order.at)], ['Hotové do', order.withdrawn ? null : day(order.due)], ['Podmienky', order.consent && `Potvrdené, verzia ${order.consent.version}`], ['Začať pred uplynutím 14 dní', firm.type === 'private' ? (order.early ? 'Áno, zákazník požiadal' : 'Nie, počkať 14 dní') : null]]
  const rows = all.filter((x) => x[1])
  return (
    <>
      <PageHead title={firm.name} text={`Objednávka ${order.number}, zaplatená (ukážka)`} back={<Link to="/admin/objednavky" className="mb-2 inline-flex min-h-11 items-center gap-2 font-semibold text-fog hover:text-white"><ArrowLeft size={19} />Objednávky</Link>}>
        {order.status === 'new' && <Button icon={Play} onClick={() => { actions.setOrder(id, 'working'); toast('Zákazník vidí, že na nej pracujete') }}>Začať pracovať</Button>}
        {order.status === 'working' && <Button icon={Check} onClick={() => { actions.setOrder(id, 'done'); toast('Objednávka je hotová'); navigate('/admin/objednavky') }}>Označiť ako hotovú</Button>}
        {order.withdrawn && !order.withdrawn.refunded && <Button icon={Check} onClick={() => { actions.refund(id); toast('Ukážka: zapísané, že peniaze sú vrátené') }}>Peniaze sú vrátené</Button>}
      </PageHead>
      <div className="grid items-start gap-5 wide:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0">
          <Panel className="p-5 sm:p-7"><OrderStatus order={order} />{order.withdrawn && <p className="mt-4 rounded-lg bg-brand-soft p-4">Zákazník odstúpil od zmluvy {dayTime(order.withdrawn.at)}. {order.withdrawn.refunded ? `Peniaze vrátené ${day(order.withdrawn.refunded)}.` : `Peniaze vráťte do 14 dní. ${order.withdrawn.started && order.early ? 'Môžete odpočítať časť za urobenú prácu.' : 'Vracia sa celá suma.'}`}</p>}<dl className="mt-5 grid gap-4 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-[0.9375rem] text-muted">{k}</dt><dd className="break-words font-bold">{v}</dd></div>)}</dl>{order.note && <p className="mt-5 whitespace-pre-wrap break-words rounded-lg bg-brand-soft p-4">{order.note}</p>}</Panel>
          <SheetTitle>Súbory</SheetTitle>
          <Panel><OrderFiles order={order} by="admin" /></Panel>
        </div>
        <Receipt title="Čo je objednané" order={order} />
      </div>
    </>
  )
}
