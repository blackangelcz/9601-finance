import { useEffect, useState } from 'react'
import { Check, Clock, TriangleAlert, type LucideIcon } from 'lucide-react'

export type Look = 'done' | 'wait' | 'missing'

const LOOKS: Record<Look, [string, string, LucideIcon]> = {
  done: ['bg-signal text-onsignal', 'Hotovo', Check],
  wait: ['bg-mint text-night', 'Čaká', Clock],
  missing: ['bg-expense text-night', 'Chýba', TriangleAlert],
}

const seen = new Map<string, Look>()

interface BinderProps {
  id: string
  name: string
  mark?: string
  look: Look
  total: number
  posted: number
}

export function Binder({ id, name, mark, look, total, posted }: BinderProps) {
  const [shown, setShown] = useState(seen.get(id) || look)
  const [color, label, Icon] = LOOKS[shown]
  useEffect(() => {
    if (shown === look) return void seen.set(id, look)
    const timer = setTimeout(() => setShown(look), 450)
    return () => clearTimeout(timer)
  }, [id, look, shown])
  const sheets = Math.min(total * 2, 12)
  return (
    <span className="binder block pt-5">
      <span className="flex h-4 items-end justify-center gap-[3px] px-4" aria-hidden>
        {Array.from({ length: sheets }, (_, i) => <span key={i} className="w-1 rounded-t-sm bg-line shadow-[0_0_0_1px_var(--color-edge)]" style={{ height: `${10 + ((i * 5) % 7)}px` }} />)}
      </span>
      <span style={{ background: mark }} className={`relative flex h-60 transition-colors duration-900 flex-col overflow-hidden rounded-t-lg p-3 shadow-[inset_6px_0_10px_rgb(255_255_255/0.14),inset_-8px_0_12px_rgb(0_0_0/0.18)] ${mark ? 'text-night' : color}`}>
        <span className="flex min-h-26 items-center justify-center rounded bg-white px-1 py-2 text-center text-[min(0.9375rem,4vw)] font-bold leading-tight text-night [overflow-wrap:anywhere]">{name.replaceAll('s. r. o.', 's.\u00a0r.\u00a0o.')}</span>
        <span key={shown} className="fade mt-3 flex items-center justify-center gap-1.5 font-bold"><Icon size={18} strokeWidth={2.6} aria-hidden />{label}</span>
        <span className="text-center text-sm font-semibold">{total ? `${posted} z ${total}` : 'prázdny'}</span>
        <span className="mx-auto mt-auto size-7 rounded-full border-4 border-current bg-night/60" aria-hidden />
      </span>
    </span>
  )
}
