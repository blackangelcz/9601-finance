import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Check, SlidersHorizontal } from 'lucide-react'
import type { Theme } from '../types'
import { toast } from '../lib/store'
import { PRESETS, previewTheme, toHex, toRgb } from '../lib/theme'
import { Button, Panel, SheetTitle } from './ui'

const CHANNELS = [['Červená', 'R'], ['Zelená', 'G'], ['Modrá', 'B']]
const PARTS: [key: 'accent' | 'deep', title: string, text: string][] = [['accent', 'Hlavná farba', 'Tlačidlá, graf a zvýraznenia'], ['deep', 'Tmavá farba', 'Horná časť a text']]
const clamp = (x: number) => Math.min(255, Math.max(0, x))

const swatch = ({ deep, accent }: Pick<Theme, 'deep' | 'accent'>) => ({ background: `radial-gradient(ellipse 75% 95% at 0 100%, color-mix(in srgb, ${accent} 45%, #fff), ${accent} 48%, transparent), ${deep}` })

interface SliderProps {
  name: string
  letter: string
  rgb: number[]
  index: number
  onChange: (value: number) => void
}

function Slider({ name, letter, rgb, index, onChange }: SliderProps) {
  const track = useRef<HTMLSpanElement>(null!)
  const value = rgb[index]
  const [typed, setTyped] = useState<string | null>(null)
  const move = (x: number) => onChange(clamp(Math.round(x)))
  const drag = (e: PointerEvent) => {
    const box = track.current.getBoundingClientRect()
    move(((e.clientX - box.left) / box.width) * 255)
  }
  const keys = (e: KeyboardEvent) => {
    const steps: Partial<Record<string, number>> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 20, PageDown: -20, Home: -255, End: 255 }
    const step = steps[e.key]
    if (!step) return
    e.preventDefault()
    move(value + step)
  }
  const edge = (x: number) => toHex(rgb.map((y, i) => (i === index ? x : y)))
  return (
    <div className="grid grid-cols-[4.75rem_minmax(0,1fr)_4.5rem] items-center gap-3">
      <span className="text-sm font-semibold">{name}</span>
      <div role="slider" tabIndex={0} aria-label={name} aria-valuemin={0} aria-valuemax={255} aria-valuenow={value} onKeyDown={keys} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag(e) }} onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && drag(e)} className="flex h-12 cursor-pointer touch-none select-none items-center rounded-lg px-3">
        <span ref={track} className="relative h-4 w-full rounded-full border border-edge" style={{ background: `linear-gradient(90deg, ${edge(0)}, ${edge(255)})` }}>
          <span className="absolute top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white shadow-[0_0_0_1.5px_rgb(0_0_0/0.5),0_2px_6px_rgb(0_0_0/0.3)]" style={{ left: `${(value / 255) * 100}%`, background: toHex(rgb) }} />
        </span>
      </div>
      <input className="field px-2! text-center" inputMode="numeric" aria-label={`${name} (${letter}), 0 až 255`} value={typed ?? value} onFocus={(e) => e.target.select()} onBlur={() => setTyped(null)} onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 3)
        setTyped(digits)
        if (digits) move(Number(digits))
      }} />
    </div>
  )
}

function Mixer({ title, text, value, onChange }: { title: string; text: string; value: string; onChange: (value: string) => void }) {
  const rgb = toRgb(value)
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{title}</legend>
      <div className="mb-3 flex items-center gap-3">
        <span className="size-13 shrink-0 rounded-lg border border-edge" style={{ background: value }} aria-hidden />
        <span className="min-w-0 flex-1"><b className="block text-lg leading-tight">{title}</b><span className="text-sm text-muted">{text}</span></span>
      </div>
      {CHANNELS.map(([name, letter], i) => <Slider key={letter} name={name} letter={letter} rgb={rgb} index={i} onChange={(x) => onChange(toHex(rgb.map((y, k) => (k === i ? x : y))))} />)}
      <label className="mt-2 flex items-center justify-between gap-3 text-sm font-semibold">Kód farby
        <input className="field w-32! text-center" spellCheck={false} aria-label={`Kód farby: ${title}`} value={typed ?? value} onFocus={(e) => e.target.select()} onBlur={() => setTyped(null)} onChange={(e) => {
          setTyped(e.target.value.trim().slice(0, 7))
          const code = `#${e.target.value.trim().replace('#', '').toLowerCase()}`
          if (/^#[0-9a-f]{6}$/.test(code)) onChange(code)
        }} />
      </label>
    </fieldset>
  )
}

