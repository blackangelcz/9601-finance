import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import ViewMenu from '../components/ViewMenu'

const Ledger = () => (
  <div className="w-full rounded-lg bg-white p-4 text-night" aria-hidden>
    {[['Dom Ukážka', '+2 380,00 €', 'text-[#0b6b42]'], ['Drevo Vzor', '−842,40 €', ''], ['Železiarstvo', '−37,85 €', '']].map(([a, b, c]) => <div key={a} className="flex justify-between border-b border-black/10 py-2 last:border-0"><span className="font-semibold">{a}</span><b className={`tabular-nums ${c}`}>{b}</b></div>)}
  </div>
)
const Queue = () => (
  <div className="w-full rounded-lg bg-coal-2 p-4 text-white" aria-hidden>
    {['Peter Vzorový', 'Autoservis Ukážka', 'Kvety Nela'].map((a, i) => <div key={a} className="flex items-center gap-3 border-b border-coal-line py-2 last:border-0"><b className="grid size-7 place-items-center rounded bg-signal text-night">{i + 1}</b><span className="font-semibold">{a}</span></div>)}
  </div>
)

const CHOICES = [
  { to: '/klient', title: 'Klient', text: 'Nahráva doklady a vidí svoje príjmy a výdavky.', tone: 'bg-signal text-night hover:bg-signal-hover', preview: Ledger },
  { to: '/admin', title: 'Admin', text: 'Vedie uzávierku a účtuje doklady všetkých firiem.', tone: 'bg-white text-night hover:bg-[#eceff1]', preview: Queue },
]

export default function Landing() {
  const navigate = useNavigate()
  return (
    <main className="min-h-dvh bg-coal text-white">
      <div className="mx-auto flex min-h-dvh max-w-[76rem] flex-col px-5 py-7">
        <div className="flex items-center justify-between"><p className="text-[1.625rem] font-extrabold tracking-tight">9601</p><ViewMenu /></div>
        <div className="my-auto grid items-center gap-10 py-10 wide:grid-cols-[1fr_1.35fr] wide:gap-16">
          <div>
            <h1 className="text-[2.625rem] font-bold leading-[1.1] tracking-tight sm:text-[3.625rem]">Účtovníctvo bez papierov</h1>
            <p className="mt-5 max-w-md text-lg font-medium text-fog">Doklady, uzávierka a poradie klientov v jednej aplikácii. Vyberte, čo si chcete pozrieť.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {CHOICES.map(({ to, title, text, tone, preview: Preview }) => (
              <button key={to} type="button" onClick={() => navigate(to)} className={`flex flex-col items-start rounded-xl p-6 text-left transition-colors sm:min-h-92 ${tone}`}>
                <Preview />
                <span className="mt-auto flex w-full items-center justify-between pt-7 text-[2.125rem] font-bold tracking-tight">{title}<ArrowRight size={30} aria-hidden /></span>
                <span className="mt-1 font-medium">{text}</span>
              </button>
            ))}
          </div>
        </div>
        <footer className="flex flex-wrap justify-between gap-2 text-sm text-fog"><span>Ukážka s vymyslenými údajmi. Nevkladajte skutočné doklady.</span><a href="https://www.angelodev.eu/" className="hover:text-white">By: Ondřej Michl</a></footer>
      </div>
    </main>
  )
}
