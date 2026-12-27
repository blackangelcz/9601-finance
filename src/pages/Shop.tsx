import { useState, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CreditCard, LogOut, Minus, Plus, ReceiptText, Smartphone, Trash2, type LucideIcon } from 'lucide-react'
import type { Buyer, CartItem, Contact, FirmData, FirmType, LeaveReason, Unit } from '../types'
import { actions, now, toast, useStore } from '../lib/store'
import { day, dayTime, entries, money, plural } from '../lib/format'
import { cartOf, EXPRESS, GROUPS, needsOf, priceOf, SERVICES, withdrawBlock, type Service as ServiceData } from '../lib/shop'
import { usePageFade } from '../lib/motion'
import { Checkbox, Field } from '../components/fields'
import { FirmForm, TypeChoice } from '../components/firm'
import { OrderFiles, OrderStatus, Receipt } from '../components/order'
import { Button, Empty, Modal, PageHead, Panel, SheetTitle, type Variant } from '../components/ui'
import Idle from '../components/Idle'
import ViewMenu from '../components/ViewMenu'
import { CodeStep, SignIn, Title } from './Welcome'
import Withdraw from './Withdraw'
import { Consent } from '../components/Legal'

const WALLETS: [label: string, icon: LucideIcon, variant: Variant][] = [['Apple Pay', Smartphone, 'dark'], ['Platobná karta', CreditCard, 'plain']]
const DEMO = 'zuzana@example.com'
const workDays = (n: number) => plural(n, 'dňa', 'dní', 'dní')

function Counter({ service, unit, item }: { service: ServiceData; unit: Unit; item: CartItem }) {
  const put = (count: number) => actions.setItem(service.id, { ...item, count: Math.min(999, count) })
  const button = 'grid size-12 place-items-center rounded-lg border-[1.5px] border-edge hover:border-ink disabled:opacity-40'
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" aria-label="Menej" disabled={item.count < 2} onClick={() => put(item.count - 1)} className={button}><Minus size={20} /></button>
      <input aria-label={`Počet: ${service.name}`} inputMode="numeric" autoComplete="off" value={item.count || ''} onChange={(e) => put(Number(e.target.value.replace(/\D/g, '')))} onBlur={() => item.count || put(1)} className="field w-20! text-center font-bold tabular-nums" />
      <button type="button" aria-label="Viac" onClick={() => put(item.count + 1)} className={button}><Plus size={20} /></button>
      <span className="ml-1 font-semibold">{plural(item.count, ...unit).replace(/^\d+ /, '')}</span>
    </div>
  )
}

function Service({ service }: { service: ServiceData }) {
  const state = useStore()
  const item = state.cart.items[service.id]
  const { id, name, text, unit, extras = [], days } = service
  const toggle = (extra: string) => (on: boolean) => item && actions.setItem(id, { ...item, extras: on ? [...item.extras, extra] : item.extras.filter((x) => x !== extra) })
  return (
    <li data-service={id} className="px-5 py-5 sm:px-7">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="min-w-52 flex-1"><h3 className="text-xl font-bold leading-tight tracking-tight">{name}</h3><p className="mt-1 text-muted">{text} Hotové do {workDays(days)}.</p></div>
        <p className="text-2xl font-bold tabular-nums sm:text-right">{money(priceOf(state, service))}{unit && <span className="block text-sm font-semibold text-muted">za {unit[0] === 'hodina' ? 'hodinu' : unit[0] === 'zamestnanec' ? 'zamestnanca' : unit[0]}</span>}</p>
        {item
          ? <Button variant="plain" icon={Trash2} className="w-34" aria-label={`Odobrať: ${name}`} onClick={() => actions.setItem(id, null)}>Odobrať</Button>
          : <Button variant="dark" icon={Plus} className="w-34" aria-label={`Pridať: ${name}`} onClick={() => actions.setItem(id, { count: service.start || 1, extras: [] })}>Pridať</Button>}
      </div>
      {item && (unit || extras.length > 0) && (
        <div className="unfold"><div className="overflow-hidden"><div className="mt-4 grid gap-1 rounded-lg bg-paper p-4">
          {unit && <Counter service={service} unit={unit} item={item} />}
          {extras.map(([key, label, price]) => <Checkbox key={key} label={<span>{label} <span className="whitespace-nowrap text-muted">+{money(price)}</span></span>} checked={item.extras.includes(key)} onChange={toggle(key)} />)}
        </div></div></div>
      )}
    </li>
  )
}

