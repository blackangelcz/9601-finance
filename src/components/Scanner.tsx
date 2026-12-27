import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { Slip } from '../types'
import { sampleImage } from '../lib/files'

const HINTS = { seek: 'Hľadám bloček', lock: 'Mám ho. Stlačte veľké tlačidlo.', read: 'Čítam údaje' }
const CORNERS = ['left-0 top-0 border-l-[5px]! border-t-[5px]! rounded-tl-lg', 'right-0 top-0 border-r-[5px]! border-t-[5px]! rounded-tr-lg', 'bottom-0 left-0 border-b-[5px]! border-l-[5px]! rounded-bl-lg', 'bottom-0 right-0 border-b-[5px]! border-r-[5px]! rounded-br-lg']

export default function Scanner({ doc, onDone, onClose }: { doc: Slip; onDone: () => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null!)
  const [stage, setStage] = useState<keyof typeof HINTS>('seek')
  const image = useMemo(() => sampleImage(doc, ''), [doc])
  useEffect(() => {
    const el = box.current
    if (!el.open) el.showModal()
    return () => el.close()
  }, [])
  useEffect(() => {
    if (stage === 'lock') return
    const timer = setTimeout(stage === 'seek' ? () => setStage('lock') : onDone, 1500)
    return () => clearTimeout(timer)
  }, [stage])
  const straight = stage === 'read'
  return (
    <dialog ref={box} onCancel={(e) => { e.preventDefault(); onClose() }} aria-label="Skener bločkov" className="camera h-dvh max-h-none w-screen max-w-none overflow-hidden text-white">
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between gap-3 bg-black/45 px-4 py-2">
          <span className="font-semibold">Ukážka so vzorovým bločkom</span>
          <button type="button" onClick={onClose} aria-label="Zavrieť skener" className="grid size-12 place-items-center rounded-lg hover:bg-white/15"><X size={26} /></button>
        </header>
        <div className="grid min-h-0 flex-1 place-items-center p-8">
          <div className="relative aspect-[520/720] h-full max-h-[34rem] max-w-full">
            <img src={image} alt="Vzorový bloček" className="absolute inset-0 size-full shadow-[0_24px_50px_rgb(0_0_0/0.55)] transition-[rotate] duration-500" style={{ rotate: straight ? '0deg' : '-6deg' }} />
            <div className={`frame absolute ${stage === 'seek' ? 'seeking' : 'locked'}`} style={{ inset: stage === 'seek' ? '9% -7% -4% 11%' : '-10px', rotate: stage === 'seek' ? '3deg' : straight ? '0deg' : '-6deg' }} aria-hidden>{CORNERS.map((x) => <i key={x} className={x} />)}</div>
            {straight && <span className="scanline absolute inset-x-2 h-1 rounded bg-mint" aria-hidden />}
          </div>
        </div>
        <footer className="grid justify-items-center gap-3 bg-black/45 px-4 pb-6 pt-4">
          <p role="status" className="text-xl font-bold">{HINTS[stage]}</p>
          <button type="button" disabled={stage !== 'lock'} onClick={() => setStage('read')} aria-label="Odfotiť bloček" className="grid size-20 place-items-center rounded-full border-4 border-white transition-opacity disabled:opacity-35"><span className="size-15 rounded-full bg-white" /></button>
        </footer>
      </div>
      {straight && <span className="flash pointer-events-none absolute inset-0 bg-white" aria-hidden />}
    </dialog>
  )
}
