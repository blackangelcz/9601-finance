import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Download, Scale, UserX } from 'lucide-react'
import type { User } from '../types'
import { actions, toast, useStore } from '../lib/store'
import { day } from '../lib/format'
import { downloadZip } from '../lib/files'
import { Button, Confirm, Panel, SheetTitle } from './ui'

const row = 'flex w-full flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 text-left sm:px-6'

export default function OwnData({ user }: { user: User }) {
  const state = useStore()
  const [asking, setAsking] = useState(false)
  const firms = state.firms.filter((x) => x.owner === user.id)
  const mine = (x: { firmId: string }) => firms.some((f) => f.id === x.firmId)
  const save = () => {
    const docs = state.docs.filter(mine)
    const { theme, ...person } = user
    downloadZip(docs, firms, `moje-udaje-${user.name}`, { osoba: person, firmy: firms, zamestnanci: state.employees.filter(mine), mzdy: state.runs.filter(mine), spravy: state.messages.filter(mine), pristupy: state.access.filter(mine) })
    actions.logAccess(firms[0].id, 'client', 'Stiahnutie všetkých údajov')
    toast('Vaše údaje sa sťahujú')
  }
  return (
    <>
      <SheetTitle>Vaše údaje a dokumenty</SheetTitle>
      <Panel className="divide-y divide-line overflow-hidden">
        <Link to="/pravne" className={`${row} flex-nowrap! hover:bg-paper`}><Scale size={24} className="shrink-0" aria-hidden /><span className="min-w-0 flex-1"><b className="block text-lg">Právne dokumenty</b><span className="text-muted">{user.consent ? `Potvrdili ste ich ${day(user.consent.at)}, verzia ${user.consent.version}` : 'Podmienky, ochrana údajov a prevádzkovateľ'}</span></span><ChevronRight size={22} className="shrink-0" aria-hidden /></Link>
        <div className={row}><Download size={24} aria-hidden /><span className="min-w-44 flex-1"><b className="block text-lg">Stiahnuť moje údaje</b><span className="text-muted">Všetko, čo o vás aplikácia má, v jednom súbore</span></span><Button variant="plain" onClick={save}>Stiahnuť</Button></div>
        <div className={row}><UserX size={24} aria-hidden /><span className="min-w-44 flex-1"><b className="block text-lg">Zrušiť účet</b><span className="text-muted">{user.closing ? `Požiadali ste ${day(user.closing)}. Účtovníčka sa vám ozve.` : 'Účtovné doklady musíme archivovať, ostatné vymažeme'}</span></span>{user.closing ? <Button variant="plain" onClick={() => { actions.keepAccount(user.id); toast('Žiadosť je zrušená, účet zostáva') }}>Vziať späť</Button> : <Button variant="plain" onClick={() => setAsking(true)}>Požiadať o zrušenie</Button>}</div>
      </Panel>
      {asking && <Confirm title="Požiadať o zrušenie účtu?" text="Žiadosť dostane účtovníčka. Po vybavení sa už neprihlásite a vymažeme vaše kontakty, kartu, správy a neodoslané doklady. Odoslané doklady a mzdy zostanú v archíve podľa zákona." action="Požiadať o zrušenie" onYes={() => { actions.askClosing(user.id); setAsking(false); toast('Žiadosť je u účtovníčky') }} onClose={() => setAsking(false)} />}
    </>
  )
}
