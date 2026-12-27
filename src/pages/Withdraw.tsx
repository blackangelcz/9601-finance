import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check } from 'lucide-react'
import { actions, now, useStore } from '../lib/store'
import { day, dayTime, money } from '../lib/format'
import { withdrawBlock } from '../lib/shop'
import { Field, Form, Problem } from '../components/fields'
import { Button, PageHead, Panel } from '../components/ui'

export default function Withdraw() {
  const state = useStore()
  const [params] = useSearchParams()
  const signed = state.buyers.find((x) => x.id === state.buyer)
  const [number, setNumber] = useState(params.get('objednavka') || '')
  const [email, setEmail] = useState(signed?.email || '')
  const [error, setError] = useState('')
  const [id, setId] = useState<string | null>(null)
  const order = state.orders.find((x) => x.id === id)
  const find = () => {
    const match = state.orders.find((x) => x.number === number.trim() && state.buyers.find((b) => b.id === x.buyerId)!.email.toLowerCase() === email.trim().toLowerCase())
    if (!match) return setError('Objednávku s týmto číslom a e-mailom sme nenašli.')
    const block = withdrawBlock(match, state.buyers.find((b) => b.id === match.buyerId)!, now(state))
    if (block) return setError(block)
    setId(match.id)
  }
  return (
    <>
      <PageHead center title="Odstúpiť od zmluvy" text="Do 14 dní od objednania, bez uvedenia dôvodu a bez prihlásenia" />
      <Panel className="mx-auto w-full max-w-2xl p-5 sm:p-8">
        {!order && (
          <Form onSubmit={find} className="grid gap-4">
            <Field label="Číslo objednávky"><input className="field" required value={number} onChange={(e) => { setNumber(e.target.value); setError('') }} placeholder={`Napríklad ${now(state).getFullYear()}-001`} /></Field>
            <Field label="E-mail z objednávky"><input className="field" type="email" required autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} /></Field>
            {error && <Problem>{error}</Problem>}
            <Button type="submit" className="justify-self-start">Pokračovať</Button>
            <p className="text-muted">Týka sa to ľudí, ktorí si službu objednali súkromne, nie na firmu.</p>
          </Form>
        )}
        {order && !order.withdrawn && (
          <>
            <h2 className="text-[1.75rem] font-bold leading-tight tracking-tight">Objednávka {order.number}</h2>
            <p className="mt-3 text-lg">{order.lines.map((x) => x.name).join(', ')}</p>
            <p className="text-muted">Objednaná {day(order.at)}, zaplatené {money(order.total)}</p>
            <p className="mt-5 rounded-lg bg-brand-soft p-4">{order.status === 'new' ? 'Na službe sme ešte nezačali pracovať. Vrátime vám celú sumu do 14 dní.' : order.early ? 'Na službe už pracujeme, lebo ste o to požiadali. Zo sumy odpočítame časť za urobenú prácu a zvyšok vrátime do 14 dní.' : 'Vrátime vám celú sumu do 14 dní.'}</p>
            <div className="mt-6 flex flex-wrap gap-2"><Button onClick={() => actions.withdraw(order.id)}>Potvrdiť odstúpenie od zmluvy</Button><Button variant="plain" onClick={() => setId(null)}>Späť</Button></div>
          </>
        )}
        {order?.withdrawn && (
          <div role="status">
            <span className="grid size-16 place-items-center rounded-full bg-ok-soft text-ok"><Check size={34} strokeWidth={2.6} aria-hidden /></span>
            <h2 className="mt-4 text-[1.75rem] font-bold leading-tight tracking-tight">Odstúpili ste od zmluvy</h2>
            <p className="mt-2 text-lg">Objednávka {order.number}, {dayTime(order.withdrawn.at)}</p>
            <p className="mt-1 text-muted">Potvrdenie by vám teraz prišlo e-mailom. V ukážke sa nič neposiela.</p>
          </div>
        )}
      </Panel>
    </>
  )
}
