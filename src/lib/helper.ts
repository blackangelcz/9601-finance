import { useSyncExternalStore } from 'react'

const KEY = '9601-helper'
const listeners = new Set<() => void>()
let firmId = sessionStorage.getItem(KEY)

export function setHelper(id: string | null) {
  if (firmId === id) return
  firmId = id
  if (id) sessionStorage.setItem(KEY, id)
  else sessionStorage.removeItem(KEY)
  window.scrollTo(0, 0)
  listeners.forEach((fn) => fn())
}

export const useHelper = () => useSyncExternalStore((fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}, () => firmId)
