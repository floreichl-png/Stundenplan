# Körper: Faszien, Muskeln, Nerven und Dehnvideos

Stand: 01.01.2027 · Status: umgesetzt in Version 1.2

## Ziel

1. Nervensystem und Faszien kommen zu den Muskeln dazu, alles in einem Modell.
2. Ein Regler zum Ziehen stellt ein, was man sieht.
3. Zu jeder Muskelgruppe gibt es ein Video, das die Dehnung zeigt.
4. Aussagen stützen sich auf Studien. Wo der Nutzen nicht belegt ist, steht das dabei.

## Ablaufplan

| Schritt | Ergebnis | Stand |
|---|---|---|
| 1 Bestand prüfen | 3D-Modell, Texte und Tests gelesen, vorhandene Wissensnotizen gesichtet | fertig |
| 2 Recherche Nerven | Gleiten, Spannen, Ischias und Beweglichkeit, Atmung, Engstellen | fertig |
| 3 Recherche Faszien und Dehnen | Kraftübertragung, Rollen, Rückenfaszie, Ferse, Dosis, beste Stellung je Muskel | fertig |
| 4 Modell bauen | 36 Nerven und 19 Faszien aus derselben Anatomie-Quelle wie die Muskeln | fertig |
| 5 Ziehansicht | Regler Faszien – Muskeln – Nerven mit sichtbarer Schnittkante | fertig |
| 6 Videos auswählen | 55 Übungen, jedes Video einzeln geprüft | fertig |
| 7 Karten | Überblick, Übungen und Studien je Nerv und Faszie, „Dehnen“ je Muskelgruppe | fertig |
| 8 Testen und installieren | Kerntests, Oberflächentests, Mac-App von Hand geprüft | siehe unten |
| 9 Dokumentieren | diese Datei, README, Entwurf | fertig |

## So funktioniert die Ziehansicht

- Der Regler hat drei Haltepunkte: **Faszien · Muskeln · Nerven**. Dazwischen wandert eine Kante vom Kopf
  zu den Füßen: oben schon die neue Ebene, unten noch die alte.
- Klick auf einen **Nerv**: Die Muskeln, die er bewegt, leuchten mit.
- Klick auf eine **Faszie**: Die Karte nennt die Muskeln, zu denen sie gehört.
- In jeder Muskelkarte führen Knöpfe zu den passenden Nerven und Faszien und zurück.
- Die Suche findet alle drei Ebenen, deutsch und lateinisch.

## Was die Forschung sagt

62 Studien, alle mit DOI in [`web/js/body-studies.js`](../web/js/body-studies.js) und in der App verlinkt.
Geprüft wurden die **Kurzfassungen** in PubMed, nicht die vollständigen Texte. Bevorzugt wurden
systematische Übersichten, dann Vergleiche mit Zufallsaufteilung, dann Messungen an Muskel oder Nerv.

| Stufe in der App | Bedeutung | Anzahl |
|---|---|---|
| Recht sicher | mehrere gute Studien oder eine gute Übersicht | 13 |
| Unsicher | kleine oder uneinheitliche Studien | 20 |
| Sehr unsicher | einzelne, sehr kleine Studie | 1 |
| Erklärt das Wie | Anatomie und Messungen, beweist keinen Nutzen | 24 |
| Einigkeit unter Fachleuten / Fachmeinung | Stellungnahmen | 2 / 2 |

„Gut belegt“ gibt es als Stufe, aber keine der Studien hat sie erreicht.

### Nervensystem

