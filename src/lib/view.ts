import { useSyncExternalStore } from 'react'

interface View {
  size: number
  dark: boolean
}

const KEY = '9601-view-2'
const OLD = '9601-view'
const SCALES = [1, 1.125, 1.25]
const listeners = new Set<() => void>()
const root = document.documentElement

const load = (key: string): Partial<View> | null => JSON.parse(localStorage.getItem(key) ?? 'null')

function read(): View {
  try {
    const own = load(KEY)
    const size = (own || load(OLD))?.size ?? 0
    return { size: SCALES[size] ? size : 0, dark: own?.dark !== false }
  } catch {
    return { size: 0, dark: true }
  }
}

let view = read()

function measure() {
  const width = window.innerWidth / SCALES[view.size]
  root.toggleAttribute('data-wide', width >= 1024)
  root.toggleAttribute('data-xwide', width >= 1280)
}

function apply() {
  root.style.fontSize = `${SCALES[view.size] * 100}%`
  root.toggleAttribute('data-dark', view.dark)
  window.dispatchEvent(new Event('resize'))
  listeners.forEach((fn) => fn())
}

window.addEventListener('resize', measure)
apply()
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return
  view = read()
  apply()
})

export const viewScale = () => SCALES[view.size]

export function setView(patch: Partial<View>) {
  view = { ...view, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(view))
  } catch {
    view = { ...view }
  }
  if ('dark' in patch && document.startViewTransition) document.startViewTransition(apply)
  else apply()
}

export const useView = () => useSyncExternalStore((fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}, () => view)