function Catalog() {
  const cart = cartOf(useStore())
  const navigate = useNavigate()
  const next = () => navigate('/sluzby/pokladna')
  return (
    <>
      <PageHead title="Vyberte si službu" text="Cenu vidíte hneď. Bez zmluvy a bez mesačných platieb." />
      <div className="grid items-start gap-5 pb-20 wide:grid-cols-[1.75fr_1fr] wide:pb-0">
        <div className="min-w-0">
          {entries(GROUPS).map(([key, label], i) => (
            <section key={key} className={i ? 'mt-8' : ''}>
              <h2 className="mb-3 text-2xl font-bold tracking-tight">{label}</h2>
              <Panel><ul className="divide-y divide-line">{SERVICES.filter((x) => x.group === key).map((x) => <Service key={x.id} service={x} />)}</ul></Panel>
            </section>
          ))}
          <p className="mt-4 text-sm text-muted">Ukážkový cenník. Služby aj ceny sú vymyslené.</p>
        </div>
        <div className="hidden wide:sticky wide:top-5 wide:block wide:pt-11"><Receipt title="Vaša objednávka" order={cart}>{cart.lines.length > 0 && <Button big icon={ArrowRight} className="mt-5 w-full" onClick={next}>Pokračovať</Button>}</Receipt></div>
      </div>
      {cart.lines.length > 0 && (
        <div className="rise fixed inset-x-0 bottom-0 z-20 flex! items-center justify-between gap-3 bg-coal px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] text-white wide:hidden!">
          <p className="min-w-0"><span className="block text-sm text-fog">{plural(cart.lines.length, 'služba', 'služby', 'služieb')}</span><b className="whitespace-nowrap text-xl tabular-nums">{money(cart.total)}</b></p>
          <Button icon={ArrowRight} onClick={next}>Pokračovať</Button>
        </div>
      )}
    </>
  )
}

function Join({ onDone }: { onDone?: () => void }) {
  const { buyers } = useStore()
  const [known, setKnown] = useState(false)
  const [type, setType] = useState<FirmType | null>(null)
  const [data, setData] = useState<{ firm: FirmData; person: Contact } | null>(null)
  if (data) return <CodeStep email={data.person.email} phone={data.person.phone} onBack={() => setData(null)} onDone={(channel, phone) => { actions.addBuyer({ ...data.person, phone, channel }, data.firm); onDone?.() }} />
  if (type) return <><div className="mb-6"><Title>Vaše údaje</Title></div><FirmForm once person type={type} action="Pokračovať" onBack={() => setType(null)} onSave={(firm, person) => setData({ firm, person })} /></>
  return (
    <>
      <div className="mb-7 grid grid-cols-2 gap-2">{([[false, 'Som tu prvýkrát'], [true, 'Už mám účet']] as const).map(([id, label]) => <button key={label} type="button" aria-pressed={known === id} onClick={() => setKnown(id)} className={`min-h-12 rounded-lg px-3 font-bold ${known === id ? 'bg-brand text-onbrand' : 'bg-brand-soft hover:shadow-[inset_0_0_0_2px_var(--color-edge)]'}`}>{label}</button>)}</div>
      {known ? <SignIn users={buyers} demo={DEMO} onUser={(id, channel, phone) => { actions.buyerIn(id, { channel, phone }); onDone?.() }} /> : <><Title>Pre koho to bude?</Title><div className="mt-6"><TypeChoice onPick={setType} /></div></>}
    </>
  )
}

