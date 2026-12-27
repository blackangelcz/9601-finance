import { useEffect, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export default function Secret({ label, value, masked, onReveal }: { label: string; value: string; masked: string; onReveal: () => void }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => setOpen(false), 20000)
    return () => clearTimeout(timer)
  }, [open])
  if (!value) return null
  const toggle = () => {
    if (!open) onReveal()
    setOpen(!open)
  }
  const Icon = open ? EyeOff : Eye
  return (
    <div className="min-w-0">
      <dt className="text-[0.9375rem] text-muted">{label}</dt>
      <dd className="flex items-center gap-2"><b className="min-w-0 break-words tabular-nums">{open ? value : masked}</b><button type="button" aria-label={`${open ? 'Skryť' : 'Zobraziť'}: ${label}`} aria-pressed={open} onClick={toggle} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-brand-soft"><Icon size={20} /></button></dd>
    </div>
  )
}
