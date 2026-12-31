# Songstar

Musik-Ratespiel im Stil von Hitster: Songs hören, auf der Zeitleiste nach Erscheinungsjahr einordnen, Karten sammeln.

## Entwickeln

Braucht Node 24.

```sh
npm install
npm run dev:server   # Backend auf Port 8787
npm run dev          # Oberfläche, leitet /api an das Backend weiter
npm test
npm run build && npm start
```

## Betrieb (Docker, z. B. Coolify)

Das `Dockerfile` baut alles in einen Container auf Port 3000. Unter `/data` liegt die SQLite-Datenbank, dafür braucht es ein dauerhaftes Volume. Die Variablen stehen in [`.env.example`](.env.example). Ohne `APP_PASSWORD` startet der Server im Betrieb nicht; Spotify und Apple Music erscheinen erst, wenn ihre Werte gesetzt sind.

### Updates ohne Neuladen

Offene Seiten sehen alle 15 Sekunden nach, ob eine neue Version online ist, laden sie im Hintergrund und wechseln, sobald drei Sekunden niemand etwas tut. Musik, Spielstand, eigene Dateien, Anmeldungen und Controller laufen weiter. Während des Hitster!-Countdowns, bei offenen Einstellungen, beim Anordnen der Controller und bei der Siegerehrung wartet der Wechsel; ist ein Textfeld oder eine Auswahl aktiv, bis dort 30 Sekunden nichts passiert. Startet die neue Version nicht, läuft die alte weiter.

Beim Entwickeln gilt dafür:

- Was einen Wechsel überleben soll, liegt in `keep(name, …)` (`src/live/keep.ts`), nicht in einer Variablen im Modul.
- Listener und Timer, die beim Start entstehen, enden mit dem `signal` aus `src/main.tsx`.
- Neue Felder in übernommenen Daten bekommen ihren Startwert von selbst. Ändert sich die Bedeutung oder Form vorhandener Felder, `FORMAT` in `keep.ts` erhöhen: Offene Seiten bleiben dann bis zum Neuladen auf ihrer Version.

### Spotify einrichten

