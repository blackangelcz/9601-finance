import { useLayoutEffect, useRef } from 'react'
import { toRgb } from '../lib/theme'

type Point = number[]
type Shape = 'page' | 'head'
interface Bead {
  x: number
  y: number
  spread: number
}
interface Joint extends Bead {
  nx: number
  ny: number
}

const STEPS = 44
const COOL = [86, 170, 255]
const SHAPES: Record<Shape, Point[][]> = {
  page: [
    [[1.12, -0.25, 0.2], [0.82, 0.05, 0.13], [0.5, 0.36, 0.035], [0.47, 0.6, 0.03], [0.68, 0.84, 0.14], [0.86, 1.25, 0.26]],
    [[0.9, -0.3, 0.24], [0.5, 0.02, 0.12], [0.1, 0.32, 0.04], [0.06, 0.6, 0.05], [0.24, 0.86, 0.15], [0.5, 1.3, 0.26]],
    [[-0.15, 0.2, 0.2], [0.2, 0.36, 0.1], [0.52, 0.5, 0.05], [0.74, 0.46, 0.06], [0.94, 0.62, 0.14], [1.15, 0.95, 0.24]],
  ],
  head: [[[-0.12, 1.5, 0.34], [0.08, 0.98, 0.14], [0.27, 0.74, 0.05], [0.44, 0.3, 0.07], [0.7, 0.02, 0.2], [1.1, -0.2, 0.4]]],
}

const read = (name: string) => {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim()
  return toRgb(value.length === 4 ? `#${[...value.slice(1)].map((x) => x + x).join('')}` : value)
}
const blend = (a: number[], b: number[], share: number) => a.map((x, i) => Math.round(x + (b[i] - x) * share))
const curve = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)

function pointsAt(shapes: Point[][], progress: number) {
  const at = progress * (shapes.length - 1)
  const from = Math.min(Math.floor(at), Math.max(0, shapes.length - 2))
  const to = shapes[from + 1] || shapes[from]
  return shapes[from].map((p, i) => p.map((x, k) => x + (to[i][k] - x) * (at - from)))
}

function spine(points: Point[], width: number, height: number, time: number): Joint[] {
  const out: Bead[] = []
  for (let i = 0; i <= STEPS; i++) {
    const at = (i / STEPS) * (points.length - 1)
    const k = Math.min(Math.floor(at), points.length - 2)
    const [a, b, c, d] = [k - 1, k, k + 1, k + 2].map((n) => points[Math.min(points.length - 1, Math.max(0, n))])
    const [x, y, spread] = [0, 1, 2].map((n) => curve(a[n], b[n], c[n], d[n], at - k))
    out.push({ x: x * width, y: (y + Math.sin(time * 0.28 + at) * 0.018) * height, spread: Math.max(0.012, spread) * Math.min(width, height * 1.6) })
  }
  return out.map((p, i) => {
    const a = out[Math.max(0, i - 1)]
    const b = out[Math.min(STEPS, i + 1)]
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
    return { ...p, nx: -(b.y - a.y) / length, ny: (b.x - a.x) / length }
  })
}

function strand(ctx: CanvasRenderingContext2D, line: Joint[], offset: number, time: number, seed: number, ratio: number) {
  const at = (i: number) => {
    const p = line[i]
    const shift = (offset + Math.sin(time * 0.45 + i * 0.13 + seed) * 0.17 + Math.sin(time * 0.21 - i * 0.07 + seed * 2.3) * 0.12) * p.spread
    return [(p.x + p.nx * shift) * ratio, (p.y + p.ny * shift) * ratio]
  }
  let [x, y] = at(0)
  ctx.beginPath()
  ctx.moveTo(x, y)
  for (let i = 1; i < line.length; i++) {
    const [nx, ny] = at(i)
    ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2)
    x = nx
    y = ny
  }
  ctx.stroke()
}

