import { useEffect, useRef, useState } from 'react'
import type { LeaveReason } from '../types'
import { actions } from '../lib/store'
import { plural } from '../lib/format'
import { Button, Modal } from './ui'

const KEY = '9601-active'
const EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove']
let latest = 0

function mark() {
  latest = Date.now()
  try {
    localStorage.setItem(KEY, String(latest))
  } catch {
    return
  }
}
const idleFor = () => Date.now() - Math.max(latest, Number(localStorage.getItem(KEY)) || 0)

export default function Idle({ minutes, onOut = actions.logout }: { minutes: number; onOut?: (reason?: LeaveReason) => void }) {
  const [left, setLeft] = useState<number | null>(null)
  const warned = useRef(false)
  const stay = () => {
    mark()
    warned.current = false
    setLeft(null)
  }
  useEffect(() => {
    const limit = minutes * 60000
    const warning = Math.min(60000, limit / 2)
    const tick = () => {
      const rest = limit - idleFor()
      if (rest <= 0) return onOut('idle')
      warned.current = rest <= warning
      setLeft(warned.current ? Math.ceil(rest / 1000) : null)
    }
    const active = () => {
      if (Date.now() - latest < 1000) return
      if (!warned.current) tick()
      if (!warned.current && idleFor() < limit) mark()
    }
    mark()
    const timer = setInterval(tick, 1000)
    EVENTS.forEach((x) => window.addEventListener(x, active, { passive: true }))
    return () => {
      clearInterval(timer)
      EVENTS.forEach((x) => window.removeEventListener(x, active))
    }
  }, [minutes])
  if (left === null) return null
  return (
    <Modal title="Ste tam ešte?" onClose={stay}>
      <p className="text-lg">Dlhšie ste nič nerobili. O <b className="tabular-nums">{plural(left, 'sekundu', 'sekundy', 'sekúnd')}</b> vás odhlásime, aby sa k dokladom nedostal nikto cudzí.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button onClick={stay}>Pokračovať v práci</Button>
        <Button variant="plain" onClick={() => onOut()}>Odhlásiť sa</Button>
      </div>
    </Modal>
  )
}
