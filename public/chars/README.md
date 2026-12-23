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

Ordnernamen: disco, dj, rocky, queen, cappy, bowie, robo, joe.
In `src/characters/chars.ts` beim Charakter in `CHARS` eintragen, welche Dateien da sind, z. B. `bilder:['pick','dance']`.
