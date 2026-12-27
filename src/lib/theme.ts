import { useLayoutEffect } from 'react'
import type { Theme } from '../types'

type Rgb = number[]
type Tokens = Record<string, Rgb>
type Paint = Pick<Theme, 'deep' | 'accent'>

const WHITE: Rgb = [255, 255, 255]
const BLACK: Rgb = [0, 0, 0]

export const PRESETS: (Theme & { name: string })[] = [
  { id: 'lime', name: 'Limetka', deep: '#0a0c08', accent: '#c6f54a' },
  { id: 'emerald', name: 'Smaragd', deep: '#061f18', accent: '#29a87a' },
  { id: 'ocean', name: 'Oceán', deep: '#071a30', accent: '#3b93e6' },
  { id: 'lavender', name: 'Levanduľa', deep: '#1c1236', accent: '#9b7bf0' },
  { id: 'apricot', name: 'Marhuľa', deep: '#2a1510', accent: '#f0834a' },
  { id: 'graphite', name: 'Grafit a zlato', deep: '#17191d', accent: '#d9ab4a' },
]

const PRINTED = PRESETS.find((x) => x.id === 'emerald')!

export const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
export const toHex = (rgb: Rgb) => `#${rgb.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`
const mix = (a: Rgb, b: Rgb, share: number) => a.map((x, i) => Math.round(x + (b[i] - x) * share))
const light = (rgb: Rgb) => rgb.map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((sum, x, i) => sum + x * [0.2126, 0.7152, 0.0722][i], 0)

export function contrast(a: Rgb, b: Rgb) {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

function fit(color: Rgb, against: Rgb, least: number, toward: Rgb) {
  for (let share = 0; share < 1; share += 0.04) {
    const next = mix(color, toward, share)
    if (contrast(next, against) >= least) return next
  }
  return toward
}

const textOn = (color: Rgb, deep: Rgb) => [deep, WHITE, BLACK].find((x) => contrast(color, x) >= 4.5)!
const hoverOf = (color: Rgb, text: Rgb) => mix(color, text === WHITE ? BLACK : WHITE, 0.14)

export function tokensOf({ deep: deepHex, accent: accentHex }: Paint) {
  const accent = toRgb(accentHex)
  const deep = fit(toRgb(deepHex), WHITE, 13, BLACK)
  const signal = fit(accent, WHITE, 1.5, BLACK)
  const mid = fit(mix(deep, accent, 0.45), WHITE, 7.5, deep)
  const vivid = contrast(accent, deep) >= 12
  const mint = vivid ? fit(mix(accent, deep, 0.34), deep, 6.5, WHITE) : fit(mix(accent, WHITE, 0.5), deep, 8, WHITE)
  const pale = mix(accent, WHITE, 0.84)
  const paper = mix(WHITE, accent, 0.07)
  const onsignal = textOn(signal, deep)
  const income = vivid ? accent : fit(fit(accent, deep, 3, WHITE), pale, 1.8, deep)
  const expense = vivid ? fit(mix(WHITE, deep, 0.35), income, 1.8, deep) : pale
  const surface = mix(deep, WHITE, 0.055)
  const ring = fit(fit(accent, WHITE, 3, BLACK), deep, 3, WHITE)
  const both: Tokens = {
    coal: deep, 'coal-2': mix(deep, WHITE, 0.09), 'coal-line': mix(deep, WHITE, 0.22), night: deep, fog: fit(mix(WHITE, accent, 0.25), mid, 4.8, WHITE),
    mid, mint, pale, signal, 'signal-hover': hoverOf(signal, onsignal), onsignal, income, expense, ring,
  }
  const day: Tokens = {
    paper, desk: mix(WHITE, mid, 0.24), edge: mix(WHITE, mid, 0.48), ink: deep, muted: fit(mix(deep, WHITE, 0.32), paper, 6, deep), line: mix(WHITE, mid, 0.18),
    brand: mid, 'brand-dark': mix(mid, deep, 0.45), 'brand-soft': pale, ok: mid, 'ok-soft': mix(accent, WHITE, 0.72), wait: fit(mix(deep, accent, 0.3), pale, 6, deep), 'wait-soft': pale,
  }
  const dark: Tokens = {
    paper: mix(deep, BLACK, 0.45), surface, desk: mix(deep, BLACK, 0.2), edge: mix(deep, WHITE, 0.36), ink: mix(WHITE, accent, 0.06), muted: fit(mix(WHITE, accent, 0.3), surface, 6.5, WHITE), line: mix(surface, WHITE, 0.12),
    brand: mint, 'brand-dark': mix(mint, WHITE, 0.35), onbrand: deep, 'brand-soft': mid, ok: mint, 'ok-soft': mix(deep, mid, 0.75), wait: pale, 'wait-soft': mix(deep, mid, 0.75), signal: fit(signal, surface, 1.5, WHITE),
  }
  if (vivid) Object.assign(dark, { signal: accent, brand: accent, 'brand-dark': hoverOf(accent, deep), 'brand-soft': mix(deep, WHITE, 0.13), ok: accent })
  dark.onsignal = textOn(dark.signal, deep)
  dark['signal-hover'] = hoverOf(dark.signal, dark.onsignal)
  return { day: { ...both, ...day }, dark }
}

const css = (tokens: Tokens) => Object.entries(tokens).map(([key, value]) => `--color-${key}:${toHex(value)}`).join(';')
const sheet = document.head.appendChild(document.createElement('style'))
const bar = document.querySelector('meta[name=theme-color]')
let base: Theme | null = null
let preview: Theme | null = null

function paint() {
  const theme = preview || base || PRESETS[0]
  const custom = theme.deep !== PRINTED.deep || theme.accent !== PRINTED.accent
  const tokens = custom ? tokensOf(theme) : null
  sheet.textContent = tokens ? `html:root{${css(tokens.day)}}html:root[data-dark]{${css(tokens.dark)}}` : ''
  document.head.append(sheet)
  bar?.setAttribute('content', tokens ? toHex(tokens.day.coal) : PRINTED.deep)
  window.dispatchEvent(new Event('themepaint'))
}

function setTheme(theme: Theme | null | undefined) {
  base = theme || null
  paint()
}

export function useTheme(theme: Theme | null | undefined) {
  useLayoutEffect(() => {
    setTheme(theme)
    return () => setTheme(null)
  }, [theme?.id, theme?.deep, theme?.accent])
}

export function previewTheme(theme: Theme | null) {
  preview = theme
  paint()
}

paint()
