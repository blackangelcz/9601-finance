import type { Firm, Slip, State } from '../types'
import { ownFirms } from './store'
import { isoDay, maskCard, monthName, periodOf } from './format'

export function samplesFor(state: State, firm: Firm, today: Date): { id: string; label: string; slip: Slip }[] {
  const other = ownFirms(state, firm).find((x) => x.id !== firm.id && x.card)
  const before = new Date(today.getFullYear(), today.getMonth(), 0)
  return [
    { id: 'card', label: 'Platba kartou', slip: { cat: 'receipts', kind: null, name: 'Bloček – kancelárske potreby', partner: 'Papiernictvo Ukážka', number: 'B-7780', amount: 24.6, date: isoDay(today), pay: 'card', card: firm.card || '5518' } },
    { id: 'cash', label: 'Platba v hotovosti', slip: { cat: 'cash', kind: 'in', name: 'Bloček – parkovné', partner: 'Parkovisko Ukážka', number: 'P-2093', amount: 6.5, date: isoDay(before), pay: 'cash', card: '' } },
    { id: 'other', label: other ? 'Karta druhej firmy' : 'Neznáma karta', slip: { cat: 'receipts', kind: null, name: 'Bloček – fotopapier', partner: 'Fotopotreby Vzor', number: 'F-318', amount: 41.9, date: isoDay(today), pay: 'card', card: other?.card || '6310' } },
  ]
}

export function recognise(state: State, firm: Firm, slip: Slip, today: Date) {
  const owner = slip.pay === 'card' ? ownFirms(state, firm).find((x) => x.card === slip.card) : null
  const notes: string[] = []
  if (slip.pay === 'cash') notes.push('Platené v hotovosti, preto patrí do Pokladne.')
  else if (owner) notes.push(`Karta ${maskCard(slip.card)} patrí firme ${owner.name}.`)
  else notes.push(`Kartu ${maskCard(slip.card)} nepoznáme. Skontrolujte, či je to firemný nákup. Firemnú kartu zadáte v časti Účet.`)
  const date = new Date(slip.date)
  if (periodOf(date) !== periodOf(today)) notes.push(`Podľa dátumu ho zaradíme do mesiaca ${monthName(date)}.`)
  return { firmId: owner?.id || firm.id, notes, unknown: slip.pay === 'card' && !owner }
}
