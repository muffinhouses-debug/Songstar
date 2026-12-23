# Songstar

Musik-Ratespiel im Stil von Hitster, komplett im Browser: Songs hören, auf der Zeitleiste nach Erscheinungsjahr einordnen, Karten sammeln.

## Entwickeln

Braucht Node 22 oder neuer.

```sh
npm install
npm run dev    # Entwicklungsserver
npm test       # Tests für Regeln und Dateilesen
npm run build  # fertige Seite in dist/
```

## Funktionen

- **Eigene Musik:** MP3, M4A, FLAC, OGG, OPUS, WAV als Dateien oder ganzer Ordner. Titel, Interpret und Jahr kommen aus den Datei-Tags, sonst aus dem Dateinamen („Interpret - Titel (1999).mp3“). Die Dateien bleiben auf dem Gerät.
- **Verdeckt abspielen:** Die Songs laufen im Spiel, Titel und Interpret erscheinen erst beim Aufdecken.
- **Abspielmodi:** normal, rückwärts, hochgepitcht, tiefgepitcht oder zufällig gemischt; Start am Anfang, ab 0:30 oder an einer zufälligen Stelle.
- **Charaktere:** Auswahl im Kampfspiel-Stil, tanzender Charakter auf der Bühne, Reaktion auf richtig/falsch, Siegerehrung mit Podest und Konfetti.
- **Chips und Hitster!:** Chips für richtig genannte Titel, einlösbar für eine Karte, zum Überspringen oder für den Hitster!-Ruf gegen die Platzierung eines anderen Spielers.
- **Übergänge:** zufällige PowerPoint-Übergänge mit Sound beim Aufdecken.
- **Ohne Dateien:** Spotify-Playlists als CSV (z. B. von exportify.app), Abspielen per QR-Code oder Link über Spotify oder YouTube.

## Eigene Charakter-Bilder

Siehe [`chars/README.md`](chars/README.md). Zum Ausprobieren gibt es im Setup die Charakter-Werkstatt.

## Aufbau

Preact, TypeScript und Tailwind, gebaut mit Vite.

| Ordner | Inhalt |
|---|---|
| `src/game` | Zustand und Spielregeln. `rules.ts` kennt weder Oberfläche noch Audio; alle Züge sind Aktionen in `GAME` (`slot`, `lock`, `hitster`, `buy`, `skip`, `earn`, `next`), damit später auch Controller sie auslösen können. |
| `src/screens`, `src/components` | Oberfläche |
| `src/audio` | Abspielen eigener Dateien und Effektsounds |
| `src/characters` | Figuren und Tanzanimation |
| `src/lib` | CSV, Datei-Tags, Speichern im Browser |

Externe Abhängigkeiten im Browser: Google Fonts (Archivo Black, DM Sans).
