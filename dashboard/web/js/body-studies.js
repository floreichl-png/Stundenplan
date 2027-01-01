/* DayFlow · Studien zu Nerven, Faszien und Dehnen. Eine Stelle für alle Belege, jede mit DOI.
   Stand 01.01.2027, geprüft an den Kurzfassungen in PubMed, nicht an den Volltexten.
   Stufe: hoch, moderat, niedrig, sehrniedrig (Sicherheit nach GRADE-Art), mechanik (erklärt, beweist aber keinen Nutzen),
   konsens (Fachleute sind sich einig), meinung. Ohne DOM. */
(function (root) {
'use strict';
const LEVEL = {
  hoch: 'Gut belegt', moderat: 'Recht sicher', niedrig: 'Unsicher', sehrniedrig: 'Sehr unsicher',
  mechanik: 'Erklärt das Wie', konsens: 'Einigkeit unter Fachleuten', meinung: 'Fachmeinung'
};
/* Kennung | Studie | Stufe | Art | Ergebnis in einem Satz | DOI */
const TABLE = `
bertacchini26|Bertacchini 2026|niedrig|Übersicht, 30 Studien|Nervengleiter machten das gestreckte Beinheben im Schnitt etwa 9 Grad größer als Nichtstun und 3 bis 4 Grad größer als ruhiges Dehnen. Die Ergebnisse schwanken stark.|10.1177/10538127251372333
nunez25|Núñez de Arenas-Arroyo 2025|niedrig|Übersicht, 13 Studien|Nach Nervenmobilisation war die Oberschenkelrückseite sofort und in den ersten Wochen beweglicher, kurzfristig auch mehr als nach ruhigem Dehnen.|10.1371/journal.pone.0318671
neto17|Neto 2017|niedrig|Übersicht, 10 Studien|Nervenmobilisation am Bein verbesserte bei Gesunden die Beweglichkeit und senkte bei Rückenschmerz Schmerz und Einschränkung.|10.1016/j.msksp.2016.11.014
andrade20|Andrade 2020|niedrig|Vergleich über 12 Wochen, 60 Personen|Wer gezielt den Ischiasnerv dehnte, gewann fast 10 Grad im Sprunggelenk. Der Nerv selbst wurde dabei weicher.|10.1152/japplphysiol.00239.2019
andrade18|Andrade 2018|mechanik|Messung mit Ultraschall|Nach dem Dehnen des Nervs war er 13 Prozent weicher und das Sprunggelenk 6 Grad beweglicher, ohne dass sich der Muskel änderte.|10.1038/s41598-018-32873-6
nordez17|Nordez 2017|meinung|Fachartikel|Nicht nur Muskeln, auch Nerven und Faszien können begrenzen, wie weit ein Gelenk sich bewegen lässt.|10.1007/s40279-017-0703-5
coppieters08|Coppieters und Butler 2008|mechanik|Messung an Präparaten|Beim Gleiten bewegte sich der Mittelarmnerv am Handgelenk etwa 12,6 mm und wurde kaum gedehnt. Beim Spannen waren es 6,1 mm bei viel mehr Zug.|10.1016/j.math.2006.12.008
coppieters09|Coppieters 2009|mechanik|Ultraschall, 15 Personen|Gleitübungen bewegen den Mittelarmnerv deutlich mehr als Übungen, die an beiden Enden ziehen: 10,2 gegen 1,8 mm.|10.2519/jospt.2009.2913
ellis12|Ellis 2012|mechanik|Ultraschall|Im Sitzen glitt der Ischiasnerv am meisten (3,2 mm), wenn Kopf und Knie sich gegengleich bewegten.|10.2519/jospt.2012.3854
basson17|Basson 2017|niedrig|Übersicht|Nervenmobilisation half bei Rücken- und Nacken-Arm-Schmerz. Beim Karpaltunnel war sie meist nicht wirksam.|10.2519/jospt.2017.7117
lascurain24|Lascurain-Aguirrebeña 2024|niedrig|Übersicht, 27 Studien|Bei Nackenschmerz, der in den Arm zieht, sank der Schmerz mit Nervenmobilisation stärker als ohne Behandlung.|10.1097/j.pain.0000000000003071
ballestero17|Ballestero-Pérez 2017|niedrig|Übersicht|Für Nervengleiter beim Karpaltunnelsyndrom ist der Nutzen nur begrenzt belegt.|10.1016/j.jmpt.2016.10.004
wolny25|Wolny 2025|niedrig|Vergleich mit Scheinbehandlung, 91 Personen|Am Ellennerv (Kubitaltunnel) half eine angeleitete Nervenmobilisation besser als eine Scheinbehandlung.|10.3390/jcm14062096
kornberg89|Kornberg und Lew 1989|sehrniedrig|Kleiner Vergleich, 28 Sportler|Nach leichten Verletzungen der Oberschenkelrückseite kamen Sportler mit zusätzlicher Nervendehnung im Sitzen schneller zurück.|10.2519/jospt.1989.10.12.481
kizaki20|Kizaki 2020|niedrig|Übersicht|Schmerz tief im Gesäß kann auch vom Ischiasnerv kommen, der dort eingeengt ist. Die Abgrenzung gehört in ärztliche Hände.|10.1007/s00167-020-05966-x
delvecchio19|Del Vecchio 2019|mechanik|4 Wochen Krafttraining, gemessen am Nerv|In den ersten Wochen wirst du vor allem stärker, weil das Rückenmark den Muskel schneller und früher anfeuert.|10.1113/JP277250
skarabot21|Škarabot 2021|mechanik|Übersicht|Krafttraining verändert auch das Nervensystem. An welcher Stelle genau, ist noch nicht geklärt.|10.1007/s00421-020-04567-3
laborde22|Laborde 2022|moderat|Übersicht, 223 Studien|Langsames Atmen erhöht die Herzratenvariabilität, ein Zeichen für mehr Aktivität des Vagusnervs: währenddessen, direkt danach und nach Wochen mit Übung.|10.1016/j.neubiorev.2022.104711
duking21|Düking 2021|niedrig|Übersicht|Training nach der Herzratenvariabilität zu steuern machte nicht eindeutig leistungsfähiger als ein fester Plan.|10.1016/j.jsams.2021.04.012

zugel18|Zügel 2018|konsens|Stellungnahme von Fachleuten|Faszien übertragen Kraft, fühlen mit und passen sich an Belastung an. Vieles zur Behandlung ist noch offen.|10.1136/bjsports-2018-099308
wilke16|Wilke 2016|moderat|Übersicht, 62 Präparationsstudien|Für die Linie von der Fußsohle über Wade und Oberschenkel zum Rücken gibt es gute anatomische Belege. Für eine durchgehende Linie an der Vorderseite fehlen sie.|10.1016/j.apmr.2015.07.023
krause16|Krause 2016|moderat|Übersicht, 9 Studien|An der Rückseite des Körpers kann über verbundene Faszien ein Teil der Spannung in den Nachbarmuskel wandern.|10.1111/joa.12464
wilkearm19|Wilke und Krause 2019|mechanik|Übersicht|Auch am Arm sind Muskeln und Faszien in Ketten von der Brust und dem Rücken bis zur Hand verbunden.|10.1002/ca.23424
ajimsha22|Ajimsha 2022|niedrig|Übersicht|Kraftübertragung entlang der Faszienketten ist wahrscheinlich, die Studien dazu sind aber schwach.|10.1016/j.jbmt.2022.05.006
burk20|Burk 2020|niedrig|Übersicht|Ob Dehnen oder Rollen an einer Stelle auch weit entfernte Gelenke beweglicher macht, ist nicht gesichert. Der Effekt war klein.|10.1123/jsr.2019-0074
behm19|Behm und Wilke 2019|meinung|Fachartikel|Rollen löst keine verklebten Faszien. Wahrscheinlicher ist, dass das Nervensystem Druck und Zug besser toleriert.|10.1007/s40279-019-01149-y
chaudhry08|Chaudhry 2008|mechanik|Rechenmodell|Um Fascia lata oder Plantarfaszie auch nur 1 Prozent zu verformen, wären Kräfte nötig, die keine Hand und keine Rolle aufbringt.|10.7556/jaoa.2008.108.8.379
wilke20|Wilke 2020|moderat|Übersicht|Einmal Rollen macht sofort beweglicher, aber nicht mehr als Dehnen.|10.1007/s40279-019-01205-7
konrad22|Konrad 2022|moderat|Übersicht|Wer länger als vier Wochen rollt, wird beweglicher. An der Wade zeigte sich kein Effekt.|10.1007/s40279-022-01699-8
warneke24|Warneke 2024|moderat|Übersicht|Rollen macht vor dem Training nicht beweglicher oder stärker als anderes Aufwärmen.|10.1016/j.jshs.2024.01.006
suarez22|Suarez-Rodriguez 2022|mechanik|Übersicht|Faszien sind dicht mit Nervenfasern versorgt. Sie können deshalb selbst schmerzen.|10.3390/ijms23105674
willard12|Willard 2012|mechanik|Anatomie|Die Rückenfaszie verbindet breiten Rückenmuskel, Gesäß und tiefe Bauchmuskeln und hilft, Kraft zwischen Rumpf, Arm und Bein zu übertragen.|10.1111/j.1469-7580.2012.01511.x
langevin11|Langevin 2011|niedrig|Ultraschall, 121 Personen|Bei Menschen mit langem Rückenschmerz glitten die Schichten der Rückenfaszie etwa 20 Prozent weniger. Ob das Ursache oder Folge ist, bleibt offen.|10.1186/1471-2474-12-203
schleip26|Schleip 2026|niedrig|Übersicht|Ultraschallwerte der Rückenfaszie sind uneinheitlich. Ein klarer Nutzen für die Behandlung ist noch nicht gezeigt.|10.1007/s00586-026-10298-4
ulug25|Ulug 2025|niedrig|Vergleich, 30 Personen|Bei Rückenschmerz half es, zusätzlich zur Physiotherapie breiten Rückenmuskel und Rückenfaszie zu dehnen.|10.1002/ejp.70143
digiovanni03|DiGiovanni 2003|moderat|Vergleich, 101 Personen|Bei Fersenschmerz half es mehr, die Fußsohle mit hochgezogenen Zehen zu dehnen, als nur die Achillessehne zu dehnen.|10.2106/00004623-200307000-00013
siriphorn20|Siriphorn 2020|niedrig|Übersicht|Dehnen half bei Fersenschmerz mehr als eine Scheinbehandlung. Die Sicherheit der Daten reicht von mittel bis sehr niedrig.|10.1016/j.jbmt.2020.06.013
rathleff15|Rathleff 2015|moderat|Vergleich, 48 Personen|Langsames, schweres Wadenheben mit hochgezogenen Zehen half nach drei Monaten deutlich besser als Dehnen. Nach einem Jahr war der Unterschied weg.|10.1111/sms.12313
fairclough06|Fairclough 2006|mechanik|Anatomie|Der Tractus rollt nicht über den Knochen. Wahrscheinlich wird eher das Fettgewebe darunter gedrückt.|10.1111/j.1469-7580.2006.00531.x

delphi25|Warneke 2025|konsens|Einigung von Fachleuten|Dehnen macht beweglicher und weicher. Es schützt nicht allgemein vor Verletzungen, macht keine bessere Haltung und beschleunigt die Erholung nicht.|10.1016/j.jshs.2025.101067
ingram25|Ingram 2025|moderat|Übersicht mit Dosis-Berechnung|Mehr als etwa 4 Minuten pro Muskel und Einheit oder 10 Minuten pro Woche bringen beim Dehnen keinen Zusatznutzen.|10.1007/s40279-024-02143-9
konrad24|Konrad 2024|moderat|Übersicht|Ruhiges Dehnen und Anspannen-Entspannen machen auf Dauer beweglicher als Wippen.|10.1016/j.jshs.2023.06.002
alizadeh23|Alizadeh 2023|moderat|Übersicht|Krafttraining über den vollen Bewegungsweg macht etwa so beweglich wie Dehnen.|10.1007/s40279-022-01804-x
konradhip21|Konrad 2021|niedrig|Übersicht|Hüftbeuger 30 bis 90 Sekunden zu dehnen schadet der Leistung danach nicht, 4,5 bis 8 Minuten schon etwas.|10.3390/ijerph18041936
yanase21|Yanase 2021|mechanik|Messung der Muskelspannung|Den oberen Trapezmuskel dehnst du am besten mit Kopf nach vorn und zur Gegenseite. Für den Schulterblattheber zählt das Neigen zur Gegenseite.|10.1016/j.jelekin.2021.102569
tunwatta16|Tunwattanapong 2016|moderat|Vergleich, 96 Personen|Vier Wochen Dehnen für Nacken und Schultern senkten Nackenschmerz bei Büroangestellten.|10.1177/0269215515575747
shimada23|Shimada 2023|niedrig|Übersicht, 5 Studien, 145 Personen|Bei schmerzhaftem Kiefer halfen vor allem ruhige, geführte Kieferbewegungen gegen Schmerz und für mehr Öffnung. Die Datenlage ist dünn.|10.3389/froh.2023.1170966
umehara21|Umehara 2021|mechanik|Messung der Muskelspannung|Je höher der Arm beim Dehnen liegt, desto tiefer liegende Fasern des großen Brustmuskels werden gedehnt.|10.1016/j.jbiomech.2021.110416
umehara17|Umehara 2017|mechanik|Messung der Muskelspannung|Den kleinen Brustmuskel erreichst du, wenn der Arm auf Schulterhöhe oder deutlich darüber (150 Grad) nach hinten geht.|10.1016/j.jse.2016.12.074
mcclure07|McClure 2007|niedrig|4 Wochen, 54 Personen|Den Arm jeden Tag fünfmal 30 Sekunden vor dem Körper zur Gegenseite zu ziehen machte die Schulter deutlich beweglicher (20 gegen 6 Grad ohne Dehnen).|10.2519/jospt.2007.2337
asayama21|Asayama 2021|mechanik|Messung der Muskelspannung|Der breite Rückenmuskel dehnt sich am meisten, wenn der Arm oben ist und der Rumpf sich zur Gegenseite neigt oder dreht.|10.1016/j.jbiomech.2021.110324
iwane23|Iwane 2023|mechanik|Messung der Muskelspannung|Den langen Kopf des Bizeps erreichst du, wenn der Arm nach hinten geht und nach außen dreht.|10.1016/j.jbiomech.2023.111698
masaki19|Masaki 2019|mechanik|Messung der Muskelspannung|Die Rückenstrecker dehnen sich am meisten, wenn du dich vorbeugst und zusätzlich zur Seite neigst.|10.1007/s00421-019-04098-6
nojiri21|Nojiri 2021|mechanik|Messung der Muskelspannung|Schon eine Minute macht den Darmbeinmuskel weicher, fünf mal eine Minute wirkt stärker.|10.1080/14763141.2019.1620321
ogawa20|Ogawa 2020|mechanik|Messung der Muskelspannung|Der lange Anzieher dehnt sich bei jedem Abspreizen. Für den großen Anzieher muss die Hüfte zusätzlich gebeugt sein.|10.1016/j.jbiomech.2020.109649
itsuda24|Itsuda 2024|mechanik|Messung der Muskelspannung|Der Piriformis dehnt sich am besten bei stark gebeugter Hüfte mit dem Knie zur Gegenseite und dem Unterschenkel nach innen gezogen.|10.1123/jsr.2023-0240
umegaki15|Umegaki 2015|mechanik|Messung der Muskelspannung|Die Oberschenkelrückseite dehnt sich am meisten, wenn du bei gebeugter Hüfte das Knie streckst.|10.1016/j.math.2015.02.006
nakamura16|Nakamura 2016|mechanik|Messung der Muskelspannung|Kippst du das Becken nach vorn, dehnt das die Oberschenkelrückseite stärker als ein runder Rücken.|10.1016/j.math.2016.03.012
radford06|Radford 2006|moderat|Übersicht|Dehnen der Wade bringt im Sprunggelenk etwa 2 bis 3 Grad.|10.1136/bjsm.2006.029348
hirata16|Hirata 2016|mechanik|Ultraschall, 12 Personen|Nach 5 Minuten Dehnen mit gestrecktem Knie wurde nur der innere Kopf der Zwillingswade messbar weicher, der Schollenmuskel nicht.|10.1007/s00421-016-3349-3
fukaya24|Fukaya 2024|mechanik|Übersicht, 37 Studien|Nach dem Dehnen wurden Zwillingswade, Oberschenkelrückseite und kleiner Brustmuskel meist messbar weicher. Bei Schollenmuskel, seitlichen Schenkelmuskeln und hinterer Schulter zeigte sich nichts.|10.1016/j.jelekin.2024.102939
fu26|Fu 2026|niedrig|Übersicht, 31 Studien mit Gesunden|Die Achillessehne wird durch Belastung dicker und fester, am meisten durch Sprünge und starkes Halten gegen Widerstand. Dehnprogramme lagen meist weit hinten.|10.3389/fspor.2026.1782503`;
const STUDIES = Object.fromEntries(TABLE.trim().split('\n').filter(Boolean).map(line => {
  const [id, who, level, kind, text, doi] = line.split('|');
  return [id, { id, who, level, kind, text, doi }];
}));
const api = { STUDIES, LEVEL };
root.DF = root.DF || {};
root.DF.bodyStudies = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
