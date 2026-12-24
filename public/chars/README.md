# Hier kommen die Charakter-Bilder hin

Pro Charakter ein Ordner, z. B. `public/chars/disco/`, mit diesen Dateien (alle optional):

| Datei | Wofür |
|---|---|
| `auswahl.png` | Auswahlbild und Avatar |
| `tanz.gif` | tanzt, während der Spieler dran ist |
| `richtig.gif` | Reaktion auf richtig geraten |
| `falsch.gif` | Reaktion auf daneben |
| `hitster.gif` | Pose beim Hitster!-Ruf |
| `sieg.gif` | Sieger auf dem Podest |
| `podest.gif` | Platz 2 und 3 auf dem Podest |

## Größe

Alle Bilder eines Charakters haben dieselbe Leinwand: **600 × 660 px** (Seitenverhältnis 10:11), Hintergrund transparent.
Das Spiel zeigt dieselbe Datei überall nur verkleinert (größte Anzeige etwa 270 × 300 px).
Der runde Avatar und die Kachel in der Spielerauswahl werden automatisch aus `auswahl.png` ausgeschnitten.
Darum muss der Kopf an derselben Stelle sitzen wie bei den Platzhaltern:

- Kopf-Mitte bei x 300, y 156 (Kopf etwa 100 px breit)
- Füße auf der Linie y 576
- Avatar-Kreis: Mitte 300 / 191, Radius 174
- Kachel: x 157–443, y 15–302

Die Vorlage `vorlage.png` in diesem Ordner zeigt alle Linien.

Ordnernamen: disco, dj, rocky, queen, cappy, bowie, robo, joe.
In `src/characters/chars.ts` beim Charakter in `CHARS` eintragen, welche Dateien da sind, z. B. `bilder:['pick','dance']`.
