# DayFlow – Design

Stand: 30.12.2026 · Status: umgesetzt in Version 1.1 (Anleitung: [README](../README.md))

## Worum es geht

Ein eigenes Mac-Programm, das die beiden bestehenden Bausteine auf einem Bildschirm
zusammenführt:

- **Stundenplan** aus WebUntis (über den Kalender-Feed, den `untis_ical.py` in diesem
  Repository stündlich auf GitHub Pages veröffentlicht),
- **FoodFlow** 9.7, der persönliche Essens- und Makroplaner.

Später sollen Mobility Coach, Trainingsplan und Kalender dazukommen. Die Oberfläche ist
deshalb in Module aufgeteilt.

Leitgedanke: morgens einmal draufschauen und sofort wissen, was heute ansteht (Schule,
Essen, Training) – und mit leichten Spielelementen dranbleiben, ohne dass es kindlich
oder unruhig wirkt.

## Ziele

1. **Heute auf einen Blick:** aktuelle und nächste Stunde, Entfall und Änderungen,
   die Mahlzeiten des Tages zum Abhaken, Kalorien und Makros.
2. **Woche im Griff:** Wochenraster mit Änderungen, anstehende Arbeiten mit Countdown,
   Fortschritt der Schulwoche, freie Tage in Sicht.
3. **FoodFlow vollständig nutzbar** innerhalb der App (Plan, Rezepte, Entdecken,
   Einkauf, Einstellungen) – ohne die FoodFlow-Logik zu verändern.
4. **Leichte Gamification:** XP, Level, Serie, Tagesquests, Abzeichen. Alles wird aus
   echten Daten abgeleitet (abgehakte Mahlzeiten, Eiweißziel, Planung, Lernen vor Arbeiten).
5. **Echte Mac-App:** eigenes Fenster und Dock-Symbol, Menüleisten-Anzeige der nächsten
   Stunde, Tastenkürzel, läuft offline mit dem zuletzt geladenen Stand.

## Nicht-Ziele

- Kein Konto, keine Cloud, keine Synchronisierung zwischen Geräten (wie bisher bei FoodFlow).
- Keine WebUntis-Zugangsdaten in der App. Die App liest nur den bestehenden Feed.
- Keine Veröffentlichung auf Cloudflare; foodplaner.pages.dev bleibt unverändert.
- Kein App Store, keine Apple-Developer-Signatur (ad-hoc signiert, lokal gebaut).

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)

- Unübersichtlich: zu viele Karten, Farben oder Zahlen gleichzeitig.
- Bestrafende Spielmechanik (XP-Abzug, Mahnungen, Druck). Eine gerissene Serie wird
  neutral angezeigt, nicht als Versagen.
- Datenverlust: FoodFlow-Daten dürfen durch das Dashboard nie verloren gehen oder
  verfälscht werden.
- Geheime Feed-Adresse im öffentlichen Repository.

## Ansätze (betrachtet)

| Ansatz | Vorteile | Nachteile | Entscheidung |
|---|---|---|---|
| **Swift-Hülle + WKWebView + Web-Oberfläche** | ca. 1 MB, nativ (Fenster, Menüleiste, Mitteilungen), FoodFlow läuft unverändert, Oberfläche im Browser testbar, baubar mit den Command Line Tools (kein Xcode) | Swift-Teil nur auf macOS kompilierbar | **gewählt** |
| Electron | bekannte Technik, plattformübergreifend | ca. 250 MB, Signatur-/Quarantäne-Probleme beim Umpacken, wirkt fremd | verworfen |
| Komplett SwiftUI | maximal nativ | FoodFlow müsste neu gebaut werden (widerspricht „weiterverwenden statt neu bauen“), Oberfläche nicht vorab prüfbar | verworfen |

## Architektur

