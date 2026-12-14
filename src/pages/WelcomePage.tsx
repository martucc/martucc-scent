// Guida al primo avvio: cosa fa l'app, chiave del catalogo, import della collezione.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../state/store'
import { testKey } from '../services/scentrev'
import { useImportFile, AddSheet } from '../components/collection'
import { Button, Label, Spinner, cx } from '../components/ui'

export default function WelcomePage() {
  const { data, dispatch } = useStore()
  const nav = useNavigate()
  const [step, setStep] = useState(0)
  const [k, setK] = useState(data.settings?.scentrevKey ?? '')
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState(false)
  const imp = useImportFile((m) => {
    if (m.startsWith('Importati')) nav('/collezione', { replace: true })
    else setStatus({ ok: false, text: m })
  })
  const finish = () => {
    dispatch({ type: 'patch', patch: { onboarded: true } })
    nav('/', { replace: true })
  }

  return (
    <div className="rise flex min-h-[calc(100vh-6rem)] flex-col pb-8">
      {imp.input}
      <div className="flex justify-center gap-2 pt-2">
        {[0, 1, 2].map((i) => (
          <span key={i} className={cx('h-1.5 rounded-full transition-all', i === step ? 'w-8 bg-gold' : 'w-1.5 bg-raised')} />
        ))}
      </div>

      {step === 0 && (
        <div key="s0" className="rise flex flex-1 flex-col">
          <div className="mt-14 flex flex-col items-center text-center">
            <img src="./icon-512.png" alt="" className="h-28 w-28 rounded-[30px] shadow-[0_20px_50px_-15px_rgb(0_0_0/0.9)]" />
            <h1 className="display mt-8 text-[36px]">Martucc Scent</h1>
            <p className="mt-2 text-[19px] text-muted">Il profumo giusto, ogni giorno.</p>
          </div>
          <div className="mt-12 space-y-5">
            <Feature icon="☀️" title="Il consiglio di oggi" text="In base a meteo, occasione e outfit, con quanti spruzzi." />
            <Feature icon="🧴" title="La tua collezione, con i dati veri" text="Note, accordi, durata e scia dalla community di ScentRev." />
            <Feature icon="✦" title="Il tuo prossimo profumo" text="Proposte precise, scelte partendo da quelli che ami." />
          </div>
          <div className="mt-auto pt-10">
            <Button className="w-full" onClick={() => setStep(1)}>
              Inizia
            </Button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div key="s1" className="rise flex flex-1 flex-col">
          <p className="mt-12 text-[44px]">🔑</p>
          <h1 className="display mt-3 text-[32px]">Collega il catalogo</h1>
          <p className="mt-3 text-[17px] leading-relaxed text-muted">
            ScentRev conosce 126.000 profumi. Con la tua chiave gratuita (da <span className="text-gold">mcp.scentrev.com</span>) l'app prende note, accordi e durata dei tuoi profumi e cerca il prossimo. La chiave resta solo su questo telefono.
          </p>
          <div className="mt-8">
            <Label>Chiave ScentRev</Label>
            <input className="field font-mono text-[15px]" value={k} onChange={(e) => setK(e.target.value.trim())} placeholder="frag_live_…" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          </div>
          {status && <p className={cx('mt-3 text-[15px]', status.ok ? 'text-good' : 'text-bad')}>{status.text}</p>}
          <div className="mt-auto space-y-3 pt-10">
            <Button
              className="w-full"
              disabled={!k || busy}
              onClick={async () => {
                setBusy(true)
                setStatus(null)
                try {
                  await testKey(k)
                  dispatch({ type: 'setSettings', settings: { scentrevKey: k } })
                  setStatus({ ok: true, text: 'Funziona.' })
                  setStep(2)
                } catch (e) {
                  setStatus({ ok: false, text: (e as Error).message })
                } finally {
                  setBusy(false)
                }
              }}
            >
              {busy ? (
                <span className="flex items-center justify-center gap-2">
                  <Spinner className="h-4 w-4 border-black/25 border-t-black" /> Provo la chiave…
                </span>
              ) : (
                'Verifica e continua'
              )}
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => setStep(2)}>
              Lo faccio dopo
            </Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div key="s2" className="rise flex flex-1 flex-col">
          <p className="mt-12 text-[44px]">🧴</p>
          <h1 className="display mt-3 text-[32px]">I tuoi profumi</h1>
          <p className="mt-3 text-[17px] leading-relaxed text-muted">
            Hai già il file con la tua collezione? Importalo: poi l'app cerca ogni profumo nel catalogo e ti mostra cosa ha trovato. Altrimenti aggiungili uno alla volta.
          </p>
          {status && !status.ok && <p className="mt-4 text-[15px] text-bad">{status.text}</p>}
          <div className="mt-auto space-y-3 pt-10">
            <Button className="w-full" onClick={imp.open}>
              Importa il file
            </Button>
            <Button variant="secondary" className="w-full" onClick={() => setAdding(true)}>
              Aggiungi un profumo
            </Button>
            <Button variant="ghost" className="w-full" onClick={finish}>
              Più tardi
            </Button>
          </div>
        </div>
      )}
      <AddSheet
        open={adding}
        onClose={() => setAdding(false)}
        onImport={() => {
          setAdding(false)
          imp.open()
        }}
      />
    </div>
  )
}

function Feature({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div className="flex gap-4">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-surface text-[22px]">{icon}</span>
      <div>
        <p className="text-[18px] font-semibold">{title}</p>
        <p className="mt-0.5 text-[16px] leading-snug text-muted">{text}</p>
      </div>
    </div>
  )
}
