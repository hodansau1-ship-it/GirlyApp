# Mein Jahr

Ein privates Foto- und Videotagebuch als Web-App: jeden Tag ein Moment, am Ende des Jahres ein eigener Film mit Musik.

Alle Aufnahmen, Notizen und Namen bleiben auf dem eigenen Gerät. In diesem Verzeichnis liegt nur die leere App.

## Installieren (iPhone oder iPad)

1. Den Link zur App in Safari öffnen.
2. Auf das Teilen-Symbol tippen, dann auf „Zum Home-Bildschirm“ und „Hinzufügen“.
3. Die App ab dann nur noch über das neue Symbol öffnen. Safari und die App auf dem Home-Bildschirm haben getrennte Speicher.

## Aktualisieren

Neue Fassungen erscheinen von selbst: Die App fragt beim Öffnen, ob sie aktualisieren darf. Erinnerungen bleiben dabei erhalten. Vor größeren Änderungen trotzdem ein Backup erstellen.

Die App nie vom Home-Bildschirm löschen, ohne vorher ein Backup zu sichern: Dabei werden auch die Erinnerungen gelöscht.

## Tägliche Mitteilungen (freiwillig)

[![Bei Cloudflare einrichten](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hodansau1-ship-it/girlyapp/tree/gh-pages/push)

Der kleine Versanddienst im Ordner `push` speichert je Gerät nur eine technische Adresse, Uhrzeit, Zeitzone und den Tag des letzten Versands.

## Technik

Statische Seite ohne Build-Schritt. `engine.js` erstellt den Film in Abschnitten mit WebCodecs, `db.js` speichert in IndexedDB, `sw.js` sorgt für die Offline-Nutzung. Bei jeder neuen Fassung `STAND` in `sw.js` und `VERSION` in `config.js` erhöhen.

Tests: `node test/app.cjs`, `node test/pwa.cjs`, `node test/push.mjs`, `python3 test/wk.py test/wk-app.js`.

Enthält [Mediabunny](https://mediabunny.dev) (MPL-2.0, siehe `LICENSE-mediabunny.txt`). Melodien und Beispielbilder wurden eigens für die App erzeugt.
