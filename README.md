# GirlyApp

Eine private Web-App mit mehreren kleinen Apps unter einer Startseite: „Mein Jahr“ (Foto- und Videotagebuch mit Jahresfilm), „Bingo“ (eigene Karten zum Ausmalen) „Journal“ (Ringbuch mit Kalendern und Trackern) und „Dankbarkeitstagebuch“ (jeden Tag ein Satz, eine Seite je Monat).

Alle Inhalte bleiben auf dem eigenen Gerät. In diesem Verzeichnis liegt nur die leere App.

## Installieren (iPhone oder iPad)

1. Den Link zur App in Safari öffnen.
2. Auf das Teilen-Symbol tippen, dann auf „Zum Home-Bildschirm“ und „Hinzufügen“.
3. Die App ab dann nur noch über das neue Symbol öffnen. Safari und die App auf dem Home-Bildschirm haben getrennte Speicher.

## Aktualisieren

Neue Fassungen erscheinen von selbst: Die App fragt beim Öffnen, ob sie aktualisieren darf. Inhalte bleiben dabei erhalten. Vor größeren Änderungen trotzdem ein Backup erstellen.

Die App nie vom Home-Bildschirm löschen, ohne vorher ein Backup zu sichern: Dabei werden auch alle Inhalte gelöscht.

## Aufbau

Statische Seite ohne Build-Schritt.

- `kern/`: Hülle mit Startseite, Einstellungen, PIN, Backup (`start.js`), Bausteine der Oberfläche (`ui.js`), gemeinsamer Speicher (`speicher.js`), Regal der Startseite (`regal.js`), Papier und Handlettering-Schriften (`papier.css`)
- `apps/<id>/`: je App ein Ordner, angemeldet in `apps/liste.js`
- `style.css`: gemeinsames Aussehen, `sw.js`: Offline-Nutzung

Der Branch `gh-pages` ist die veröffentlichte App: Jeder Push dorthin geht sofort online. Bei jeder neuen Fassung `STAND` in `sw.js` und `VERSION` in `config.js` erhöhen.

## Eine App einfügen

1. Ordner `apps/<id>/` mit `kachel.js`, `app.js`, `style.css`. In `apps/liste.js` eintragen, alle Dateien in `sw.js` ergänzen.
2. `kachel.js` ist klein und wird schon auf der Startseite geladen:

```js
export default {
  id: 'bingo', name: 'Bingo', text: 'Felder zum Abhaken', ding: '<svg …>',   // Gegenstand im Regal, steht unten auf: preserveAspectRatio="xMidYMax"
  css: ['kern/papier.css', 'apps/bingo/style.css'],                           // gilt nur, solange die App offen ist
  lade: () => import('./app.js'),
  kachel: async () => ({ text: '12 von 25 geschafft' }),                      // freiwillig: name, text, ding zum aktuellen Stand
};
```

3. `app.js` zeichnet in das übergebene, leere Element. Die Leiste „‹ GirlyApp“ darüber kommt von der Hülle:

```js
import { $, layer, ask, toast, fail, esc, ic } from '../../kern/ui.js';
import { speicher } from '../../kern/speicher.js';
const s = speicher('bingo');
export default {
  async auf(root) { root.innerHTML = '<main><div class="page">…</div></main>'; },   // Lauscher an root hängen, sie verschwinden mit ihm
  zu() {},                     // freiwillig: aufräumen (Zeitgeber, Lauscher an document)
  async neu(daten) {},         // freiwillig, aber empfohlen: neu zeichnen. daten = true heißt: Backup eingelesen, alles neu laden
  beschaeftigt: () => false,   // freiwillig: true verhindert Zurückwischen und Aktualisieren
};
```

4. Speichern: `s.put(key, wert)`, `s.get(key)`, `s.all(prefix)`, `s.del(key)`. Werte sind einfache Objekte (JSON) oder ein `Blob`. Je Karte oder Seite ein eigener Schlüssel, zum Beispiel `karte/<uuid>`, denn das Backup vergleicht je Schlüssel und der neuere Stand gewinnt.
5. Backup, Einlesen und „Alles löschen“ erfassen alles aus `speicher()` von selbst.
6. Texte von Menschen immer mit `esc()` einsetzen. CSS-Regeln mit `[data-app=bingo]` beginnen, das gilt auch für Fenster aus `layer()`. Ein Fenster in `#layers` schützt Eingaben vor dem Zurückwischen.

## Tests

`node test/huelle.cjs`, `node test/dankbarkeit.cjs`, `node test/app.cjs`, `node test/neu.cjs`, `node test/fehler.cjs`, `node test/pwa.cjs`, `node test/anfang.cjs`, `python3 test/wk.py test/wk-app.js` (WebKit). Einige brauchen die Fassung 1.4 in `/tmp/alt`: `git archive --prefix=alt/ 167877b | tar -x -C /tmp`.

## Lizenzen

Enthält [Mediabunny](https://mediabunny.dev) (MPL-2.0, siehe `apps/mein-jahr/LICENSE-mediabunny.txt`) und die Schriften Pacifico, DynaPuff, Patrick Hand und Nunito (SIL OFL, siehe `kern/schrift`). Melodien und Beispielbilder wurden eigens für die App erzeugt. Der Ordner `push` (Versanddienst für Mitteilungen) wird zurzeit nicht verwendet.