function Confirmation({ buyer, cart }: { buyer: Buyer; cart: ReturnType<typeof cartOf> }) {
  const navigate = useNavigate()
  const [paying, setPaying] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [missing, setMissing] = useState(false)
  const consumer = buyer.firm.type === 'private'
  const [early, setEarly] = useState(!consumer)
  const pay = () => {
    const id = actions.placeOrder(early)
    toast('Ukážka: platba by prebehla teraz')
    navigate(`/sluzby/objednavky/${id}`, { replace: true })
  }
  return (
    <>
      <Title>Skontrolujte objednávku</Title>
      <div className="mt-5 rounded-lg bg-brand-soft p-4"><b className="block break-words text-lg">{buyer.firm.name}</b><span className="break-words text-muted">{[buyer.firm.ico && `IČO ${buyer.firm.ico}`, buyer.firm.address, buyer.email].filter(Boolean).join(', ')}</span></div>
      <div className="mt-5"><Checkbox label={<span>Prednostne do {workDays(EXPRESS.days)} <span className="whitespace-nowrap text-muted">+{money(EXPRESS.price)}</span></span>} checked={cart.express} onChange={(express) => actions.setCart({ express })} /></div>
      <div className="mt-4"><Field label="Poznámka pre účtovníčku"><textarea className="field" rows={3} value={cart.note} onChange={(e) => actions.setCart({ note: e.target.value })} /></Field></div>
      <h2 className="mt-6 text-lg font-bold">Čo budeme potrebovať</h2>
      <ul className="mt-2 grid gap-1.5">{needsOf(cart.lines).map((x) => <li key={x} className="flex gap-2.5"><Check size={20} className="mt-0.5 shrink-0 text-ok" aria-hidden />{x}</li>)}</ul>
      <p className="mt-2 text-muted">Podklady nahráte po zaplatení.</p>
      <div className="mt-6 grid gap-3 rounded-xl bg-paper p-4">
        <Consent label="Súhlasím s obchodnými podmienkami" checked={agreed} onChange={setAgreed} missing={missing} ids={['obchodne', 'sukromie']} />
        {consumer && <div className="border-t border-line pt-3"><Checkbox label="Začnite pracovať hneď, nechcem čakať 14 dní" checked={early} onChange={setEarly} /><p className="text-sm text-muted">Od zmluvy môžete odstúpiť do 14 dní. Ak začneme hneď, pri odstúpení zaplatíte časť za urobenú prácu a po úplnom dodaní služby už odstúpiť nemožno. Inak začneme až po 14 dňoch.</p></div>}
      </div>
      <Button big className="mt-6 w-full" onClick={() => (agreed ? setPaying(true) : setMissing(true))}>Objednať a zaplatiť {money(cart.total)}</Button>
      {paying && (
        <Modal title="Zaplatiť objednávku" onClose={() => setPaying(false)}>
          <p className="text-5xl font-bold tracking-tight">{money(cart.total)}</p>
          <p className="mb-5 mt-2 text-muted">Toto je ukážka. Nič sa nezaplatí a žiadne údaje karty nepotrebujeme.</p>
          <div className="grid gap-2">{WALLETS.map(([label, icon, variant]) => <Button key={label} big variant={variant} icon={icon} onClick={pay}>{label}</Button>)}</div>
        </Modal>
      )}
    </>
  )
}

const Back = ({ to, children }: { to: string; children: ReactNode }) => <Link to={to} className="mb-2 inline-flex min-h-11 items-center gap-2 font-semibold text-fog hover:text-white"><ArrowLeft size={19} />{children}</Link>

function Checkout() {
  const state = useStore()
  const cart = cartOf(state)
  const buyer = state.buyers.find((x) => x.id === state.buyer)
  return (
    <>
      <PageHead title="Objednávka" back={<Back to="/sluzby">Služby</Back>} />
      {cart.lines.length ? (
        <div className="grid items-start gap-5 wide:grid-cols-[1.6fr_1fr]">
          <Panel className="min-w-0 p-5 sm:p-8">{buyer ? <Confirmation buyer={buyer} cart={cart} /> : <Join />}</Panel>
          <div className="order-first wide:order-none"><Receipt title="Vaša objednávka" order={cart}><p className="mt-3 text-muted">Hotové do {workDays(cart.days)} od dodania podkladov.</p></Receipt></div>
        </div>
      ) : <Panel><Empty title="Zatiaľ ste si nič nevybrali">Vráťte sa na zoznam služieb.</Empty></Panel>}
    </>
  )
}

const STAGES = [['new', 'Prijatá'], ['working', 'Pracujeme na nej'], ['done', 'Hotová']]

function OrderPage({ buyer }: { buyer: Buyer }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const state = useStore()
  const order = state.orders.find((x) => x.id === id && x.buyerId === buyer.id)
  if (!order) return <Navigate to="/sluzby/objednavky" replace />
  const at = STAGES.findIndex(([x]) => x === order.status)
  const needs = needsOf(order.lines)
  const can = !withdrawBlock(order, buyer, now(state))
  return (
    <>
      <PageHead title={`Objednávka ${order.number}`} text={`Zaplatená ${dayTime(order.at)} (ukážka)`} back={<Back to="/sluzby/objednavky">Moje objednávky</Back>} />
      <div className="grid items-start gap-5 wide:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0">
          {order.withdrawn ? <Panel className="p-5 sm:p-7"><h2 className="text-[1.75rem] font-bold leading-tight tracking-tight">Odstúpili ste od zmluvy</h2><p className="mt-1 text-muted">{dayTime(order.withdrawn.at)}. {order.withdrawn.refunded ? 'Peniaze sme už vrátili (ukážka).' : 'Peniaze vrátime do 14 dní.'}</p></Panel> : <Panel className="p-5 sm:p-7">
            <ol className="grid grid-cols-3 gap-2">{STAGES.map(([key, label], i) => <li key={key} aria-current={i === at ? 'step' : undefined} className={`text-[min(1rem,3.6vw)] ${i <= at ? 'font-bold' : 'text-muted'}`}><span className={`mb-2 block h-1.5 transition-colors duration-500 ${i <= at ? 'bg-brand' : 'bg-line'}`} aria-hidden />{label}</li>)}</ol>
            <h2 className="mt-7 text-[1.75rem] font-bold leading-tight tracking-tight">{order.status === 'done' ? 'Máte to hotové' : order.files.some((x) => x.by === 'client') ? 'Podklady máme' : 'Teraz nahrajte podklady'}</h2>
            <p className="mt-1 text-muted">{order.status === 'done' ? 'Hotové súbory nájdete nižšie.' : `Hotové by to malo byť do ${day(order.due)}.`}</p>
            {order.status !== 'done' && <ul className="mt-4 grid gap-1.5">{needs.map((x) => <li key={x} className="flex gap-2.5"><Check size={20} className="mt-0.5 shrink-0 text-ok" aria-hidden />{x}</li>)}</ul>}
          </Panel>}
          <SheetTitle>Súbory</SheetTitle>
          <Panel><OrderFiles order={order} by="client" /></Panel>
          {can && <Button variant="plain" className="mt-4" onClick={() => navigate(`/sluzby/odstupenie?objednavka=${order.number}`)}>Odstúpiť od zmluvy</Button>}
        </div>
        <Receipt title="Potvrdenie" order={order} />
      </div>
    </>
  )
}

