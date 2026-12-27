import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Check } from 'lucide-react'
import Stream from '../components/Stream'
import ViewMenu from '../components/ViewMenu'
import { setHelper } from '../lib/helper'

const SEEN = '9601-intro'
const pill = 'inline-flex min-h-14 items-center justify-center gap-3 rounded-full px-8 text-lg font-bold transition-colors'
const LIME = 'bg-signal text-onsignal hover:bg-signal-hover'
const GLASS = 'border border-white/20 bg-white/8 text-white hover:bg-white/16'

function Intro({ onDone }: { onDone: () => void }) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const share = Math.min(1, (now - start) / 900)
      setCount(Math.round((1 - (1 - share) ** 2) * 100))
      if (share < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    const timer = setTimeout(onDone, 1450)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [])
  return (
    <div className="intro" aria-hidden>
      <div className="intro-ring">
        <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" className="stroke-white/12" /><circle cx="60" cy="60" r="54" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - count} className="stroke-signal" strokeLinecap="round" transform="rotate(-90 60 60)" /></svg>
        <b className="tabular-nums">{count}</b>
      </div>
    </div>
  )
}

function Reveal({ className = '', children }: { className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null!)
  useEffect(() => {
    const watcher = new IntersectionObserver(([x]) => {
      if (!x.isIntersecting) return
      box.current?.setAttribute('data-in', '')
      watcher.disconnect()
    }, { rootMargin: '0px 0px -12% 0px' })
    watcher.observe(box.current)
    return () => watcher.disconnect()
  }, [])
  return <div ref={box} className={`reveal ${className}`}>{children}</div>
}

const NODES: [x: number, y: number, width: number, title: string, text: string, hot?: boolean][] = [
  [140, 62, 200, 'Nový bloček', 'Železiarstvo, 37,85 €'],
  [16, 190, 212, 'Údaje sú vyplnené', 'suma, dátum a druh'],
  [252, 190, 212, 'Čaká na kontrolu', 'účtovníčka, číslo 3', true],
  [124, 318, 232, 'Pripravené pre Omegu', 'súbor na import'],
]
const WIRES = ['M240 126 C240 160 122 156 122 190', 'M240 126 C240 160 358 156 358 190', 'M122 254 C122 288 240 284 240 318', 'M358 254 C358 288 240 284 240 318']

