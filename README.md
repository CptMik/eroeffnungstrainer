# Eröffnungstrainer

Web-App fürs iPhone zum schnellen Lernen von zwei Schach-Eröffnungen, jeweils bis Zug 10:

- **Caro-Kann** mit Schwarz (24 Varianten)
- **Chigorin mit Lf4** mit Weiß: 1.d4 d5 2.Sc3 Sf6 3.Lf4 (23 Varianten)

## Auf dem iPhone installieren

1. Auf GitHub: **Settings → Pages → Deploy from a branch**. Branch wählen, Ordner `/ (root)`, speichern.
2. Etwa eine Minute warten. Die Adresse steht dann oben auf der Pages-Seite.
3. Die Adresse in Safari öffnen, **Teilen → Zum Home-Bildschirm**.
4. Nur noch über das Symbol üben. Safari und das Symbol haben getrennte Lernstände.

Danach läuft die App auch ohne Internet. Der Lernstand bleibt auf dem Gerät.

## So lernt man damit

1. **Mitspielen:** Pfeil und kurze Erklärung zu jedem Zug.
2. **Ohne Hilfe:** Die gleiche Variante sofort aus dem Kopf.
3. **Zufall:** Der Computer wählt zufällig. Häufige und wackelige Varianten kommen öfter.
4. **Wiederholen:** Nach 10 Minuten, dann 1, 3, 7, 16 und 35 Tagen. Ein Fehler setzt den Zug zurück.

Zum Merken gibt es je Eröffnung eine **Geschichte** (Caro-Kann: die Burg, Chigorin: der Überfall), je Kapitel ein **Merkbild** und ein **Plan-Quiz**: Stellung sehen, Plan nennen.

## Technik

Reines HTML, CSS und JavaScript ohne Build-Schritt.

| Datei | Inhalt |
| --- | --- |
| `data/repertoire.js` | Varianten und Erklärungen, von Hand geschrieben |
| `data/stories.js` | Geschichten, Merkbilder und Quizfragen |
| `data/analysis.js` | Bewertung jedes möglichen Zuges durch Stockfish 16, erzeugt |
| `js/trainer.js` | Lernlogik: Wiederholung, Zufall, Fortschritt |
| `js/game.js`, `js/board.js`, `js/app.js` | Runde, Brett, Oberfläche |
| `sw.js` | Offline-Betrieb, erzeugt |

```
npm start        # http://localhost:8123
npm test         # Repertoire und Lernlogik prüfen
npm run e2e      # alle Varianten im Browser durchspielen (braucht Playwright)
npm run build    # nach jeder Änderung: sw.js erneuern
```

Nach Änderungen an den Varianten auch die Analyse erneuern (braucht Stockfish und `pip install chess`):

```
node tools/dump.mjs > pos.json && python3 tools/analyse.py pos.json data/analysis.js && npm run build
```

Fremde Teile: [chess.js](https://github.com/jhlywa/chess.js) (BSD-2), Schrift Montserrat (OFL). Die Figuren sind selbst gezeichnet. Kein Bezug zu chess.com.
