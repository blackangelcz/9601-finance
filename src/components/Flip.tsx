import { useState } from 'react'

export default function Flip({ value, className = '' }: { value: number | null | undefined; className?: string }) {
  const [shown, setShown] = useState(value)
  const moving = shown !== value
  return (
    <span className={`flap ${className}`}>
      <i className="top">{value}</i>
      <i className="low">{shown}</i>
      {moving && <i key={`a${value}`} className="top fall" aria-hidden>{shown}</i>}
      {moving && <i key={`b${value}`} className="low land" aria-hidden onAnimationEnd={() => setShown(value)}>{value}</i>}
    </span>
  )
}