function Flow() {
  const card = useRef<HTMLDivElement>(null!)
  const lean = (e: PointerEvent) => {
    const area = e.currentTarget.getBoundingClientRect()
    card.current.style.transform = `rotateY(${((e.clientX - area.left) / area.width - 0.5) * 10 - 4}deg) rotateX(${(0.5 - (e.clientY - area.top) / area.height) * 8 + 2}deg)`
  }
  return (
    <div className="tilt" aria-hidden onPointerMove={lean} onPointerLeave={() => { card.current.style.transform = '' }}>
      <div ref={card} className="glass tilt-card p-3 sm:p-5">
        <svg viewBox="0 0 480 410" className="block w-full">
          <text x="16" y="28" className="fill-white text-[17px] font-semibold">Cesta jedného dokladu</text>
          <circle cx="414" cy="22" r="5" className="pulse fill-signal" /><text x="464" y="28" textAnchor="end" className="fill-fog text-[15px]">beží</text>
          {WIRES.map((d, i) => <g key={d} fill="none" strokeWidth="2"><path d={d} className="stroke-white/18" /><path d={d} pathLength="100" className="packet stroke-signal" style={{ animationDelay: `${i > 1 ? 1.5 : 0}s` }} /></g>)}
          {NODES.map(([x, y, width, title, text, hot]) => (
            <g key={title} transform={`translate(${x} ${y})`}>
              <rect width={width} height="64" rx="14" className={hot ? 'fill-signal' : 'fill-coal-2 stroke-white/16'} />
              <text x="16" y="28" className={`text-[17px] font-semibold ${hot ? 'fill-onsignal' : 'fill-white'}`}>{title}</text>
              <text x="16" y="49" className={`text-[14px] ${hot ? 'fill-onsignal' : 'fill-fog'}`}>{text}</text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  )
}

const Uploads = () => (
  <ul className="grid gap-5">{([['Faktúra, Drevo Vzor', '842,40 €', 100], ['Bloček, Železiarstvo', '37,85 €', 100], ['Výpis z účtu', 'nahráva sa', 58]] as const).map(([name, note, share]) => (
    <li key={name}><p className="flex justify-between gap-4"><span className="flex min-w-0 items-center gap-2.5 font-semibold">{share === 100 ? <Check size={19} className="shrink-0 text-signal" /> : <span className="pulse mx-1.5 size-2 shrink-0 rounded-full bg-signal" />}{name}</span><span className="shrink-0 tabular-nums text-fog">{note}</span></p><span className="mt-2.5 block h-2 overflow-hidden rounded-full bg-white/10"><span className="fill-bar block h-full rounded-full bg-signal" style={{ width: `${share}%` }} /></span></li>
  ))}</ul>
)
const Queue = () => (
  <ol className="grid gap-2">{[['Peter Vzorový', 'práve na rade'], ['Autoservis Ukážka', 'pred ním 1 klient'], ['Kvety Nela', 'pred ňou 2 klienti']].map(([name, note], i) => (
    <li key={name} className={`flex items-center gap-4 rounded-2xl px-4 py-3 ${i ? 'bg-white/6' : 'bg-signal text-onsignal'}`}><b className="w-7 text-center text-3xl tabular-nums">{i + 1}</b><span className="min-w-0"><b className="block">{name}</b><span className={i ? 'text-fog' : ''}>{note}</span></span></li>
  ))}</ol>
)
const Hub = () => (
  <svg viewBox="0 0 440 250" className="block w-full">
    {[45, 125, 205].map((y, i) => <g key={y} fill="none" strokeWidth="2"><path d={`M112 125 C200 125 190 ${y} 248 ${y}`} className="stroke-white/18" /><path d={`M112 125 C200 125 190 ${y} 248 ${y}`} pathLength="100" className="packet stroke-signal" style={{ animationDelay: `${i * 0.7}s` }} /></g>)}
    <rect x="8" y="77" width="104" height="96" rx="26" className="fill-signal" /><text x="60" y="134" textAnchor="middle" className="fill-onsignal text-[27px] font-bold">9601</text>
    {[['Omega', 'podvojné účtovníctvo'], ['Alfa', 'jednoduché účtovníctvo'], ['Olymp', 'mzdy']].map(([name, text], i) => <g key={name} transform={`translate(248 ${i * 80 + 13})`}><rect width="190" height="64" rx="16" className="fill-coal-2 stroke-white/16" /><text x="16" y="28" className="fill-white text-[17px] font-semibold">{name}</text><text x="16" y="48" className="fill-fog text-[12.5px]">{text}</text></g>)}
  </svg>
)

const ROWS: [title: string, text: string, View: () => ReactNode][] = [
  ['Klient odfotí doklad', 'Sumu, dátum a druh aplikácia predvyplní. Klient ich len skontroluje a odošle.', Uploads],
  ['Účtovníčka ide podľa poradia', 'Kto pošle doklady po termíne, dostane číslo a vidí, koľko klientov je pred ním.', Queue],
  ['Programy dostanú hotový súbor', 'Skontrolované doklady sa pripravia pre Omegu alebo Alfu, mzdy pre Olymp.', Hub],
]
const DOORS = [
  ['/klient', 'Som klient', 'Nahrávam doklady a vidím svoje príjmy a výdavky.', LIME],
  ['/admin', 'Som účtovníčka', 'Vediem uzávierku a účtujem doklady všetkých firiem.', GLASS],
]

export default function Landing() {
  const navigate = useNavigate()
  const [intro, setIntro] = useState(() => !sessionStorage.getItem(SEEN))
  useEffect(() => setHelper(null), [])
  const done = () => {
    sessionStorage.setItem(SEEN, '1')
    setIntro(false)
  }
  return (
    <main className="night relative min-h-dvh overflow-x-clip text-white">
      <Stream shape="page" fixed />
      {intro && <Intro onDone={done} />}
      <header className="sticky top-0 z-20 bg-linear-to-b from-coal from-70% to-transparent">
        <div className="mx-auto flex h-19 max-w-[76rem] items-center justify-between px-5"><p className="text-[1.625rem] font-extrabold tracking-tight">9601</p><ViewMenu /></div>
      </header>
      <div className="relative mx-auto max-w-[76rem] px-5">
        <section className="grid min-h-[calc(100dvh-4.75rem)] items-center gap-12 pb-16 pt-6 wide:grid-cols-[1.08fr_1fr] wide:gap-14">
          <div>
            <p className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-white/16 bg-coal/80 px-4 py-1.5 text-[0.9375rem] font-medium"><span className="pulse size-2 rounded-full bg-signal" aria-hidden />Ukážka s vymyslenými údajmi</p>
            <h1 className="text-[clamp(2rem,12vw,3.25rem)] font-semibold leading-[1.06] tracking-tight sm:text-[4.25rem]">Účtovníctvo <em className="serif block">bez papierov.</em></h1>
            <p className="mt-6 max-w-md text-lg text-white/85">Klient odfotí doklad, účtovníčka ho skontroluje a pripraví pre svoj program.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" onClick={() => navigate('/klient')} className={`${pill} ${LIME}`}>Klient<ArrowRight size={22} aria-hidden /></button>
              <button type="button" onClick={() => navigate('/admin')} className={`${pill} ${GLASS} bg-coal/80`}>Admin<ArrowRight size={22} aria-hidden /></button>
            </div>
          </div>
          <Flow />
        </section>
        <section className="py-16 sm:py-24">
          <Reveal><h2 className="max-w-3xl text-[2.25rem] font-semibold leading-[1.1] tracking-tight sm:text-[3.25rem]">Jedna cesta <em className="serif">pre každý doklad.</em></h2></Reveal>
          <div className="mt-12 grid gap-20 sm:mt-16 sm:gap-24">
            {ROWS.map(([title, text, View], i) => (
              <Reveal key={title} className="grid items-center gap-8 wide:grid-cols-2 wide:gap-16">
                <div className={i % 2 ? 'wide:order-2' : ''}><h3 className="text-[1.75rem] font-semibold leading-tight tracking-tight">{title}</h3><p className="mt-3 max-w-md text-lg text-white/80">{text}</p></div>
                <div className="glass p-5 sm:p-7" aria-hidden><View /></div>
              </Reveal>
            ))}
          </div>
        </section>
        <section className="py-16 sm:py-24">
          <Reveal>
            <h2 className="text-[2.25rem] font-semibold leading-[1.1] tracking-tight sm:text-[3.25rem]">Kam chcete <em className="serif">vstúpiť?</em></h2>
            <div className="mt-10 grid gap-4 sm:grid-cols-2">{DOORS.map(([to, title, text, tone]) => (
              <Link key={to} to={to} className={`flex flex-col min-w-0 rounded-3xl p-6 transition-colors sm:min-h-64 sm:p-9 ${tone} ${to === '/admin' ? 'bg-coal/80' : ''}`}>
                <span className="flex items-center justify-between gap-3 text-[min(2.125rem,8vw)] font-semibold leading-tight tracking-tight sm:text-[2.125rem]">{title}<ArrowRight size={32} className="shrink-0" aria-hidden /></span>
                <span className="mt-auto max-w-sm pt-8 text-lg font-medium">{text}</span>
              </Link>
            ))}</div>
          </Reveal>
        </section>
        <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-white/16 py-6 font-medium"><span>Nevkladajte skutočné doklady.</span><Link to="/pravne" className="py-2 hover:underline">Právne dokumenty</Link><a href="https://www.angelodev.eu/" className="py-2 hover:underline">By: Ondřej Michl</a></footer>
      </div>
    </main>
  )
}