```
DayFlow.app
└─ Swift (AppKit)
   ├─ Fenster mit transparenter Titelleiste und Zieh-Leiste
   ├─ WKWebView lädt dayflow://localhost/index.html (eigenes URL-Schema → fester, sicherer Ursprung,
   │  LocalStorage bleibt erhalten, FoodFlow im iframe teilt denselben Speicher)
   ├─ Brücke "native": Feed laden (ohne CORS), Sicherung schreiben/lesen,
   │  Menüleisten-Text, Mitteilungen, Links im Browser öffnen
   ├─ Menüleisten-Eintrag (nächste Stunde) und Menüs mit Tastenkürzeln
   └─ Selbsttest (--selftest) für die Prüfung auf GitHub-Mac-Rechnern
web/
├─ index.html, css/app.css
├─ js/ics.js        Kalenderdatei lesen (ohne DOM, testbar)
├─ js/timetable.js  Stunden, Arbeiten, Jetzt/Danach, Woche, freie Tage (ohne DOM)
├─ js/game.js       XP, Level, Serie, Quests, Abzeichen (ohne DOM)
├─ js/glance.js     Menüleisten-Text, Tageswahl, Erinnerungen (ohne DOM)
├─ js/food.js       FoodFlow-Zustand lesen, Abhaken, Design (ohne DOM)
├─ js/layout.js     Module der Startseite: Liste, Vorlagen, Anordnung im 12er-Raster (ohne DOM)
├─ js/body-parts.js, js/body-info.js  Muskeln und Texte (ohne DOM)
├─ js/body3d.js     Hologramm (WebGL 2, ohne Bibliothek)
├─ js/home.js, js/widgets.js  Startseite zeichnen, ziehen, Größe ändern; zusätzliche Module
├─ js/store.js      eigener Zustand `dayflow-v1`
├─ js/backup.js     Gesamtsicherung DayFlow + FoodFlow (ohne DOM)
├─ js/native.js     Brücke zur Swift-Hülle, im Browser mit Ersatzfunktionen
├─ js/demo.js       Beispieldaten (Feed und FoodFlow) für Ausprobieren und Tests
├─ js/ui.js, js/views-*.js, js/app.js  Bausteine, Ansichten und Ablauf
└─ foodflow/        FoodFlow 9.7, Dateien unverändert übernommen
```

### Stundenplan
- Quelle: Feed-Adresse aus Apple Kalender (`https://…github.io/Stundenplan/<token>.ics`,
  `webcal://` wird umgewandelt). Die Arbeiten-Adresse wird abgeleitet
  (`…-arbeiten.ics`), kann aber überschrieben werden.
- Die Adresse wird nur lokal gespeichert, nie im Repository.
- Erkennung wie in `untis_ical.py` erzeugt: `Entfall:`, `Änderung:`, `Prüfung:`,
  `STATUS:CANCELLED`, Beschreibungszeilen `Lehrkraft:`, `Raumänderung:`,
  `Vertretung für:`, `Hinweis:`, `Info:`, `Stundentext:`; Arbeiten `📝 Arbeit: …`.
- Zeiten mit `TZID=Europe/Berlin` werden korrekt in absolute Zeit umgerechnet.
- Aktualisierung beim Start, alle 30 Minuten und beim Zurückkehren ins Fenster (wenn
  älter als 10 Minuten). Der letzte Stand bleibt offline sichtbar („Stand: 14:32“).

### FoodFlow
- FoodFlow 9.7 liegt unverändert in `web/foodflow/` und läuft im iframe der Ansicht
  „Ernährung“. Das Dashboard blendet per eingefügtem CSS nur die FoodFlow-Seitenleiste
  aus und bietet die FoodFlow-Reiter (Plan, Rezepte, Entdecken, Einkauf, Einstellungen)
  oben als Umschalter an.
- Die Heute-Ansicht nutzt FoodFlows eigene Logik (`core.js`, `scan.js`, `discover.js`):
  `FF.migrate`, `FF.buildCatalog`, `FF.resolve`, `FF.dayTotals`, `FF.goals`.
- Abhaken im Dashboard verändert nur `eaten[<datum>:<mahlzeit>]` im gespeicherten
  Rohzustand (genau wie FoodFlows Aktion „eat“). Danach wird FoodFlow im iframe neu
  geladen, bevor es wieder sichtbar wird.
- Design und Hell/Dunkel teilen sich Dashboard und FoodFlow (`skin`, `mode` im
  FoodFlow-Zustand).
