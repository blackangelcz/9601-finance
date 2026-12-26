import { useState } from 'react'
import { Checkbox, Problem } from './fields'
import { Modal } from './ui'
import { LEGAL, LEGAL_VERSION, PROVIDER } from '../lib/legal'

const PROVIDER_ROWS = [['Obchodná firma', PROVIDER.name], ['Sídlo', PROVIDER.address], ['IČO', PROVIDER.ico], ['DIČ / IČ DPH', PROVIDER.vat], ['E-mail', PROVIDER.email]]

export const Provider = () => (
  <>
    <dl className="grid gap-5 sm:grid-cols-2">{PROVIDER_ROWS.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-[0.9375rem] text-muted">{k}</dt><dd className="break-words text-lg font-bold">{v}</dd></div>)}</dl>
    <p className="mt-6 border-t border-line pt-5"><span className="block text-[0.9375rem] text-muted">Vývoj a technická realizácia</span><a href="https://www.angelodev.eu/" className="inline-flex min-h-11 items-center text-lg font-bold underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink">Ondřej Michl</a></p>
  </>
)

export function LegalBody({ doc }) {
  if (doc.provider) return <Provider />
  return (
    <>
      <p className="rounded-lg bg-brand-soft px-4 py-3">Návrh textu, verzia {LEGAL_VERSION}. Pred spustením ho skontroluje právnik.</p>
      {doc.sections.map(([title, parts]) => (
        <section key={title} className="mt-7">
          <h3 className="text-xl font-bold tracking-tight">{title}</h3>
          {parts.map((x) => Array.isArray(x)
            ? <ul key={x[0]} className="mt-2 grid list-disc gap-1.5 pl-6">{x.map((y) => <li key={y}>{y}</li>)}</ul>
            : <p key={x} className="mt-2 break-words">{x}</p>)}
        </section>
      ))}
    </>
  )
}

export function LegalLinks({ ids }) {
  const [open, setOpen] = useState(null)
  return (
    <>
      <div className="flex flex-wrap gap-x-5">{ids.map((id) => <button key={id} type="button" onClick={() => setOpen(id)} className="min-h-11 text-left font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink">{LEGAL.find((x) => x.id === id).title}</button>)}</div>
      {open && <Modal wide title={LEGAL.find((x) => x.id === open).title} onClose={() => setOpen(null)}><LegalBody doc={LEGAL.find((x) => x.id === open)} /></Modal>}
    </>
  )
}

export const Consent = ({ label, checked, onChange, missing, ids }) => (
  <div>
    <Checkbox label={label} checked={checked} onChange={onChange} />
    {missing && !checked && <Problem>Bez potvrdenia nemôžeme pokračovať.</Problem>}
    <LegalLinks ids={ids} />
  </div>
)