1. Im [Developer-Dashboard](https://developer.spotify.com/dashboard) eine App anlegen, mit „Web API“ und „Web Playback SDK“.
2. Als Redirect-URI `https://<deine-adresse>/callback` eintragen.
3. Unter „User Management“ die Konten freischalten, die sich anmelden sollen.
4. Die Client-ID als `SPOTIFY_CLIENT_ID` setzen. Ein Client-Secret braucht es nicht.

Die Anmeldung bleibt im Browser gespeichert. Spotify verlangt nach sechs Monaten eine neue.

Der Host braucht Premium. Es lassen sich nur eigene oder gemeinsame Playlists laden. Spotifys Richtlinien untersagen Spiele, deshalb bleibt die App im Entwicklungsmodus für den privaten Gebrauch.

### Apple Music einrichten

Im [Apple-Developer-Konto](https://developer.apple.com/account/resources/authkeys/list) einen Key mit „Media Services (MusicKit)“ anlegen, die `.p8`-Datei laden und `APPLE_TEAM_ID`, `APPLE_KEY_ID` und `APPLE_PRIVATE_KEY` setzen.

## Mit dem Handy mitspielen

Der Handy-Knopf oben rechts (ab den Spieleinstellungen) öffnet einen Raum und zeigt einen QR-Code mit Code. Wer ihn scannt, landet auf `/r/CODE`, tippt seinen Namen an und hat das Handy als Fernbedienung: eigene Chips und Karten, **HITSTER!** mit Countdown, die Lücke für den HITSTER!-Tipp und, wenn man dran ist, die eigene Zeitleiste zum Einordnen, Einloggen, Überspringen, „+1 Chip“ und „Weiter“. Den Song zeigt das Handy erst nach dem Aufdecken.

- Das Spiel läuft weiter nur am großen Bildschirm. Der Server reicht nur weiter: den Spielstand, wie ihn die Handys sehen dürfen (`src/remote/protocol.ts`), und die Taps der Handys, die der große Bildschirm wie Controller-Tasten prüft (`phoneCommand`).
- Handys brauchen kein Passwort. `/r/CODE` setzt ein Cookie, mit dem nur die Seite und dieser Raum erreichbar sind, nicht die übrige API.
- Räume liegen im Speicher des Servers (`server/rooms.ts`) und enden 12 Stunden, nachdem der große Bildschirm zuletzt da war. Nach einem Neustart des Servers bringt der große Bildschirm seinen Raum unter demselben Code zurück, die Handys verbinden sich von selbst neu und behalten ihren Platz, auch nach dem Neuladen.
- Die Verbindung läuft über Server-Sent Events. Hinter einem Proxy darf `/api/room/*/events` und `/api/room/*/host` nicht gepuffert werden; der Server schickt dafür `X-Accel-Buffering: no` und alle 20 Sekunden ein Lebenszeichen.

## Controller

Xbox-, PlayStation-, Switch-Pro- und andere Controller per Kabel oder Bluetooth verbinden und eine Taste drücken; dieser erste Druck meldet den Controller nur an. Am zuverlässigsten in Chrome oder Edge. Kennt der Browser die Tasten eines Controllers nicht, steht das im Setup; oft hilft dann dessen Xbox-Modus.

Joy-Cons (Switch 1) gehen nur in Chrome oder Edge auf Mac oder Windows: Die kleine Taste an der Schiene halten, bis die Lichter laufen, den Joy-Con in den Bluetooth-Einstellungen koppeln und dann im Spiel „Joy-Con verbinden“ wählen.

`/controller` zeigt, welche Tasten ankommen. Ein Controller gehört zu genau einer Person: Controller 1 zu P1, Controller 2 zu P2 und so weiter. Wer keinen hat, spielt mit Maus oder Touch. Controller 1 hat die Leitung: Nur er startet das Spiel und die nächste Runde, schaltet die Musik und deckt im Zieh-Modus die Karten auf. Er bedient auch Menü und Siegerehrung, überspringt nicht abspielbare Songs und schaltet nach dem Aufdecken weiter, wenn die Person am Zug keinen Controller hat. Ist er nicht verbunden, übernimmt der nächste. Die Zuordnung hängt am Gerät und bleibt nach Aussetzern und Neuladen gleich; „Neu zuordnen“ nummeriert die verbundenen neu.

„Controller anordnen“ im Setup oder über den Controller-Knopf oben rechts ändert die Reihenfolge, auch mitten im Spiel: Alle drücken nacheinander L oder R, wer zuerst drückt, wird P1. Danach schließt sich das Fenster von selbst. Mit der Maus geht es auch: einen Controller auf einen anderen Platz ziehen oder beide nacheinander anklicken.

Zwei baugleiche Controller (außer Joy-Cons) kann der Browser nicht unterscheiden, sie können nach dem Neuladen vertauscht sein.

Bei der Charakterwahl zeigt ein kleines Bild an jeder Figur, womit die Person spielt: Art des Controllers, beim Joy-Con auch Farbe und Haltung, ohne Controller eine Maus. Joy-Cons hält man hochkant oder quer, voreingestellt ist hochkant; umstellen per Klick auf das Bild oder mit Plus / Minus. Die Tasten richten sich nach der Haltung: „unten“ und „rechts“ gelten so, wie man den Joy-Con hält, im Bild grün (rechts, bestätigen) und orange (unten, zurück). Die Haltung bleibt pro Joy-Con gespeichert.

| Taste | Wirkung |
|---|---|
| Stick oder Steuerkreuz | Lücke oder Charakter wählen (auf der Tastatur: Pfeile, Enter); hoch und runter bei der Charakterwahl: Name aus früheren Spielen; im Menü und bei der Siegerehrung: Knopf wählen |
| Rechts | bestätigen, einloggen, weiter; bei der Charakterwahl steigt damit ein Controller ohne Spieler ein; Controller 1 setzt damit, wenn alle anderen Controller bereit sind, auch die Personen ohne Controller auf „Bereit“; bei der Siegerehrung gehalten: nochmal spielen |
| Schultertasten oder oben | Hitster! rufen |
| Schultertasten | bei der Charakterwahl: die eigene Figur springt hervor |
| Oben, nach dem Aufdecken | Original anhören, wenn ein Abspielmodus an war |
| Unten, nach dem Aufdecken | „Jahr stimmt nicht“ öffnen, mit jedem Controller (siehe unten) |
| Links | Titel gewusst (+1 Chip), bei der Charakterwahl: Zufall |
| Unten | gehalten: Song überspringen, bei der Charakterwahl: „Bereit“ zurücknehmen, im Menü: schließen |
| Plus / Minus, Menü | Musik an und aus, bei der Charakterwahl: Joy-Con quer oder hochkant; gehalten (Controller 1): Menü mit Einstellungen, Spielern, „Controller anordnen“ und Hauptmenü |

Im Fenster „Jahr korrigieren“ hat nur der Controller die Steuerung, der es geöffnet hat:

| Taste | Wirkung |
|---|---|
| Stick links / rechts | ein Jahr zurück / vor |
| Stick hoch / runter | zehn Jahre vor / zurück |
| Links | nächster Vorschlag aus Musikdienst und MusicBrainz |
| Schultertasten | andere Karte der Zeitleiste wählen |
| Rechts | übernehmen |
| Unten | abbrechen |

Schultertasten sind am Joy-Con SL und SR, hochkant auch L / ZL und R / ZR. Quer gehalten sind L / ZL und R / ZR nicht belegt.

Die Controller vibrieren nur, wenn es die Person selbst betrifft. Joy-Cons spielen dabei auch Tonhöhen, passend zu den Sounds; andere Controller haben nur einen schweren und einen leichten Motor, dort zählt der Rhythmus. Auf `/controller` lässt sich jedes Muster ausprobieren.

| Vibration | Bedeutung |
|---|---|
| einmal kräftig | Das bist du: Controller verbunden, oder Schultertaste bei der Charakterwahl |
| zweimal, ansteigend | Du bist dran; bei Controller 1 auch: alle sind bereit, du kannst starten |
| ganz kurz | Angenommen: eingeloggt, bereit, übersprungen |
| einmal mittel, am Ende drei Ticks, jeder höher | Du kannst jetzt Hitster! rufen; die Ticks sind die letzten drei Sekunden |
| ein harter Schlag | Dein Hitster!-Ruf zählt |
| dreimal hart, hoch-tief-hoch | Jemand ruft Hitster! gegen dich |
| kurz, kurz, lang, ansteigend | Du bekommst die Karte |
| ein langes, fallendes Brummen | Leider falsch |
| leicht, dann stärker | Chip bekommen |
| zweimal ganz kurz und dumpf | Geht gerade nicht, etwa Hitster! ohne Chips oder vor dem Einloggen |
| die Melodie der Fanfare | Du hast gewonnen |

## Funktionen

- **Eigene Musik:** MP3, M4A, FLAC, OGG, OPUS, WAV als Dateien oder ganzer Ordner. Titel, Interpret und Jahr kommen aus den Datei-Tags, sonst aus dem Dateinamen („Interpret - Titel (1999).mp3“). Die Dateien bleiben auf dem Gerät.
- **Verdeckt abspielen:** Die Songs laufen im Spiel, Titel und Interpret erscheinen erst beim Aufdecken.
- **Abspielmodi:** normal, rückwärts, hochgepitcht, tiefgepitcht oder zufällig gemischt; Start am Anfang, ab 0:30 oder an einer zufälligen Stelle.
- **Charaktere:** Auswahl im Kampfspiel-Stil, tanzender Charakter auf der Bühne, Reaktion auf richtig/falsch, Siegerehrung mit Podest und Konfetti.
- **Reihenfolge auslosen:** In den Einstellungen wählbar. Vor dem ersten Song mischen sich die Figuren und zeigen, wer wann dran ist, auch bei „Nochmal spielen“. Nummer, Farbe und Controller behält jede Person.
- **Chips und Hitster!:** Chips für richtig genannte Titel, einlösbar zum Überspringen oder für den Hitster!-Ruf gegen die Platzierung eines anderen Spielers.
- **Einloggen und Aufdecken:** Nach dem Einloggen haben die anderen 10 Sekunden für Hitster!, vorher geht es nicht. Ein Ruf hält die Zeit an, bis die Lücke gewählt ist, dann läuft sie von vorn. Ist sie um, wird aufgedeckt. Kann niemand (mehr) rufen, etwa weil alle gerufen haben oder keine Chips haben, wird sofort aufgedeckt.
- **Jahr stimmt nicht:** Nach dem Aufdecken lässt sich ein falsches Jahr korrigieren. Die laufende Runde wird mit den gelegten Lücken neu gewertet, auch die Hitster!-Rufe; Chips bleiben, wie sie sind. Bei anderen Karten der Zeitleiste ändern sich nur Jahr und Platz. Die Korrektur gilt auch für spätere Spiele und andere Geräte. „Jahr unsicher“ steht dort, wenn sich die Quellen widersprechen oder MusicBrainz den Song nicht kennt.
- **Gespeicherte Spiele:** Jedes Spiel wird nach jedem aufgedeckten Song auf dem Server gespeichert, mit Zeitleisten, Chips und allen Zügen, auch wenn es nicht zu Ende gespielt wird. Ohne Verbindung wartet es im Browser. Die Ergebnisse stehen im Setup unter „Bisherige Spiele“.
- **Spielernamen und Ergebnisse:** Bei der Charakterwahl lassen sich Namen aus früheren Spielen übernehmen, mit dem Stick (hoch/runter) oder über die Pfeile neben dem Namen. Neue Namen tippt man ein. „Ergebnisse der Spieler“ im Setup zählt pro Name Spiele, Siege und Trefferquote zusammen; Groß- und Kleinschreibung ist egal. In einem Spiel darf jeder Name nur einmal vorkommen.
- **Alle Lieder oder nur neue:** Vor jedem Spiel, auch vor „Nochmal spielen“, wählbar. „Nur neue“ lässt alle Lieder weg, die in einem gespeicherten Spiel liefen, auch übersprungene. Die offen ausgeteilten Startkarten zählen nicht als gespielt.
- **Leiser beim Reden:** Nach dem Aufdecken wird die Musik im Spiel leiser, bis der nächste Song kommt. Wie leise, ist einstellbar, von „Gleich laut“ bis „Pause“.
- **Einstellungen im Spiel:** Siegkarten, Chips, Abspielweg, Musik nach dem Aufdecken, Sound, Startstelle und Abspielmodus lassen sich über den Regler-Knopf oben rechts auch mitten im Spiel ändern. Nur die Spielart und die Songauswahl stehen mit dem Spielstart fest.
- **Spiel fortsetzen:** Nach dem Neuladen oder Schließen des Tabs bietet das Setup das letzte Spiel an und setzt es an derselben Stelle fort, auch im Song. Eigene Musikdateien müssen vorher noch einmal ausgewählt werden.
- **Übergänge:** zufällige PowerPoint-Übergänge mit Sound beim Aufdecken.
- **Spotify und Apple Music:** nach der Anmeldung laufen Playlists verdeckt direkt im Spiel.
- **Originaljahre:** MusicBrainz korrigiert im Hintergrund die Jahre der gewählten Playlist (Remasters, Best-ofs) und merkt sich die Ergebnisse; was erst im Spiel gefunden wird, gilt für alle noch verdeckten Songs; Unsicheres ist in der Songliste markiert.
- **Controller:** Xbox, PlayStation, Switch Pro, Joy-Cons (Switch 1) und andere.
- **Ohne Anmeldung:** Spotify-Playlists als CSV (z. B. von exportify.app), Abspielen per QR-Code oder Link über Spotify oder YouTube.

## Eigene Charakter-Bilder

Siehe [`chars/README.md`](chars/README.md). Zum Ausprobieren gibt es im Setup die Charakter-Werkstatt.

## Aufbau

Preact, TypeScript und Tailwind, gebaut mit Vite.

| Ordner | Inhalt |
|---|---|
| `src/game` | Zustand und Spielregeln. `rules.ts` kennt weder Oberfläche noch Audio; alle Züge sind Aktionen in `GAME` (`slot`, `lock`, `hitster`, `reveal`, `skip`, `earn`, `next`), damit später auch Controller sie auslösen können. |
| `src/screens`, `src/components` | Oberfläche. Die Spielbildschirme liegen auf einer Bühne (`GameStage.tsx`, `src/lib/fit.ts`), die auf das Fenster skaliert und nie scrollt; nur das Setup ist eine normale Seite. |
| `src/audio` | Eine Schnittstelle für eigene Dateien, Spotify und Apple Music, dazu Effektsounds |
| `src/services` | Anmeldung, Playlists, Jahres-Abgleich und gespeicherte Spiele |
| `src/live` | Wechsel auf eine neue Version ohne Neuladen |
| `src/input` | Joy-Cons über WebHID, andere Controller über die Gamepad-API |
| `server` | Passwort, Apple-Token, Jahreskorrekturen, gespeicherte Spiele und MusicBrainz (Hono, SQLite) |
| `src/characters` | Figuren und Tanzanimation |
| `src/lib` | CSV, Datei-Tags, Speichern im Browser |

Externe Abhängigkeiten im Browser: Google Fonts (Archivo Black, DM Sans).
