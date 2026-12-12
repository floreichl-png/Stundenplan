/* FoodFlow 9 · Kern: Katalog, Datumslogik, Planung, Nährwerte, Einkauf, Migration.
   Reines JavaScript ohne DOM-Zugriff, damit es auch in Tests (Node oder Browser) läuft. */
(function (root) {
'use strict';

/* ---------- Zutatenkatalog ---------- */
// [Name, Kategorie, Symbol, kcal, Protein, Kohlenhydrate, Fett] je 100 g
const SEEDS = [['Haferflocken','Getreide','🌾',389,17,66,7],['Milch','Milchprodukte','🥛',64,3.4,4.8,3.5],['Banane','Obst','🍌',89,1,23,.3],['Skyr','Milchprodukte','🥣',63,11,4,.2],['Beeren','Obst','🍓',45,1,8,.5],['Reis','Getreide','🍚',350,7,78,1],['Hähnchen','Protein','🍗',110,23,0,2],['Brokkoli','Gemüse','🥦',34,3,4,.4],['Olivenöl','Vorrat','🥄',884,0,0,100],['Nudeln','Getreide','🍝',350,12,70,2],['Tomaten','Gemüse','🍅',18,1,3,.2],['Mozzarella','Milchprodukte','🧀',250,18,2,19],['Eier','Protein','🥚',143,13,1,10],['Kartoffeln','Gemüse','🥔',77,2,17,.1],['Spinat','Gemüse','🥬',23,3,1,.4],['Lachs','Protein','🐟',208,20,0,13],['Tofu','Protein','◻️',145,15,2,9],['Paprika','Gemüse','🥗',31,1,6,.3],['Brot','Getreide','🍞',240,8,45,3],['Avocado','Obst','🥑',160,2,9,15],['Linsen','Protein','🥣',340,24,49,2],['Joghurt','Milchprodukte','🥣',61,4,5,3],['Apfel','Obst','🍎',52,.3,14,.2],['Erdnussmus','Vorrat','🥜',600,25,14,50],['Gurke','Gemüse','🥒',15,.7,3,.1],['Couscous','Getreide','🌾',350,12,70,2],
  // 9.5: für Shakes (Mittel aus Herstellerangaben bzw. USDA/BLS)
  ['Proteinpulver','Vorrat','🥤',385,78,5.5,6],['Honig','Vorrat','🍯',303,.4,78.7,0]];
/** Ausdrücklich gewünschte neue Zutaten starten als „Mag ich“ (9.5: Protein-Shakes). */
const SEED_LIKE = new Set(['Proteinpulver']);
/**
 * 9.5 · Nährwerte je 100 g (kcal, Protein, verwertbare Kohlenhydrate ohne Ballaststoffe, Fett) für Obst, Gemüse,
 * lose Ware und Vorrat. Mittelwert aus mehreren Nährwerttabellen: USDA FoodData Central (SR Legacy, Kohlenhydrate
 * abzüglich Ballaststoffe), Bundeslebensmittelschlüssel/Souci-Fachmann-Kraut und Herstellerangaben; Mandeln und Dinkel
 * zusätzlich online gegengeprüft. Roh bzw. wie gekauft; Hülsenfrüchte (außer Linsen) gegart/abgetropft wie in den Rezepten.
 */
const NUT = {
  Birne:[56,.4,12.3,.2],Kiwi:[56,1.1,10.4,.6],Mango:[59,.7,13,.4],Ananas:[52,.5,12,.2],Pfirsich:[40,.8,8.5,.2],Aprikose:[45,1.1,8.8,.2],Nektarine:[46,1,9.8,.2],Pflaume:[47,.7,10.1,.2],Kirsche:[63,1,13.6,.3],Orange:[47,1,9.3,.2],Mandarine:[51,.8,10.8,.3],Grapefruit:[40,.7,8.3,.1],Zitrone:[32,.9,4.9,.5],Limette:[30,.7,6,.2],Himbeeren:[43,1.3,5.1,.5],Erdbeeren:[32,.8,5.6,.4],Heidelbeeren:[50,.7,9.8,.5],Brombeeren:[44,1.3,5.3,.8],Johannisbeeren:[45,1.2,7.2,.2],Trauben:[70,.7,16.2,.3],Melone:[45,.7,10.4,.1],Wassermelone:[34,.6,7.8,.2],Granatapfel:[80,1.2,15.7,.9],Feige:[69,1,14.6,.4],Dattel:[282,2.1,66.8,.4],Rosinen:[299,2.8,70.9,.6],
  Karotte:[33,.9,5.8,.2],Zucchini:[18,1.4,2.1,.4],Aubergine:[21,1.1,2.7,.2],Blumenkohl:[24,2.2,2.7,.3],Kohlrabi:[26,1.8,3.2,.2],Rosenkohl:[40,4,4.3,.3],Grünkohl:[43,4.3,3.9,.9],Weißkohl:[25,1.4,3.8,.2],Rotkohl:[27,1.5,4.4,.2],Wirsing:[27,2.5,2.7,.3],Lauch:[43,1.9,7.9,.3],Zwiebel:[34,1.2,6.3,.2],Schalotte:[59,2,11,.1],Knoblauch:[145,6.2,29.7,.3],Fenchel:[25,1.8,3.5,.3],Sellerie:[30,1.6,4.9,.3],Kürbis:[26,1.1,5.3,.1],Süßkartoffel:[98,1.6,20.6,.4],Spargel:[19,2,1.9,.1],Erbsen:[81,6,10.9,.4],Mais:[87,3.3,16.4,1.3],Champignons:[18,2.9,1.4,.3],Radieschen:[15,.9,2,.1],Rucola:[25,2.6,2.1,.7],Feldsalat:[17,1.9,1.5,.4],Kopfsalat:[13,1.4,1.1,.2],Mangold:[17,2,1.4,.3],Pastinake:[67,1.3,12.6,.4],'Rote Bete':[42,1.6,7.6,.2],Bohnen:[32,2.1,4.7,.2],
  Putenbrust:[111,23.9,0,1.3],Rinderfilet:[132,21.3,0,5],Schweinefilet:[113,21.3,0,2.8],Kabeljau:[80,17.8,0,.7],Forelle:[111,20,0,3.1],Seelachs:[87,18.9,0,1],Garnelen:[86,19.4,0,1],Tempeh:[195,20,7.6,11],Seitan:[141,25,5,2],Kichererbsen:[140,7.5,19,2.5],Kidneybohnen:[112,7.6,15,.5],'Weiße Bohnen':[118,8.3,16.5,.5],'Schwarze Bohnen':[123,8.3,15.5,.5],Edamame:[121,11.9,4,5.2],Magerquark:[67,12,4,.3],Hüttenkäse:[100,11.9,3,4.3],Feta:[250,15.2,2.4,20],Parmesan:[390,34,1.6,27],Gouda:[358,24.9,1.1,28.1],Eiernudeln:[372,13.8,69,3.7],
  Bulgur:[347,11.5,66.7,1.4],Quinoa:[363,14,57.8,5.9],Hirse:[367,10.8,66.7,4],Polenta:[357,8,74.7,1.5],Buchweizen:[340,11.2,66.4,2.6],Gerste:[347,9.8,66.6,1.3],Dinkel:[342,13.5,61.5,2.3],Grünkern:[341,10.9,65.4,2.7],Vollkornreis:[358,7.7,72.6,2.7],Basmatireis:[358,7.6,77.9,.8],Jasminreis:[360,7,78.8,.7],Vollkornnudeln:[347,14,65,2],Reisnudeln:[362,6.2,79.3,.6],Glasnudeln:[350,.2,85.3,.1],Gnocchi:[145,3.5,31,.4],Tortilla:[305,8.4,48.5,7.5],Pita:[264,8.8,52.2,1.2],Roggenbrot:[230,7.6,41,2.2],Knäckebrot:[354,8.7,66,1.4],Maisflocken:[359,7.4,80.7,.5],
  Mandeln:[599,24.8,6.4,51.3],Walnüsse:[659,14.8,8.8,63.9],Haselnüsse:[636,13.5,8.8,61.2],Cashews:[561,17.7,28.7,43],Pistazien:[571,18.9,14.1,48.5],Pekannüsse:[697,9.3,4.4,72],Sonnenblumenkerne:[582,21.6,11.9,50.3],Kürbiskerne:[575,27.3,9.5,47.3],Leinsamen:[512,19,1.6,40],Chiasamen:[488,18.8,4.7,30.9],Sesam:[566,17.7,11,50],Mandelmus:[624,23,7.3,55.3],Tahin:[618,20.5,8.5,55.9],Rapsöl:[892,0,0,100],Butter:[729,.8,.4,82.2],Kokosmilch:[189,1.8,2.7,19.7],
  Zimt:[247,4,27.6,1.2],Kreuzkümmel:[375,17.8,33.7,22.3],Paprikapulver:[282,14.1,19.1,12.9],Pfeffer:[251,10.4,38.7,3.3],Oregano:[265,9,26.4,4.3],Reiswaffeln:[387,8.1,78.2,2.9],Popcorn:[387,12.9,63.3,4.5],Studentenfutter:[466,13.4,38.5,29.2]
};
function nutOf(name) { return NUT[name] ? NUT[name].slice() : [0, 0, 0, 0]; }
/**
 * 9.6 · Hinterlegte Umrechnungen für Stück/TL/EL (Gramm je Einheit) bzw. ml→g (Dichte). Übliche Richtwerte
 * (Durchschnittsgröße, essbarer Anteil); in der Zutat änderbar. Ohne Eintrag wird nie umgerechnet.
 */
const UNIT_DEFAULTS = {
  Eier: { Stück: 55 }, Banane: { Stück: 115 }, Apfel: { Stück: 150 }, Birne: { Stück: 150 }, Orange: { Stück: 150 }, Kiwi: { Stück: 75 }, Avocado: { Stück: 140 },
  Tomaten: { Stück: 100 }, Zwiebel: { Stück: 80 }, Knoblauch: { Stück: 4 }, Karotte: { Stück: 80 }, Paprika: { Stück: 150 }, Kartoffeln: { Stück: 100 }, Gurke: { Stück: 400 },
  Zitrone: { Stück: 80 }, Limette: { Stück: 50 }, Tortilla: { Stück: 60 }, Pita: { Stück: 80 }, Dattel: { Stück: 8 }, Reiswaffeln: { Stück: 8 }, Knäckebrot: { Stück: 10 },
  Olivenöl: { EL: 10, TL: 4, ml: 0.91 }, Rapsöl: { EL: 10, TL: 4, ml: 0.91 }, Butter: { EL: 12, TL: 5 }, Erdnussmus: { EL: 15, TL: 5 }, Mandelmus: { EL: 15, TL: 5 }, Tahin: { EL: 15, TL: 5 },
  Honig: { EL: 20, TL: 7 }, Haferflocken: { EL: 8 }, Chiasamen: { EL: 12, TL: 4 }, Leinsamen: { EL: 10, TL: 3 }, Sesam: { EL: 9, TL: 3 }, Proteinpulver: { EL: 10 },
  Milch: { ml: 1.03 }, Joghurt: { EL: 15, ml: 1.03 }, Skyr: { EL: 15 }, Magerquark: { EL: 15 }, Kokosmilch: { ml: 1 }
};
const UNIT_KEYS = ['Stück', 'TL', 'EL', 'ml', 'g'];
function isBase(id) { return /^(i\d+|extra-|catalog-)/.test(String(id)); }
const EXTRA_GROUPS = {
  Obst: 'Birne Kiwi Mango Ananas Pfirsich Aprikose Nektarine Pflaume Kirsche Orange Mandarine Grapefruit Zitrone Limette Himbeeren Erdbeeren Heidelbeeren Brombeeren Johannisbeeren Trauben Melone Wassermelone Granatapfel Feige Dattel Rosinen',
  Gemüse: 'Karotte Zucchini Aubergine Blumenkohl Kohlrabi Rosenkohl Grünkohl Weißkohl Rotkohl Wirsing Lauch Zwiebel Schalotte Knoblauch Fenchel Sellerie Kürbis Süßkartoffel Spargel Erbsen Mais Champignons Radieschen Rucola Feldsalat Kopfsalat Mangold Pastinake Rote-Bete Bohnen',
  Protein: 'Putenbrust Rinderfilet Schweinefilet Kabeljau Forelle Seelachs Garnelen Tempeh Seitan Kichererbsen Kidneybohnen Weiße-Bohnen Schwarze-Bohnen Edamame Magerquark Hüttenkäse Feta Parmesan Gouda Eiernudeln',
  Getreide: 'Bulgur Quinoa Hirse Polenta Buchweizen Gerste Dinkel Grünkern Vollkornreis Basmatireis Jasminreis Vollkornnudeln Reisnudeln Glasnudeln Gnocchi Tortilla Pita Roggenbrot Knäckebrot Maisflocken',
  Fettquellen: 'Mandeln Walnüsse Haselnüsse Cashews Pistazien Pekannüsse Sonnenblumenkerne Kürbiskerne Leinsamen Chiasamen Sesam Mandelmus Tahin Rapsöl Butter Kokosmilch'
};
const EXTRA_EMOJI = { Obst: '🍐', Gemüse: '🥬', Protein: '🍽️', Getreide: '🌾', Fettquellen: '🌰' };
const CATALOG_EXTRA = [['Gewürze', ['Zimt','Kreuzkümmel','Paprikapulver','Pfeffer','Oregano'], '🌿'], ['Snacks', ['Reiswaffeln','Popcorn','Studentenfutter'], '🍿']];
const CATEGORIES = ['Gemüse','Obst','Protein','Getreide','Milchprodukte','Fettquellen','Vorrat','Gewürze','Snacks','Sonstiges'];
const STATUS = { like: 'Mag ich', neutral: 'Neutral / noch nicht probiert', dislike: 'Mag ich nicht', unknown: 'Unbekannt' };

function baseIngredients() {
  const list = SEEDS.map((a, n) => ({ id: 'i' + n, name: a[0], category: a[1], emoji: a[2], nutrition: a.slice(3), status: SEED_LIKE.has(a[0]) ? 'like' : 'unknown' }));
  const withUnits = () => { for (const i of list) if (UNIT_DEFAULTS[i.name]) i.units = { ...UNIT_DEFAULTS[i.name] }; return list; };
  for (const [category, names] of Object.entries(EXTRA_GROUPS)) for (const word of names.split(' ')) {
    const name = word.replace(/-/g, ' ');
    list.push({ id: 'extra-' + word, name, category, emoji: EXTRA_EMOJI[category], nutrition: nutOf(name), status: 'unknown' });
  }
  for (const [category, names, emoji] of CATALOG_EXTRA) for (const name of names)
    list.push({ id: 'catalog-' + name, name, category, emoji, nutrition: nutOf(name), status: 'unknown' });
  return withUnits();
}

/* Ernährungsformen: Zuordnung über feste Zutaten-IDs (eigene Zutaten haben keine geprüfte Zuordnung). */
const MEAT_FISH = new Set(['i6','i15','extra-Putenbrust','extra-Rinderfilet','extra-Schweinefilet','extra-Kabeljau','extra-Forelle','extra-Seelachs','extra-Garnelen']);
const ANIMAL = new Set([...MEAT_FISH, 'i1','i3','i11','i12','i21','extra-Magerquark','extra-Hüttenkäse','extra-Feta','extra-Parmesan','extra-Gouda','extra-Eiernudeln','extra-Butter']);

/* ---------- Kuratierte Rezepte (18 warme Gerichte, 3 Snacks) ---------- */
// [Name, Tags, Zutaten "A/B:Gramm", Zubereitung, Minuten, Symbol] – bei "A/B" wird die freigegebene Variante bevorzugt.
const DISHES = [
['Garnelenreis','Reis Garnelen Reiskocher','Reis:80,Garnelen:150,Paprika/Brokkoli:150','Reis nach Sortenanleitung im Reiskocher garen. Gemüse klein schneiden und mit etwas Wasser weich dünsten. Geschälte aufgetaute Garnelen hinzufügen und vollständig durchgaren. Mit Reis servieren.',25,'🍤'],
['Reis mit Ei','Reis Eier Herd','Reis:80,Eier:110,Erbsen/Karotte:100,Olivenöl/Rapsöl:8','Reis garen. Gemüse klein schneiden und in Öl weich dünsten. Verquirlte Eier in der Pfanne stocken lassen und Reis unterheben.',25,'🍳'],
['Reiskocher mit Dämpfgemüse','Reis Reiskocher One-Pot','Reis:80,Brokkoli/Blumenkohl:180,Tofu:160','Reis mit sortengerechter Wassermenge im Reiskocher starten. Kleine Gemüseröschen und Tofuwürfel im passenden Dämpfeinsatz mitgaren. Ohne Einsatz separat im Topf dünsten. Gemüse auf Garheit prüfen.',30,'🍚'],
['Geflügel vom Blech','Fleisch Ofen','Hähnchen/Putenbrust:160,Kartoffeln/Süßkartoffel:240,Karotte/Paprika:150,Olivenöl:10','Kartoffeln und Gemüse würfeln, mit Öl mischen und bei 200 °C zehn Minuten vorbacken. Fleisch in kleinen Stücken zufügen und etwa 20 Minuten weiterbacken, bis es vollständig durchgegart ist.',40,'🍗'],
['Garnelenpasta','Nudeln Garnelen Herd','Nudeln/Vollkornnudeln:90,Garnelen:150,Tomaten:200','Nudeln garen. Gewürfelte Tomaten mit Nudelwasser weich dünsten. Geschälte aufgetaute Garnelen darin vollständig durchgaren und Nudeln unterheben.',20,'🍝'],
['Kartoffeltortilla','Eier Kartoffeln Herd','Kartoffeln:240,Eier:150,Olivenöl:8','Kartoffeln in dünne Scheiben schneiden und weich kochen. In einer geölten Pfanne verteilen. Eier verquirlen, darübergeben und zugedeckt vollständig stocken lassen.',35,'🥔'],
['Linsenpasta','Nudeln One-Pot','Nudeln:80,Linsen:55,Tomaten:200','Linsen nach Packungszeit vorgaren. Nudeln und gewürfelte Tomaten passend zur Restgarzeit hinzufügen. Regelmäßig rühren und Wasser ergänzen, bis beides gar ist.',35,'🍝'],
['Fisch im Ofenpäckchen','Fisch Ofen','Lachs/Kabeljau/Forelle:160,Kartoffeln:220,Zucchini/Spinat:150','Kartoffeln kochen. Filet und klein geschnittenes Gemüse mit einem Löffel Wasser in Backpapier einschlagen. Bei 190 °C je nach Dicke 18–25 Minuten vollständig durchgaren.',35,'🐟'],
['Tomatenpfanne mit Ei','Eier Herd','Tomaten:240,Eier:150,Brot/Pita:90','Tomaten würfeln und zehn Minuten dünsten. Mulden formen, Eier hineingeben und zugedeckt vollständig stocken lassen. Mit Brot servieren.',20,'🍅'],
['Couscous mit Kichererbsen','Hülsenfrüchte Topf','Couscous:80,Kichererbsen:140,Gurke/Paprika:150','Couscous nach Packung quellen lassen. Gegarte abgetropfte Kichererbsen und gewürfeltes Gemüse untermischen.',15,'🥙'],
['Gefüllte Kartoffel','Kartoffeln Mikrowelle','Kartoffeln:300,Skyr/Magerquark:150,Gurke/Radieschen:80','Kartoffeln einstechen, mit wenig Wasser abgedeckt in mikrowellengeeignetem Geschirr garen. Nach sieben Minuten prüfen und in kurzen Intervallen weich garen. Aufschneiden und mit Milchprodukt und fein gewürfeltem Gemüse füllen.',18,'🥔'],
['Spinatpasta mit Käse','Nudeln Herd','Nudeln:90,Spinat:160,Mozzarella/Feta:80','Nudeln garen. Spinat mit etwas Nudelwasser dünsten, Nudeln untermischen und Käse darüber verteilen. Zugedeckt schmelzen lassen.',20,'🧀'],
['Reis mit Bohnen und Mais','Reis One-Pot','Reis:80,Kidneybohnen:140,Mais:90,Tomaten:130','Reis nach Packung im Topf garen. In den letzten fünf Minuten gegarte Bohnen, Mais und gewürfelte Tomaten zufügen und heiß werden lassen.',30,'🌽'],
['Pilzpfanne mit Geflügel','Fleisch Reis Herd','Putenbrust/Hähnchen:160,Champignons:150,Reis:80,Olivenöl:8','Reis kochen. Fleischstreifen in Öl anbraten, Pilzscheiben zufügen und mit etwas Wasser ablöschen. Fleisch vollständig durchgaren.',25,'🍄'],
['Gnocchi vom Blech','Ofen Kartoffeln','Gnocchi:180,Zucchini/Paprika:160,Mozzarella/Feta:70,Olivenöl:8','Frische Gnocchi mit gewürfeltem Gemüse und Öl mischen. Auf einem Blech bei 200 °C 20 Minuten rösten. Käse darauf verteilen und fünf Minuten weiterbacken.',30,'🥘'],
['Bulgur mit Linsengemüse','Hülsenfrüchte Topf','Bulgur/Quinoa:70,Linsen:65,Karotte/Kürbis:150','Linsen nach Packung garen. Gemüse würfeln und in den letzten zwölf Minuten mitkochen. Beilage separat garen, alles vermengen.',35,'🥣'],
['Gemüseomelett','Eier Herd','Eier:130,Spinat/Champignons:100,Brot/Roggenbrot:90,Olivenöl:6','Gemüse in Öl garen. Verquirlte Eier dazugeben und bei kleiner Hitze vollständig stocken lassen. Mit Brot servieren.',15,'🍳'],
['Nudeln mit Erdnusssauce','Nudeln Tofu Herd','Reisnudeln/Nudeln:85,Tofu:150,Erdnussmus:18,Paprika/Karotte:140','Nudeln garen. Tofu würfeln und mit geschnittenem Gemüse in wenig Wasser dünsten. Erdnussmus mit warmem Nudelwasser verrühren und alles mischen.',20,'🥜'],
['Gefüllte Datteln','Snack Pre-Workout','Dattel:40,Mandeln/Walnüsse/Erdnussmus:12','Datteln entsteinen und mit Nüssen oder Nussmus füllen.',5,'🌴'],
['Bananenbrot-Häppchen','Snack Ofen Pre-Workout','Banane:100,Haferflocken:40,Eier:50','Für zwei Portionen Mengen verdoppeln. Reife Banane zerdrücken. Haferflocken fein mahlen und mit Ei und Banane mischen. Kleine Muffinformen füllen, bei 175 °C etwa 20–25 Minuten durchbacken.',35,'🍌'],
['Warmer Apfel mit Joghurt','Snack Mikrowelle','Apfel:150,Joghurt/Skyr:100','Apfel entkernen, würfeln und mit wenig Wasser abgedeckt in der Mikrowelle weich garen. Nach zwei Minuten prüfen. Mit Joghurt oder Skyr servieren.',8,'🍎'],
// 9.5 · Masse- und Protein-Shakes (angelehnt an gängige Masse-Shake-Rezepte, u. a. droptime.de, muscularstrength.com, bodybuilding.com) und Nüsse
['Masse-Shake Klassik','Snack Shake Masse Post-Workout','Milch:300,Haferflocken:60,Banane:120,Proteinpulver:30,Erdnussmus/Mandelmus:30','Haferflocken im Mixer fein mahlen. Milch, Banane, Proteinpulver und Nussmus zugeben und 30–60 Sekunden glatt mixen. Für mehr Kalorien Vollmilch verwenden.',5,'🥤'],
['Masse-Shake 1000','Snack Shake Masse','Milch:500,Haferflocken:100,Banane:120,Proteinpulver:40,Erdnussmus/Mandelmus:30','Haferflocken fein mahlen, dann mit allen übrigen Zutaten glatt mixen. Sehr sättigend – bei Bedarf über den Tag verteilt trinken.',5,'🥤'],
['Post-Workout-Shake','Snack Shake Post-Workout','Milch:250,Haferflocken:30,Banane:120,Proteinpulver:30','Alle Zutaten 30 Sekunden mixen. Innerhalb von etwa zwei Stunden nach dem Training trinken.',5,'🥤'],
['Quark-Beeren-Shake','Snack Shake Post-Workout','Magerquark/Skyr:250,Milch:200,Beeren:150,Haferflocken:40','Gefrorene oder frische Beeren mit Quark, Milch und Haferflocken glatt mixen. Bei Bedarf Milch nachgießen.',5,'🍓'],
['Bananen-Hafer-Shake','Snack Shake Pre-Workout','Milch:250,Banane:120,Haferflocken:40','Alles glatt mixen. Leicht verdaulich, etwa 60–90 Minuten vor dem Training trinken.',5,'🍌'],
['Handvoll Nüsse','Snack Nüsse','Mandeln/Walnüsse/Cashews/Haselnüsse:30','Eine Handvoll ungesalzene Nüsse (ca. 30 g) abwiegen.',1,'🌰'],
['Studentenfutter','Snack Nüsse','Studentenfutter:40','Eine kleine Portion (ca. 40 g) abwiegen.',1,'🥜']
];
const WARM_COUNT = 18;

// 9.5: Pre-/Post-Workout (v/n) nur an Trainingstagen, werden nicht automatisch gefüllt, sondern vorgeschlagen.
const MEALS = { b: 'Frühstück', m: 'Mittagessen', v: 'Pre-Workout', n: 'Post-Workout', a: 'Abendessen', s: 'Snack' };
const MEAL_KEYS = ['b', 'm', 'v', 'n', 'a', 's'];
const WORKOUT_KEYS = ['v', 'n'];
const GROUPS = { b: 'Frühstück', m: 'Warme Mahlzeit', s: 'Snack' };
const UNITS = ['g', 'ml', 'TL', 'EL', 'Stück', 'n. B.']; // n. B. = nach Belieben (Gewürze)

function tagsOf(r) { return Array.isArray(r.labels) ? r.labels : String(r.tags || '').split(/\s+/).filter(Boolean); }
function tagsFrom(value) { return [...new Set(String(value || '').split(',').map(t => t.trim().slice(0, 40)).filter(Boolean))].slice(0, 24); }
function groupOf(type) { return type === 'a' ? 'm' : type === 'v' || type === 'n' ? 's' : type; }

function normItem(x) {
  const unit = UNITS.includes(x && x.unit) ? x.unit : 'g';
  const amount = Number(x && (x.amount != null ? x.amount : x.g));
  return { id: String(x && x.id), amount, unit, g: unit === 'g' ? amount : null };
}

/** Rezeptbibliothek = kuratierte Gerichte (mit Bearbeitungen) + eigene Rezepte, ohne gelöschte. */
function buildCatalog(s) {
  const byName = new Map();
  for (const i of s.ingredients) if (!String(i.id).startsWith('custom-') && !i.product && !byName.has(i.name)) byName.set(i.name, i);
  const removed = new Set(s.removed || []);
  const list = [];
  DISHES.forEach(([name, tags, spec, steps, minutes, emoji], n) => {
    const id = 'menu-' + n;
    if (removed.has(id)) return;
    if (s.edits && s.edits[id]) { list.push({ ...s.edits[id], id, builtIn: true }); return; }
    const items = [];
    for (const slot of spec.split(',')) {
      const [choices, g] = slot.split(':');
      const options = choices.split('/').map(k => byName.get(k)).filter(Boolean);
      const pick = options.find(i => i.status === 'like') || options[0];
      if (pick) items.push({ id: pick.id, amount: Number(g), unit: 'g', g: Number(g) });
    }
    list.push({ id, name, tags, labels: tags.split(' '), steps, minutes, items, type: n < WARM_COUNT ? 'm' : 's', emoji, builtIn: true });
  });
  for (const r of s.own || []) if (!removed.has(r.id)) list.push(r);
  return list;
}

/* ---------- Datum (immer lokale Zeit, 12 Uhr gegen Sommerzeit-Sprünge) ---------- */
function pad(n) { return String(n).padStart(2, '0'); }
function fmt(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); }
function addDays(s, n) { const d = parse(s); d.setDate(d.getDate() + n); return fmt(d); }
function weekday(s) { return (parse(s).getDay() + 6) % 7; } // 0 = Montag … 6 = Sonntag
function mondayOf(s) { return addDays(s, -weekday(s)); }
/** Startwoche: Montag–Freitag aktuelle Woche, Samstag/Sonntag kommende Woche. */
function startMonday(today) { return addDays(mondayOf(today), weekday(today) >= 5 ? 7 : 0); }
function weekDates(monday) { return Array.from({ length: 7 }, (_, n) => addDays(monday, n)); }
function isoWeek(s) { const d = parse(s); d.setDate(d.getDate() + 3 - weekday(s)); const jan4 = new Date(d.getFullYear(), 0, 4, 12); return 1 + Math.round(((d - jan4) / 864e5 - 3 + ((jan4.getDay() + 6) % 7)) / 7); }

/* ---------- Plan ---------- */
function initial() {
  return { version: 2, schema: 3, ingredients: baseIngredients(), days: {}, favorites: [], history: [], checked: {}, settings: { phase: 'winter', kcal: 2900, p: 150, c: 395, f: 80, diet: 'all', maxTime: 45 }, onboarded: false, own: [], edits: {}, removed: [], fixed: null, eaten: {}, weights: {}, discover: { items: [], packs: [] } };
}
function patternTraining(s, date) { const p = s.trainingPattern; return Array.isArray(p) && typeof p[weekday(date)] === 'boolean' ? p[weekday(date)] : true; }
function isTraining(s, date) { const d = s.days[date]; return d && typeof d.training === 'boolean' ? d.training : patternTraining(s, date); }
function emptyMeals() { const m = {}; for (const k of MEAL_KEYS) m[k] = { active: true, id: null, portions: 1 }; return m; }
/** Slot gilt an diesem Tag: eingeschaltet und – bei Pre-/Post-Workout – Trainingstag. */
function slotOn(s, date, k) { const d = peekDay(s, date), m = d.meals[k]; return !!(m && m.active) && (!WORKOUT_KEYS.includes(k) || isTraining(s, date)); }
/** Liest einen Tag, ohne ihn anzulegen. */
function peekDay(s, date) { return s.days[date] || { training: patternTraining(s, date), meals: emptyMeals(), virtual: true }; }
/** Legt einen Tag bei Bedarf an (nur für Bearbeitung und Planung ab heute). */
function ensureDay(s, date) {
  if (!s.days[date]) s.days[date] = { training: patternTraining(s, date), meals: emptyMeals() };
  const d = s.days[date];
  for (const k of MEAL_KEYS) if (!d.meals[k]) d.meals[k] = { active: true, id: null, portions: 1 };
  return d;
}

function ingMap(s) { return new Map(s.ingredients.map(i => [i.id, i])); }
function dietOK(s, r, map) {
  const diet = s.settings.diet;
  if (diet === 'all') return true;
  return r.items.every(x => {
    const i = map.get(x.id), id = i && i.parent ? i.parent : x.id; // Produkte gelten wie ihre zugeordnete Zutat
    if (!i || String(id).startsWith('custom-') || (i.product && !i.parent)) return false; // keine geprüfte Zuordnung
    if (diet === 'vegetarian') return !MEAT_FISH.has(id);
    return !ANIMAL.has(id) && i.category !== 'Milchprodukte';
  });
}
/** Freigegeben: alle Zutaten „Mag ich“ (bei Probiermahlzeit auch „Neutral“), Ernährungsform und Kochzeit passen. */
function safe(s, r, trial = false, map = ingMap(s)) {
  if (!r || r.draft || !r.items || !r.items.length) return false; // Entwürfe sind nie planbar
  const ok = r.items.every(x => { const st = map.get(x.id) && map.get(x.id).status; return st === 'like' || (trial && st === 'neutral'); });
  return ok && dietOK(s, r, map) && Number(r.minutes) <= s.settings.maxTime;
}
function fits(r, k) { return groupOf(r.type) === groupOf(k); }
/** Probiergericht: Samstagmittag mit aktivierter Probe oder ein bewusst als Probiergericht eingeplanter Platz. */
function isTrialSlot(s, date, k) {
  const d = s.days[date];
  return !!(d && ((k === 'm' && weekday(date) === 5 && d.trial) || (d.meals && d.meals[k] && d.meals[k].trial)));
}
function allowed(s, date, k, r, map = ingMap(s)) {
  if (!r || !fits(r, k)) return false;
  return safe(s, r, false, map) || (isTrialSlot(s, date, k) && safe(s, r, true, map));
}

/** Tatsächlich geplantes Rezept eines Slots; Vorkochen verknüpft Abendessen mit Mittagessen. */
function resolve(s, byId, date, k) {
  const d = peekDay(s, date), m = d.meals[k] || { active: false, id: null, portions: 1 };
  if (k === 'a' && d.prep && d.meals.m && d.meals.m.active) return { meal: m, recipe: byId.get(d.meals.m.id) || null, prep: true, missing: false };
  const recipe = m.id ? byId.get(m.id) || null : null;
  return { meal: m, recipe, prep: false, missing: !!m.id && !recipe };
}

function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/**
 * Füllt nur leere, aktive Slots ab „today“. Bestehende Auswahl bleibt unverändert,
 * außer das Rezept existiert nicht mehr oder ist nicht mehr freigegeben.
 * Vergangene Tage werden nie verändert. Gibt true zurück, wenn etwas geändert wurde.
 */
function fillDates(s, catalog, dates, today) {
  const map = ingMap(s), byId = new Map(catalog.map(r => [r.id, r]));
  const counts = {};
  for (const date of dates) { const d = s.days[date]; if (d) for (const m of Object.values(d.meals)) if (m.active && m.id) counts[m.id] = (counts[m.id] || 0) + 1; }
  let changed = false;
  for (const date of dates) {
    if (date < today) continue;
    const existed = !!s.days[date];
    const d = ensureDay(s, date);
    if (!existed) changed = true;
    for (const k of MEAL_KEYS) {
      const m = d.meals[k];
      if (m.id && !allowed(s, date, k, byId.get(m.id), map)) { counts[m.id] = Math.max(0, (counts[m.id] || 1) - 1); m.id = null; changed = true; }
      if (d.excluded || !m.active || m.id) continue;
      if (k === 'a' && d.prep) continue;
      if (WORKOUT_KEYS.includes(k)) continue; // Pre-/Post-Workout nur auf Vorschlag
      if (k === 'b') {
        if (weekday(date) >= 5) continue; // Wochenende: selbst entscheiden
        const fixed = s.fixed && byId.get(s.fixed);
        if (fixed && allowed(s, date, k, fixed, map)) { m.id = fixed.id; counts[m.id] = (counts[m.id] || 0) + 1; changed = true; continue; }
      }
      let pool = catalog.filter(r => allowed(s, date, k, r, map));
      if (isTrialSlot(s, date, k)) { const trial = pool.filter(r => !safe(s, r, false, map)); if (trial.length) pool = trial; }
      const other = k === 'm' ? d.meals.a.id : k === 'a' ? d.meals.m.id : null;
      if (other && pool.length > 1) pool = pool.filter(r => r.id !== other);
      if (!pool.length) continue;
      pool.sort((x, y) => (counts[x.id] || 0) - (counts[y.id] || 0)
        || Number(s.favorites.includes(y.id)) - Number(s.favorites.includes(x.id))
        || hash(date + k + x.id) - hash(date + k + y.id));
      m.id = pool[0].id; counts[m.id] = (counts[m.id] || 0) + 1; changed = true;
    }
  }
  return changed;
}

/** Entfernt nicht mehr erlaubte Rezepte aus heutigen und künftigen Tagen. */
function clean(s, catalog, today) {
  const map = ingMap(s), byId = new Map(catalog.map(r => [r.id, r]));
  for (const [date, d] of Object.entries(s.days)) {
    if (date < today) continue;
    for (const k of MEAL_KEYS) { const m = d.meals[k]; if (m && m.id && !allowed(s, date, k, byId.get(m.id), map)) m.id = null; }
  }
}

/** Nächstes erlaubtes Rezept für einen Slot (Tauschen). */
function nextRecipe(s, catalog, date, k) {
  const map = ingMap(s), d = peekDay(s, date), current = d.meals[k] && d.meals[k].id;
  const pool = catalog.filter(r => allowed(s, date, k, r, map));
  if (!pool.length || (pool.length === 1 && pool[0].id === current)) return null;
  const ix = pool.findIndex(r => r.id === current);
  return pool[(ix + 1) % pool.length].id;
}

/* ---------- Nährwerte ---------- */
/** Bezugsgröße der Nährwerte einer Zutat: gescannte Produkte je 100 g oder 100 ml, alle anderen je 100 g. */
function scanOf(i) { return i ? i.product || i.scan || null : null; } // eigenständiges Produkt oder übernommene Scan-Makros
function refOf(i) { const p = scanOf(i); return p && p.ref ? p.ref : i && i.ref ? i.ref : { qty: 100, unit: 'g' }; }
/** Werte bewusst erfasst (Scan, Etikett, Eingabe): dann ist 0 ein echter Wert und nur null „unbekannt“. */
function explicitValues(i) { return !!(i && (scanOf(i) || i.nutSet)); }
/** Nährwerte einer Zutat bekannt? Alte Zutaten nutzen [0,0,0,0] als „unbekannt“; bei erfassten Werten heißt nur null „unbekannt“. */
function hasNutrition(i) { const p = scanOf(i); return !!(i && Array.isArray(i.nutrition) && (explicitValues(i) ? (!p || p.refKnown !== false) && i.nutrition.some(v => v != null) : !i.nutrition.every(v => !v))); }
const NUT_LABELS = ['Energie', 'Protein', 'Kohlenhydrate', 'Fett'];
/** 9.6 · Welche Angaben fehlen? Ein erfasster Wert 0 zählt als vorhanden. */
function missingFields(i) {
  if (!i) return NUT_LABELS.slice();
  const n = Array.isArray(i.nutrition) ? i.nutrition : [null, null, null, null], p = scanOf(i);
  const out = explicitValues(i) ? NUT_LABELS.filter((_, j) => n[j] == null) : n.every(v => !v) ? NUT_LABELS.slice() : [];
  if (p && p.refKnown === false) out.push('Bezugsmenge');
  return out;
}
/**
 * 9.7 · Geschätzte Dichte (g je ml) nach Zutatenart – nur, wenn keine eigene Angabe („1 ml wiegt …“) hinterlegt ist.
 * Richtwerte aus üblichen Küchentabellen; das Ergebnis wird als „geschätzt“ gekennzeichnet. Kein pauschales 1 ml = 1 g.
 */
const DENSITY_EST = [
  [/soja|fischsauce|austernsauce|teriyaki|worcester|hoisin/, 1.2, 'Würzsauce'],
  [/öl\b|öl$|oil/, 0.92, 'Öl'],
  [/honig|sirup|agave/, 1.4, 'Honig/Sirup'],
  [/essig/, 1.01, 'Essig'],
  [/mehl|stärke/, 0.55, 'Mehl/Stärke'],
  [/pulver|gewürz|kräuter|zimt|kümmel|oregano|basilikum|majoran|pfeffer|chili|paprikapulver|curry(?!paste)/, 0.5, 'Gewürz/Pulver'],
  [/zucker/, 0.85, 'Zucker'],
  [/salz/, 1.2, 'Salz'],
  [/ketchup|senf|mayo|paste|tomatenmark|mus$|creme/, 1.1, 'Paste/Sauce'],
  [/milch|drink|joghurt|sahne|kefir|skyr|quark/, 1.03, 'Milchprodukt'],
  [/wein|sake|mirin|brühe|fond|wasser|saft/, 1.0, 'wässrige Flüssigkeit'],
  [/haferflocken|flocken/, 0.4, 'Flocken'],
  [/reis|couscous|bulgur|quinoa|linsen|hirse/, 0.85, 'Körner']
];
const SPOON_ML = { EL: 15, TL: 5 };
/** Dichte einer Zutat: eigene Angabe (verlässlich) oder Schätzung nach Namen/Kategorie. null = unbekannt. */
function densityOf(i) {
  if (!i) return null;
  if (i.units && i.units.ml > 0) return { v: i.units.ml, est: false, kind: 'eigene Angabe' };
  const n = String(i.name || '').toLocaleLowerCase('de');
  for (const [re, v, kind] of DENSITY_EST) if (re.test(n)) return { v, est: true, kind };
  if (i.category === 'Gewürze') return { v: 0.5, est: true, kind: 'Gewürz/Pulver' };
  return null;
}
/**
 * Menge einer Rezeptzeile in der Bezugseinheit der Zutat (g oder ml) → { qty, est, how } oder null.
 * Reihenfolge: gleiche Einheit · hinterlegte Umrechnung je Stück/EL/TL · EL = 15 ml, TL = 5 ml · ml ↔ g über Dichte.
 */
function amountInfo(i, x) {
  if (!i) return null;
  const ref = refOf(i).unit, u = i.units || {};
  if (x.unit === ref) return { qty: x.amount, est: false };
  if ((x.unit === 'Stück' || x.unit === 'TL' || x.unit === 'EL') && u[x.unit] > 0) return { qty: x.amount * u[x.unit], est: false, how: `1 ${x.unit} = ${u[x.unit]} ${ref}` };
  let ml = null;
  if (x.unit === 'EL' || x.unit === 'TL') ml = x.amount * SPOON_ML[x.unit];
  else if (x.unit === 'ml') ml = x.amount;
  if (ml != null) {
    if (ref === 'ml') return { qty: ml, est: false, how: x.unit === 'ml' ? '' : `1 ${x.unit} = ${SPOON_ML[x.unit]} ml` };
    const d = densityOf(i); if (!d) return null;
    return { qty: ml * d.v, est: d.est, how: `${x.unit === 'ml' ? '' : `1 ${x.unit} = ${SPOON_ML[x.unit]} ml, `}Dichte ${String(d.v).replace('.', ',')} g/ml (${d.kind})` };
  }
  if (x.unit === 'g' && ref === 'ml') { const d = densityOf(i); if (!d) return null; return { qty: x.amount / d.v, est: d.est, how: `Dichte ${String(d.v).replace('.', ',')} g/ml (${d.kind})` }; }
  return null;
}
function amountInRef(i, x) { const a = amountInfo(i, x); return a ? a.qty : null; }
/** Rechnet ein Rezept: ignorierte Zutaten (eigene Auswahl) zählen nicht mit, geschätzte Umrechnungen werden gemerkt. */
function calc(s, r, map) {
  const auto = [0, 0, 0, 0], known = [true, true, true, true], ignored = [], estimated = [];
  if (!r || !r.items || !r.items.length) known.fill(false);
  if (r) for (const x of r.items || []) {
    const i = map.get(x.id);
    if (x.unit === 'n. B.') continue; // Gewürze nach Belieben: vernachlässigbar
    if (i && i.ignore) { ignored.push(i.name); continue; } // bewusst von der Makroberechnung ausgeschlossen
    const a = i && hasNutrition(i) ? amountInfo(i, x) : null;
    if (!a) { known.fill(false); continue; }
    if (a.est) estimated.push(`${i.name} (${a.how})`);
    const ref = refOf(i);
    for (let j = 0; j < 4; j++) { const v = i.nutrition[j]; if (v == null || !Number.isFinite(Number(v))) known[j] = false; else auto[j] += Number(v) * a.qty / ref.qty; }
  }
  return { auto, known, ignored: [...new Set(ignored)], estimated: [...new Set(estimated)] };
}
/**
 * Pro Portion × Portionen, je Wert getrennt. Unbekannt (null), wenn eine (nicht ignorierte) Zutat keinen Wert hat
 * oder die Menge nicht umgerechnet werden kann.
 */
function nutrition(s, r, portions = 1, map = ingMap(s)) {
  const c = calc(s, r, map);
  return [0, 1, 2, 3].map(j => {
    const manual = r && Array.isArray(r.manual) ? r.manual[j] : null;
    if (manual != null && Number.isFinite(manual)) return Math.round(manual * portions);
    return c.known[j] ? Math.round(c.auto[j] * portions) : null;
  });
}
/**
 * Nährwerte pro Portion mit Herkunft: auto = aus Zutaten berechnet (null = nicht berechenbar), manual[j] = bewusst
 * gesetzter Rezeptwert, why = Gründe für „unbekannt“, ignored = ausgeschlossene Zutaten, estimated = geschätzte Umrechnungen.
 */
function nutritionInfo(s, r, map = ingMap(s)) {
  const c = calc(s, { items: (r && r.items) || [] }, map);
  const auto = nutrition(s, { items: (r && r.items) || [], manual: null }, 1, map);
  const manual = [0, 1, 2, 3].map(j => r && Array.isArray(r.manual) && r.manual[j] != null && Number.isFinite(r.manual[j]));
  const why = [];
  for (const x of (r && r.items) || []) {
    if (x.unit === 'n. B.') continue;
    const i = map.get(x.id);
    if (!i) why.push('Zutat fehlt');
    else if (i.ignore) continue;
    else if (!hasNutrition(i)) why.push(`${i.name}: Nährwerte fehlen`);
    else if (amountInRef(i, x) == null) why.push(`${i.name}: keine Umrechnung ${x.unit} → ${refOf(i).unit} (Dichte unter Zutaten → Umrechnung eintragen)`);
    else if (missingFields(i).length) why.push(`${i.name}: ${missingFields(i).join(', ')} fehlt`);
  }
  return { values: nutrition(s, r, 1, map), auto, manual, why: [...new Set(why)], ignored: c.ignored, estimated: c.estimated };
}

/* ---------- Tagesbilanz und Auffüll-Vorschläge (9.5) ---------- */
/** Tagesziele: Ruhetag 200 kcal weniger, eingespart über 50 g Kohlenhydrate. */
function goals(s, date) { const t = isTraining(s, date), g = s.settings; return { kcal: g.kcal - (t ? 0 : 200), p: g.p, c: Math.max(0, g.c - (t ? 0 : 50)), f: g.f }; }
/** Summen eines Tages: eaten = abgehakt, planned = alles Geplante inkl. Abgehaktem. null-Werte zählen als unbekannt. */
function dayTotals(s, byId, date, map = ingMap(s)) {
  const out = { eaten: [0, 0, 0, 0], planned: [0, 0, 0, 0], unknown: false, meals: 0, done: 0 };
  const d = peekDay(s, date);
  if (d.excluded) return out;
  for (const k of MEAL_KEYS) {
    if (!slotOn(s, date, k)) continue;
    const res = resolve(s, byId, date, k), e = s.eaten[date + ':' + k], r = e ? byId.get(e.id) : res.recipe;
    if (!r && !e) continue;
    out.meals++; if (e) out.done++;
    const n = r ? nutrition(s, r, e ? e.portions : res.meal.portions, map) : [null, null, null, null];
    if (r) { const c = calc(s, r, map); if (c.ignored.length) out.ignored = true; if (c.estimated.length) out.estimated = true; }
    n.forEach((v, j) => { if (v == null) out.unknown = true; else { out.planned[j] += v; if (e) out.eaten[j] += v; } });
  }
  return out;
}
/** Freier Slot für einen Vorschlag: Shakes nach dem Training, kleine Snacks davor, sonst Snack. null = alles belegt. */
function freeSlot(s, date, r) {
  const d = peekDay(s, date), free = k => slotOn(s, date, k) && !(d.meals[k] && d.meals[k].id) && !s.eaten[date + ':' + k];
  const tags = r ? tagsOf(r) : [];
  const order = tags.includes('Post-Workout') ? ['n', 'v', 's'] : tags.includes('Pre-Workout') ? ['v', 'n', 's'] : ['s', 'n', 'v'];
  return order.find(free) || null;
}
/**
 * Fehlen geplante Kalorien (> 150 kcal) oder Protein (> 15 g) zum Tagesziel, schlägt FoodFlow freigegebene Snacks,
 * Nüsse oder Shakes vor – die am besten zur Lücke passen. Es wird nichts automatisch eingeplant.
 */
function suggestFill(s, catalog, date, totals, map = ingMap(s), limit = 3) {
  const g = goals(s, date), gapK = g.kcal - totals.planned[0], gapP = g.p - totals.planned[1];
  if (peekDay(s, date).excluded || (gapK <= 150 && gapP <= 15)) return { gapK, gapP, list: [] };
  const today = new Set(MEAL_KEYS.map(k => (peekDay(s, date).meals[k] || {}).id).filter(Boolean));
  const list = [];
  for (const r of catalog) {
    if (!fits(r, 's') || today.has(r.id) || !safe(s, r, false, map)) continue;
    const n = nutrition(s, r, 1, map); if (n[0] == null || n[0] <= 0) continue;
    const over = Math.max(0, n[0] - Math.max(gapK, 0) - 150); // deutlich übers Ziel hinaus: abwerten
    const score = Math.abs(Math.max(gapK, 0) - n[0]) + over * 2 - (gapP > 15 && n[1] != null ? Math.min(n[1], gapP) * 8 : 0);
    list.push({ recipe: r, n, score });
  }
  list.sort((a, b) => a.score - b.score || a.recipe.name.localeCompare(b.recipe.name, 'de'));
  return { gapK, gapP, list: list.slice(0, limit) };
}

/* ---------- Einkauf ---------- */
/** Summiert pro Zutat und Einheit; unterschiedliche Einheiten werden nie verrechnet. */
function shopping(s, catalog, from, to) {
  const map = ingMap(s), byId = new Map(catalog.map(r => [r.id, r])), rows = new Map();
  for (const [date, d] of Object.entries(s.days)) {
    if (d.excluded || date < from || date > to) continue;
    for (const k of MEAL_KEYS) {
      const { meal, recipe } = resolve(s, byId, date, k);
      if (!meal.active || !recipe || !slotOn(s, date, k)) continue;
      const slotOk = k === 'a' && d.prep ? allowed(s, date, 'm', recipe, map) : allowed(s, date, k, recipe, map);
      if (!slotOk) continue;
      for (const x of recipe.items) {
        const i = map.get(x.id); if (!i) continue;
        const row = rows.get(x.id) || { id: x.id, name: i.product && i.product.brand ? i.name + ' · ' + i.product.brand : i.name, category: i.category, emoji: i.emoji, amounts: {} };
        row.amounts[x.unit] = (row.amounts[x.unit] || 0) + x.amount * meal.portions;
        rows.set(x.id, row);
      }
    }
  }
  return [...rows.values()].sort((a, b) => a.category.localeCompare(b.category, 'de') || a.name.localeCompare(b.name, 'de'));
}
function amountText(amounts) {
  return UNITS.filter(u => amounts[u]).map(u => u === 'n. B.' ? 'nach Belieben' : (Math.round(amounts[u] * 100) / 100).toLocaleString('de-DE') + ' ' + u).join(' + ');
}

/* ---------- Migration / Import ---------- */
class DataError extends Error {}
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
function str(v, max, fallback = '') { return typeof v === 'string' ? v.slice(0, max) : fallback; }
function num(v, min, max, fallback) { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback; }
function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
function img(v, maxLen) { return typeof v === 'string' && v.length <= maxLen && IMG_RE.test(v) ? v : ''; }

function sanitizeRecipe(r, knownIngredients) {
  if (!isObj(r) || typeof r.id !== 'string' || !r.id || r.id.length > 140) return null;
  const name = str(r.name, 80).trim(); if (!name) return null;
  const type = ['b', 'm', 'a', 's'].includes(r.type) ? groupOf(r.type) : 'm';
  const items = (Array.isArray(r.items) ? r.items : []).map(normItem).filter(x => knownIngredients.has(x.id) && Number.isFinite(x.amount) && x.amount > 0 && x.amount <= 100000);
  const pending = Array.isArray(r.pending) ? r.pending.filter(x => typeof x === 'string').map(x => x.slice(0, 220)).slice(0, 60) : [];
  const draft = r.draft === true || pending.length > 0;
  if (!items.length && !draft) return null;
  const extra = { pending, draft };
  if (r.source && typeof r.source === 'object' && root.FD) {
    const src = root.FD.cleanSource(r.source);
    if (src) extra.source = src;
  }
  if (Array.isArray(r.devices)) extra.devices = r.devices.filter(x => ['Reiskocher', 'Herd', 'Ofen', 'Mikrowelle'].includes(x));
  if (r.servings != null && Number.isFinite(Number(r.servings))) extra.servings = num(r.servings, 1, 50, null);
  const minutes = r.minutes == null && draft ? null : num(r.minutes, 1, 600, 15);
  const manual = Array.isArray(r.manual) ? [0, 1, 2, 3].map(j => r.manual[j] == null || r.manual[j] === '' ? null : num(r.manual[j], 0, 20000, null)) : [null, null, null, null];
  const labels = Array.isArray(r.labels) ? tagsFrom(r.labels.map(String).join(',')) : tagsFrom(String(r.tags || '').split(/\s+/).join(','));
  return { id: r.id, name, type, steps: str(r.steps, 6000), minutes, items, emoji: str(r.emoji, 16) || '🍲', manual, labels, tags: labels.join(' '), photo: img(r.photo, 1500000), ...extra };
}

/** Prüft und normalisiert gespeicherte oder importierte Daten. Wirft DataError mit verständlicher Meldung. */
function migrate(v) {
  if (!isObj(v)) throw new DataError('Die Datei enthält keine FoodFlow-Daten.');
  if (v.version !== 2 || !Array.isArray(v.ingredients) || !isObj(v.days) || !isObj(v.settings))
    throw new DataError('Das ist keine FoodFlow-Sicherung (Version 2 oder neuer erwartet).');
  if (v.ingredients.length > 4000) throw new DataError('Die Sicherung enthält ungewöhnlich viele Zutaten und wurde nicht übernommen.');
  const s = initial();
  const given = new Map();
  for (const i of v.ingredients) if (isObj(i) && typeof i.id === 'string' && i.id.length <= 120) given.set(i.id, i);
  const st = x => (Object.prototype.hasOwnProperty.call(STATUS, x) ? x : 'unknown');
  // Zusammengeführte Scan-Makros (9.4): Werte, Bezug und Barcodes an einer bestehenden Zutat
  const withScan = (out, g) => {
    const sc = root.FS && g.scan ? root.FS.sanitizeProduct(g.scan, null) : null;
    if (!sc) return out;
    sc.name = str(g.scan.name, 80);
    const codes = Array.isArray(g.barcodes) ? [...new Set(g.barcodes.filter(c => typeof c === 'string' && /^\d{8,14}$/.test(c)))].slice(-30) : [];
    return { ...out, nutrition: root.FS.sanitizeValues(g.nutrition), scan: sc, barcodes: codes.length ? codes : [sc.barcode] };
  };
  // 9.6: Umrechnungen, bewusst erfasste Werte (0 = echter Wert), Bezug, „Zuordnung passt“, Händlercodes ohne Scan-Werte
  const extras = (out, g) => {
    if (isObj(g.units)) { const u = { ...(out.units || {}) }; for (const k of UNIT_KEYS) { const v = Number(g.units[k]); if (g.units[k] === null) delete u[k]; else if (Number.isFinite(v) && v > 0 && v <= 5000) u[k] = v; } if (Object.keys(u).length) out.units = u; else delete out.units; }
    if (g.nutSet === true && !g.scan) {
      out.nutrition = [0, 1, 2, 3].map(j => { const v = Array.isArray(g.nutrition) ? g.nutrition[j] : null; return v == null || v === '' || !Number.isFinite(Number(v)) ? null : num(v, 0, j === 0 ? 1000 : 100, null); });
      out.nutSet = true;
      if (isObj(g.ref) && g.ref.unit === 'ml') out.ref = { qty: 100, unit: 'ml' };
    }
    if (g.keepScan === true) out.keepScan = true;
    if (g.ignore === true) out.ignore = true; // 9.7: bewusst von der Makroberechnung ausgeschlossen
    if (!out.barcodes && Array.isArray(g.barcodes)) { const c = [...new Set(g.barcodes.filter(x => typeof x === 'string' && /^\d{8,14}$/.test(x)))].slice(-30); if (c.length) out.barcodes = c; }
    return out;
  };
  const baseIds = new Set(), split = [];
  s.ingredients = s.ingredients.map(b => {
    baseIds.add(b.id); const g = given.get(b.id); if (!g) return b;
    const out = { ...b, status: st(g.status), category: str(g.category, 40).trim() || b.category };
    const labels = Array.isArray(g.labels) ? tagsFrom(g.labels.map(String).join(',')) : [];
    if (labels.length) out.labels = labels;
    const merged = withScan(out, g);
    // 9.5: Falsch zusammengeführte Scans (z. B. „Dinkelmehl“ in „Dinkel“) wieder als eigenes Produkt abtrennen
    if (merged.scan && root.FS.formConflict(b.name, merged.scan.name)) {
      const { name, ...product } = merged.scan, id = root.FS.productId(product.barcode);
      if (!given.has(id)) split.push({ id, name: name || 'Produkt ' + product.barcode, category: out.category, emoji: b.emoji, nutrition: merged.nutrition, status: out.status === 'dislike' ? 'neutral' : 'like', product });
      return extras(out, { ...g, scan: null, barcodes: (g.barcodes || []).filter(c => c !== product.barcode) }); // Zutat behält ihre eigenen Werte
    }
    return extras(merged, g);
  });
  s.ingredients.push(...split);
  for (const p of split) baseIds.add(p.id);
  for (const [id, g] of given) {
    if (baseIds.has(id)) continue;
    const name = str(g.name, 60).trim(); if (!name) continue;
    let product = null;
    if (/^bc-/.test(id)) { product = root.FS ? root.FS.sanitizeProduct(g.product, id) : null; if (!product) continue; } // gescanntes Produkt
    const nut = product ? root.FS.sanitizeValues(g.nutrition)
      : Array.isArray(g.nutrition) && g.nutrition.length === 4 ? g.nutrition.map(n => num(n, 0, 1000, 0)) : [0, 0, 0, 0];
    const out = { id, name, category: str(g.category, 40).trim() || 'Sonstiges', emoji: str(g.emoji, 16) || '✳', nutrition: nut, status: st(g.status) };
    if (product) { out.product = product; if (typeof g.parent === 'string' && g.parent.length <= 120) out.parent = g.parent; }
    const labels = Array.isArray(g.labels) ? tagsFrom(g.labels.map(String).join(',')) : [];
    if (labels.length) out.labels = labels;
    s.ingredients.push(extras(product ? out : withScan(out, g), product ? { ...g, nutSet: false } : g));
  }
  { const ids = new Set(s.ingredients.map(i => i.id)); for (const i of s.ingredients) if (i.parent && (!ids.has(i.parent) || /^bc-/.test(i.parent))) delete i.parent; }
  const known = new Set(s.ingredients.map(i => i.id));

  for (const [date, d] of Object.entries(v.days)) {
    if (!DATE_RE.test(date) || !isObj(d)) continue;
    const meals = {};
    for (const k of MEAL_KEYS) {
      const m = isObj(d.meals) && isObj(d.meals[k]) ? d.meals[k] : null;
      meals[k] = { active: m ? m.active !== false : true, id: m && typeof m.id === 'string' && m.id.length <= 140 ? m.id : null, portions: m ? num(m.portions, 0.5, 12, 1) : 1 };
      if (m && m.trial === true) meals[k].trial = true;
    }
    const day = { training: typeof d.training === 'boolean' ? d.training : true, meals };
    if (d.trainingCustom === true) day.trainingCustom = true;
    for (const f of ['excluded', 'prep', 'trial']) if (d[f] === true) day[f] = true;
    s.days[date] = day;
  }
  const strArr = (a, max) => (Array.isArray(a) ? [...new Set(a.filter(x => typeof x === 'string' && x.length <= 140))].slice(0, max) : []);
  s.favorites = strArr(v.favorites, 500);
  s.removed = strArr(v.removed, 500);
  s.dupeOk = Array.isArray(v.dupeOk) ? [...new Set(v.dupeOk.filter(x => typeof x === 'string' && x.length <= 300))].slice(-500) : [];
  s.history = (Array.isArray(v.history) ? v.history : []).filter(h => isObj(h) && known.has(h.id) && Object.prototype.hasOwnProperty.call(STATUS, h.previous)).slice(-200).map(h => ({ id: h.id, previous: h.previous }));
  if (isObj(v.checked)) for (const [k, val] of Object.entries(v.checked)) if (val === true && k.length <= 200) s.checked[k] = true;
  const set = v.settings, def = s.settings;
  s.settings = {
    phase: ['winter', 'summer', 'maintain'].includes(set.phase) ? set.phase : def.phase,
    kcal: num(set.kcal, 1200, 6000, def.kcal), p: num(set.p, 30, 400, def.p), c: num(set.c, 50, 900, def.c), f: num(set.f, 20, 250, def.f),
    diet: ['all', 'vegetarian', 'vegan'].includes(set.diet) ? set.diet : 'all',
    maxTime: num(set.maxTime, 5, 600, def.maxTime)
  };
  s.onboarded = v.onboarded === true;
  s.own = (Array.isArray(v.own) ? v.own : []).map(r => sanitizeRecipe(r, known)).filter(Boolean).slice(0, 1000);
  if (isObj(v.edits)) for (const [id, r] of Object.entries(v.edits)) { const c = sanitizeRecipe({ ...r, id }, known); if (c && /^menu-\d+$/.test(id)) s.edits[id] = c; }
  s.fixed = typeof v.fixed === 'string' && v.fixed ? v.fixed : null;
  if (isObj(v.profile)) {
    const p = v.profile, out = {};
    for (const [k, lo, hi] of [['h', 100, 250], ['w', 30, 300], ['age', 14, 120]]) if (Number.isFinite(Number(p[k])) && p[k] !== '') out[k] = num(p[k], lo, hi, null);
    out.sex = String(p.sex) === '-161' ? '-161' : '5';
    out.pal = ['1.4', '1.6', '1.8'].includes(String(p.pal)) ? String(p.pal) : '1.6';
    s.profile = out;
  }
  if (isObj(v.weights)) for (const [d, kg] of Object.entries(v.weights)) if (DATE_RE.test(d) && Number.isFinite(Number(kg)) && kg >= 20 && kg <= 400) s.weights[d] = Number(kg);
  if (Array.isArray(v.trainingPattern) && v.trainingPattern.length === 7) s.trainingPattern = v.trainingPattern.map(x => x !== false);
  if (isObj(v.eaten)) for (const [key, e] of Object.entries(v.eaten)) {
    if (!/^\d{4}-\d{2}-\d{2}:[bmasvn]$/.test(key) || !isObj(e)) continue;
    const name = str(e.name, 120); if (!name) continue;
    s.eaten[key] = { name, portions: num(e.portions, 0.5, 12, 1), id: str(e.id, 140) || null };
    if (typeof e.emoji === 'string') s.eaten[key].emoji = e.emoji.slice(0, 16);
  }
  if (['original', 'coast', 'berry'].includes(v.skin)) s.skin = v.skin;
  if (['dark', 'light'].includes(v.mode)) s.mode = v.mode;
  const avatar = img(v.avatar, 600000); if (avatar) s.avatar = avatar;
  // Rezeptentdeckung
  if (isObj(v.discover) && Array.isArray(v.discover.items) && root.FD) {
    const seen = new Set();
    for (const it of v.discover.items.slice(0, 2000)) { const c = root.FD.sanitizeItem(it, known); if (c && !seen.has(c.key)) { seen.add(c.key); s.discover.items.push(c); } }
    if (Array.isArray(v.discover.packs)) s.discover.packs = v.discover.packs.filter(x => typeof x === 'string' && /^[a-z0-9-]{3,60}$/.test(x)).slice(0, 200);
  }
  return s;
}

const api = { NUT, WORKOUT_KEYS, slotOn, goals, dayTotals, freeSlot, suggestFill, SEEDS, DISHES, CATEGORIES, STATUS, MEALS, MEAL_KEYS, GROUPS, UNITS, baseIngredients, buildCatalog, tagsOf, tagsFrom, groupOf, normItem,
  fmt, parse, addDays, weekday, mondayOf, startMonday, weekDates, isoWeek,
  initial, patternTraining, isTraining, peekDay, ensureDay, ingMap, safe, fits, allowed, isTrialSlot, resolve, fillDates, clean, nextRecipe,
  nutrition, nutritionInfo, missingFields, amountInRef, amountInfo, densityOf, SPOON_ML, explicitValues, isBase, UNIT_DEFAULTS, UNIT_KEYS, refOf, hasNutrition, scanOf, shopping, amountText, migrate, sanitizeRecipe, DataError, IMG_RE };
root.FF = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
