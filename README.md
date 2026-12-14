# Martucc Scent

Il profumo giusto ogni giorno, scelto dalla tua collezione in base a meteo, occasione, outfit e gusto personale.

App Android-first in **React 19 + TypeScript + Tailwind 4 + Capacitor 9**. Dati solo sul telefono, consiglio calcolato offline, nessuna AI.

## Avvio rapido

```bash
npm install
npm run dev          # anteprima nel browser (http://localhost:5173)
npm test             # test dell'algoritmo
npm run build        # build web in dist/
```

### Android

Serve Node 24+ per la CLI di Capacitor, più Android Studio (o JDK 21 + Android SDK).

```bash
npm run android:sync   # build + copia in android/
npm run android:open   # apre Android Studio → Run ▶ sul telefono
# oppure da terminale:
cd android && ./gradlew assembleDebug   # APK in android/app/build/outputs/apk/debug/
```

Se il codice va su GitHub, il workflow `.github/workflows/android-apk.yml` costruisce l'APK di debug a ogni push su `main` e lo allega alla run (scheda Actions → Artifacts).

## Struttura cartelle

```
src/
  domain/            logica pura, testabile, senza React
    types.ts         modello dati
    recommend.ts     algoritmo consiglio (+ recommend.test.ts)
    stats.ts         più usati, trascurati, costo per uso, distribuzioni
    insights.ts      note della collezione, prossimo acquisto, link offerte
    labels.ts        elenchi e etichette in italiano
  data/seed.ts       collezione iniziale (vuota: la collezione si importa da file o dal catalogo)
  services/
    storage.ts       salvataggio locale (Capacitor Preferences / localStorage), backup JSON
    weather.ts       meteo Lugo da Open-Meteo, senza chiave
  state/store.tsx    stato globale (useReducer) + salvataggio automatico
  components/
    ui.tsx           design system: Card, Chips, Segmented, Stepper, Sheet, Bottle, ScoreRing…
    LogSheet.tsx     inserimento/modifica voce diario
  pages/
    TodayPage.tsx         Oggi: meteo, giornata, top 3, "Perché?", "Lo indosso"
    CollectionPage.tsx    griglia, ricerca, filtri
    PerfumeDetailPage.tsx dettaglio + miglior prezzo
    PerfumeFormPage.tsx   aggiunta/modifica profumo
    DiaryPage.tsx         diario utilizzi
    StatsPage.tsx         statistiche + backup
    DiscoverPage.tsx      note coperte + prossimo acquisto
  lib/dates.ts       date locali, id
android/             progetto nativo generato da Capacitor
```

## Modello dati

Tutto in un unico documento JSON (`AppData`), salvato in locale a ogni modifica.

**Perfume**: brand, nome, concentrazione, formato (ml), ml stimati, note (testa/cuore/fondo), famiglie (la prima è la principale), stagioni, occasioni, longevità 1-5, proiezione 1-5, carattere in poche parole, prezzo pagato, negozio, data acquisto, voto 1-10, stato (`posseduto` · `in_arrivo` · `finito` · `venduto`) e nota sullo stato.

**WearLog** (diario): profumo, data, occasione, ambiente, meteo (°C, umidità, vento), spruzzi, durata in ore, complimenti, outfit (stile + colori), note. Ogni spruzzo scala 0,1 ml dal flacone; modificando o cancellando una voce i ml vengono ricalcolati.

**Weather**: temperatura, umidità, vento, codice meteo, fonte (`online` · `cache` · `manuale`).

## Algoritmo consiglio

File: `src/domain/recommend.ts`. Deterministico e offline.

1. Esclude i profumi non disponibili: `in_arrivo` (es. Le Beau Paradise Garden finché Sabina non consegna), finiti, venduti, flaconi vuoti. Gli esclusi sono mostrati sotto i consigli.
2. Ogni profumo parte da 30 punti e riceve punti da otto fattori, ognuno con una spiegazione visibile toccando **Perché?**:

| Fattore | Cosa guarda |
|---|---|
| Meteo | "peso" del profumo (da famiglie e concentrazione) vs temperatura, stagione percepita, umidità con caldo, vento all'aperto |
| Occasione | lavoro, università, sera, appuntamento, palestra, viaggio; regole specifiche (palestra niente profumi densi, ufficio niente proiezione 5) |
| Ambiente | chiuso penalizza proiezione alta e note dense col caldo; aperto premia la proiezione |
| Outfit | colori scuri ↔ note calde, chiari ↔ freschi, colorati ↔ agrumati/floreali; stile elegante/sportivo/smart |
| Intensità | proiezione vs intensità desiderata |
| Gusto | voto personale |
| Storico | complimenti e durata registrati per la stessa occasione |
| Rotazione | −25 se usato ieri, −10 due giorni fa, −4 tre giorni fa; +8 se trascurato da 14+ giorni **e** adatto a oggi |

