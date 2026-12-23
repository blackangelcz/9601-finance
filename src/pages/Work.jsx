import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Download } from 'lucide-react'
import { actions, queueOf, toast, useStore } from '../lib/store'
import { docCount } from '../lib/format'
import { canPreview, docImage, downloadDoc } from '../lib/files'
import { Button, PageHead, Panel } from '../components/ui'
import { Form } from '../components/fields'
import { DocFields, normalize } from '../components/docs'

function Editor({ doc, firm, last }) {
  const [form, setForm] = useState({ ...doc })
  const post = (e) => {
    e.preventDefault()
    const { status, subId, ...patch } = normalize(form)
    actions.editDoc(doc.id, patch)
    actions.postDoc(doc.id)
  }
  return (
    <div className="grid lg:grid-cols-[1.1fr_1fr]">
      <div className="grid min-h-72 place-items-center bg-[#cfd6db] p-4 sm:p-7 lg:rounded-bl-xl">
        {canPreview(doc) ? <img src={docImage(doc, firm.name)} alt={`Doklad: ${doc.name}`} className="max-h-[68dvh] w-auto shadow-lg" /> : <p className="break-all text-center">{doc.file.name}<br />Náhľad tohto súboru ukážka nezobrazuje.</p>}
      </div>
      <Form onSubmit={post} className="flex flex-col gap-6 p-5 sm:p-7">
        <DocFields value={form} onChange={setForm} />
        <div className="mt-auto grid gap-3">
          <Button big type="submit" icon={Check} className="w-full">{last ? 'Zaúčtovať a dokončiť' : 'Zaúčtovať a ďalší'}</Button>
          <Button variant="plain" icon={Download} className="w-full" onClick={() => downloadDoc(doc, firm.name) || toast('Tento súbor je v ukážke uložený len ako názov.')}>Stiahnuť doklad</Button>
        </div>
      </Form>
    </div>
  )
}

export default function Work() {
  const { id } = useParams()
  const state = useStore()
  const navigate = useNavigate()
  const [picked, setPicked] = useState(null)
  const sub = state.subs.find((x) => x.id === id)
  const status = sub?.status
  useEffect(() => { if (status === 'waiting') actions.startSub(id) }, [id, status])
  if (!sub) return <Navigate to="/admin/poradovnik" replace />
  const firm = state.firms.find((x) => x.id === sub.firmId)
  const docs = state.docs.filter((x) => x.subId === id)
  const open = docs.filter((x) => x.status !== 'posted')
  const doc = open.find((x) => x.id === picked) || open[0]
  const queue = queueOf(state)
  const next = [...queue.onTime, ...queue.late].find((x) => x.id !== id)
  const back = <Link to="/admin/poradovnik" className="mb-2 inline-flex min-h-11 items-center gap-2 font-semibold text-fog hover:text-white"><ArrowLeft size={19} />Poradovník</Link>
  return (
    <>
      <PageHead title={firm.name} back={back} text={doc ? `Zostáva zaúčtovať: ${docCount(open.length)}` : 'Všetko je zaúčtované'} hero={<div className="h-2" />} />
      <Panel>
        {doc ? (
          <>
            <div className="flex gap-2 overflow-x-auto border-b border-line p-3">{docs.map((x) => <button key={x.id} type="button" disabled={x.status === 'posted'} aria-pressed={x.id === doc.id} onClick={() => setPicked(x.id)} className={`flex min-h-12 shrink-0 items-center gap-2 rounded-lg px-4 font-semibold ${x.id === doc.id ? 'bg-coal text-white' : x.status === 'posted' ? 'text-ok' : 'hover:bg-paper'}`}>{x.status === 'posted' && <Check size={18} aria-label="Zaúčtované" />}{x.name}</button>)}</div>
            <Editor key={doc.id} doc={doc} firm={firm} last={open.length === 1} />
          </>
        ) : (
          <div className="rise grid justify-items-center px-5 py-16 text-center">
            <span className="grid size-24 place-items-center rounded-full bg-ok-soft text-ok"><svg viewBox="0 0 48 48" className="size-14" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path className="draw" d="M11 25l9 9 17-20" /></svg></span>
            <h2 className="mt-5 text-3xl font-bold tracking-tight">Hotovo</h2>
            <p className="mb-7 mt-1 text-muted">{firm.name} má doklady zaúčtované a dostane oznámenie.</p>
            {next ? <Button big icon={ArrowRight} className="justify-self-center" onClick={() => navigate(`/admin/spracovanie/${next.id}`)}>Ďalší: {state.firms.find((x) => x.id === next.firmId).name}</Button> : <Button big className="justify-self-center" onClick={() => navigate('/admin')}>Späť na prehľad</Button>}
          </div>
        )}
      </Panel>
    </>
  )
}