- **Nervengleiter machen kurzfristig beweglicher.** Im Schnitt etwa 9 Grad mehr beim gestreckten
  Beinheben als ohne Übung und 3 bis 4 Grad mehr als ruhiges Dehnen. Die Ergebnisse schwanken stark
  ([Bertacchini 2026](https://doi.org/10.1177/10538127251372333)). Einstufung: unsicher.
- **Der Nerv kann selbst bremsen.** Zwölf Wochen gezielte Dehnung des Ischiasnervs brachten fast 10 Grad im
  Sprunggelenk, der Nerv wurde weicher (Andrade 2020, 60 Personen).
- **Gleiten ist schonender als Spannen.** Der Mittelarmnerv bewegt sich dabei mehr und wird weniger gedehnt
  (Coppieters 2008 und 2009). Darum zeigt die App Gleiter und lässt sie nicht halten.
- **Nicht überall hilfreich:** Beim Karpaltunnel ist der Nutzen nur begrenzt belegt (Basson 2017,
  Ballestero-Pérez 2017).
- **Langsames Atmen** erhöht die Herzratenvariabilität, ein Zeichen für mehr Aktivität des Vagusnervs
  (Laborde 2022, 223 Studien). Einstufung: recht sicher.

### Faszien

- **Faszien übertragen Kraft und fühlen mit** (Zügel 2018, Fachleute-Konsens). Für die Linie an der Rückseite des
  Körpers gibt es gute anatomische Belege, für eine durchgehende Linie an der Vorderseite nicht (Wilke 2016).
- **Rollen löst keine „verklebten“ Faszien.** Selbst 1 Prozent Verformung an Fascia lata oder Plantarfaszie
  bräuchte mehr Kraft, als Hand oder Rolle aufbringt (Chaudhry 2008, Rechenmodell). Wahrscheinlicher
  verträgt das Nervensystem Druck und Zug besser (Behm und Wilke 2019).
- **Rollen macht kurz beweglicher, aber nicht mehr als Dehnen** (Wilke 2020). An der Wade zeigte sich auch nach
  Wochen kein Effekt (Konrad 2022).
- **Fersenschmerz:** Dehnen mit hochgezogenen Zehen half mehr als reines Dehnen der Achillessehne (DiGiovanni
  2003). Langsames, schweres Wadenheben war nach drei Monaten besser, nach einem Jahr gleich (Rathleff 2015).

### Dehnen

- **Dosis:** Mehr als etwa 4 Minuten je Muskel und Einheit oder 10 Minuten pro Woche bringen keinen
  Zusatznutzen (Ingram 2025). Daraus ergibt sich die Vorgabe „2 bis 3 Mal 30 Sekunden, an 3 bis 5 Tagen“.
- **Was Dehnen nicht kann:** Es schützt nicht allgemein vor Verletzungen, macht keine bessere Haltung und
  beschleunigt die Erholung nicht (Warneke 2025, Fachleute-Konsens).
- **Krafttraining über den vollen Bewegungsweg** macht etwa so beweglich wie Dehnen (Alizadeh 2023).
- **Stellung je Muskel:** Wo es Messungen der Muskelspannung gibt, folgt die Übung ihnen, zum Beispiel
  Umegaki 2015 und Nakamura 2016 für die Oberschenkelrückseite.

## Videos

Auswahlregeln: zeigt genau diese Übung, Einbetten ist erlaubt, kurz, möglichst deutsch, möglichst von
Physiotherapie, Klinik oder Krankenkasse. 49 Videos sind deutsch, 6 englisch (in der App gekennzeichnet).

- DayFlow speichert und kopiert keine Videos. Sie laden erst nach einem Klick über `youtube-nocookie.com`.
- Auf dem Mac laufen sie in einem eigenen Player ohne dauerhaft gespeicherte Cookies, getrennt von den App-Daten.
- Ohne Internet bleiben Schritte, Dosis und Hinweise lesbar. Wird ein Video gelöscht, führt ein Knopf zu YouTube,
  und in `web/js/stretches.js` genügt eine neue Video-Kennung.

| Muskelgruppe | Übungen mit Video |
|---|---|
| Kiefer und Gesicht | [Kiefer langsam öffnen](https://www.youtube.com/watch?v=m7mLJWQPjWw) |
| Hals und Nacken | [Kopf zur Seite neigen](https://www.youtube.com/watch?v=5EFcFdLyJeo), [Nacken mit Armzug](https://www.youtube.com/watch?v=EW3Q4Ro8y1k) |
| Trapez und Schulterblatt | [Oberen Rücken rund machen](https://www.youtube.com/watch?v=19OCb1XLmO0), [Nacken mit Armzug](https://www.youtube.com/watch?v=EW3Q4Ro8y1k), [Kopf zur Seite neigen](https://www.youtube.com/watch?v=5EFcFdLyJeo) |
| Schulter | [Arm vor den Körper ziehen](https://www.youtube.com/watch?v=kDFQh-1C67o), [Hintere Schulter im Sitzen](https://www.youtube.com/watch?v=9ySJdK5azNg), [Brust an der Wand](https://www.youtube.com/watch?v=-ilWMPp4_Ac), [Bizeps im Sitzen](https://www.youtube.com/watch?v=T19VGZPCHeg) |
| Rotatorenmanschette | [Arm vor den Körper ziehen](https://www.youtube.com/watch?v=kDFQh-1C67o), [Hintere Schulter im Sitzen](https://www.youtube.com/watch?v=9ySJdK5azNg) |
| Brust | [Brust an der Wand](https://www.youtube.com/watch?v=-ilWMPp4_Ac), [Brust am Boden aufdrehen](https://www.youtube.com/watch?v=jqwsW-CyRXQ), [Aufklappen in Seitlage](https://www.youtube.com/watch?v=OW6YHlxY6JI) |
| Breiter Rückenmuskel | [Breiter Rückenmuskel am Boden](https://www.youtube.com/watch?v=y50JJ-Odv_Y), [Mondlage](https://www.youtube.com/watch?v=Fd706YlIufw) |
| Rückenstrecker | [Rückenstrecker im Sitzen](https://www.youtube.com/watch?v=Ql-lqtbH-8c), [Unterer Rücken im Stehen](https://www.youtube.com/watch?v=wD-Bu69t7aw), [Drehlage auf dem Rücken](https://www.youtube.com/watch?v=P7GpXJXjaoc), [Oberen Rücken rund machen](https://www.youtube.com/watch?v=19OCb1XLmO0), [Breiter Rückenmuskel am Boden](https://www.youtube.com/watch?v=y50JJ-Odv_Y) |
| Bauch | [Bauch lang machen](https://www.youtube.com/watch?v=I18RSZJzhDo) |
| Seitlicher Rumpf | [Mondlage](https://www.youtube.com/watch?v=Fd706YlIufw), [Unterer Rücken im Stehen](https://www.youtube.com/watch?v=wD-Bu69t7aw), [Drehlage auf dem Rücken](https://www.youtube.com/watch?v=P7GpXJXjaoc), [Aufklappen in Seitlage](https://www.youtube.com/watch?v=OW6YHlxY6JI) |
| Atemmuskeln | [Zwerchfell ausatmen](https://www.youtube.com/watch?v=wgIAPhUggE4), [Aufklappen in Seitlage](https://www.youtube.com/watch?v=OW6YHlxY6JI), [Mondlage](https://www.youtube.com/watch?v=Fd706YlIufw) |
| Armbeuger | [Bizeps im Sitzen](https://www.youtube.com/watch?v=T19VGZPCHeg) |
| Armstrecker | [Trizeps über Kopf](https://www.youtube.com/watch?v=gWT-4PyPv2Y) |
| Unterarm innen | [Unterarm innen](https://www.youtube.com/watch?v=5pNQh0Cj_uI) |
| Unterarm außen | [Unterarm außen](https://www.youtube.com/watch?v=uHB34IQfrWY) |
| Hand | [Daumen dehnen](https://www.youtube.com/watch?v=yMXfunKTn5M), [Unterarm innen](https://www.youtube.com/watch?v=5pNQh0Cj_uI) |
| Hüftbeuger | [Hüftbeuger im Halbkniestand](https://www.youtube.com/watch?v=uaUCFQFAsgg), [Hüftbeuger mit Fersenzug](https://www.youtube.com/watch?v=bC5XQoReT7k) |
| Gesäß | [Gesäß im Sitzen](https://www.youtube.com/watch?v=4vxW7ajupx4), [Oberschenkel außen im Stehen](https://www.youtube.com/watch?v=fFeBrablXIY), [Taube](https://www.youtube.com/watch?v=PXVBIW2iA4w), [Piriformis in Rückenlage](https://www.youtube.com/watch?v=VD4N_0Edc3g) |
| Tiefe Hüftdreher | [Piriformis in Rückenlage](https://www.youtube.com/watch?v=VD4N_0Edc3g), [Gesäß im Sitzen](https://www.youtube.com/watch?v=4vxW7ajupx4), [Taube](https://www.youtube.com/watch?v=PXVBIW2iA4w) |
| Oberschenkel vorn | [Oberschenkel vorn in Seitlage](https://www.youtube.com/watch?v=yXIm8Y2uU2U), [Oberschenkel vorn in Bauchlage](https://www.youtube.com/watch?v=6tk8JvOyFD0), [Hüftbeuger mit Fersenzug](https://www.youtube.com/watch?v=bC5XQoReT7k) |
| Oberschenkel innen | [Anzieher im Stehen](https://www.youtube.com/watch?v=T1Y_U-hYgRg), [Anzieher am Boden](https://www.youtube.com/watch?v=JH8mWPmzcZA) |
| Oberschenkel hinten | [Oberschenkel hinten in Rückenlage](https://www.youtube.com/watch?v=Nk8o3GIdYYM), [Ischiasnerv gleiten lassen](https://www.youtube.com/watch?v=XP1yzpFR6ho), [Oberschenkel hinten im Sitzen](https://www.youtube.com/watch?v=jeiSCzUUv5U) |
| Schienbein | [Fußrücken und Schienbein](https://www.youtube.com/watch?v=t6OjLQKurrQ) |
| Wade | [Wade mit gestrecktem Knie](https://www.youtube.com/watch?v=VD0kltZRzEc), [Wade mit gebeugtem Knie](https://www.youtube.com/watch?v=5HGLI0SmHB0), [Wade mit Fuß an der Wand](https://www.youtube.com/watch?v=yiGJW6vhAFU), [Zehenbeuger dehnen](https://www.youtube.com/watch?v=6MWFLwOF1wo), [Langsames Wadenheben](https://www.youtube.com/watch?v=KDrHOFnBCCY) |
| Achillessehne | [Langsames Wadenheben](https://www.youtube.com/watch?v=KDrHOFnBCCY), [Wade mit gestrecktem Knie](https://www.youtube.com/watch?v=VD0kltZRzEc), [Wade mit gebeugtem Knie](https://www.youtube.com/watch?v=5HGLI0SmHB0) |
| Fuß | [Fußsohle mit Zehenzug](https://www.youtube.com/watch?v=l5zCe0AdQks), [Zehenbeuger dehnen](https://www.youtube.com/watch?v=6MWFLwOF1wo), [Fußrücken und Schienbein](https://www.youtube.com/watch?v=t6OjLQKurrQ), [Langsames Wadenheben](https://www.youtube.com/watch?v=KDrHOFnBCCY) |
| **Nerven, Atmen, Rollen** | [Ischiasnerv, Variante im Liegen](https://www.youtube.com/watch?v=Oa0uQDiiELc), [Schenkelnerv gleiten lassen](https://www.youtube.com/watch?v=OjbDUpypE7E), [Wadenbeinnerv gleiten lassen](https://www.youtube.com/watch?v=EHiuJfmmpeo), [Mittelarmnerv gleiten lassen](https://www.youtube.com/watch?v=pDp29aa1_VA), [Ellennerv gleiten lassen](https://www.youtube.com/watch?v=ubSFVETksA0), [Speichennerv gleiten lassen](https://www.youtube.com/watch?v=OfTWfJzy78I), [Fünf Minuten ruhig atmen](https://www.youtube.com/watch?v=PrPR42nxqOE), [Oberschenkel außen rollen](https://www.youtube.com/watch?v=0gnPzF93htg), [Oberschenkel vorn rollen](https://www.youtube.com/watch?v=zChkgFpS_MM), [Oberschenkel hinten rollen](https://www.youtube.com/watch?v=fhvFMfnkyM8), [Wade rollen](https://www.youtube.com/watch?v=DveLU3sNuFg), [Oberen Rücken rollen](https://www.youtube.com/watch?v=ydYWJkct4Dw), [Breiten Rückenmuskel rollen](https://www.youtube.com/watch?v=eYiZw03eCpg), [Fußsohle rollen](https://www.youtube.com/watch?v=PuV_jPP6qMo) |

## Grenzen

- Die App ordnet ein und erklärt. Sie stellt keine Diagnose und ersetzt keine Untersuchung. Warnzeichen wie
  zunehmende Schwäche oder Taubheit verweisen in ärztliche Hände.
- Im Modell fehlen drei Nerven, weil die Quelle sie nicht enthält: N. gluteus inferior, N. phrenicus und die
  Halsnerven zum Zungenbein. Die Karten der betroffenen Muskeln sagen das.
- Sehr feine Nervenäste sind zur Sichtbarkeit etwas dicker gezeichnet als in Wirklichkeit.
- Die Texte zu Studien sind eigene Zusammenfassungen in einfacher Sprache.

## Geprüft

- `tests/run.cjs`: jede Muskelgruppe hat ein Video mit Schritten und Dosis, jeder Verweis auf Muskel, Nerv, Faszie und
  Studie stimmt, jede Studie hat Stufe, Aussage und DOI, nur der datensparsame Player ist erlaubt.
- `tests/ui.cjs`: Regler mit Maus und Tastatur, Nerv und Faszie anklicken, Video erst nach Klick.
- Von Hand in der Mac-App: Regler, Suche, Ischiasnerv, Unterschenkelfaszie, zwei Videos, Schließen mit
  „Fertig“ und Esc.