3. Spruzzi: da 3, corretti per proiezione, concentrazione, freddo/caldo, ambiente, intensità e occasione (1-6).
4. Motivazione: carattere del profumo + perché funziona oggi + dose.

Esempio del brief, verificato da test: 4 °C, ufficio, outfit scuro → **Le Male Le Parfum, 3 spruzzi**: "Dolce e pulito. Con 4°C le note calde rendono al meglio; 3 spruzzi, senza diventare pesante in ambiente chiuso."

## Import collezione

Collezione → + → Importa da file. Accetta un backup dell'app, un file collezione dell'app o un elenco semplice (`brand`, `name`, `concentration`, `sizeMl`, `remainingMl`, `pricePaidEur`, `purchasedAt`, `status`, `catalogSearchQuery`, `matchWarning`). I campi assenti restano vuoti; i profumi con lo stesso id vengono aggiornati. Parser in `src/domain/importCollection.ts`.

## Grafica

Stile app Apple in modalità scura: nero puro, card grigio scuro molto arrotondate, testo bianco ad alto contrasto, un solo colore d'accento a scelta (Ghiaccio, Lavanda, Menta, Argento), barra in basso fluttuante in vetro, Inter con dimensioni generose (testo base 17 px). Token in `src/index.css`, componenti in `src/components/ui.tsx`. Icona in `android/app/src/main/res/mipmap-*`.

## Meteo

Open-Meteo per Lugo (44.42 N, 11.91 E). Se manca la rete si usa l'ultimo dato salvato, oppure si inserisce a mano (Oggi → Modifica). Il consiglio funziona sempre.

## Catalogo (ScentRev)

Scopri → cerca nel catalogo: ricerca tra oltre 126.000 profumi tramite [ScentRev](https://mcp.scentrev.com), scheda con note e accordi, "Aggiungi alla collezione" che precompila il form. Serve una chiave gratuita (mcp.scentrev.com/keys, 300 chiamate al giorno) da inserire nell'app: resta solo sul telefono e non entra nei backup. Client in `src/services/scentrev.ts` (endpoint MCP, normalizzazione tollerante dei campi).

## Offerte

Nella prima versione sono link di ricerca (idealo, Notino, Google Shopping) dal dettaglio profumo e dai consigli di acquisto. Nessun server, nessun dato inviato.

## Da completare

- Funzioni successive (fuori MVP): Layering Lab, Wishlist con storico prezzi, Anti-doppione, AI, integrazione PRISMA.

## Versione 1.0 (rifatta da capo)

- **Quattro schede**: Oggi, Collezione, Scopri, Profilo. La barra in basso compare solo sulle schermate principali; il resto si apre sopra con "Indietro".
- **Gesto indietro di Android** (`src/lib/back.ts`, `useAndroidBack` in `App.tsx`): chiude prima il pannello aperto, poi torna alla schermata precedente, poi a Oggi; da Oggi l'app va in secondo piano, non si chiude.
- **Import vero dal catalogo** (`src/state/catalogJob.tsx`, `src/services/enrich.ts`, `src/domain/catalogMatch.ts`): dopo l'import ogni profumo viene cercato su ScentRev con gli argomenti corretti (`search_fragrances`, poi `get_fragrance_profile` con `fragrance_slug`), con esito visibile riga per riga: collegato, da scegliere (più versioni) o non trovato. Gli errori del catalogo (chiave, limite, blocco) si leggono in Profilo → Diagnostica.
- **Foto** (`src/services/photos.ts`): prima il negozio ScentRev, poi [Open Beauty Facts](https://world.openbeautyfacts.org) (database aperto, foto CC BY-SA, con credito in app), solo se marca e nome coincidono. La foto viene scaricata e salvata sul telefono, così si vede anche offline. Altrimenti foto scattata dall'utente o flacone disegnato col colore dell'accordo principale.
- **Scopri** (`src/services/discover.ts`): proposte concrete con il motivo ("Ricorda X", "Note che ami", "Copre la tua stagione scoperta", voto e numero di voti), da profumi simili ai preferiti, dal DNA olfattivo e dalla stagione meno coperta. Lista "Da provare".
- **Voto alla collezione** (`src/domain/review.ts`, in Profilo): voto su 10 da sei criteri (varietà, stagioni, occasioni, doppioni, qualità secondo la community, uso se ci sono abbastanza utilizzi), commento e consigli che nominano i profumi veri e portano alla ricerca giusta di Scopri.
- **Aggiornamenti sopra la versione installata**: la CI firma sempre con la stessa chiave (secret `DEBUG_KEYSTORE_B64`), stampa l'impronta SHA-256 della firma e alza `versionCode` a ogni build.
