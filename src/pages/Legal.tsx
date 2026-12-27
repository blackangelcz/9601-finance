import { useEffect } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { LEGAL } from '../lib/legal'
import { usePageFade } from '../lib/motion'
import { LegalBody } from '../components/Legal'
import { PageHead, Panel } from '../components/ui'
import ViewMenu from '../components/ViewMenu'

export default function Legal() {
  const { id } = useParams()
  const navigate = useNavigate()
  const page = usePageFade()
  const doc = LEGAL.find((x) => x.id === id) || LEGAL[0]
  useEffect(() => { window.scrollTo(0, 0) }, [doc.id])
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/klient'))
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="glow text-white">
        <div className="relative z-10 mx-auto flex h-19 max-w-[76rem] items-center gap-2 px-4 xwide:px-0"><p className="mr-auto text-[26px] font-extrabold tracking-tight">9601</p><ViewMenu /></div>
      </header>
      <main ref={page} className="sheet pb-14">
        <PageHead title="Právne dokumenty" back={<button type="button" onClick={back} className="mb-2 inline-flex min-h-11 items-center gap-2 font-semibold text-fog hover:text-white"><ArrowLeft size={19} />Späť</button>} />
        <div className="grid items-start gap-5 wide:grid-cols-[21rem_1fr]">
          <Panel className="min-w-0 p-2"><nav aria-label="Právne dokumenty"><ul className="grid sm:grid-cols-2 wide:grid-cols-1">{LEGAL.map((x) => (
            <li key={x.id}><NavLink replace to={`/pravne/${x.id}`} className={`flex min-h-13 flex-col justify-center rounded-lg px-4 py-2 ${x.id === doc.id ? 'bg-brand text-onbrand' : 'hover:bg-brand-soft'}`}><b>{x.title}</b><span className={`hidden text-sm wide:block ${x.id === doc.id ? '' : 'text-muted'}`}>{x.short}</span></NavLink></li>
          ))}<li><Link to="/sluzby/odstupenie" className="flex min-h-13 items-center rounded-lg px-4 py-2 font-bold hover:bg-brand-soft">Odstúpiť od zmluvy</Link></li></ul></nav></Panel>
          <Panel className="min-w-0 p-5 sm:p-8"><h2 className="mb-5 text-[1.75rem] font-bold leading-tight tracking-tight">{doc.title}</h2><LegalBody doc={doc} /></Panel>
        </div>
      </main>
      <footer className="mt-auto bg-paper"><div className="mx-auto flex max-w-[76rem] flex-wrap justify-between gap-2 border-t border-line px-4 py-5 text-sm text-muted xwide:px-0"><span>Ukážka s vymyslenými údajmi klientov</span><a href="https://www.angelodev.eu/" className="hover:text-ink">By: Ondřej Michl</a></div></footer>
    </div>
  )
}
