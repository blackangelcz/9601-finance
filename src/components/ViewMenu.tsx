import { ALargeSmall, Moon, Sun, type LucideIcon } from 'lucide-react'
import { setView, useView } from '../lib/view'
import { usePopup } from './fields'

const SIZES = [['A', 'Bežné písmo', 'text-base'], ['A+', 'Väčšie písmo', 'text-xl'], ['A++', 'Najväčšie písmo', 'text-2xl']]
const THEMES: [dark: boolean, label: string, icon: LucideIcon][] = [[false, 'Svetlý', Sun], [true, 'Tmavý', Moon]]

export default function ViewMenu() {
  const { size, dark } = useView()
  const { anchor, open, popup } = usePopup(262, 300)
  const cell = (on: boolean) => `flex min-h-13 items-center justify-center gap-2 rounded-lg font-bold ${on ? 'bg-brand text-onbrand' : 'bg-brand-soft hover:shadow-[inset_0_0_0_2px_var(--color-edge)]'}`
  return (
    <>
      <button ref={anchor} type="button" popoverTarget="view-menu" aria-expanded={open} aria-label="Veľkosť písma a režim" className="grid size-[44px] place-items-center rounded-lg text-white hover:bg-coal-2"><ALargeSmall size={25} /></button>
      <div {...popup} id="view-menu" role="dialog" aria-label="Zobrazenie" className="popup">
        <div className="p-4">
          <p className="mb-2 font-bold">Veľkosť písma</p>
          <div className="grid grid-cols-3 gap-2">{SIZES.map(([label, name, style], i) => <button key={label} type="button" aria-label={name} aria-pressed={size === i} onClick={() => setView({ size: i })} className={`${cell(size === i)} ${style}`}>{label}</button>)}</div>
          <p className="mb-2 mt-5 font-bold">Režim</p>
          <div className="grid grid-cols-2 gap-2">{THEMES.map(([value, label, Icon]) => <button key={label} type="button" aria-pressed={dark === value} onClick={() => setView({ dark: value })} className={cell(dark === value)}><Icon size={20} aria-hidden />{label}</button>)}</div>
        </div>
      </div>
    </>
  )
}
