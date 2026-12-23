import { useNavigate } from 'react-router-dom'
import { ArrowRight, BriefcaseBusiness, UserRound } from 'lucide-react'

const CHOICES = [
  { to: '/klient', title: 'Klient', text: 'Nahráva faktúry, bločky, banku a mzdy.', icon: UserRound, tone: 'bg-brand text-white hover:bg-brand-dark', sub: 'text-white/85' },
  { to: '/admin', title: 'Admin', text: 'Vidí všetkých klientov, sťahuje a účtuje.', icon: BriefcaseBusiness, tone: 'bg-white border border-line hover:border-brand', sub: 'text-muted' },
]

export default function Landing() {
  const navigate = useNavigate()
  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col px-5 py-8">
      <p className="text-2xl font-bold tracking-tight">9601</p>
      <div className="my-auto py-10">
        <h1 className="max-w-2xl text-4xl font-bold leading-[1.15] tracking-tight sm:text-5xl">Doklady od klientov na jednom mieste</h1>
        <p className="mt-4 text-lg font-medium text-muted">Vyberte, ktorú stranu aplikácie si chcete pozrieť.</p>
        <div className="mt-9 grid gap-4 sm:grid-cols-2">
          {CHOICES.map(({ to, title, text, icon: Icon, tone, sub }) => (
            <button key={to} type="button" onClick={() => navigate(to)} className={`group flex min-h-52 flex-col rounded-2xl p-6 text-left transition-colors ${tone}`}>
              <Icon size={30} strokeWidth={1.7} aria-hidden />
              <span className="mt-auto flex items-center justify-between text-3xl font-semibold">{title}<ArrowRight className="transition-transform group-hover:translate-x-1" aria-hidden /></span>
              <span className={`mt-1 ${sub}`}>{text}</span>
            </button>
          ))}
        </div>
      </div>
      <footer className="flex flex-wrap justify-between gap-2 text-sm text-muted">
        <span>Ukážka s vymyslenými údajmi. Nevkladajte skutočné doklady.</span>
        <a href="https://www.angelodev.eu/" className="hover:text-ink">By: Ondřej Michl</a>
      </footer>
    </main>
  )
}
