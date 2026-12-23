import { useEffect, useState } from 'react'

const DIGITS = [...'0123456789']

function Digit({ value }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(value))
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <span className="roll"><span style={{ transform: `translateY(${shown * -10}%)` }}>{DIGITS.map((x) => <span key={x}>{x}</span>)}</span></span>
}

export default function Roll({ text, className = '' }) {
  const chars = [...text]
  return (
    <span className={`tabular-nums ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="inline-flex whitespace-pre">{chars.map((x, i) => (/\d/.test(x) ? <Digit key={chars.length - i} value={Number(x)} /> : <span key={chars.length - i}>{x}</span>))}</span>
    </span>
  )
}