export default function Stream({ shape = 'head', fixed }: { shape?: Shape; fixed?: boolean }) {
  const box = useRef<HTMLDivElement>(null!)
  useLayoutEffect(() => {
    const root = box.current
    const [soft, fine] = [...root.children] as HTMLCanvasElement[]
    const [glow, ink] = [soft, fine].map((x) => x.getContext('2d')!)
    let width = 1
    let height = 1
    let strands = fixed ? 38 : 26
    let seen = true
    let frame = 0
    let last = 0
    let count = 0
    let cost = 0
    let place: number | null = null
    let colors: number[][] = []
    const tint = () => {
      const [signal, mint] = [read('signal'), read('mint')]
      colors = [signal, signal, mint, blend(signal, COOL, 0.62), blend(signal, [255, 255, 255], 0.55)]
    }
    const draw = (now: number) => {
      const time = now / 1000
      const range = document.documentElement.scrollHeight - window.innerHeight
      const target = fixed && range > 0 ? Math.min(1, window.scrollY / range) : 0
      place = place === null ? target : place + (target - place) * 0.12
      const line = spine(pointsAt(SHAPES[shape], place), width, height, time)
      const ratio = soft.width / width
      glow.clearRect(0, 0, soft.width, soft.height)
      ink.clearRect(0, 0, fine.width, fine.height)
      glow.globalCompositeOperation = ink.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 12; i++) {
        const [r, g, b] = colors[i % 4]
        glow.strokeStyle = `rgba(${r},${g},${b},0.085)`
        glow.lineWidth = 2 + (i % 4) * 3
        strand(glow, line, (i / 11) * 2 - 1, time, i, ratio)
      }
      const scale = fine.width / width
      for (let i = 0; i < strands; i++) {
        const [r, g, b] = colors[i % colors.length]
        ink.strokeStyle = `rgba(${r},${g},${b},${0.13 + 0.2 * Math.abs(Math.sin(i * 2.7))})`
        ink.lineWidth = (0.8 + (i % 3) * 0.5) * scale
        strand(ink, line, Math.sin(i * 1.9), time, i * 0.9, scale)
      }
      for (let i = 0; i < 16; i++) {
        const p = line[Math.floor(((time * 0.035 * (1 + (i % 4) * 0.3) + i / 16) % 1) * STEPS)]
        const shift = Math.sin(i * 5.1 + time * 0.3) * p.spread
        const [r, g, b] = colors[4]
        ink.fillStyle = `rgba(${r},${g},${b},${0.35 + 0.3 * Math.sin(time + i)})`
        ink.beginPath()
        ink.arc((p.x + p.nx * shift) * scale, (p.y + p.ny * shift) * scale, (1 + (i % 3) * 0.6) * scale, 0, 7)
        ink.fill()
      }
    }
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (!seen || now - last < (fixed ? 30 : 60)) return
      last = now
      if (++count % 30 === 0) {
        tint()
        if (cost / 30 > 9 && strands > 14) strands -= 8
        cost = 0
      }
      const start = performance.now()
      draw(now)
      cost += performance.now() - start
    }
    const fit = () => {
      const next = [root.clientWidth || 1, root.clientHeight || 1]
      if (next[0] === width && next[1] === height) return
      ;[width, height] = next
      const sharp = Math.min(1, (fixed ? 1500 : 1000) / width)
      Object.assign(fine, { width: Math.round(width * sharp), height: Math.round(height * sharp) })
      Object.assign(soft, { width: Math.max(8, Math.round(width / 14)), height: Math.max(8, Math.round(height / 14)) })
      draw(performance.now())
    }
    tint()
    fit()
    const size = new ResizeObserver(fit)
    const view = new IntersectionObserver(([x]) => { seen = x.isIntersecting })
    size.observe(root)
    view.observe(root)
    window.addEventListener('themepaint', tint)
    frame = requestAnimationFrame(tick)
    return () => {
      window.removeEventListener('themepaint', tint)
      cancelAnimationFrame(frame)
      size.disconnect()
      view.disconnect()
    }
  }, [shape, fixed])
  return <div ref={box} aria-hidden className={`stream ${fixed ? 'stream-page' : 'stream-head'}`}><canvas /><canvas /></div>
}
