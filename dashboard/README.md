# DayFlow

**Stundenplan und FoodFlow in einer Mac-App.** Morgens einmal draufschauen und sofort
wissen, was heute ansteht: welche Stunde gerade läuft, was ausfällt oder sich geändert hat,
welche Arbeit kommt und was es zu essen gibt. Mit leichten Spielelementen (XP, Level,
Serie, Abzeichen), die dich dranbleiben lassen, ohne zu drängeln.

![Heute-Ansicht](docs/screenshots/heute-dunkel.png)

| Stundenplan | Ernährung (FoodFlow eingebaut) |
|---|---|
| ![Stundenplan](docs/screenshots/woche.png) | ![Ernährung](docs/screenshots/ernaehrung.png) |
| **Erfolge** | **Heute im hellen Design** |
| ![Erfolge](docs/screenshots/erfolge.png) | ![Hell](docs/screenshots/heute-hell.png) |
| **3D-Körper: Muskel anklicken** | **Nerven: wer bewegt was?** |
| ![Körper](docs/screenshots/koerper.png) | ![Nerven](docs/screenshots/koerper-nerven.png) |
| **Regler: von Muskeln zu Nerven ziehen** | **Faszien** |
| ![Regler](docs/screenshots/koerper-ziehen.png) | ![Faszien](docs/screenshots/koerper-faszien.png) |
| **Startseite anpassen** | |
| ![Anpassen](docs/screenshots/anpassen.png) | |

Alle Bilder zeigen Beispieldaten (erfundener Stundenplan, erfundene Einträge).

## Was DayFlow kann

- **Heute:** laufende Stunde mit Restzeit, Tagesleiste von der ersten bis zur letzten Stunde,
  Entfall, Raumänderung und Vertretung auf einen Blick, Mahlzeiten zum Abhaken mit
  Kalorien und Eiweiß, Tagesquests, Arbeiten mit Countdown, Schulwoche im Überblick.
  Nach Schulschluss zeigt die Karte automatisch den nächsten Schultag.
- **Stundenplan:** Wochenraster mit allen Änderungen, Liste der Änderungen und der
  anstehenden Arbeiten. Ein Klick auf eine Stunde zeigt alle Details.
- **Ernährung:** FoodFlow 9.7 komplett eingebaut (Plan, Rezepte, Entdecken, Einkauf,
  Einstellungen) – unverändert, mit denselben Daten wie die Heute-Ansicht.
- **Körper:** ein drehbares 3D-Hologramm mit Skelett, Haut und rund 90 anklickbaren Muskeln in
  26 Gruppen. Erster Klick wählt die Gruppe, zweiter Klick den einzelnen Muskel. Die Karte daneben
  erklärt kurz die Gruppe, was sie zur Regeneration braucht und welche Schmerzbilder typisch
  sind. Die betroffene Stelle leuchtet im Modell. Schmerz lässt sich je Seite eintragen und
  erscheint auf der Startseite. Orientierung, keine Diagnose.
- **Faszien, Muskeln, Nerven in einem Modell:** Mit dem Regler unten ziehst du von den Faszien über die
  Muskeln bis zu den Nerven. Klickst du einen Nerv an, leuchten die Muskeln, die er bewegt. 36 Nerven
  und 19 Faszien haben eine eigene Karte mit Aufgabe, Engstellen, Übungen und Studien.
- **Mobility Coach:** 55 Übungen mit Video, mindestens eine je Muskelgruppe: Dehnen, Nervengleiter,
  Rollen, Kräftigen, Atmen. Dazu Schritte, Dosis und wie es sich anfühlen soll. 62 Studien mit Link und
  ehrlicher Einstufung, auch wenn ein Nutzen nicht belegt ist ([Übersicht](docs/KOERPER.md)).
- **Startseite nach Wahl:** 17 Module zum Hinzufügen, Verschieben und Vergrößern, fünf Vorlagen.
- **Erfolge:** XP, Level, Serie, Rekord, Abzeichen und ein Bild deiner letzten sechs Monate.
- **Mac:** eigenes Fenster und Dock-Symbol, die nächste Stunde in der Menüleiste,
  Mitteilung kurz vor Schulbeginn, nach Pausen und bei Änderungen, Tastenkürzel,
  automatische Sicherungen. Funktioniert offline mit dem zuletzt geladenen Stand.

## Installieren

Einmalig, etwa fünf Minuten. Du brauchst macOS 12 oder neuer.

1. **Terminal** öffnen (Programme → Dienstprogramme → Terminal).
2. Falls noch nicht geschehen, die kostenlosen Apple-Entwicklerwerkzeuge installieren
   (kein Xcode, kein Apple-Konto nötig):
   ```bash
   xcode-select --install
   ```
