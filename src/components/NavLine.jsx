import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

export default function NavLine({ className }) {
  const line = useRef(null)
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    const el = line.current
    const place = () => {
      const link = el.parentElement.querySelector('[aria-current="page"]')
      el.style.opacity = link ? 1 : 0
      if (link) Object.assign(el.style, { left: `${link.offsetLeft}px`, width: `${link.offsetWidth}px` })
    }
    place()
    const watcher = new ResizeObserver(place)
    watcher.observe(el.parentElement)
    el.parentElement.querySelectorAll('a').forEach((x) => watcher.observe(x))
    const frame = requestAnimationFrame(() => { el.dataset.ready = '' })
    return () => {
      watcher.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [pathname])
  return <span ref={line} aria-hidden className={`nav-line absolute h-1 bg-mint ${className}`} />
}