- Datenübernahme vom Handy/PC: FoodFlow-Sicherung (JSON) importieren.

### Gamification (leicht)
- **XP je Tag:** 10 je abgehakter Mahlzeit, +30 wenn alle geplanten Mahlzeiten
  (mindestens 2) abgehakt sind, +20 beim Erreichen des Eiweißziels, +5 fürs
  Reinschauen, +15 fürs Lernen vor einer Arbeit (selbst abhaken), +10 wenn der
  nächste Tag geplant ist.
- XP werden aus den Daten berechnet, nicht aufaddiert: Wer ein Häkchen zurücknimmt,
  verliert genau diese Punkte wieder, doppelte Punkte gibt es nicht.
- **Level** mit Sprint-Namen (Startblock, Antritt, Beschleunigung, Topspeed, Zielgerade,
  Bestzeit, Rekord, Champion, Weltklasse, Legende, danach Legende II, III …); Level n
  beginnt bei 50 · n · (n − 1) XP, also 100, 300, 600, 1000 …
- **Serie:** aufeinanderfolgende Tage mit erreichtem Tagesziel (alle geplanten
  Mahlzeiten abgehakt). Heute zählt mit, sobald erreicht; vorher gilt die Serie bis gestern.
- **Tagesquests:** Mahlzeiten abhaken · Eiweißziel · je nach Lage „Für <Fach> lernen“
  (Arbeit in den nächsten 7 Tagen) oder „Morgen planen“.
- **Abzeichen** (einmalig, mit Datum): u. a. Erster Haken, Volle Runde, 7er- und
  30er-Serie, Eiweißprofi, Frühstarter, Gut vorbereitet, Wochenplaner, Level 5/10.
- Abschaltbar in den Einstellungen.

### Modulare Startseite
- Zustand `home.widgets`: Liste aus Modul, Breite (3, 4, 6, 8, 12 von 12 Spalten) und Höhe
  (0 = nach Inhalt). Die Reihenfolge bestimmt den Platz, freie Plätze in einer Reihe werden gefüllt.
  Es gibt keine festen Koordinaten, deshalb überlappt nichts und kleine Fenster funktionieren.
- Kacheln bleiben bei jeder Aktualisierung dieselben Elemente; wer gerade tippt, wird nicht gestört.
- Inhalte (Notiz, Countdown, Aufgaben, Schlaf, Trinken, Schmerz) liegen getrennt von der Anordnung.
- Wer von 1.0 kommt, erhält die Standardvorlage mit allen bisherigen Karten.

### Körper
- Modell aus Z-Anatomy, vereinfacht auf rund 470.000 Dreiecke in einer Datei (8,5 MB). Jeder Punkt
  trägt die Nummer seines Muskels, eine kleine Textur hält Auswahl, Schmerz und Sichtbarkeit.
  So genügt ein Zeichenaufruf je Ebene, und ein Klick liest die Nummer aus einem unsichtbaren Bild.
- Eine einzige Leinwand wandert zwischen Ansicht und Kachel. Unsichtbar steht sie still.
- Ohne WebGL 2 bleiben Liste, Texte und Schmerz-Notiz nutzbar.
- Texte beschreiben und ordnen ein: keine Diagnose, keine Trainingsfreigabe, Warnzeichen mit klarer
  Empfehlung. Studien werden mit Beweislage genannt; ohne eigene Studie steht das dabei.

### Gestaltung
- Übernimmt das Farbsystem von FoodFlow (Original, Küste, Beere; dunkel und hell),
  damit Dashboard und eingebettetes FoodFlow wie aus einem Guss wirken.
- Systemschrift (SF Pro), Karten mit 18 px Rundung, ruhige Linien.
- Farben nach Aufgabe: Akzent für Fortschritt, Statusfarben nur für Entfall (rot),
  Änderung (gelb), Arbeit (violett) – immer mit Symbol und Text, nie nur Farbe.
- Fortschritt als schmale Balken (Meter), keine Torten. Eine große Zahl je Ansicht.
- Bewegungen sparsam; `prefers-reduced-motion` wird beachtet.