3. Dieses Repository holen und DayFlow bauen und installieren:
   ```bash
   git clone https://github.com/floreichl-png/Stundenplan.git
   bash Stundenplan/dashboard/macos/install.sh
   ```
   Das Skript baut die App, legt sie in **Programme** ab und startet sie.

**Ohne Terminal:** Jede Änderung baut GitHub automatisch (Reiter *Actions* →
„DayFlow“ → neuester Lauf → Artefakt **DayFlow.zip**). Herunterladen und doppelklicken
(Safari entpackt sie oft schon von selbst), dann `DayFlow.app` in Programme ziehen. Beim ersten Start meldet macOS, dass der Entwickler nicht überprüft
werden kann, weil die App nicht bei Apple eingereicht ist: dann unter
*Systemeinstellungen → Datenschutz & Sicherheit* auf **Dennoch öffnen** klicken
(bei älteren macOS-Versionen: Rechtsklick auf die App → Öffnen).

**Aktualisieren:** `git -C Stundenplan pull` und danach wieder
`bash Stundenplan/dashboard/macos/install.sh`. Deine Daten bleiben erhalten.

## Einrichten

Beim ersten Start führt DayFlow durch drei kurze Schritte:

1. **Name** – nur für die Begrüßung.
2. **Stundenplan verbinden** – die Adresse des Stundenplan-Kalenders einfügen. Du findest
   sie in Apple Kalender: Rechtsklick auf den abonnierten Kalender *Stundenplan* →
   *Informationen* → Adresse kopieren. `webcal://…` funktioniert genauso wie
   `https://…`. Die Adresse der Arbeiten wird automatisch abgeleitet.
3. **Essensplan** – den bisherigen FoodFlow-Stand übernehmen: in der FoodFlow-Web-App
   *Einstellungen → Datensicherung → Sicherung exportieren ↓*, dann in DayFlow
   *Sicherung aus der FoodFlow-Web-App importieren*. Oder neu einrichten bzw. erst mal mit
   einem Beispielplan ausprobieren.

Alles lässt sich später unter **Einstellungen** (⌘,) ändern. Dort kannst du auch
Beispieldaten ein- und ausschalten, das Farbschema (gilt für DayFlow und FoodFlow)
wählen, die Spielelemente abschalten und Menüleiste und Erinnerungen einstellen.

## Bedienung

| Kürzel | Aktion |
|---|---|
| ⌘1 · ⌘2 · ⌘3 · ⌘4 · ⌘5 | Heute · Stundenplan · Ernährung · Körper · Erfolge |
| ⌘, | Einstellungen |
| ⌘R | Stundenplan neu laden |
| ⌘E · ⌘O | Sicherung exportieren · importieren |
| Esc | Dialog schließen, Muskel abwählen, Anpassen beenden |

**Startseite anpassen:** oben rechts auf *Anpassen*. Module ziehen zum Verschieben, an der Ecke unten
rechts ziehen für Breite und Höhe (Doppelklick: Höhe nach Inhalt), × zum Entfernen, *Hinzufügen*
für neue. Mit der Tastatur: Tab zum Modul, Pfeiltasten verschieben, + und − ändern die Breite,
Entf löscht. *Rückgängig* nimmt jeden Schritt zurück. Notizen, Aufgaben und Einträge bleiben
erhalten, auch wenn du ihr Modul entfernst.

**Hologramm:** ziehen dreht, Mausrad oder zwei Finger zoomen, Umschalt und ziehen verschiebt. Der Regler
wechselt zwischen Faszien, Muskeln und Nerven (auch mit den Pfeiltasten); dazwischen siehst du beides.

Der Stundenplan wird beim Start, alle 30 Minuten und beim Zurückkehren ins Fenster
aktualisiert (wenn er älter als 10 Minuten ist). Das Fenster zu schließen beendet DayFlow
nicht: Menüleiste und Erinnerungen laufen weiter. Beenden mit ⌘Q.

## Punkte, Level und Serie

| Wofür | XP |
|---|---|
| Mahlzeit abgehakt | 10 je Mahlzeit |
| Alle geplanten Mahlzeiten des Tages (mind. 2) | +30 |
| Eiweißziel erreicht | +20 |
| Reinschauen | +5 pro Tag |
| Für eine Arbeit gelernt (selbst abhaken, bis 7 Tage vorher) | +15 |
| Nächsten Tag geplant | +10 |

XP werden aus deinen Daten berechnet: Nimmst du ein Häkchen zurück, sind genau diese
Punkte wieder weg; doppelt zählt nichts. Level 2 gibt es ab 100 XP, Level 3 ab 300,
Level 4 ab 600 und so weiter (Startblock, Antritt, Beschleunigung, Topspeed, Zielgerade,
Bestzeit, Rekord, Champion, Weltklasse, Legende). Die **Serie** zählt Tage in Folge, an
denen alle geplanten Mahlzeiten abgehakt sind. Strafpunkte gibt es nie; eine gerissene
Serie wird einfach neu gestartet.

