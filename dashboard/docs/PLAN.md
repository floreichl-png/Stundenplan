# DayFlow 1.0 – Umsetzungsplan

> Umsetzung: direkt in dieser Sitzung (Nutzer ist abwesend und wünscht ein fertiges Produkt).

**Ziel:** Mac-App „DayFlow“, die den Untis-Stundenplan (Kalender-Feed) und FoodFlow 9.7 in
einem übersichtlichen, leicht gamifizierten Dashboard vereint.

**Architektur:** Swift/AppKit-Hülle mit WKWebView und eigenem URL-Schema `dayflow://localhost/`;
Web-Oberfläche in reinem JavaScript ohne Build-Schritt; FoodFlow unverändert im iframe.

**Technik:** Swift 5 (Command Line Tools), WebKit, Vanilla JS (UMD-Module wie FoodFlow),
Node für Tests, Playwright für Screenshots, GitHub Actions (macOS) für Build und Selbsttest.

**Design:** `dashboard/docs/DESIGN.md`

## Globale Vorgaben
- Mindestversion macOS 12.0; Universal-Binary (arm64 + x86_64) im CI, lokal Host-Architektur.
- Keine externen JS-Bibliotheken, keine Schriftarten aus dem Netz, kein Build-Schritt.
- FoodFlow-Dateien in `web/foodflow/` bleiben byte-identisch zu 9.7 (Prüfsumme im Test).
- LocalStorage-Schlüssel: `foodflow-v2` (FoodFlow), `dayflow-v1`, `dayflow-cache`.
- Keine Feed-Adresse, keine persönlichen Daten im Repository.
- Oberflächentexte Deutsch, Code-Bezeichner Englisch, Kommentare Deutsch.

## Review-Fokus (Fälle, die Nutzer zuerst treffen)
1. Feed-Adresse als `webcal://…` eingefügt → wird zu `https://…`, Abruf klappt.
2. Kein Netz beim Start → letzter Stand aus dem Cache, Hinweis „Stand: …“, keine Fehlermeldungsflut.
3. FoodFlow noch nie benutzt (`foodflow-v2` fehlt) → Heute-Ansicht zeigt Einladung statt Fehler.
4. Häkchen im Dashboard, danach FoodFlow öffnen → FoodFlow zeigt dasselbe Häkchen (kein Überschreiben).
5. Sommerzeit-Wechsel und ganztägige Arbeiten → richtige Uhrzeiten und Tage.

## Aufgaben

### 1 · Kalenderdatei lesen – `web/js/ics.js` (`DF.ics`)
- `parse(text) → { name, events: [{ uid, start, end, allDay, summary, location, description, status }] }`
- `toHttps(url) → string` (webcal → https, Leerzeichen entfernen)
- `zonedToDate(y, mo, d, h, mi, s, tz) → Date`
- Tests (`tests/run.cjs`): Zeilenfaltung, Escapes `\n \, \; \\`, TZID Winter/Sommer,
  `VALUE=DATE`, UTC `Z`, LF statt CRLF, Fixture aus `untis_ical.build_ics`.

### 2 · Stundenplan-Logik – `web/js/timetable.js` (`DF.tt`)
- `build(lessonsCal, examsCal)`, `dateKey(date)`, `lessonsOn(tt, key)`, `nowNext(tt, now)`,
  `weekDays(tt, mondayKey)`, `weekProgress(tt, now)`, `upcomingExams(tt, now)`,
  `breakAhead(tt, now)`, `units(lesson)`.
- Tests: Entfall/Änderung/Prüfung, Beschreibungszeilen, Doppelstunde = 2 Einheiten,
  Jetzt/Pause/vor/nach Schule/freier Tag, Wochenfortschritt, Ferien-Erkennung ignoriert das
  Feed-Ende, abgesagte und ganztägige Arbeiten.

### 3 · FoodFlow-Anbindung – `web/js/food.js` (`DF.food`)
- `read(storage, FF)`, `day(food, FF, key)`, `toggleEaten(storage, FF, key, k)`,
  `theme(storage)`, `setTheme(storage, skin, mode)`, `importBackup(storage, FF, text)`.
- Tests: Abhaken schreibt dieselbe Struktur wie FoodFlows Aktion „eat“, Rückweg über
  `FF.migrate`, unbekannte Felder bleiben erhalten, fehlender Zustand → `null`.

### 4 · Gamification – `web/js/game.js` (`DF.game`)
- `levelFor(xp)`, `evaluate({ FF, food, df, tt, today, now })` → XP, Level, Serie, Quests,
  Abzeichen, neu verdiente Abzeichen, neu einzurastende Quests.
- Tests: Werte aus DESIGN.md (10/30/20/5/15/10 XP), Zurücknehmen senkt XP,
  Serie bis gestern, Lücke beendet Serie, Lern-Quest nur bei Arbeit ≤ 7 Tage.

### 5 · Zustand, Brücke, Beispieldaten – `store.js`, `native.js`, `demo.js`
- `DF.store.load/save/migrate/defaults`, `DF.native.call(cmd, data)` mit Browser-Ersatz,
  `DF.demo.ics(now)`, `DF.demo.foodflow(FF, today)`.

### 6 · Oberfläche – `index.html`, `css/app.css`, `js/ui.js`, `js/app.js`
- Ansichten: Heute, Stundenplan, Ernährung (FoodFlow), Erfolge, Einstellungen, Einrichtung.
- Tastenkürzel ⌘1–⌘4, ⌘R (Feed neu laden), ⌘, (Einstellungen).
- Prüfung mit Playwright in 1280×800 und 1024×700, dunkel und hell, keine Konsolenfehler.

### 7 · Mac-Hülle – `macos/Sources/*.swift`, `macos/build.sh`, `macos/install.sh`
- Fenster, Schema-Handler, Brücke, Menüs, Menüleisten-Eintrag, Mitteilungen, Sicherungen,
  Selbsttest `--selftest <ordner>` (Screenshots + Bericht).
- App-Symbol aus SVG (`tools/make_icon.cjs`), `AppIcon.icns` eingecheckt.

### 8 · CI – `.github/workflows/dayflow.yml`
- Ubuntu: `node dashboard/tests/run.cjs` und Prüfung, dass die Testkalender zum aktuellen
  `untis_ical.py` passen. macOS: Universal-Build, Selbsttest, ZIP und Bildschirmfotos als
  Artefakt (kein Zurückschreiben ins Repository, der Workflow braucht nur Leserechte).

### 9 · Doku und Übergabe
- `dashboard/README.md` (Installation, Einrichtung, Bedienung, Daten), Pull Request,
  Obsidian-Notiz im Vault.
