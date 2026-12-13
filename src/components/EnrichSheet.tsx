import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../state/store'
import { enrichFromCatalog, needsCatalog, type EnrichOutcome } from '../services/enrich'
import { Bar, Button, Sheet, cx } from './ui'

/** Completa automaticamente dal catalogo tutti i profumi che ne hanno bisogno, mostrando l'avanzamento. */
export function EnrichSheet({ onClose }: { onClose: () => void }) {
  const { data, dispatch } = useStore()
  const key = data.settings?.scentrevKey
  const [done, setDone] = useState(0)
  const [total, setTotal] = useState(() => data.perfumes.filter(needsCatalog).length)
  const [log, setLog] = useState<EnrichOutcome[]>([])
  const [running, setRunning] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (!key || started.current) return
    started.current = true
    setRunning(true)
    enrichFromCatalog(
      key,
      data.perfumes,
      (p) => dispatch({ type: 'upsertPerfume', perfume: p }),
      (d, t, o) => {
        setDone(d)
        setTotal(t)
        setLog((l) => [...l, o])
      },
    ).finally(() => setRunning(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const ok = log.filter((l) => l.status === 'ok').length
  return (
    <Sheet open onClose={onClose} title="Completa dal catalogo">
      {!key ? (
        <div className="space-y-4">
          <p className="text-[16px] text-muted">Per prendere note e famiglie in automatico serve la chiave ScentRev. Inseriscila una volta nel Catalogo, poi torna qui.</p>
          <Link to="/catalogo">
            <Button className="w-full">Vai al Catalogo</Button>
          </Link>
        </div>
      ) : total === 0 && !running ? (
        <p className="text-[16px] text-muted">Tutti i profumi sono già completi.</p>
      ) : (
        <div className="space-y-4">
          <div>
            <div className="mb-2 flex justify-between text-[16px]">
              <span>{running ? 'Cerco nel catalogo…' : 'Finito'}</span>
              <span className="tabular-nums text-muted">
                {done}/{total}
              </span>
            </div>
            <Bar value={done} max={Math.max(1, total)} />
            {!running && (
              <p className="mt-3 text-[15px] text-muted">
                {ok} completati. {log.length - ok > 0 ? 'Quelli da controllare li sistemi dalla loro scheda con "Completa dal catalogo".' : ''}
              </p>
            )}
          </div>
          <div className="max-h-[45vh] space-y-2 overflow-y-auto">
            {log.map((o) => (
              <div key={o.id} className="flex items-start gap-3 rounded-2xl bg-surface-2 p-3">
                <span className={cx('mt-0.5 text-[16px]', o.status === 'ok' ? 'text-good' : o.status === 'check' ? 'text-warn' : 'text-bad')}>
                  {o.status === 'ok' ? '✓' : o.status === 'check' ? '?' : '!'}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[16px] font-semibold">{o.name}</p>
                  <p className="text-[14px] text-muted">{o.detail}</p>
                </div>
              </div>
            ))}
          </div>
          {!running && (
            <Button className="w-full" onClick={onClose}>
              Fatto
            </Button>
          )}
        </div>
      )}
    </Sheet>
  )
}