### Mac-Funktionen
- **Menüleiste:** laufende Stunde mit Restzeit („Mathe · noch 20 min“), sonst die nächste
  Stunde („10:20 Deutsch · B07“) oder der nächste Schultag; das Menü listet den Tag.
- **Erinnerungen** (Mitteilungszentrale, Vorlauf einstellbar, Standard 5 min): vor der ersten
  Stunde des Tages, nach Pausen ab 15 Minuten und bei geänderten Stunden – nicht vor jeder
  Stunde, damit es nicht nervt.
- **Fenster:** transparente Titelleiste, Größe und Position bleiben erhalten; Schließen beendet
  die App nicht (Menüleiste und Erinnerungen laufen weiter).

### Windows-Hülle
- `dashboard/windows` ersetzt nur die Swift-Hülle; `dashboard/web` ist für beide Geräte gleich und kennt den
  Unterschied allein über `DF.native.windows` (Strg statt ⌘, Infobereich statt Menüleiste).
- **Electron** statt WebView2: bringt die Browser-Engine mit, läuft daher überall gleich (Hologramm, FoodFlow),
  lässt sich unter Linux bauen und testen. Preis: rund 100 MB statt weniger MB.
- Gleiches Schema `dayflow://localhost/`, gleiche Befehle der Brücke, gleiches Sicherungsformat. Die Oberfläche
  läuft abgeschottet (Sandbox, kein Node); Links nach außen öffnen im Browser.
- Erinnerungen verschickt die laufende App selbst; nach „Beenden“ kommen keine mehr.
- Installation für den angemeldeten Nutzer ohne Adminrechte, unsigniert (SmartScreen-Hinweis beim ersten Start).

### Daten und Sicherheit
- Zustand im LocalStorage des Web-Views: `foodflow-v2` (FoodFlow), `dayflow-v1`
  (Dashboard), `dayflow-cache` (letzter Feed).
- Die Swift-Hülle schreibt nach jeder Änderung eine Sicherung nach
  `~/Library/Application Support/DayFlow/Sicherungen/` (aktuell + 14 Tagesstände) und
  stellt bei leerem Speicher automatisch wieder her.
- Export/Import (beides zusammen) in den Einstellungen.
- Netzwerk: nur der Stundenplan-Feed und – wie bisher in FoodFlow – Open Food Facts
  beim Barcode-Scan.

### Installation
- `dashboard/macos/install.sh`: baut mit `swiftc` (Xcode Command Line Tools), signiert
  ad-hoc und kopiert nach `/Applications` (sonst `~/Applications`).
- GitHub Actions (`.github/workflows/dayflow.yml`) führt bei jeder Änderung die Tests aus,
  baut eine Universal-App (Apple Silicon + Intel), startet den Selbsttest im echten WebKit
  und stellt die App als einzelne ZIP-Datei (`DayFlow.zip`, ohne zweite Verpackung durch
  GitHub) und die Bildschirmfotos des Selbsttests als Artefakte bereit.

## Annahmen (bitte prüfen)

1. Name „DayFlow“ als Arbeitstitel (passend zu FoodFlow), jederzeit änderbar.
2. Der Stundenplan-Feed ist in Apple Kalender abonniert; die Adresse lässt sich dort
   kopieren und einmal in DayFlow einfügen.
3. FoodFlow wird auf dem Mac künftig in DayFlow genutzt. Der bisherige Stand kommt per
   Sicherungsdatei aus der Web-App (Einstellungen → Datensicherung → Exportieren).
4. Trainingstage kommen vorerst aus FoodFlow (Trainingsrhythmus), bis der Trainingsplan
   als eigenes Modul dazukommt.
5. Mindestens macOS 12 (Monterey).

## Erweiterung (nächste Module)
Jedes Modul ist eine Ansicht plus optional eine Karte auf „Heute“ und Quests für die
Gamification. Vorgesehen: Mobility Coach (vorhandene `Mobility-System.html`), Trainingsplan
(Vereinsplan + Einheiten A/B), Kalender (weitere ICS-Feeds oder Apple Kalender).
