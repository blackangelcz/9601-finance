import { useEffect, useState } from 'react'

const DIGITS = [...'0123456789']
const WIDTHS = [0.652, 0.376, 0.571, 0.605, 0.677, 0.65, 0.637, 0.535, 0.648, 0.615]

function Digit({ value }: { value: number }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(value))
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <span className="roll" style={{ width: `${WIDTHS[shown]}em` }}><span style={{ transform: `translateY(${shown * -10}%)` }}>{DIGITS.map((x) => <span key={x}>{x}</span>)}</span></span>
}

export default function Roll({ text, className = '' }: { text: string; className?: string }) {
  const chars = [...text]
  return (
    <span className={`tabular-nums ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="inline-flex whitespace-pre">{chars.map((x, i) => (/\d/.test(x) ? <Digit key={chars.length - i} value={Number(x)} /> : <span key={chars.length - i}>{x}</span>))}</span>
    </span>
  )
}
