import { useState } from 'react'
import { Check, Palette } from 'lucide-react'
import type { Firm } from '../types'
import { actions } from '../lib/store'
import { MARKS, nameOf, useMark } from './FirmMark'
import { Button, Modal } from './ui'

export default function MarkButton({ firm, label }: { firm: Firm; label?: string }) {
  const [open, setOpen] = useState(false)
  const color = useMark(firm.id)
  const pick = (value: string | null) => {
    actions.setMark(firm.id, value)
    setOpen(false)
  }
  return (
    <>
      {label ? (
        <Button variant="plain" onClick={() => setOpen(true)}><span className={`grid size-5 place-items-center rounded-full ${color ? 'border border-edge' : ''}`} style={{ background: color }} aria-hidden>{!color && <Palette size={20} />}</span>{label}</Button>
      ) : (
        <button type="button" onClick={() => setOpen(true)} aria-label={`Farba firmy ${firm.name}: ${nameOf(color) || 'bez farby'}`} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-brand-soft"><span className={`size-6 rounded-full border-2 ${color ? 'border-transparent' : 'border-dashed border-edge'}`} style={{ background: color }} /></button>
      )}
      {open && (
        <Modal title={`Farba firmy ${firm.name}`} onClose={() => setOpen(false)}>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">{MARKS.map(([name, value]) => (
            <button key={value} type="button" aria-pressed={color === value} onClick={() => pick(value)} className={`flex min-h-14 items-center gap-3 rounded-xl px-3 text-left font-semibold ${color === value ? 'bg-brand text-onbrand' : 'bg-brand-soft hover:shadow-[inset_0_0_0_2px_var(--color-edge)]'}`}>
              <span className="size-7 shrink-0 rounded-full border border-edge" style={{ background: value }} aria-hidden /><span className="min-w-0 flex-1">{name}</span>{color === value && <Check size={19} className="shrink-0" aria-hidden />}
            </button>
          ))}</div>
          <p className="mt-4 text-muted">Farbu vidíte len vy, klient nie.</p>
          {color && <Button variant="plain" className="mt-4 w-full" onClick={() => pick(null)}>Bez farby</Button>}
        </Modal>
      )}
    </>
  )
}
