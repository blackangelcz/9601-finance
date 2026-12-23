import { useEffect, useRef, useState } from 'react'
import { docCount, money } from '../lib/format'

function scale(max) {
  const power = 10 ** Math.floor(Math.log10(Math.max(max, 4) / 4))
  const step = [1, 2, 5, 10].map((x) => x * power).find((x) => x * 4 >= max)
  const count = Math.max(2, Math.ceil(max / step))
  return { top: step * count, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) }
}
const plain = new Intl.NumberFormat('sk-SK', { maximumFractionDigits: 0 })
const month = (date, style = 'short') => date.toLocaleDateString('sk-SK', { month: style })

const Grid = ({ ticks, top, unit = '' }) => ticks.map((x) => (
  <div key={x} className="absolute inset-x-0 border-t border-coal-line" style={{ bottom: `${(x / top) * 100}%` }}>
    <span className="absolute right-full -translate-y-1/2 whitespace-nowrap pr-3 text-[13px] tabular-nums text-fog">{plain.format(x)}{unit}</span>
  </div>
))

const Tip = ({ children }) => <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-white px-3 py-2 text-left text-sm text-ink">{children}</div>
const Key = ({ color, children }) => <span className="flex items-center gap-2"><span className={`size-3 rounded-sm ${color}`} aria-hidden />{children}</span>

export function FlowChart({ months }) {
  const [active, setActive] = useState(null)
  const { top, ticks } = scale(Math.max(...months.flatMap((x) => [x.income, x.expense])))
  return (
    <figure className="min-w-0">
      <figcaption className="mb-5 flex flex-wrap justify-between gap-x-6 gap-y-1 text-[15px]"><b>Posledné mesiace</b><span className="flex gap-5 text-fog"><Key color="bg-income">Príjmy</Key><Key color="bg-expense">Výdavky</Key></span></figcaption>
      <div className="pl-17">
        <div className="relative h-44">
          <Grid ticks={ticks} top={top} unit=" €" />
          <div className="absolute inset-0 grid auto-cols-fr grid-flow-col">
            {months.map((x, i) => (
              <div key={i} tabIndex={0} role="img" aria-label={`${month(x.date, 'long')}: príjmy ${money(x.income)}, výdavky ${money(x.expense)}`} onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} className={`relative flex items-end justify-center gap-0.5 rounded-t ${active === i ? 'bg-white/8' : ''}`}>
                <span className="grow w-[30%] max-w-6 rounded-t bg-income" style={{ height: `${(x.income / top) * 100}%`, animationDelay: `${i * 40}ms` }} />
                <span className="grow w-[30%] max-w-6 rounded-t bg-expense" style={{ height: `${(x.expense / top) * 100}%`, animationDelay: `${i * 40}ms` }} />
                {active === i && <Tip><b className="block tabular-nums">{money(x.income)}</b>príjmy<b className="mt-1 block tabular-nums">{money(x.expense)}</b>výdavky</Tip>}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-2 grid auto-cols-fr grid-flow-col text-center text-[15px] text-fog">{months.map((x, i) => <span key={i} className={i === months.length - 1 ? 'font-bold text-white' : ''}>{month(x.date)}</span>)}</div>
      </div>
      <details className="mt-3 text-[15px] text-fog">
        <summary className="inline-block cursor-pointer py-1 underline underline-offset-4">Zobraziť čísla</summary>
        <table className="mt-2 w-full text-right tabular-nums"><thead><tr><th className="text-left font-semibold">Mesiac</th><th className="font-semibold">Príjmy</th><th className="font-semibold">Výdavky</th></tr></thead><tbody>{months.map((x, i) => <tr key={i} className="border-t border-coal-line"><td className="py-1 text-left">{month(x.date, 'long')}</td><td>{money(x.income)}</td><td>{money(x.expense)}</td></tr>)}</tbody></table>
      </details>
    </figure>
  )
}

export function ArrivalChart({ counts, deadline }) {
  const [active, setActive] = useState(null)
  const { top, ticks } = scale(Math.max(...counts, 3) + 1)
  const share = (deadline / counts.length) * 100
  return (
    <figure className="min-w-0">
      <figcaption className="mb-9 text-[15px]"><b>Kedy prišli doklady</b> <span className="text-fog">(počet podľa dňa v mesiaci)</span></figcaption>
      <div className="pl-8">
        <div className="relative h-36">
          <Grid ticks={ticks} top={top} />
          <div className="absolute inset-0 flex">
            {counts.map((n, i) => (
              <div key={i} tabIndex={n ? 0 : undefined} role={n ? 'img' : undefined} aria-label={n ? `${i + 1}. deň: ${n}` : undefined} onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} className="relative flex flex-1 items-end justify-center px-px">
                {n > 0 && <span className={`grow w-full max-w-4 rounded-t ${active === i ? 'bg-[#6aa6ee]' : 'bg-income'}`} style={{ height: `${(n / top) * 100}%` }} />}
                {n > 0 && active !== i && <span className="absolute text-sm font-bold tabular-nums" style={{ bottom: `calc(${(n / top) * 100}% + 2px)` }}>{n}</span>}
                {active === i && n > 0 && <Tip><b>{docCount(n)}</b>, {i + 1}. deň</Tip>}
              </div>
            ))}
          </div>
          <div className="pointer-events-none absolute -top-3 bottom-0 border-l-[1.5px] border-dashed border-fog" style={{ left: `${share}%` }}><span className="absolute bottom-full -translate-x-1/2 whitespace-nowrap text-sm font-bold">Termín {deadline}.</span></div>
        </div>
        <div className="mt-2 flex text-[13px] text-fog">{counts.map((_, i) => <span key={i} className="flex flex-1 justify-center"><span className="w-0 -translate-x-2 whitespace-nowrap">{[0, 9, 19, counts.length - 1].includes(i) ? `${i + 1}.` : ''}</span></span>)}</div>
      </div>
    </figure>
  )
}

export function Amount({ value, plus, className = '' }) {
  const [shown, setShown] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    const start = performance.now()
    const begin = from.current
    let frame
    const tick = (t) => {
      const p = Math.min(1, Math.max(0, (t - start) / 650))
      const next = p === 1 ? value : begin + (value - begin) * (1 - (1 - p) ** 3)
      from.current = next
      setShown(next)
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <span className={`tabular-nums ${className}`}>{plus && shown > 0 ? '+' : ''}{money(shown)}</span>
}

export function MoneyHero({ flow }) {
  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_1.25fr]">
      <div>
        <p className="font-semibold text-fog">Rozdiel príjmov a výdavkov</p>
        <p className="mt-1 whitespace-nowrap text-[clamp(38px,10.5vw,60px)] font-bold leading-tight tracking-tight"><Amount value={flow.result} plus /></p>
        <dl className="mt-6 grid grid-cols-2 gap-6 border-t border-coal-line pt-5">
          {[['Príjmy', flow.income, 'bg-income'], ['Výdavky', flow.expense, 'bg-expense']].map(([label, value, color]) => <div key={label}><dt className="text-fog"><Key color={color}>{label}</Key></dt><dd className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{money(value)}</dd></div>)}
        </dl>
        <p className="mt-4 text-sm text-fog">Spočítané z faktúr a bločkov v tomto mesiaci.</p>
      </div>
      {flow.months.some((x) => x.income || x.expense) ? <FlowChart months={flow.months} /> : <p className="self-center text-lg text-fog">Graf sa zobrazí po nahratí prvej faktúry alebo bločku.</p>}
    </div>
  )
}
