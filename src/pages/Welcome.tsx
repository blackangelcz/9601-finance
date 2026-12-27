import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Clock, Mail, MessageSquareText, Plus, ShieldCheck, Trash2, type LucideIcon } from 'lucide-react'
import type { Channel, Contact, FirmData, FirmType, Invite as InviteData } from '../types'
import { actions, toast, useStore } from '../lib/store'
import { maskCard } from '../lib/format'
import { Button, Panel } from '../components/ui'
import { DigitsField, Field, Form, Problem } from '../components/fields'
import { FirmForm, TypeChoice } from '../components/firm'
import { Consent } from '../components/Legal'
import Stream from '../components/Stream'

const DEMO = 'javor@example.com'
const newCode = () => String(Math.floor(100000 + Math.random() * 900000))
export const Title = ({ children }: { children: ReactNode }) => <h1 className="text-3xl font-bold leading-tight tracking-tight">{children}</h1>

interface CodeStepProps {
  email: string
  phone: string
  start?: Channel
  onDone: (channel: Channel, phone: string) => void
  onBack: () => void
}

export function CodeStep({ email, phone, start = 'email', onDone, onBack }: CodeStepProps) {
  const [channel, setChannel] = useState<Channel>(start)
  const [number, setNumber] = useState(phone)
  const [code, setCode] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [tries, setTries] = useState(0)
  const [error, setError] = useState('')
  const sms = channel === 'sms'
  const choices: [id: Channel, label: string, text: string, icon: LucideIcon][] = [['email', 'E-mail', email, Mail], ['sms', 'SMS', phone || 'Zadáte číslo', MessageSquareText]]
  const send = () => {
    setCode(newCode())
    setTyped('')
    setTries(0)
    setError('')
  }
  const check = () => {
    if (tries > 4) return setError('Tento kód už neplatí. Pošlite si nový.')
    if (typed === code) return onDone(channel, number.trim())
    setTries(tries + 1)
    setError(tries === 4 ? 'Kód bol päťkrát nesprávny. Pošlite si nový.' : 'Kód nesedí. Skúste ho prepísať ešte raz.')
  }
  if (!code) return (
    <Form onSubmit={send} className="grid gap-4">
      <div><Title>Kam vám pošleme kód?</Title><p className="mt-2 text-muted">Pri každom prihlásení zadáte šesťmiestny kód, aby sa k dokladom nedostal nikto iný.</p></div>
      <div className="grid gap-3 sm:grid-cols-2">{choices.map(([id, label, text, Icon]) => (
        <button key={id} type="button" aria-pressed={channel === id} onClick={() => setChannel(id)} className={`min-w-0 rounded-lg border-[1.5px] p-4 text-left ${channel === id ? 'border-brand bg-brand-soft shadow-[inset_0_0_0_1px_var(--color-brand)]' : 'border-edge hover:border-brand'}`}><Icon size={24} aria-hidden /><b className="mt-2 block text-lg">{label}</b><span className="block break-words text-sm text-muted">{text}</span></button>
      ))}</div>
      {sms && !phone && <Field label="Telefónne číslo"><input className="field" type="tel" required pattern="[+\d\s]{9,}" data-problem="Zadajte celé telefónne číslo." value={number} onChange={(e) => setNumber(e.target.value)} /></Field>}
      <div className="flex flex-wrap gap-2"><Button type="submit">Poslať kód</Button><Button variant="plain" onClick={onBack}>Späť</Button></div>
    </Form>
  )
  return (
    <Form onSubmit={check} className="grid gap-4">
      <div><Title>Zadajte kód</Title><p className="mt-2 break-words text-muted">{sms ? `Poslali sme ho v SMS na ${number}.` : `Poslali sme ho na ${email}.`}</p></div>
      <p role="status" className="flex items-start gap-3 rounded-lg bg-brand-soft p-4"><ShieldCheck size={22} className="mt-0.5 shrink-0" aria-hidden /><span>Ukážka: nič sa neodoslalo. V správe by bol kód <b className="whitespace-nowrap text-lg tabular-nums" data-code>{code}</b></span></p>
      <DigitsField label="Šesťmiestny kód" required length={6} problem="Kód má 6 číslic." autoComplete="one-time-code" autoFocus value={typed} onChange={(x) => { setTyped(x); setError('') }} />
      {error && <Problem>{error}</Problem>}
      <div className="flex flex-wrap gap-2"><Button type="submit">Potvrdiť</Button><Button variant="plain" onClick={() => { send(); toast('Ukážka: poslali by sme nový kód') }}>Poslať nový kód</Button></div>
      <Button variant="quiet" className="justify-self-start" onClick={() => setCode(null)}>Poslať inak</Button>
    </Form>
  )
}

