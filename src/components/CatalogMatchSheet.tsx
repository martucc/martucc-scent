import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Perfume } from '../domain/types'
import { useStore } from '../state/store'
import { CatalogError, getProfile, searchCatalog, type CatalogItem } from '../services/scentrev'
import { catalogToDraft } from '../pages/CatalogPage'
import { Button, Card, Sheet } from './ui'

/** Abbina un profumo della collezione alla voce giusta del catalogo e ne importa note e famiglie. */
export function CatalogMatchSheet({ perfume, onClose }: { perfume: Perfume; onClose: () => void }) {
  const { data, dispatch } = useStore()
  const key = data.settings?.scentrevKey
  const query = perfume.catalogQuery ?? `${perfume.brand} ${perfume.name}`
  const [results, setResults] = useState<CatalogItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    if (!key) return
    searchCatalog(key, query)
      .then(setResults)
      .catch((e) => setError(e instanceof CatalogError ? e.message : 'Errore del catalogo'))
  }, [key, query])

  async function choose(item: CatalogItem) {
    if (!key) return
    setBusy(item.id)
    try {
      const full = await getProfile(key, item)
      const draft = catalogToDraft(full)
      const hasNotes = full.notes.top.length + full.notes.heart.length + full.notes.base.length > 0
      dispatch({
        type: 'upsertPerfume',
        perfume: {
          ...perfume,
          notes: hasNotes ? full.notes : perfume.notes,
          families: draft.families?.length ? draft.families : perfume.families,
          profileEstimated: !(hasNotes || draft.families?.length),
        },
      })
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Errore')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Sheet open onClose={onClose} title="Completa dal catalogo">
      {!key ? (
        <div className="space-y-4">
          <p className="text-[15px] text-muted">Serve la chiave ScentRev. Impostala una volta nel Catalogo e torna qui.</p>
          <Link to="/catalogo">
            <Button className="w-full">Vai al Catalogo</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-[15px] text-muted">
            Ricerca: <span className="text-text">{query}</span>
          </p>
          {perfume.matchWarning && <p className="rounded-2xl bg-warn/10 p-3 text-[15px] text-warn">{perfume.matchWarning}</p>}
          {error && <p className="text-[15px] text-bad">{error}</p>}
          {!results && !error && <p className="text-[15px] text-muted">Cerco…</p>}
          {results?.length === 0 && <p className="text-[15px] text-muted">Nessun risultato nel catalogo.</p>}
          {results?.map((r) => (
            <Card key={r.id} className="p-4" onClick={() => choose(r)}>
              <p className="text-[14px] text-muted">{r.brand}</p>
              <p className="text-[16px] font-semibold">{r.name}</p>
              <p className="text-[14px] text-muted">{[r.year, r.gender].filter(Boolean).join(' · ')}</p>
              {busy === r.id && <p className="mt-1 text-[14px] text-gold">Importo note e famiglie…</p>}
            </Card>
          ))}
          <p className="pt-1 text-[14px] text-muted">Scegli la variante esatta: verranno importate note e famiglie. Formato, prezzo e voto restano i tuoi.</p>
        </div>
      )}
    </Sheet>
  )
}
