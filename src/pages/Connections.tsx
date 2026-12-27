import { Download } from 'lucide-react'
import type { ImportEntry, Program } from '../types'
import { actions, liveFirms, toast, useStore } from '../lib/store'
import { dayTime, docCount, entries, plural } from '../lib/format'
import { downloadImport, programOf, PROGRAMS, readyDocs, readyRuns, staffOf } from '../lib/programs'
import { FirmMark } from '../components/FirmMark'
import { Badge, Button, Empty, PageHead, Panel, SheetTitle } from '../components/ui'

const LINKS = [
  ['KROS Fakturácia', 'Faktúry klientov, ktorí ju používajú, cez oficiálne rozhranie KROS.', 'Dá sa napojiť'],
  ['e-faktúra', 'Odoslanie a príjem v XML cez certifikovaného digitálneho poštára. Ten ju zároveň nahlási finančnej správe.', 'Dá sa napojiť'],
  ['Finančná správa', 'Daňové priznania a výkazy ako súbor XML, ktorý skontrolujete a odošlete v eDane.', 'Odosielate vy'],
  ['SMS a e-mail', 'Pripomienky termínu a upozornenia na správy.', 'Dá sa napojiť'],
]
const runCount = (n: number) => plural(n, 'firma', 'firmy', 'firiem')

export default function Connections() {
  const state = useStore()
  const prepare = (program: Program, ids: string[]) => {
    if (!downloadImport(state, { program, ids })) return
    actions.transfer(program, ids)
    toast('Súbor na import sa sťahuje')
  }
  const again = (entry: ImportEntry) => downloadImport(state, entry) || toast('Tieto doklady už v aplikácii nie sú')
  return (
    <>
      <PageHead title="Prepojenia" text="Aplikácia pripraví súbor, vy ho v programe otvoríte cez import. Nič neprepisujete." />
      <div className="grid gap-4 wide:grid-cols-3">{entries(PROGRAMS).map(([id, { name, use, text, action }]) => {
        const payroll = id === 'olymp'
        const ready = payroll ? readyRuns(state) : readyDocs(state, id)
        const clients = liveFirms(state).filter((x) => (payroll ? staffOf(state, x) : programOf(x) === id)).length
        return (
          <section key={id} data-program={id} className="flex flex-col rounded-xl bg-surface p-5 shadow-[0_1px_2px_rgb(6_31_24/0.12)] sm:p-6">
            <h2 className="text-2xl font-bold tracking-tight">{name}</h2>
            <p className="font-semibold">{use}</p>
            <p className="mt-2 text-muted">{text} Klienti: {clients}.</p>
            <p className="mt-6 text-5xl font-bold tracking-tight tabular-nums">{ready.length}</p>
            <p className="mb-5 text-muted">{ready.length ? `Pripravené: ${(payroll ? runCount : docCount)(ready.length)}` : 'Všetko je už prenesené.'}</p>
            <Button className="mt-auto w-full" disabled={!ready.length} onClick={() => prepare(id, ready.map((x) => x.id))}>{action}</Button>
          </section>
        )
      })}</div>
      <p className="mt-3 px-1 text-muted">Vystavené faktúry sa do OMEGY dajú naimportovať hneď. Ostatné súbory sú zatiaľ ukážkové, ich tvar doplníme podľa vzoru z vašich programov.</p>
      {state.imports.length > 0 && <><SheetTitle>Pripravené súbory</SheetTitle><Panel><ul className="divide-y divide-line">{state.imports.slice(0, 8).map((x) => <li key={x.id} className="flex items-center gap-4 px-5 py-3.5 sm:px-6"><span className="min-w-0 flex-1"><b className="block text-lg">{PROGRAMS[x.program].name}</b><span className="text-muted">{(x.program === 'olymp' ? runCount : docCount)(x.ids.length)}, {dayTime(x.at)}</span></span><button type="button" aria-label={`Stiahnuť znova: ${PROGRAMS[x.program].name}`} onClick={() => again(x)} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-brand-soft"><Download size={20} /></button></li>)}</ul></Panel></>}
      <SheetTitle>Ďalšie možnosti</SheetTitle>
      <Panel><ul className="divide-y divide-line">{LINKS.map(([name, text, label]) => <li key={name} className="flex flex-wrap items-center gap-3 px-5 py-4 sm:px-6"><div className="min-w-56 flex-1"><b className="font-semibold">{name}</b><p className="text-sm text-muted">{text}</p></div><Badge tone={label === 'Dá sa napojiť' ? 'green' : 'grey'}>{label}</Badge></li>)}</ul></Panel>
      <SheetTitle>Upozornenia z ukážky</SheetTitle>
      <Panel>{state.outbox.length ? <ul className="divide-y divide-line">{state.outbox.map((x) => <li key={x.id} className="px-5 py-3 sm:px-6"><p><b>{x.type}</b> pre {x.firmId && <FirmMark id={x.firmId} />}{x.name || state.firms.find((f) => f.id === x.firmId)?.name}, {dayTime(x.at)}</p><p className="text-sm text-muted">{x.text}</p></li>)}</ul> : <Empty title="Zatiaľ žiadne">Objavia sa tu SMS a e-maily, ktoré by odišli.</Empty>}</Panel>
    </>
  )
}