type Account = Contact & { id: string; channel: Channel }

interface SignInProps {
  users: Account[]
  demo: string
  onUser: (id: string, channel: Channel, phone: string) => void
  onDemo?: (() => void) | null
}

export function SignIn({ users, demo, onUser, onDemo }: SignInProps) {
  const [email, setEmail] = useState(demo)
  const [user, setUser] = useState<Account | null>(null)
  const [error, setError] = useState('')
  const find = () => {
    const match = users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
    if (match) setUser(match)
    else setError(`Tento e-mail nepoznáme. V ukážke funguje ${demo}.`)
  }
  if (user) return <CodeStep email={user.email} phone={user.phone} start={user.channel} onBack={() => setUser(null)} onDone={(channel, phone) => onUser(user.id, channel, phone)} />
  return (
    <>
      <Title>Prihlásenie</Title>
      <Form onSubmit={find} className="mt-6 grid gap-4">
        <Field label="E-mail"><input className="field" type="email" required autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} /></Field>
        {error && <Problem>{error}</Problem>}
        <Button type="submit">Pokračovať</Button>
      </Form>
      {onDemo && <Button variant="plain" className="mt-3 w-full" onClick={onDemo}>Otvoriť ukážkový účet</Button>}
    </>
  )
}

function Register({ code, email, onBack, onDone }: { code: string; email: string; onBack: () => void; onDone: () => void }) {
  const [firms, setFirms] = useState<FirmData[]>([])
  const [person, setPerson] = useState<Contact | null>(null)
  const [type, setType] = useState<FirmType | null>(null)
  const [stage, setStage] = useState<'type' | 'form' | 'verify' | 'list'>('type')
  const [agreed, setAgreed] = useState(false)
  const [missing, setMissing] = useState(false)
  if (stage === 'type') return (
    <>
      <Title>{firms.length ? 'Ďalšia firma' : 'Kto ste?'}</Title>
      <div className="mt-6"><TypeChoice business={firms.length > 0} onPick={(x) => { setType(x); setStage('form') }} /></div>
      <Button variant="quiet" className="mt-4" onClick={() => (firms.length ? setStage('list') : onBack())}>Späť</Button>
    </>
  )
  if (stage === 'form' && type) return (
    <>
      <div className="mb-6"><Title>{firms.length ? 'Údaje firmy' : 'Vaše údaje'}</Title></div>
      <FirmForm type={type} person={!person} email={email} taken={firms} action="Pokračovať" onBack={() => setStage('type')} onSave={(firm, who) => { setFirms([...firms, firm]); if (!person) setPerson(who); setStage('list') }} />
    </>
  )
  if (stage === 'verify' && person) return <CodeStep email={person.email} phone={person.phone} onBack={() => setStage('list')} onDone={(channel, phone) => { actions.register({ ...person, phone, channel }, firms, code); toast('Účet je vytvorený'); onDone() }} />
  return (
    <>
      <Title>Máte aj ďalšiu firmu?</Title>
      <p className="mt-2 text-muted">Pod jedným prihlásením ich môže byť viac. Pridať ich môžete aj neskôr v časti Účet.</p>
      <ul className="mt-6 divide-y divide-line rounded-xl border border-line">{firms.map((x, i) => (
        <li key={i} className="flex items-center gap-3 p-4"><span className="min-w-0 flex-1"><b className="block break-words text-lg">{x.name}</b><span className="text-sm text-muted">{[x.ico && `IČO ${x.ico}`, x.card && `karta ${maskCard(x.card)}`].filter(Boolean).join(', ') || 'Súkromná osoba'}</span></span>{firms.length > 1 && <button type="button" aria-label={`Odobrať: ${x.name}`} onClick={() => setFirms(firms.filter((_, n) => n !== i))} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-brand-soft"><Trash2 size={20} /></button>}</li>
      ))}</ul>
      <Button variant="plain" icon={Plus} className="mt-3 w-full" onClick={() => setStage('type')}>Pridať ďalšiu firmu</Button>
      <div className="mt-6 rounded-xl bg-paper p-4"><Consent label="Súhlasím s podmienkami používania a so zmluvou o spracúvaní údajov" checked={agreed} onChange={setAgreed} missing={missing} ids={['podmienky', 'spracuvanie', 'sukromie']} /></div>
      <Button className="mt-3 w-full" onClick={() => (agreed ? setStage('verify') : setMissing(true))}>Pokračovať na overenie</Button>
    </>
  )
}

function Invite({ onAccept }: { onAccept: (invite: InviteData) => void }) {
  const { invites } = useStore()
  const [params] = useSearchParams()
  const [code, setCode] = useState(params.get('pozvanka') || '')
  const [error, setError] = useState('')
  const check = () => {
    const invite = invites.find((x) => x.code === code.trim().toUpperCase())
    if (!invite) return setError('Tento kód nepoznáme. V ukážke funguje kód UKAZKA.')
    if (invite.used && invite.code !== 'UKAZKA') return setError('Táto pozvánka už bola použitá.')
    onAccept(invite)
  }
  return (
    <>
      <Title>Nový účet len na pozvánku</Title>
      <p className="mt-2 text-muted">Kód ste dostali od svojej účtovníčky. Na vyskúšanie použite UKAZKA.</p>
      <Form onSubmit={check} className="mt-6 grid gap-4">
        <Field label="Kód pozvánky"><input className="field uppercase" value={code} onChange={(e) => { setCode(e.target.value); setError('') }} required aria-invalid={!!error} /></Field>
        {error && <Problem>{error}</Problem>}
        <Button type="submit">Registrovať sa</Button>
      </Form>
    </>
  )
}

export default function Welcome() {
  const { left, users } = useStore()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [tab, setTab] = useState(params.get('pozvanka') ? 'new' : 'in')
  const [invite, setInvite] = useState<InviteData | null>(null)
  const demoOpen = users.some((x) => x.id === 'u-javor' && !x.closed)
  const done = () => navigate('/klient', { replace: true })
  return (
    <main className="night relative min-h-dvh overflow-x-clip px-4 py-7">
      <Stream shape="page" fixed />
      <div className="relative mx-auto max-w-xl">
        <Link to="/" className="mb-8 inline-block text-[1.625rem] font-extrabold tracking-tight text-white">9601</Link>
        {left === 'closed' && !invite && <p role="status" className="mb-4 rounded-xl bg-coal-2 p-4 font-semibold text-white">Váš účet je zrušený. Účtovné doklady zostávajú v archíve podľa zákona.</p>}
        {left === 'idle' && !invite && <p role="status" className="mb-4 flex items-start gap-3 rounded-xl bg-coal-2 p-4 font-semibold text-white"><Clock size={22} className="mt-0.5 shrink-0" aria-hidden />Dlhšie ste nič nerobili, preto sme vás pre istotu odhlásili.</p>}
        <Panel className="p-5 sm:p-8">
          {invite ? <Register code={invite.code} email={invite.email} onBack={() => setInvite(null)} onDone={done} /> : (
            <>
              <div className="mb-7 grid grid-cols-2 gap-2">{[['in', 'Mám účet'], ['new', 'Nový účet']].map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`min-h-12 rounded-lg px-3 font-bold ${tab === id ? 'bg-brand text-onbrand' : 'bg-brand-soft hover:shadow-[inset_0_0_0_2px_var(--color-edge)]'}`}>{label}</button>)}</div>
              {tab === 'in' ? <SignIn users={users.filter((x) => !x.closed)} demo={DEMO} onUser={(...x) => { actions.signIn(...x); done() }} onDemo={demoOpen ? () => { actions.login('javor'); done() } : null} /> : <Invite onAccept={setInvite} />}
            </>
          )}
        </Panel>
        <p className="mt-5 text-center"><Link to="/pravne" className="inline-flex min-h-11 items-center rounded-full bg-coal/85 px-5 font-semibold text-white hover:underline">Prevádzkovateľ a právne dokumenty</Link></p>
      </div>
    </main>
  )
}