## Deine Daten

- Alles bleibt auf deinem Mac. Es gibt kein Konto und keine Cloud.
- DayFlow speichert automatisch Sicherungen in
  `~/Library/Application Support/DayFlow/Sicherungen` (aktueller Stand plus die letzten
  14 Tage). Ist der Speicher einmal leer, stellt DayFlow den letzten Stand von selbst wieder
  her. Einstellungen → *Daten & Sicherung* zeigt den Ordner, exportiert und importiert.
- Die Kalender-Adresse wird nur auf deinem Mac gespeichert, nie im Repository (es ist
  öffentlich).
- Ins Netz geht DayFlow nur für den Stundenplan-Kalender und – wie FoodFlow bisher – beim
  Barcode-Scan für Open Food Facts. Dehnvideos kommen von YouTube (Modus ohne Cookies vor dem Abspielen)
  und laden erst, wenn du eines anklickst. Dann sieht YouTube, dass du es abspielst.

## Entfernen

```bash
bash Stundenplan/dashboard/macos/uninstall.sh          # App weg, Sicherungen bleiben
bash Stundenplan/dashboard/macos/uninstall.sh --daten  # auch alle Daten löschen
```

## Für Entwickler

- **Tests:** `node dashboard/tests/run.cjs` (Kalender lesen, Stundenplan-Logik,
  FoodFlow-Anbindung, Spielsystem, Sicherung, Menüleiste, Erinnerungen). Die Testkalender
  erzeugt `python3 dashboard/tools/sample_feed.py` mit den echten Funktionen aus
  `untis_ical.py` – mit erfundenen Daten.
- **Oberflächentests im Browser:** `node dashboard/tests/ui.cjs` (braucht das npm-Paket
  `playwright`; Abhaken, Lernen, Tastenkürzel, eingebettetes FoodFlow, Einführung mit echtem
  Feed, Fehlermeldungen, Hell/Dunkel, Sicherung und Wiederherstellung, Module ziehen und in der
  Größe ändern, Muskel und Nerv im Hologramm anklicken, Ebenen-Regler, Video nach Klick). Nur ein Teil: `… ui.cjs Startseite`.
- **Im Browser ausprobieren:** `python3 -m http.server -d dashboard/web 4180`, dann
  <http://localhost:4180/?demo=1> öffnen. Weitere Parameter: `mode=light`,
  `now=2026-12-14T10:40`, `view=week|food|body|progress|settings`.
- **Bauen:** `bash dashboard/macos/build.sh` (Universal: `ARCHS="arm64 x86_64"`).
  Selbsttest ohne Bedienung: `DayFlow.app/Contents/MacOS/DayFlow --selftest <ordner>`
  (Bildschirmfotos aller Ansichten plus `selftest.json`).
- **FoodFlow aktualisieren:** `bash dashboard/tools/sync_foodflow.sh` kopiert die
  aktuelle Version aus dem iCloud-Ordner und gibt die neuen Prüfsummen für den Test aus.
- **App-Symbol:** `node dashboard/tools/make_icon.cjs` erzeugt `AppIcon.icns` aus
  `web/assets/icon.svg`.
- **3D-Modell neu bauen:** `node dashboard/tools/build_body.mjs <node_modules>` (braucht
  `meshoptimizer` und `@authorod/svitylo-3d-anatomy-data`), erzeugt `web/assets/body/`.
- **Texte zu den Muskeln:** `web/js/body-info.js`, Zuordnung der Muskeln: `web/js/body-parts.js`.
- **Nerven und Faszien:** `web/js/body-layers.js`, **Übungen und Videos:** `web/js/stretches.js`,
  **Studien:** `web/js/body-studies.js`. Plan, Recherche und Grenzen: [docs/KOERPER.md](docs/KOERPER.md).
- Aufbau und Entscheidungen: [docs/DESIGN.md](docs/DESIGN.md).

## Quellen und Lizenzen

- **3D-Modell:** [Z-Anatomy](https://www.z-anatomy.com), aufbauend auf BodyParts3D
  (© The Database Center for Life Science). Bearbeitet, Lizenz
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.de), siehe
  [LIZENZ.md](web/assets/body/LIZENZ.md). Dort stehen auch die Quellen für Gehirn und weitere Teile.
- **Übungsvideos:** gehören den jeweiligen YouTube-Kanälen. DayFlow bettet sie nur ein und nennt den Kanal.
- **Schmerzbilder:** in Anlehnung an [gesundheitsinformation.de](https://www.gesundheitsinformation.de)
  (IQWiG). Einzelne Studien sind in der App unter „Woher kommt das?“ genannt.