function MyOrders({ buyer }: { buyer: Buyer }) {
  const orders = useStore().orders.filter((x) => x.buyerId === buyer.id)
  return (
    <>
      <PageHead title="Moje objednávky" text={buyer.firm.name}><Button variant="plain" icon={LogOut} onClick={actions.buyerOut}>Odhlásiť sa</Button></PageHead>
      <Panel className="overflow-hidden">{orders.length ? <ul className="divide-y divide-line">{orders.map((x) => <li key={x.id}><Link to={`/sluzby/objednavky/${x.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 hover:bg-paper sm:px-7"><span className="min-w-44 flex-1"><b className="block text-lg">{x.lines.map((l) => l.name).join(', ')}</b><span className="text-muted">{x.number}, {day(x.at)}</span></span><OrderStatus order={x} /><b className="text-lg tabular-nums">{money(x.total)}</b></Link></li>)}</ul> : <Empty title="Zatiaľ ste si nič neobjednali" />}</Panel>
    </>
  )
}

const Enter = () => <><PageHead center title="Moje objednávky" /><Panel className="mx-auto w-full max-w-xl p-5 sm:p-8"><Join /></Panel></>

export default function Shop() {
  const state = useStore()
  const page = usePageFade()
  const navigate = useNavigate()
  const buyer = state.buyers.find((x) => x.id === state.buyer)
  const leave = (reason?: LeaveReason) => {
    actions.buyerOut()
    navigate('/sluzby')
    toast(reason === 'idle' ? 'Dlhšie ste nič nerobili, preto sme vás odhlásili' : 'Ste odhlásení')
  }
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="glow text-white">
        <div className="relative z-10 mx-auto flex h-19 max-w-[76rem] items-center gap-2 px-4 xwide:px-0">
          <Link to="/sluzby" aria-label="9601, zoznam služieb" className="mr-auto text-[26px] font-extrabold tracking-tight">9601</Link>
          <Link to="/sluzby/objednavky" aria-label="Moje objednávky" className="flex h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg px-2 font-semibold hover:bg-coal-2"><ReceiptText size={21} aria-hidden /><span className="hidden wide:inline">Moje objednávky</span></Link>
          <ViewMenu />
        </div>
      </header>
      <main ref={page} className="sheet pb-14">
        <Routes>
          <Route index element={<Catalog />} />
          <Route path="pokladna" element={<Checkout />} />
          <Route path="objednavky" element={buyer ? <MyOrders buyer={buyer} /> : <Enter />} />
          <Route path="objednavky/:id" element={buyer ? <OrderPage key={buyer.id} buyer={buyer} /> : <Enter />} />
          <Route path="odstupenie" element={<Withdraw />} />
          <Route path="*" element={<Navigate to="/sluzby" replace />} />
        </Routes>
      </main>
      <footer className="mt-auto bg-paper pb-20 wide:pb-0"><div className="mx-auto flex max-w-[76rem] flex-wrap justify-between gap-2 border-t border-line px-4 py-5 text-sm text-muted xwide:px-0"><span>Ukážka s vymyslenými údajmi</span><Link to="/pravne" className="hover:text-ink">Právne dokumenty</Link><Link to="/sluzby/odstupenie" className="hover:text-ink">Odstúpiť od zmluvy</Link><a href="https://www.angelodev.eu/" className="hover:text-ink">By: Ondřej Michl</a></div></footer>
      {buyer && <Idle minutes={state.settings.idleMinutes} onOut={leave} />}
    </div>
  )
}
