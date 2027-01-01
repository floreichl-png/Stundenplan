/* DayFlow · Texte zu den Muskelgruppen: Aufgabe, Regeneration und typische Schmerzbilder.
   Grundsatz: beschreiben und einordnen, keine Diagnose stellen und nichts freigeben.
   Belege: Angaben mit „Studie“ stammen aus den Karten der Sprint-Wissensdatenbank (meist Kurzfassungen der Studien),
   die Schmerzbilder folgen gesundheitsinformation.de (IQWiG), der Rest ist allgemeines Anatomie- und Trainingswissen. Ohne DOM. */
(function (root) {
'use strict';

/* Einordnung: Farbe immer zusammen mit Wort */
const LEVELS = {
  ok: 'Meist harmlos', watch: 'Schonen und beobachten', doc: 'Ärztlich abklären', sos: 'Sofort Hilfe holen'
};

/* Vorlagen für Schmerzbilder. Eine Gruppe kann jedes Feld ersetzen. */
const T = {
  kater: {
    label: 'Muskelkater', level: 'ok', zone: { from: 0.05, to: 0.95 },
    feel: 'Dumpfer, flächiger Schmerz bei Druck und Bewegung. Er beginnt meist 12 bis 48 Stunden nach ungewohnter Belastung und oft auf beiden Seiten.',
    cause: 'Kleinste Schäden in den Muskelfasern, auf die der Körper mit einer Entzündung und Wasser im Gewebe reagiert.',
    help: ['Locker bewegen, zum Beispiel 10 bis 20 Minuten Rad fahren oder gehen.', 'Wärme, leichte Massage oder Ausrollen dämpfen den Schmerz.', 'Diesen Muskel erst wieder hart belasten, wenn er nicht mehr weh tut.'],
    doctor: 'Der Schmerz ist nach einer Woche nicht besser, der Muskel schwillt stark an oder der Urin wird dunkel.'
  },
  zerrung: {
    label: 'Zerrung', level: 'watch', zone: { from: 0.35, to: 0.7 },
    feel: 'Der Muskel wird während der Belastung zunehmend hart, zieht und fühlt sich krampfartig an. Meist ohne Bluterguss.',
    cause: 'Der Muskel wurde überdehnt oder überlastet, die Fasern sind aber nicht sichtbar gerissen.',
    help: ['Sofort aufhören, kühlen, leicht wickeln, hochlagern.', '1 bis 2 Tage entlasten, danach schmerzfrei bewegen.', 'Nicht in den Schmerz dehnen und nicht mit Schmerzmitteln weitertrainieren.'],
    doctor: 'Nach einigen Tagen wird es nicht besser, oder du bist nicht sicher, ob es ein Faserriss ist.'
  },
  riss: {
    label: 'Faserriss', level: 'doc', zone: { from: 0.45, to: 0.7 },
    feel: 'Plötzlicher, stechender Schmerz mitten in der Bewegung, oft genau zu orten. Weiterlaufen geht nicht. Später können Schwellung und Bluterguss dazukommen.',
    cause: 'Ein Teil der Muskelfasern ist gerissen. Kleine Risse brauchen etwa zwei Wochen, größere vier bis sechs Wochen oder länger.',
    help: ['Pause, Eis, Druckverband, hochlagern (PECH).', 'In den ersten Tagen keine Massage, keine Wärme, kein Dehnen.', 'Danach Schritt für Schritt aufbauen: schmerzfrei gehen, kräftigen, laufen, erst zuletzt sprinten.'],
    doctor: 'Immer sinnvoll. Dringend bei Delle im Muskel, großem Bluterguss oder wenn du nicht auftreten oder anspannen kannst.'
  },
  sehne: {
    label: 'Sehnenreizung', level: 'watch', zone: { from: 0, to: 0.22 },
    feel: 'Punktueller Schmerz am Sehnenansatz. Zu Beginn der Belastung stark, dann besser, danach oder am nächsten Morgen wieder da.',
    cause: 'Die Sehne wurde stärker belastet, als sie sich anpassen konnte.',
    help: ['Belastung verringern, aber in Bewegung bleiben.', 'Die Sehne langsam kräftigen. Das dauert Wochen bis Monate.', 'Sprünge und Sprints erst steigern, wenn der nächste Morgen ruhig bleibt.'],
    doctor: 'Der Schmerz bleibt länger als zwei bis drei Wochen oder ist nachts in Ruhe da.'
  },
  krampf: {
    label: 'Krampf', level: 'ok', zone: { from: 0.2, to: 0.85 },
    feel: 'Der Muskel zieht sich plötzlich steinhart zusammen und tut für Sekunden bis Minuten stark weh.',
    cause: 'Meist ein ermüdeter Muskel. Hitze, viel Schweiß und langes Sitzen können dazu beitragen.',
    help: ['Den Muskel langsam in die Länge ziehen und halten.', 'Danach locker bewegen und leicht massieren.', 'Trinken und an heißen Tagen salzig essen.'],
    doctor: 'Krämpfe kommen sehr oft, ohne Anstrengung oder zusammen mit Schwäche oder Taubheit.'
  },
  nerv: {
    label: 'Kribbeln oder Taubheit', level: 'doc', zone: { from: 0, to: 1 },
    feel: 'Brennender oder elektrisierender Schmerz, der ausstrahlt, dazu Kribbeln oder ein taubes Gefühl.',
    cause: 'Ein Nerv ist gereizt oder eingeengt. Die Ursache liegt oft höher als die schmerzende Stelle.',
    help: ['Die auslösende Haltung vermeiden und oft die Position wechseln.', 'Locker bewegen, nicht in das Kribbeln hinein dehnen.'],
    doctor: 'Es hält länger als ein paar Tage an. Sofort, wenn Kraft fehlt oder die Taubheit zunimmt.'
  },
  verspannung: {
    label: 'Verspannung', level: 'ok', zone: { from: 0.3, to: 0.95 },
    feel: 'Drückender, ziehender Schmerz mit harten Stellen im Muskel. Er wird nach langem Sitzen schlimmer und bei Bewegung besser.',
    cause: 'Lange gleiche Haltung, Stress oder einseitige Belastung.',
    help: ['Alle 30 bis 45 Minuten kurz aufstehen und bewegen.', 'Wärme und lockere, große Bewegungen.', 'Auf Dauer hilft Kräftigen mehr als Dehnen allein.'],
    doctor: 'Der Schmerz strahlt in Arm oder Bein aus, bleibt über Wochen oder kommt nach einem Sturz.'
  }
};

const ALLGEMEIN = 'Allgemeines Trainings- und Anatomiewissen. In der Sprint-Datenbank gibt es dazu keine eigene Studie.';
/* Gruppe: t Titel · s Alltagswort · v beste Blickrichtung · x Kurztext · r Regeneration · p Schmerzbilder · e Belege */
const G = {
  kiefer: { t: 'Kiefer und Gesicht', s: 'Kauen, Mimik', v: 'side',
    x: 'Der Kaumuskel ist für seine Größe einer der kräftigsten Muskeln des Körpers. Unter Stress und bei harten Sprints beißen viele unbemerkt die Zähne zusammen.',
    r: [['Locker lassen', 'Lippen zu, Zähne auseinander, Zunge liegt am Gaumen. So ist der Kiefer entspannt.'], ['Wärme', 'Ein warmes Tuch für zehn Minuten auf die Wange legen.'], ['Beim Sprinten', 'Gesicht und Kiefer locker halten, das nimmt Spannung aus Hals und Schultern.']],
    p: [['verspannung', { label: 'Verspannter Kiefer', zone: { from: 0.1, to: 0.5 }, feel: 'Druck an Wange oder Schläfe, oft morgens. Kauen und weites Öffnen tun weh.', cause: 'Zähneknirschen oder Pressen, häufig nachts und in stressigen Zeiten.', doctor: 'Der Mund geht nicht mehr richtig auf, der Kiefer blockiert oder Zähne sind abgerieben. Dann hilft die Zahnarztpraxis.' }],
      ['verspannung', { label: 'Spannungskopfschmerz', zone: { from: 0.55, to: 1 }, feel: 'Dumpfer Druck auf beiden Seiten, wie ein zu enges Band um den Kopf.', cause: 'Zu wenig Schlaf, Stress, langes Sitzen oder zu wenig getrunken.', help: ['Trinken, frische Luft, Bildschirmpause.', 'Nacken und Schultern locker bewegen.'], doctor: 'Plötzlich so stark wie nie zuvor, mit Fieber und steifem Nacken, nach einem Schlag auf den Kopf oder mit Seh- oder Sprachstörung. Dann sofort 112.' }]] },
  nacken: { t: 'Hals und Nacken', s: 'Kopf halten und drehen', v: 'side',
    x: 'Diese Muskeln tragen den Kopf, der etwa fünf Kilo wiegt. Je weiter er nach vorn über das Handy sinkt, desto mehr müssen sie halten.',
    r: [['Blick heben', 'Bildschirm auf Augenhöhe, alle 30 Minuten einmal lang machen.'], ['Bewegen', 'Kopf langsam drehen und neigen, ohne zu reißen.'], ['Schlaf', 'Das Kissen soll den Hals gerade halten, nicht abknicken.']],
    p: [['verspannung', { label: 'Steifer Nacken', feel: 'Der Kopf lässt sich nur eingeschränkt drehen, die Seite des Halses ist hart und druckempfindlich.' }],
      ['nerv', { feel: 'Der Schmerz zieht vom Nacken in Arm oder Finger, dazu Kribbeln oder Taubheit.', cause: 'Eine Nervenwurzel an der Halswirbelsäule ist gereizt.' }],
      ['kater', { label: 'Nach einem Sturz oder Aufprall', level: 'sos', feel: 'Nackenschmerz nach Sturz, Unfall oder Kopfstoß.', cause: 'Es kann ein Gelenk, Band oder Wirbel verletzt sein.', help: ['Kopf ruhig halten, nicht einrenken lassen.', 'Bei starken Schmerzen, Taubheit oder Schwäche nicht bewegen und 112 rufen.'], doctor: 'Immer am selben Tag. Mit Fieber und steifem Nacken sofort 112.' }]] },
  trapez: { t: 'Trapez und Schulterblatt', s: 'oberer Rücken', v: 'back',
    x: 'Der Trapezmuskel führt zusammen mit den Rautenmuskeln das Schulterblatt. Beim Sprint hält er die Schultern tief, damit die Arme frei schwingen.',
    r: [['Tief und locker', 'Schultern hochziehen, fünf Sekunden halten, fallen lassen. Fünf Mal.'], ['Rudern', 'Zugübungen gleichen langes Sitzen aus.'], ['Ausrollen', 'Oberen Rücken 30 bis 60 Sekunden über die Rolle bewegen.']],
    p: [['verspannung', { zone: { from: 0.55, to: 1 } }], ['kater', {}],
      ['verspannung', { label: 'Stechen zwischen den Schulterblättern', level: 'watch', zone: { from: 0.35, to: 0.75, keys: ['rauten', 'trapezmitte'] }, feel: 'Punktueller Schmerz neben der Wirbelsäule, der beim tiefen Einatmen oder Drehen sticht.', cause: 'Meist ein gereiztes Rippengelenk oder verspannte Rautenmuskeln.', doctor: 'Mit Atemnot, Druck in der Brust oder Ausstrahlung in Arm oder Kiefer sofort 112.' }]] },
  schulter: { t: 'Schulter', s: 'Deltamuskel', v: 'front',
    x: 'Der Deltamuskel gibt der Schulter ihre runde Form und hebt den Arm in alle Richtungen. Im Sprint treibt vor allem der hintere Teil den Armschwung an.',
    r: [['48 Stunden', 'Nach schwerem Drücken rund zwei Tage Pause für dieselben Fasern.'], ['Durchbewegen', 'Große Armkreise ohne Gewicht halten das Gelenk geschmeidig.'], ['Ausgleich', 'Auf jedes Drücken kommt mindestens ein Ziehen.']],
    p: [['kater', {}], ['sehne', { label: 'Schmerz beim Armheben', zone: { from: 0.55, to: 1, keys: ['deltamitte'] }, feel: 'Es sticht außen an der Schulter, wenn der Arm seitlich zwischen etwa 60 und 120 Grad ist. Nachts drückt es beim Liegen auf der Seite.', cause: 'Sehnen oder Schleimbeutel unter dem Schulterdach sind gereizt.' }],
      ['riss', { label: 'Nach Sturz auf den Arm', feel: 'Starker Schmerz, die Schulter sieht verändert aus oder der Arm lässt sich nicht heben.', cause: 'Es kann ausgekugelt, gebrochen oder eine Sehne gerissen sein.', help: ['Arm ruhig am Körper halten, zum Beispiel im Dreieckstuch.', 'Nicht selbst einrenken.'], doctor: 'Noch am selben Tag in die Notaufnahme.' }]] },
  rotatoren: { t: 'Rotatorenmanschette', s: 'tiefe Schultermuskeln', v: 'back',
    x: 'Vier kleine Muskeln umschließen den Oberarmkopf und halten ihn in der flachen Gelenkpfanne. Sie arbeiten bei jeder Armbewegung mit, ohne dass man sie sieht.',
    r: [['Leicht und oft', 'Außendrehen mit dem Gummiband, 2 bis 3 Sätze mit 15 Wiederholungen, zwei bis drei Mal pro Woche.'], ['Vor dem Drücken', 'Kurz mit dem Band aufwärmen.'], ['Bei Reizung', 'Überkopfübungen für ein bis zwei Wochen weglassen.']],
    p: [['sehne', { zone: { from: 0.7, to: 1, keys: ['supra', 'infra'] }, feel: 'Schmerz tief in der Schulter beim Heben und Drehen, oft auch nachts.' }],
      ['riss', { label: 'Plötzliche Schwäche', zone: { from: 0.7, to: 1, keys: ['supra'] }, feel: 'Nach Sturz oder Ruck fehlt Kraft beim seitlichen Heben oder Außendrehen.', cause: 'Eine Sehne kann an- oder abgerissen sein.', help: ['Arm schonen, kühlen.', 'Nichts Schweres heben, bis es untersucht ist.'] }], ['kater', {}]] },
  brust: { t: 'Brust', s: 'Drücken, Arme nach vorn', v: 'front',
    x: 'Der große Brustmuskel zieht den Arm vor den Körper. Der kleine Brustmuskel darunter zieht die Schulter nach vorn und wird beim langen Sitzen leicht kurz.',
    r: [['48 Stunden', 'Nach harten Sätzen zwei Tage bis zum nächsten schweren Drücken.'], ['Öffnen', 'Unterarm an den Türrahmen, Körper sanft wegdrehen, 30 Sekunden je Seite.'], ['Eiweiß', 'Rund 1,6 g je Kilo Körpergewicht am Tag reichen beim Krafttraining aus.']],
    p: [['kater', {}], ['riss', { label: 'Riss beim Bankdrücken', zone: { from: 0.55, to: 0.95, keys: ['brustmitte', 'brustunten'] }, feel: 'Plötzlicher Ruck oder Knall nahe der Achsel, danach Schwäche und Bluterguss am Oberarm.' }],
      ['kater', { label: 'Druck oder Enge in der Brust', level: 'sos', zone: { from: 0.1, to: 0.9 }, feel: 'Druck, Enge oder Brennen hinter dem Brustbein, vielleicht mit Atemnot, Schweiß, Übelkeit oder Ausstrahlung in Arm, Kiefer oder Rücken.', cause: 'Das kann vom Herzen oder der Lunge kommen und nicht vom Muskel.', help: ['Sofort hinsetzen und 112 rufen.', 'Nicht selbst fahren und nicht abwarten.'], doctor: 'Sofort 112, auch wenn du jung und fit bist. Ebenso bei Ohnmacht oder Herzrasen unter Belastung.' }]],
    e: [['Morton 2018', 'Mehr als etwa 1,6 g Eiweiß je kg und Tag brachten im Mittel keinen zusätzlichen Muskelzuwachs.']] },
  lat: { t: 'Breiter Rückenmuskel', s: 'Latissimus', v: 'back',
    x: 'Er ist der flächenmäßig größte Muskel des Rückens. Beim Sprint zieht er den Arm kraftvoll nach hinten und verbindet ihn über die Rückenfaszie mit der Hüfte.',
    r: [['Aushängen', 'Zwei bis drei Mal 20 Sekunden locker an die Stange hängen.'], ['Ausrollen', 'Auf der Seite liegend 30 bis 60 Sekunden unter der Achsel rollen.'], ['Verteilen', 'Klimmzüge und Rudern auf verschiedene Tage legen.']],
    p: [['kater', {}], ['zerrung', { feel: 'Ziehen seitlich am Rücken oder hinter der Achsel, wenn der Arm über den Kopf geht.' }],
      ['kater', { label: 'Schmerz in der Flanke', level: 'doc', zone: { from: 0, to: 0.35 }, feel: 'Dumpfer oder wellenförmiger Schmerz unter den Rippen, unabhängig von der Bewegung.', cause: 'Auch die Niere kann hier weh tun.', help: ['Prüfen, ob Bewegung den Schmerz verändert. Wenn nicht, ist der Muskel eher unschuldig.'], doctor: 'Mit Fieber, Brennen beim Wasserlassen, Blut im Urin oder starken Wellen noch am selben Tag.' }]] },
  ruecken: { t: 'Rückenstrecker', s: 'tiefer Rücken', v: 'back',
    x: 'Diese Muskelstränge halten die Wirbelsäule aufrecht. Beim Sprint verhindern sie, dass der Oberkörper einknickt und das Becken nach vorn kippt.',
    r: [['Bewegen statt liegen', 'Bei normalem Rückenschmerz hilft Bewegung besser als Bettruhe.'], ['Wärme', 'Wärmflasche oder warme Dusche, 15 bis 20 Minuten.'], ['Rumpf', 'Seitstütz, Unterarmstütz und Beinrückheben zwei bis drei Mal pro Woche.']],
    p: [['verspannung', { label: 'Hexenschuss oder Verspannung', level: 'watch', zone: { from: 0, to: 0.35 }, feel: 'Plötzlicher oder ziehender Schmerz im unteren Rücken, aufrichten fällt schwer. Er bleibt im Rücken.', cause: 'Meist gereizte Muskeln und Gelenke ohne bleibenden Schaden. In der Regel bessert es sich in Tagen bis wenigen Wochen.', help: ['Aktiv bleiben, so gut es geht.', 'Zur Entlastung auf den Rücken legen, Unterschenkel auf einen Stuhl.', 'Wärme und kurze Spaziergänge.'], doctor: 'Nach Sturz, mit Fieber, oder wenn es nach etwa vier Wochen nicht besser ist. Bei jungen Sportlern früher, vor allem wenn Zurücklehnen weh tut.' }],
      ['nerv', { label: 'Ausstrahlung ins Bein', zone: { from: 0, to: 0.2 }, feel: 'Der Schmerz schießt über Gesäß und Bein bis unter das Knie, dazu Kribbeln.', cause: 'Eine Nervenwurzel ist gereizt, zum Beispiel durch eine Bandscheibe.' }],
      ['nerv', { label: 'Warnzeichen', level: 'sos', zone: { from: 0, to: 0.25 }, feel: 'Taubheit im Schritt, Probleme beim Wasserlassen oder Stuhlgang oder ein Bein, das plötzlich schwach wird.', cause: 'Nerven im unteren Rücken können stark eingeengt sein. Das ist selten, aber ein Notfall.', help: ['Nicht abwarten.'], doctor: 'Sofort in die Notaufnahme oder 112.' }], ['kater', {}]],
    e: [['Sherry 2004', 'Nach einer Hamstring-Verletzung gab es mit Rumpf- und Agility-Übungen deutlich weniger Rückfälle als mit Dehnen und isoliertem Krafttraining (kleine Studie, 24 Sportler).']] },
  bauch: { t: 'Bauch', s: 'gerade und quere Bauchmuskeln', v: 'front',
    x: 'Der Bauch bildet mit dem Rücken einen festen Zylinder. Er hält das Becken aufgerichtet, damit das Knie im Sprint hoch kommt und die Oberschenkelrückseite weniger Zug abbekommt.',
    r: [['Atmen', 'Tief in den Bauch atmen, fünf Minuten im Liegen.'], ['Locker strecken', 'In Bauchlage auf die Unterarme stützen, 30 Sekunden.'], ['Dosieren', 'Lieber zwei bis drei kurze Einheiten pro Woche als eine lange.']],
    p: [['kater', { feel: 'Lachen, Husten und Aufstehen tun weh. Der Schmerz ist flächig und beginnt am Tag nach dem Training.' }], ['zerrung', { feel: 'Plötzliches Ziehen neben dem Nabel oder über der Leiste, vor allem beim Aufrichten.' }],
      ['zerrung', { label: 'Leistennaher Schmerz', level: 'doc', zone: { from: 0, to: 0.2 }, feel: 'Schmerz knapp über der Leiste beim Sprinten, Husten oder Pressen, eventuell mit Beule.', cause: 'Es kann ein Leistenbruch oder eine überlastete Leiste sein.', help: ['Sprints und Schüsse pausieren.', 'Nicht wochenlang weitertrainieren.'], doctor: 'In den nächsten Tagen. Eine harte, schmerzhafte Beule mit Übelkeit ist ein Notfall.' }],
      ['krampf', { label: 'Bauchweh, das nicht vom Muskel kommt', level: 'doc', zone: { from: 0, to: 0.55 }, feel: 'Der Schmerz wandert zum rechten Unterbauch, wird stärker und ist auch in Ruhe da, vielleicht mit Fieber oder Übelkeit.', cause: 'Zum Beispiel eine Blinddarmentzündung.', help: ['Nichts essen und hinlegen.'], doctor: 'Noch am selben Tag. Bei brettharter Bauchdecke sofort 112.' }]] },
  flanke: { t: 'Seitlicher Rumpf', s: 'schräge Bauchmuskeln', v: 'side',
    x: 'Die schrägen Muskeln übertragen Kraft zwischen Schulter und gegenüberliegender Hüfte. Der Sägemuskel darüber hält das Schulterblatt fest am Brustkorb.',
    r: [['Seitlich lang', 'Arm über den Kopf und zur Seite neigen, 30 Sekunden je Seite.'], ['Seitstütz', 'Zwei bis drei Mal 30 Sekunden je Seite halten den Rumpf stabil.'], ['Atmen', 'Bei Muskelkater flach weiteratmen und locker drehen.']],
    p: [['kater', {}], ['krampf', { label: 'Seitenstechen', zone: { from: 0.4, to: 0.85 }, feel: 'Stechen unter den Rippen beim Laufen, das im Gehen nach wenigen Minuten verschwindet.', cause: 'Die genaue Ursache ist nicht geklärt. Volles Essen und hastiges Atmen kurz vor dem Laufen begünstigen es.', help: ['Tempo rausnehmen, tief ausatmen.', 'Hand auf die Stelle drücken und nach vorn beugen.', 'Zwei bis drei Stunden vor hartem Training nichts Großes essen.'], doctor: 'Der Schmerz bleibt in Ruhe oder strahlt in Brust oder Schulter aus.' }], ['zerrung', { feel: 'Stechen in der Seite beim Drehen, Werfen oder Husten.' }]] },
  atmung: { t: 'Atemmuskeln', s: 'Zwerchfell und Rippen', v: 'front',
    x: 'Das Zwerchfell senkt sich bei jedem Einatmen und füllt so die Lunge, rund 20.000 Mal am Tag. Zugleich stabilisiert es von oben den Rumpf.',
    r: [['Ruhig ausatmen', 'Vier Sekunden ein, sechs Sekunden aus, fünf Minuten lang. Das bringt den Puls nach dem Training herunter.'], ['Bauchatmung', 'Eine Hand auf den Bauch, sie soll sich beim Einatmen heben.'], ['Nach dem Lauf', 'Aufrecht gehen und weiteratmen statt sofort hinsetzen.']],
    p: [['krampf', { label: 'Stechen beim Einatmen', level: 'watch', zone: { from: 0.3, to: 0.8 }, feel: 'Kurzer, punktueller Stich zwischen den Rippen, der sich durch Bewegung oder Druck verändert.', cause: 'Oft ein gereiztes Rippengelenk oder ein Zwischenrippenmuskel.', help: ['Aufrichten und langsam weiteratmen.', 'Wärme auf die Stelle legen.'], doctor: 'Es hält über mehrere Tage an oder Husten und Fieber kommen dazu.' }],
      ['krampf', { label: 'Atemnot', level: 'sos', zone: { from: 0, to: 1 }, feel: 'Plötzliche Luftnot, Druck in der Brust, blaue Lippen oder Schwindel.', cause: 'Zum Beispiel Asthma, eine Lungenembolie oder ein Lungenkollaps.', help: ['Aufrecht hinsetzen, vorhandenes Notfallspray nehmen.', '112 rufen.'], doctor: 'Sofort 112.' }]] },
  bizeps: { t: 'Armbeuger', s: 'Bizeps', v: 'front',
    x: 'Bizeps und Armbeuger beugen den Ellenbogen. Im Sprint halten sie den Winkel von etwa 90 Grad, während der Arm schwingt.',
    r: [['48 Stunden', 'Der Bizeps arbeitet bei jedem Klimmzug und Rudern mit. Diese Einheiten zählen dazu.'], ['Strecken', 'Arm gestreckt nach hinten an die Wand, 30 Sekunden.'], ['Locker', 'Nach dem Training Arme ausschütteln.']],
    p: [['kater', { feel: 'Der Arm lässt sich am Tag danach kaum ganz strecken. Das ist nach neuen Übungen normal.' }], ['sehne', { label: 'Schmerz vorn an der Schulter', zone: { from: 0.75, to: 1, keys: ['bizepslang'] }, feel: 'Ziehen vorn an der Schulter beim Heben mit gestrecktem Arm.' }],
      ['riss', { label: 'Sehnenriss', zone: { from: 0, to: 0.25, keys: ['bizepslang', 'bizepskurz'] }, feel: 'Knall, danach rutscht der Muskelbauch nach oben oder unten, der Arm hat weniger Kraft.', cause: 'Eine Bizepssehne ist gerissen.', help: ['Arm schonen und kühlen.'], doctor: 'Innerhalb weniger Tage, am Ellenbogen möglichst sofort.' }]] },
  trizeps: { t: 'Armstrecker', s: 'Trizeps', v: 'back',
    x: 'Der Trizeps macht etwa zwei Drittel des Oberarms aus. Er streckt den Ellenbogen und arbeitet bei jedem Drücken mit.',
    r: [['48 Stunden', 'Nach Bankdrücken und Dips braucht er ebenso Pause wie die Brust.'], ['Strecken', 'Hand zwischen die Schulterblätter legen, Ellenbogen sanft nach hinten führen.'], ['Ellenbogen warm halten', 'Vor schweren Sätzen leicht aufwärmen.']],
    p: [['kater', {}], ['sehne', { feel: 'Schmerz direkt über der Ellenbogenspitze beim Drücken oder Abstützen.', zone: { from: 0, to: 0.18 } }], ['zerrung', {}]] },
  unterarmbeuger: { t: 'Unterarm innen', s: 'Greifen und Beugen', v: 'front',
    x: 'Die Muskeln auf der Innenseite beugen Hand und Finger. Von ihnen hängt ab, wie fest du eine Stange halten kannst.',
    r: [['Strecken', 'Arm gestreckt, Handfläche nach vorn, Finger sanft zu dir ziehen, 30 Sekunden.'], ['Griff variieren', 'Nicht jede Einheit bis zum Griffversagen.'], ['Handy-Pause', 'Auch langes Tippen belastet diese Sehnen.']],
    p: [['sehne', { label: 'Golferellenbogen', zone: { from: 0.72, to: 1 }, feel: 'Schmerz innen am Ellenbogen beim Greifen, Ziehen oder Beugen des Handgelenks.' }],
      ['nerv', { label: 'Kribbeln in den Fingern', zone: { from: 0, to: 0.25 }, feel: 'Daumen, Zeige- und Mittelfinger schlafen ein, oft nachts.', cause: 'Der Mittelnerv kann am Handgelenk eingeengt sein (Karpaltunnel).' }], ['kater', {}]] },
  unterarmstrecker: { t: 'Unterarm außen', s: 'Hand und Finger strecken', v: 'back',
    x: 'Diese Muskeln strecken das Handgelenk und halten es beim Greifen stabil. Alle setzen auf engem Raum außen am Ellenbogen an.',
    r: [['Strecken', 'Arm gestreckt, Handrücken nach vorn, Hand sanft zu dir ziehen, 30 Sekunden.'], ['Langsam kräftigen', 'Leichte Hantel langsam ablassen, 3 Sätze mit 15.'], ['Maus und Tastatur', 'Handgelenk gerade halten.']],
    p: [['sehne', { label: 'Tennisellenbogen', zone: { from: 0.72, to: 1 }, feel: 'Schmerz außen am Ellenbogen, wenn du etwas anhebst, eine Tür öffnest oder die Hand gibst.' }],
      ['sehne', { label: 'Sehnenscheide', zone: { from: 0, to: 0.3 }, feel: 'Ziehen und manchmal Knirschen über dem Handgelenk beim Bewegen der Hand.', cause: 'Die Hülle der Sehne ist gereizt, meist durch viele gleiche Bewegungen.' }], ['kater', {}]] },
  hand: { t: 'Hand', s: 'Feinmotorik', v: 'front',
    x: 'Viele kleine Muskeln steuern die Finger. Beim Sprint reicht eine lockere Hand, so als würdest du einen Chip halten.',
    r: [['Öffnen und schließen', 'Finger weit spreizen, dann Faust. Zehn Mal.'], ['Schreibpause', 'Nach langen Klausuren die Hand ausschütteln.'], ['Tape', 'Nach einer Fingerverstauchung am Nachbarfinger festtapen.']],
    p: [['krampf', { label: 'Schreibkrampf', cause: 'Der Stift wird zu fest gehalten, die kleinen Muskeln ermüden.', help: ['Stift lockerer fassen, Hand ausschütteln.', 'Kurze Pausen beim Schreiben.'] }],
      ['riss', { label: 'Verstauchter Finger', level: 'watch', feel: 'Schwellung und Schmerz am Gelenk nach Ball- oder Sturzkontakt.', cause: 'Kapsel oder Bänder sind überdehnt.', help: ['Kühlen, hochhalten, Ringe sofort abnehmen.', 'Am Nachbarfinger tapen.'], doctor: 'Der Finger steht schief, lässt sich nicht strecken oder ist sehr geschwollen.' }], ['nerv', { zone: { from: 0.2, to: 1 } }]] },
  hueftbeuger: { t: 'Hüftbeuger', s: 'Knie nach vorn oben', v: 'front',
    x: 'Lendenmuskel und Darmbeinmuskel ziehen das Knie nach vorn oben. Beim Sprint entscheiden sie mit, wie schnell das Schwungbein nach vorn kommt.',
    r: [['Aufstehen', 'Beim Sitzen ist er verkürzt. Alle 45 Minuten kurz gehen.'], ['Ausfallschritt', 'Hinteres Knie am Boden, Gesäß anspannen, Becken nach vorn schieben, zwei Mal 30 Sekunden.'], ['Kräftigen', 'Knieheben gegen Band oder Kabel, zwei Mal pro Woche. Mehr Kraft ging in einer Studie mit schnelleren Sprints einher.']],
    p: [['zerrung', { zone: { from: 0.1, to: 0.45, keys: ['psoas', 'iliacus'] }, feel: 'Ziehen tief in der Leiste beim Knieheben, Antritt oder Treppensteigen.' }],
      ['sehne', { label: 'Schnappen oder Reizung', zone: { from: 0.05, to: 0.35, keys: ['psoas', 'iliacus'] }, feel: 'Schnappen oder Schmerz vorn in der Hüfte, wenn das Bein aus der Beugung gestreckt wird.', cause: 'Die Sehne reibt am Knochen oder ist überlastet.' }],
      ['riss', { label: 'Knall an der Hüfte', zone: { from: 0.6, to: 1, keys: ['sartorius'] }, feel: 'Plötzlicher Stich vorn an der Hüfte beim Sprint oder Schuss, danach geht kaum ein Schritt.', cause: 'Bei Jugendlichen kann statt des Muskels ein Stück der Wachstumszone am Knochen ausreißen.', doctor: 'Am selben oder nächsten Tag, bei Jugendlichen mit Röntgenbild.' }]],
    e: [['Deane 2005', 'Training der Hüftbeuger machte die Gruppe stärker (+12 %) und auf kurzer Strecke schneller (Beweislage niedrig).']] },
  gesaess: { t: 'Gesäß', s: 'Hüftstrecker und Beckenhalter', v: 'back',
    x: 'Der große Gesäßmuskel streckt die Hüfte und ist der stärkste Antrieb beim Beschleunigen. Der mittlere und der kleine halten das Becken gerade, solange nur ein Bein am Boden ist.',
    r: [['Pause', 'Nach schweren Kniebeugen oder Hüftstrecken 48 bis 72 Stunden bis zum nächsten Maximalsprint.'], ['Aktivieren', 'Brücke einbeinig, zwei Mal zehn, vor dem Sprinttraining.'], ['Ausrollen', 'Auf Rolle oder Ball sitzen, 30 bis 60 Sekunden je Seite.']],
    p: [['kater', {}], ['nerv', { label: 'Schmerz tief im Gesäß', level: 'watch', zone: { from: 0.2, to: 0.6, keys: ['gluteusmax'] }, feel: 'Ziehen tief im Gesäß, das beim Sitzen stärker wird und ins Bein ausstrahlen kann.', cause: 'Der Ischiasnerv kann am unteren Rücken oder unter dem Birnenmuskel gereizt sein. Auch der Sehnenansatz der Oberschenkelrückseite kommt infrage.' }],
      ['sehne', { label: 'Schmerz außen an der Hüfte', zone: { from: 0.3, to: 0.62, keys: ['gluteusmed', 'tfl'] }, feel: 'Druckschmerz außen am Hüftknochen, nachts beim Liegen auf der Seite und beim Treppensteigen.' }]],
    e: [['Schuermans 2017', 'Fußballer, die im Sprint Gesäß und Rumpf stärker anspannten, verletzten sich seltener an der Oberschenkelrückseite (Beweislage niedrig).'], ['Hajek 2024', 'Mehr Kraft und Ausdauer der Hüft- und Rumpfstrecker gingen mit weniger Hamstring-Verletzungen einher (Beweislage niedrig).']] },
  tiefhuefte: { t: 'Tiefe Hüftdreher', s: 'Birnenmuskel und Nachbarn', v: 'back',
    x: 'Sechs kurze Muskeln liegen unter dem großen Gesäßmuskel. Sie drehen das Bein nach außen und halten den Hüftkopf in der Pfanne.',
    r: [['Dehnen', 'In Rückenlage Knöchel auf das andere Knie legen und das Bein heranziehen, zwei Mal 30 Sekunden.'], ['Ballmassage', 'Tennisball unter das Gesäß, eine Minute, ohne Kribbeln auszulösen.'], ['Kräftigen', 'Muschelübung mit Band, zwei Mal 15 je Seite.']],
    p: [['nerv', { label: 'Birnenmuskel reizt den Ischias', level: 'watch', zone: { from: 0.35, to: 1, keys: ['piriformis'] }, feel: 'Tiefer Schmerz in der Gesäßmitte, der ins hintere Bein zieht und beim Sitzen zunimmt.', cause: 'Der Ischiasnerv läuft direkt unter diesem Muskel. Häufiger liegt die Ursache aber im unteren Rücken.' }], ['verspannung', { zone: { from: 0, to: 1 } }]] },
  quadrizeps: { t: 'Oberschenkel vorn', s: 'Quadrizeps', v: 'front',
    x: 'Vier Muskelköpfe strecken das Knie und fangen bei jeder Landung dein Gewicht ab. Nur der gerade Oberschenkelmuskel läuft auch über die Hüfte und wird deshalb beim Sprint und Schuss am ehesten verletzt.',
    r: [['Ausrollen', '30 bis 60 Sekunden je Seite, langsam von der Hüfte bis über das Knie.'], ['Locker radeln', '10 bis 20 Minuten mit leichtem Tritt am Tag danach.'], ['Pause', 'Nach schweren Kniebeugen oder Sprüngen 48 bis 72 Stunden bis zum nächsten harten Reiz.'], ['Kaltbad', 'Senkt Muskelkater, kann direkt nach Krafttraining aber den Aufbau bremsen.']],
    p: [['kater', { feel: 'Treppe runter tut mehr weh als Treppe hoch. Der Schmerz ist flächig und auf beiden Seiten.' }],
      ['zerrung', { zone: { from: 0.45, to: 0.85, keys: ['rectusfem'] } }],
      ['riss', { zone: { from: 0.55, to: 0.9, keys: ['rectusfem'] }, feel: 'Stich vorn im Oberschenkel beim Antritt, Sprint oder Schuss. Knie anheben und Strecken tun weh.' }],
      ['sehne', { label: 'Patellasehne', zone: { from: 0, to: 0.12 }, feel: 'Punktschmerz direkt unter oder über der Kniescheibe beim Springen, Landen und Treppensteigen.', cause: 'Die Sehne an der Kniescheibe ist überlastet. Bei Jugendlichen kann auch der Ansatz am Schienbein gereizt sein (Osgood-Schlatter).', doctor: 'Das Knie schwillt an, blockiert oder knickt weg.' }],
      ['riss', { label: 'Pferdekuss', level: 'watch', zone: { from: 0.35, to: 0.65, keys: ['vastuslat'] }, feel: 'Nach einem Schlag tiefer Druckschmerz, der Muskel wird fest und das Beugen schwer.', cause: 'Ein Bluterguss tief im Muskel.', help: ['Sofort kühlen und wickeln, Knie leicht gebeugt halten.', 'In den ersten Tagen nicht massieren und keine Wärme.'], doctor: 'Der Oberschenkel wird immer praller, sehr schmerzhaft oder taub. Dann sofort in die Notaufnahme.' }]],
    e: [['Pietsch 2022', 'Risiko steigt nach früherer Quadrizepsverletzung oder frischer Hamstringzerrung, am Schussbein und in der Vorbereitung (Beweislage niedrig).'], ['McAleer 2022', 'Leichtathleten brauchten nach Verletzung des Rectus femoris im Mittel rund 20 Tage bis zur Rückkehr. Mit Sehnenbeteiligung dauerte es deutlich länger.'], ['Roberts 2015', 'Regelmäßige Kaltbäder nach Krafttraining dämpften den Zuwachs an Muskel und Kraft.']] },
  adduktoren: { t: 'Oberschenkel innen', s: 'Adduktoren, Leiste', v: 'front',
    x: 'Die Anzieher führen das Bein zur Mitte und stabilisieren das Becken bei jedem Schritt. Der große Anzieher hilft beim Sprint sogar, die Hüfte zu strecken.',
    r: [['Kurven', 'Kurvenläufe und Richtungswechsel nach einer Pause langsam steigern.'], ['Vorbeugen mit Copenhagen', 'Seitstütz mit dem oberen Bein auf der Bank, zwei bis drei Mal pro Woche. Beginne mit dem Knie auf der Bank.'], ['Drücken', 'Ball zwischen den Knien fünf Mal zehn Sekunden zusammendrücken, solange es schmerzfrei ist.']],
    p: [['zerrung', { zone: { from: 0.6, to: 0.95, keys: ['adduktorlang'] }, feel: 'Ziehen an der Innenseite nahe der Leiste beim Spreizen, Abstoßen oder schnellen Richtungswechsel.' }],
      ['riss', { zone: { from: 0.6, to: 0.95, keys: ['adduktorlang'] }, feel: 'Plötzlicher Stich in der Leiste, oft beim Ausrutschen oder Grätschen.', cause: 'Fasern des langen Anziehers sind gerissen. Teilrisse brauchten in Studien etwa eine bis sieben Wochen.' }],
      ['sehne', { label: 'Leistenschmerz, der bleibt', level: 'doc', zone: { from: 0.82, to: 1 }, feel: 'Schmerz am Schambein, der beim Warmlaufen besser wird und nach dem Training zurückkommt.', cause: 'Sehnenansatz, Schambein, Hüftgelenk oder Leiste kommen infrage. Oft steckt mehr als eine Ursache dahinter.' }], ['kater', {}]],
    e: [['Harøy 2019', 'Mit der Copenhagen-Übung war das Risiko für Leistenprobleme bei Fußballern etwa 41 % geringer (Beweislage mittel).'], ['Farrell 2023', 'Nach Teilrissen der Adduktoren dauerte die Rückkehr eine bis sieben Wochen, nach kompletten Rissen rund neun Wochen.'], ['Falvey 2016', 'Bei 382 Sportlern mit Leistenschmerz lag die Ursache nur in 15 % der Fälle in den Adduktoren.']] },
  hamstrings: { t: 'Oberschenkel hinten', s: 'Hamstrings', v: 'back',
    x: 'Diese Gruppe bremst im Sprint den nach vorn schwingenden Unterschenkel und zieht das Bein dann kräftig nach hinten. Sie ist die Muskelgruppe, die sich Sprinter am häufigsten verletzen.',
    r: [['Pause nach Maximalsprint', '48 bis 72 Stunden bis zum nächsten Maximalsprint oder schweren Beinbeugen.'], ['Schlaf', 'Mindestens acht Stunden. Das ist die wirksamste Erholung, die nichts kostet.'], ['Ausrollen und Massage', 'Können den Muskelkater senken. Dehnen allein senkt ihn nicht.'], ['Vorbeugen', 'Nordic Curls ein bis zwei Mal pro Woche und regelmäßig schnell laufen.']],
    p: [['kater', { zone: { from: 0.1, to: 0.9 } }],
      ['zerrung', { zone: { from: 0.4, to: 0.75, keys: ['bizepsfemlang', 'semitend'] }, feel: 'Die Rückseite macht beim Sprint zu, wird hart und zieht. Es gab keinen klaren Stich.' }],
      ['riss', { zone: { from: 0.5, to: 0.8, keys: ['bizepsfemlang'] }, feel: 'Plötzlicher Stich hinten im Oberschenkel in voller Geschwindigkeit, als hätte jemand dagegen geschlagen. Am häufigsten außen im langen Kopf des Beinbizeps.', help: ['Sofort abbrechen. Pause, Eis, Druckverband, hochlagern.', 'In den ersten Tagen nicht dehnen und nicht massieren.', 'Danach mit Übungen aufbauen, die den Muskel in der Länge kräftigen.', 'Sprinten erst, wenn Dehnen, Anspannen und schnelles Laufen schmerzfrei sind und Fachleute zustimmen.'] }],
      ['sehne', { label: 'Schmerz am Sitzknochen', zone: { from: 0.86, to: 1 }, feel: 'Punktschmerz direkt am Sitzknochen beim langen Sitzen, Vorbeugen und Bergauflaufen.', cause: 'Der Sehnenansatz ist überlastet. Bei Jugendlichen kann nach einem plötzlichen Riss auch Knochen beteiligt sein.', help: ['Tiefes Dehnen und langes Sitzen auf harten Stühlen vermeiden.', 'Belastung verringern und die Sehne langsam kräftigen.', 'Mit Wochen bis Monaten rechnen.'] }],
      ['nerv', { feel: 'Ziehen über die ganze Rückseite bis unter das Knie, mit Kribbeln. Einen klaren Auslöser gab es nicht.', cause: 'Häufig ein gereizter Ischiasnerv und keine Muskelverletzung.' }]],
    e: [['Green 2020', 'Eine frühere Hamstring-Verletzung ist der stärkste bekannte Risikofaktor (Risiko etwa 2,7-fach, Beweislage hoch).'], ['van Dyk 2019', 'Programme mit Nordic Curls senkten die Verletzungen um bis zu 51 % (Beweislage mittel).'], ['Askling 2013/2014', 'Kräftigen in der Länge führte schneller zurück ins Training als übliche Übungen.'], ['Milewski 2014', 'Jugendliche mit weniger als acht Stunden Schlaf waren 1,7-mal so häufig verletzt (Beweislage sehr niedrig).']] },
  schienbein: { t: 'Schienbein', s: 'Fuß heben', v: 'front',
    x: 'Der vordere Schienbeinmuskel zieht die Fußspitze nach oben. Beim Sprint sorgt er dafür, dass der Fuß gespannt aufsetzt und nicht platscht.',
    r: [['Umfang prüfen', 'Schmerz kommt oft nach plötzlich mehr Läufen, neuen Spikes oder hartem Boden.'], ['Zehen heben', 'Mit dem Rücken an der Wand die Fußspitzen heben, zwei Mal 20.'], ['Weicher Boden', 'Umfang vorübergehend auf Gras oder aufs Rad verlegen.']],
    p: [['sehne', { label: 'Schienbeinkantensyndrom', zone: { from: 0.1, to: 0.55 }, feel: 'Flächiger Druckschmerz an der inneren Schienbeinkante über mehrere Zentimeter, vor allem zu Beginn des Laufens.', cause: 'Knochenhaut und Muskelansätze sind durch zu viel Belastung gereizt.', help: ['Laufen und Springen für ein bis zwei Wochen deutlich verringern.', 'Auf Rad oder Wasser ausweichen.', 'Danach Umfang nur langsam steigern und Waden kräftigen.'] }],
      ['riss', { label: 'Punktschmerz am Knochen', zone: { from: 0.3, to: 0.48 }, feel: 'Eine einzelne Stelle am Schienbein tut beim Drücken scharf weh, auch in Ruhe oder nachts.', cause: 'Es kann ein Ermüdungsbruch sein.', help: ['Nicht mehr laufen und springen, bis es geklärt ist.'], doctor: 'In den nächsten Tagen. Ein normales Röntgenbild schließt einen Ermüdungsbruch nicht sicher aus.' }],
      ['krampf', { label: 'Praller, harter Unterschenkel', level: 'sos', zone: { from: 0.15, to: 0.95 }, feel: 'Sehr starker, wachsender Schmerz, der Muskel ist steinhart, der Fuß wird taub oder lässt sich nicht heben.', cause: 'Der Druck in der Muskelloge kann so steigen, dass die Durchblutung leidet (Kompartmentsyndrom).', help: ['Nicht wickeln und nicht hochlagern.', 'Sofort 112 oder in die Notaufnahme.'], doctor: 'Sofort. Wenn es nur beim Laufen auftritt und danach verschwindet, trotzdem bald untersuchen lassen.' }], ['kater', {}]] },
  wade: { t: 'Wade', s: 'Abdruck vom Boden', v: 'back',
    x: 'Der zweiköpfige Wadenmuskel liefert die Explosivität, der Schollenmuskel darunter die Ausdauer. Beim Sprint muss die Wade in etwa einer Zehntelsekunde ein Mehrfaches des Körpergewichts abfangen.',
    r: [['Ausrollen', '30 bis 60 Sekunden je Seite, bei frischer Verletzung nicht.'], ['Wadenheben', 'Schwer und langsam, mit gestrecktem und gebeugtem Knie, zwei bis drei Mal pro Woche.'], ['Spikes dosieren', 'Nach Spike-Tagen einen Tag ohne Sprünge einplanen.'], ['Kompression', 'Strümpfe nach dem Training können Muskelkater etwas senken.']],
    p: [['kater', {}], ['krampf', { help: ['Knie strecken, Fußspitze zu dir ziehen und halten, bis es nachlässt.', 'Danach locker gehen und trinken.'] }],
      ['zerrung', { zone: { from: 0.45, to: 0.8, keys: ['gastroinnen', 'gastroaussen'] } }],
      ['riss', { label: 'Faserriss (Tennis-Leg)', zone: { from: 0.42, to: 0.68, keys: ['gastroinnen'] }, feel: 'Schlagartiger Schmerz innen in der Wade beim Antritt, als hätte dich jemand getreten. Zehenstand geht nicht.' }],
      ['riss', { label: 'Warm, dick, einseitig', level: 'sos', zone: { from: 0.1, to: 0.95 }, feel: 'Eine Wade schwillt ohne Auslöser an, ist warm, gerötet und spannt, zum Beispiel nach langer Reise, Krankheit oder Ruhigstellung.', cause: 'Es kann ein Blutgerinnsel in einer Vene sein (Thrombose).', help: ['Nicht massieren und nicht trainieren.', 'Noch heute untersuchen lassen.'], doctor: 'Noch am selben Tag. Bei Atemnot, Brustschmerz oder Bluthusten sofort 112.' }]],
    e: [['Green 2017', 'Höheres Alter und eine frühere Wadenverletzung erhöhen das Risiko.'], ['Dupuy 2018', 'Massage, Kompression und Kälte senkten Muskelkater, Dehnen nicht.'], ['Wiewelhove 2019', 'Ausrollen hat kleine Effekte, vor allem gegen Muskelkater.']] },
  achilles: { t: 'Achillessehne', s: 'Feder des Sprints', v: 'back',
    x: 'Sie ist die dickste Sehne des Körpers und speichert bei jedem Schritt Energie wie eine Feder. Sehnen passen sich viel langsamer an als Muskeln, deshalb zählt hier Geduld.',
    r: [['Morgen-Test', 'Tut der erste Schritt am Morgen weh, war gestern zu viel.'], ['Schwer und langsam', 'Wadenheben mit hoher Last über mindestens acht bis zwölf Wochen macht die Sehne steifer und belastbarer.'], ['Langsam steigern', 'Sprünge und Spikes nur Schritt für Schritt erhöhen.']],
    p: [['sehne', { label: 'Achillessehnenreizung', zone: { from: 0.25, to: 0.65 }, feel: 'Morgens steif und druckempfindlich, etwa zwei bis sechs Zentimeter über der Ferse. Beim Einlaufen wird es besser.' }],
      ['sehne', { label: 'Schmerz am Fersenansatz', zone: { from: 0, to: 0.22 }, feel: 'Schmerz direkt an der Ferse, oft durch den Schuhrand. Bei Jugendlichen im Wachstum häufig an der Fersenkappe.', help: ['Fersenerhöhung und weicher Schuhrand.', 'Nicht tief über die Treppenstufe dehnen.', 'Sprünge verringern und langsam kräftigen.'] }],
      ['riss', { label: 'Knall in der Sehne', level: 'sos', zone: { from: 0.25, to: 0.6 }, feel: 'Lauter Knall und Gefühl wie ein Tritt in die Ferse. Danach Delle in der Sehne, Zehenstand unmöglich.', cause: 'Die Achillessehne ist vermutlich gerissen.', help: ['Nicht mehr auftreten, kühlen.', 'Fuß in Spitzfußstellung lassen.'], doctor: 'Sofort in die Notaufnahme.' }]],
    e: [['Bohm 2015', 'Sehnen wurden durch hohe Last über mindestens acht bis zwölf Wochen steifer (Beweislage mittel).']] },
  fuss: { t: 'Fuß', s: 'Gewölbe und Zehen', v: 'side',
    x: 'Die Plantarfaszie und die kurzen Fußmuskeln spannen das Gewölbe wie eine Bogensehne. Ein steifer Fuß bringt die Kraft der Beine beim Sprint ohne Verlust auf die Bahn.',
    r: [['Fußball rollen', 'Sohle eine bis zwei Minuten über einen kleinen Ball rollen.'], ['Kurzer Fuß', 'Ballen zur Ferse ziehen, ohne die Zehen zu krallen, zehn Mal fünf Sekunden.'], ['Barfuß dosieren', 'Barfußläufe auf Gras langsam steigern.']],
    p: [['sehne', { label: 'Fersenschmerz (Plantarfaszie)', zone: { from: 0.1, to: 0.45, axis: 'y', keys: ['plantarfaszie', 'fusssohle'] }, feel: 'Stechen unter der Ferse bei den ersten Schritten am Morgen, das nach einigen Minuten nachlässt.', help: ['Gedämpfte Schuhe tragen, nicht barfuß auf hartem Boden.', 'Fußsohle und Wade mehrmals täglich dehnen.', 'Fuß langsam kräftigen. Es kann mehrere Monate dauern.'] }],
      ['krampf', { help: ['Zehen nach oben ziehen und Fuß aufsetzen.', 'Sohle massieren, Schuhe lockern.'] }],
      ['riss', { label: 'Punktschmerz im Mittelfuß', zone: { from: 0.2, to: 0.8, keys: ['fussruecken'] }, feel: 'Eine Stelle auf dem Fußrücken tut bei jedem Abdruck weh und ist druckempfindlich, vielleicht leicht geschwollen.', cause: 'Es kann ein Ermüdungsbruch eines Mittelfußknochens sein.', help: ['Nicht mehr laufen und springen, bis es geklärt ist.'], doctor: 'In den nächsten Tagen.' }],
      ['riss', { label: 'Umgeknickt', level: 'watch', zone: { from: 0.5, to: 1 }, feel: 'Schwellung und Bluterguss am Außenknöchel nach dem Umknicken.', cause: 'Die Außenbänder sind überdehnt oder gerissen.', help: ['Pause, Eis, Druckverband, hochlagern.', 'Nach ein paar Tagen wieder bewegen und Gleichgewicht üben.'], doctor: 'Du kannst keine vier Schritte gehen, oder Druck direkt auf den Knochen tut stark weh.' }]],
    e: [['Tourillon 2025', 'Acht Wochen Vorfußtraining verbesserten Sprünge und Richtungswechsel, die Beschleunigung im Sprint nicht (28 Athleten).']] }
};

/* Reihenfolge der Liste: von Kopf bis Fuß, in Bereichen */
const REGIONS = [
  ['Kopf und Hals', ['kiefer', 'nacken']],
  ['Schulter und Arm', ['schulter', 'rotatoren', 'bizeps', 'trizeps', 'unterarmbeuger', 'unterarmstrecker', 'hand']],
  ['Rumpf', ['brust', 'trapez', 'lat', 'ruecken', 'bauch', 'flanke', 'atmung']],
  ['Hüfte', ['hueftbeuger', 'gesaess', 'tiefhuefte', 'adduktoren']],
  ['Bein und Fuß', ['quadrizeps', 'hamstrings', 'schienbein', 'wade', 'achilles', 'fuss']]
];
const LEGS = ['hueftbeuger', 'gesaess', 'quadrizeps', 'adduktoren', 'hamstrings', 'schienbein', 'wade', 'achilles', 'fuss'];
const PAIN = ['Kein Schmerz', 'Leicht', 'Deutlich', 'Stark'];

function resolve(key) {
  const g = G[key];
  return {
    key, title: g.t, sub: g.s, view: g.v, text: g.x, regen: g.r,
    pains: g.p.map(([tpl, over], i) => ({ id: i, ...T[tpl], ...over })),
    evidence: (g.e || []).map(([source, text]) => ({ source, text })), note: g.e ? '' : ALLGEMEIN
  };
}
const GROUPS = Object.fromEntries(Object.keys(G).map(k => [k, resolve(k)]));
const ORDER = REGIONS.flatMap(r => r[1]);

/** Suche über Gruppen und einzelne Muskeln → [{group, part?}] */
function search(q, parts) {
  const n = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
  const words = n(q).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hit = s => { const t = n(s); return words.every(w => t.includes(w)); };
  const out = [];
  for (const k of ORDER) if (hit(GROUPS[k].title + ' ' + GROUPS[k].sub)) out.push({ group: k });
  for (const p of parts) if (hit(p.de + ' ' + p.la)) out.push({ group: p.group, part: p.key });
  return out.slice(0, 14);
}

/* Erholung: was heute zu tun ist, aus Trainingstag, Schmerz-Notizen und Tageszeit. Keine Trainingsfreigabe. */
function recovery({ training, yesterdayTraining, log, hour }) {
  const out = [];
  const pains = Object.entries(log || {}).map(([k, v]) => ({ group: k, max: Math.max(v.l || 0, v.r || 0) })).filter(p => p.max && G[p.group]).sort((a, b) => b.max - a.max);
  for (const p of pains.slice(0, 2)) {
    const g = GROUPS[p.group];
    out.push(p.max >= 3
      ? { id: 'pain-' + p.group, group: p.group, title: `${g.title}: heute nicht belasten`, text: 'Starker Schmerz ist ein Stoppzeichen. Lies das passende Schmerzbild und lass es abklären.', tone: 'bad' }
      : { id: 'pain-' + p.group, group: p.group, title: `${g.title}: ${p.max > 1 ? 'schonen' : 'locker halten'}`, text: p.max > 1 ? 'Heute kein harter Reiz für diesen Muskel. Nur schmerzfrei bewegen.' : 'Locker bewegen und nur belasten, was sich schmerzfrei anfühlt.', tone: 'chg' });
  }
  if (yesterdayTraining && !training) out.push({ id: 'easy', title: 'Lockerer Tag', text: '10 bis 20 Minuten Rad oder Spaziergang, danach zehn Minuten Mobility.' });
  if (training) out.push({ id: 'after', title: 'Nach dem Training', text: 'Auslaufen, trinken und in den nächsten Stunden etwas mit Eiweiß essen.' });
  if ((training || yesterdayTraining) && !pains.some(p => p.max > 1 && LEGS.includes(p.group))) out.push({ id: 'roll', title: 'Ausrollen', text: '30 bis 60 Sekunden je Muskel an Wade, Oberschenkel und Gesäß.' });
  out.push({ id: 'sleep', title: 'Früh ins Bett', text: hour >= 14 ? 'Ziel sind mindestens acht Stunden. Ab jetzt kein Koffein mehr.' : 'Ziel sind mindestens acht Stunden Schlaf.' });
  if (out.length < 3) out.push({ id: 'move', title: 'Beweglich bleiben', text: 'Fünf Minuten Hüfte, Sprunggelenk und Rücken durchbewegen.' });
  return out.slice(0, 5);
}

const api = { GROUPS, REGIONS, ORDER, LEGS, LEVELS, PAIN, search, recovery };
root.DF = root.DF || {};
root.DF.bodyInfo = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