export default function Colors({ value, onPick }: { value?: Theme | null; onPick: (theme: Theme) => void }) {
  const theme = value || PRESETS[0]
  const own = theme.id === 'own'
  const [draft, setDraft] = useState<Theme | null>(null)
  useEffect(() => previewTheme(draft), [draft])
  useEffect(() => () => previewTheme(null), [])
  const choose = ({ id, deep, accent }: Theme) => {
    const apply = () => {
      setDraft(null)
      previewTheme(null)
      onPick({ id, deep, accent })
    }
    if (document.startViewTransition) document.startViewTransition(apply)
    else apply()
  }
  const tile = (on: boolean) => `flex min-w-0 flex-col rounded-xl p-2 text-left ${on ? 'bg-brand text-onbrand' : 'bg-brand-soft hover:shadow-[inset_0_0_0_2px_var(--color-edge)]'}`
  const start = () => setDraft({ id: 'own', deep: theme.deep, accent: theme.accent })
  return (
    <>
      <SheetTitle>Farby aplikácie</SheetTitle>
      <Panel className="p-5 sm:p-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {PRESETS.map((x) => {
            const on = !draft && theme.id === x.id
            return <button key={x.id} type="button" aria-pressed={on} onClick={() => choose(x)} className={tile(on)}><span className="h-20 rounded-lg" style={swatch(x)} aria-hidden /><span className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 px-0.5 pt-1.5 sm:px-1.5 font-semibold leading-tight">{x.name}{on && <Check size={20} className="shrink-0" aria-hidden />}</span></button>
          })}
          <button type="button" aria-pressed={!!draft || own} aria-expanded={!!draft} onClick={() => !draft && start()} className={tile(!!draft || own)}>
            <span className="grid h-20 place-items-center rounded-lg text-white" style={draft || own ? swatch(draft || theme) : { background: 'conic-gradient(from 210deg, #c2573a, #a9812a, #3f8f5a, #2f7fb5, #7a5cc0, #b34a83, #c2573a)' }} aria-hidden><SlidersHorizontal size={28} /></span>
            <span className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 px-0.5 pt-1.5 sm:px-1.5 font-semibold leading-tight">{own && !draft ? 'Upraviť vlastné' : 'Vlastné farby'}{own && !draft && <Check size={20} className="shrink-0" aria-hidden />}</span>
          </button>
        </div>
        {draft && (
          <div className="unfold"><div className="min-w-0 overflow-hidden">
            <div className="mt-6 grid gap-8 border-t border-line p-1 pt-6 wide:grid-cols-2 wide:gap-12">{PARTS.map(([key, title, text]) => <Mixer key={key} title={title} text={text} value={draft[key]} onChange={(x) => setDraft((d) => d && { ...d, [key]: x })} />)}</div>
            <p className="mt-5 text-muted">Zmenu vidíte hneď na celej stránke. Ak by sa text zle čítal, odtieň trochu upravíme.</p>
            <div className="mt-4 flex flex-wrap gap-3 p-1">
              <Button onClick={() => { choose(draft); toast('Vaše farby sú uložené') }}>Uložiť farby</Button>
              <Button variant="plain" onClick={() => setDraft(null)}>Zrušiť</Button>
            </div>
          </div></div>
        )}
      </Panel>
    </>
  )
}
