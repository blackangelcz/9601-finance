import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
interface Spot {
  el: HTMLElement
  top: number
  left: number
  width: number
  height: number
}

interface Shot {
  root: HTMLElement
  rows: Map<string, Spot>
  height: number
  order: string
}

interface Pose extends Keyframe {
  transform: string
  row?: boolean
}

const section = (path: string) => (path.startsWith('/admin/spravy') ? '/admin/spravy' : path)

export function usePageFade() {
  const page = useRef<HTMLElement>(null!)
  const { pathname } = useLocation()
  const type = useNavigationType()
  const before = useRef(pathname)
  useLayoutEffect(() => {
    if (section(before.current) === section(pathname)) return
    before.current = pathname
    if (type !== 'POP') window.scrollTo(0, 0)
    page.current.querySelectorAll(':scope > .masthead > :not(.stream), :scope > :not(.masthead)').forEach((el) => el.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 280, easing: 'ease-out' }))
  }, [pathname])
  return page
}

export function useGlide(order: string) {
  const list = useRef<HTMLUListElement>(null)
  const last = useRef<Shot>(null)
  useLayoutEffect(() => {
    const root = list.current
    if (!root) {
      last.current = null
      return
    }
    const rows = new Map(([...root.children] as HTMLElement[]).filter((el) => el.dataset.id).map((el): [string, Spot] => [el.dataset.id!, { el, top: el.offsetTop, left: el.offsetLeft, width: el.offsetWidth, height: el.offsetHeight }]))
    const before = last.current
    const height = root.offsetHeight
    if (before?.root === root && before.order !== order) {
      rows.forEach(({ el, top, left }, id) => {
        const old = before.rows.get(id)
        if (!old) el.animate([{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: EASE })
        else if (old.top !== top || old.left !== left) el.animate([{ transform: `translate(${old.left - left}px, ${old.top - top}px)` }, { transform: 'none' }], { duration: 380, easing: EASE })
      })
      before.rows.forEach((old, id) => {
        if (rows.has(id)) return
        const ghost = old.el.cloneNode(true) as HTMLElement
        ghost.removeAttribute('data-id')
        ghost.inert = true
        ghost.setAttribute('aria-hidden', 'true')
        Object.assign(ghost.style, { position: 'absolute', left: `${old.left}px`, width: `${old.width}px`, top: `${old.top}px`, height: `${old.height}px`, transformOrigin: 'top', pointerEvents: 'none' })
        root.append(ghost)
        ghost.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scaleY(0)' }], { duration: 230, easing: 'ease-out', fill: 'forwards' })
        setTimeout(() => ghost.remove(), 240)
      })
      if (before.height !== height) root.animate([{ height: `${before.height}px`, overflow: 'hidden' }, { height: `${height}px`, overflow: 'hidden' }], { duration: 380, easing: EASE })
    }
    last.current = { root, rows, height, order }
  })
  return list
}

function pose(el: HTMLElement, origin?: string): Pose {
  el.getAnimations().forEach((x) => x.cancel())
  const row = origin && document.querySelector(origin)
  if (!row) return window.innerWidth < 640 ? { transform: 'translateY(100%)' } : { transform: 'translateY(16px)', opacity: 0 }
  const a = row.getBoundingClientRect()
  const b = el.getBoundingClientRect()
  return { transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width}, ${a.height / b.height})`, row: true }
}

export function enterDialog(el: HTMLElement, origin?: string) {
  const { row, ...from } = pose(el, origin)
  el.animate([from, { transform: 'none', opacity: 1 }], { duration: row ? 360 : 280, easing: EASE })
  if (row) el.firstElementChild?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }], { duration: 360 })
}

export function leaveDialog(el: HTMLElement, origin?: string) {
  const { row, ...to } = pose(el, origin)
  el.dataset.leaving = ''
  el.animate([{ transform: 'none', opacity: 1 }, row ? { ...to, opacity: 0.4 } : to], { duration: 210, easing: 'ease-in', fill: 'forwards' })
  if (row) el.firstElementChild?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, fill: 'forwards' })
}
