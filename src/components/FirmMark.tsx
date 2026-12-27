import type { CSSProperties } from 'react'
import { useStore } from '../lib/store'

export const MARKS: [name: string, color: string][] = [
  ['Zelená', '#2fa35b'], ['Žltá', '#f2c230'], ['Oranžová', '#f0803c'], ['Červená', '#dc4545'], ['Ružová', '#e667a8'],
  ['Fialová', '#8f68e0'], ['Modrá', '#3b86e0'], ['Tyrkysová', '#22b3b8'], ['Hnedá', '#9a6b45'], ['Sivá', '#8c949c'],
]
export const nameOf = (color: string | undefined) => MARKS.find((x) => x[1] === color)?.[0].toLowerCase()

export const useMark = (id = '') => useStore().settings.marks?.[id]

export function FirmMark({ id, big }: { id?: string; big?: boolean }) {
  const color = useMark(id)
  return color ? <span role="img" aria-label={`Farba: ${nameOf(color)}`} className={`inline-block shrink-0 rounded-full border border-edge ${big ? 'mr-4 size-[0.62em]' : 'mr-2.5 size-3.5'}`} style={{ background: color }} /> : null
}

export const stripe = (color: string | undefined): CSSProperties | undefined => (color ? { boxShadow: `inset 6px 0 ${color}` } : undefined)
