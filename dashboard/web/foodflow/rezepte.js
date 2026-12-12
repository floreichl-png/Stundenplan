/* FoodFlow · Rezeptauswahl November 2026
   Bewährte Rezepte von großen Rezeptseiten (Bewertungen, Mengen, Portionen und Zeiten von der Originalseite übernommen, Stand 20.11.2026).
   Zubereitung in eigenen Worten zusammengefasst. Mengen = ganzes Rezept (servings Portionen).
   Einheiten: g, ml, TL, EL, Stück, „n. B.“ (nach Belieben). Umrechnungen aus Tassen/Unzen sind als Hinweis markiert.
   „adaptations“ = Abweichungen vom Original (z. B. abgelehnte Zutaten weggelassen) – auf der Karte sichtbar.
   minutes = aktive Zeit; Marinier- oder Kühlzeiten stehen in den Hinweisen. */
(function (root) {
'use strict';
const I = (name, amount, unit, note) => ({ name, amount, unit, note: note || '' });
const NB = (name, note) => ({ name, amount: 1, unit: 'n. B.', note: note || '' });
root.FF_PACKS = root.FF_PACKS || [];
root.FF_PACKS.push({
  id: 'auswahl-2026-11',
  title: 'Rezeptauswahl November 2026',
  created: '2026-11-20',
  newIngredients: [
    ['Salz', 'Gewürze'], ['Apfelessig', 'Vorrat'], ['Mirin', 'Vorrat'], ['Sake (Kochreiswein)', 'Vorrat'], ['Zucker', 'Vorrat'], ['Ketchup', 'Vorrat'],
    ['Worcestershiresauce', 'Vorrat'], ['Rote Currypaste', 'Vorrat'], ['Zitronengras', 'Gewürze'], ['Hühnerbrühe', 'Vorrat'], ['Kaffirlimettenblätter', 'Gewürze'],
    ['Fischsauce', 'Vorrat'], ['Thai-Basilikum', 'Gewürze'], ['Zwiebelpulver', 'Gewürze'], ['Refried Beans (Bohnenmus)', 'Protein'], ['Shaoxing-Wein', 'Vorrat'],
    ['Chili (frisch)', 'Gemüse'], ['Chiliflocken', 'Gewürze'], ['Weißweinessig', 'Vorrat'], ['Dijon-Senf', 'Vorrat'], ['Italienische Kräuter', 'Gewürze'],
    ['Basilikum', 'Gewürze'], ['Kochcreme (z. B. Rama Cremefine)', 'Milchprodukte'], ['Gemüsebrühe-Pulver', 'Vorrat'], ['Petersilie', 'Gewürze'],
    ['Majoran', 'Gewürze'], ['Senf', 'Vorrat'], ['Erdnüsse', 'Fettquellen'], ['Kakao-Nibs', 'Snacks'], ['Kokosraspel', 'Fettquellen']
  ],
  recipes: [
    {
      id: 'honey-garlic-chicken', name: 'Honig-Knoblauch-Hähnchen', cuisine: 'Asiatisch', type: 'm', servings: 4, minutes: 12, devices: ['Herd'], emoji: '🍯',
      source: { site: 'RecipeTin Eats', url: 'https://www.recipetineats.com/honey-garlic-chicken/', title: 'Honey Garlic Chicken Breast', rating: 4.97, votes: 838 },
      items: [I('Hähnchen', 500, 'g', 'Brustfilet, waagerecht halbiert'), I('Speisestärke', 4, 'EL', '¼ Tasse'), I('Olivenöl', 2.5, 'EL'), I('Knoblauch', 2, 'Stück', 'Zehen'),
        I('Apfelessig', 1.5, 'EL'), I('Sojasauce', 1, 'EL', 'hell'), I('Honig', 80, 'ml', '⅓ Tasse, umgerechnet'), NB('Salz'), NB('Pfeffer')],
      steps: ['Hähnchenbrüste waagerecht halbieren, salzen, pfeffern und dünn in Stärke wenden.', 'Öl in einer großen Pfanne stark erhitzen, Fleisch 2–3 Min. goldbraun braten, wenden und 1 Min. weiterbraten; Hitze etwas reduzieren.', 'Fleisch an den Rand schieben und den Knoblauch kurz anbraten.', 'Essig, Sojasauce und Honig zugeben, aufkochen und ca. 1 Min. leicht sämig einkochen (zu dick: Schluck Wasser).', 'Fleisch in der Soße wenden und mit der restlichen Soße servieren.'],
      adaptations: ['Mehl durch Speisestärke ersetzt – im Original als glutenfreie Alternative genannt.', 'Butter (50 g) durch 2½ EL Olivenöl ersetzt – im Original als Alternative genannt.'],
      notes: ['Beilage im Original offen (dort u. a. gebratener Reis vorgeschlagen).'], tags: ['Pfanne', 'schnell']
    },
    {
      id: 'teriyaki-chicken', name: 'Teriyaki-Hähnchen', cuisine: 'Asiatisch', type: 'm', servings: 4, minutes: 15, devices: ['Herd'], emoji: '🍗',
      source: { site: 'RecipeTin Eats', url: 'https://www.recipetineats.com/teriyaki-chicken/', title: 'Teriyaki Chicken (With Homemade Teriyaki Sauce)', rating: 4.97, votes: 28 },
      items: [I('Hähnchen', 600, 'g', '4 Oberschenkelfilets ohne Haut, je ca. 150 g'), I('Öl', 1, 'EL'), I('Sojasauce', 2, 'EL'), I('Mirin', 2, 'EL'), I('Sake (Kochreiswein)', 2, 'EL')],
      steps: ['Sojasauce, Mirin, Sake und 2 EL Wasser in einem kleinen Topf aufkochen und ca. 5 Min. auf die Hälfte einkochen – dabeibleiben, sie dickt plötzlich ein. Abkühlen lassen.', 'Hähnchen darin mindestens 20 Min. (besser über Nacht) marinieren, Marinade aufheben.', 'Öl in einer beschichteten Pfanne bei mittlerer bis mittelhoher Hitze erhitzen, Fleisch ca. 3 Min. braten; wird es zu dunkel, Hitze senken und 2–4 EL Wasser zugeben.', 'Wenden und fertig garen. Zum Schluss 2 EL Wasser und die restliche Marinade zugeben und zu einer glänzenden Soße schwenken.', 'Mit Reis servieren.'],
      adaptations: [], notes: ['Vorher mindestens 20 Min. marinieren (passt gut zum Vorkochen).', 'Reis im Original ohne Mengenangabe.', 'Abkürzung: Du hast „Teriyaki Sauce“ als Zutat – das Original nutzt die selbstgemachte.'], tags: ['Pfanne', 'marinieren']
    },
    {
      id: 'sweet-sour-chicken', name: 'Süß-saures Hähnchen aus dem Wok', cuisine: 'Asiatisch', type: 'm', servings: 4, minutes: 20, devices: ['Herd'], emoji: '🍍',
      source: { site: 'RecipeTin Eats', url: 'https://www.recipetineats.com/sweet-and-sour-chicken-stir-fry/', title: 'Sweet and Sour Chicken Stir Fry', rating: 4.93, votes: 65 },
      items: [I('Zucker', 120, 'ml', '½ Tasse; laut Rezept auch ¼ Tasse möglich'), I('Apfelessig', 80, 'ml', '⅓ Tasse'), I('Ananas', 250, 'g', 'Dose in eigenem Saft; 3 EL Saft für die Soße'), I('Ketchup', 3, 'EL'),
        I('Worcestershiresauce', 1, 'TL'), I('Sojasauce', 1, 'TL'), I('Austernsauce', 1, 'TL'), I('Salz', 0.25, 'TL'), I('Speisestärke', 1, 'EL', 'mit 2 EL Wasser angerührt'),
        I('Öl', 1.5, 'EL'), I('Knoblauch', 1, 'Stück', 'Zehe'), I('Zwiebel', 1, 'Stück'), I('Hähnchen', 400, 'g', 'Oberschenkelfilet'), I('Paprika', 2, 'Stück', 'rot + grün/gelb')],
      steps: ['Zucker, Essig, 3 EL Ananassaft, Ketchup, Worcestershire-, Soja- und Austernsauce sowie Salz verrühren; Stärke separat mit 2 EL Wasser anrühren.', 'Öl im Wok stark erhitzen, Knoblauch und Zwiebel ca. 1 Min. braten.', 'Hähnchen zugeben und braten, bis es außen weiß ist.', 'Paprika ca. 2 Min. mitbraten.', 'Soße zugeben und rühren, bis der Zucker gelöst ist und es blubbert; Stärke einrühren und ca. 3 Min. sirupartig köcheln.', 'Ananas unterheben, kurz erwärmen und sofort mit Reis servieren.'],
      adaptations: [], notes: ['Reis im Original ohne Mengenangabe.', 'Frühlingszwiebeln als Deko optional.'], tags: ['Wok', 'Pfanne']
    },
    {
      id: 'thai-red-curry', name: 'Rotes Thai-Curry mit Hähnchen', cuisine: 'Asiatisch', type: 'm', servings: 4, minutes: 25, devices: ['Herd'], emoji: '🍛',
      source: { site: 'RecipeTin Eats', url: 'https://www.recipetineats.com/thai-red-curry-with-chicken/', title: 'Thai Red Curry with Chicken', rating: 4.94, votes: 359 },
      items: [I('Rote Currypaste', 5, 'EL', 'Original: 5–6 EL aus dem Glas'), I('Knoblauch', 2, 'Stück', 'Zehen; nur bei Paste aus dem Glas'), I('Ingwer', 2, 'TL', 'gerieben'), I('Zitronengras', 1, 'EL'),
        I('Öl', 3, 'EL'), I('Hühnerbrühe', 250, 'ml'), I('Kokosmilch', 400, 'ml'), I('Kaffirlimettenblätter', 6, 'Stück'), I('Zucker', 1, 'EL'), I('Fischsauce', 2, 'TL'),
        I('Hähnchen', 350, 'g', 'Oberschenkel in Streifen'), I('Kürbis', 150, 'g', 'Würfel'), I('Bohnen', 120, 'g', 'grüne Bohnen'), I('Thai-Basilikum', 12, 'Stück', 'Blätter')],
      steps: ['Öl in einer schweren Pfanne mittelhoch erhitzen; Currypaste mit Knoblauch, Ingwer und Zitronengras ca. 2 Min. anbraten.', 'Brühe zugeben und ca. 3 Min. kräftig auf die Hälfte einkochen.', 'Kokosmilch, Limettenblätter, Zucker, Fischsauce und Hähnchen zugeben.', 'Aufkochen und bei mittlerer Hitze 8–10 Min. garen; mit Fischsauce und Zucker abschmecken.', 'Kürbis und Bohnen ca. 3 Min. mitgaren, bis der Kürbis gerade weich ist.', 'Vom Herd nehmen, Basilikum unterrühren und mit Jasminreis servieren.'],
      adaptations: [], notes: ['Jasminreis im Original ohne Mengenangabe.', 'Chili und Koriander als Topping optional.'], tags: ['Curry', 'Kokos']
    },
    {
      id: 'chinese-beef-broccoli', name: 'Rindfleisch mit Brokkoli (chinesisch)', cuisine: 'Asiatisch', type: 'm', servings: 4, minutes: 20, devices: ['Herd'], emoji: '🥦',
      source: { site: 'RecipeTin Eats', url: 'https://www.recipetineats.com/chinese-beef-and-broccoli-extra-saucy-take-out-style/', title: 'Chinese Beef and Broccoli', rating: 4.89, votes: 119 },
      items: [I('Speisestärke', 2, 'EL'), I('Zucker', 1, 'TL'), I('Sojasauce', 2.5, 'EL', '1 EL dunkle + 1½ EL helle'), I('Shaoxing-Wein', 1, 'EL'), I('Chinesisches Fünf-Gewürze-Pulver', 0.125, 'TL'),
        I('Sesamöl', 1, 'TL', 'im Original optional'), I('Pfeffer', 0.125, 'TL'), I('Öl', 2, 'EL'), I('Rinderfilet', 360, 'g', 'Filet, Flanke oder Hüfte'), I('Knoblauch', 1, 'Stück', 'Zehe'),
        I('Ingwer', 1, 'TL', 'fein gehackt'), I('Brokkoli', 1, 'Stück', '1 Kopf = 4–5 Tassen Röschen, vorgegart')],
      steps: ['Stärke mit 60 ml Wasser glatt rühren, die übrigen Soßenzutaten einrühren.', 'Rindfleisch ca. 0,5 cm dünn schneiden und mit 2 EL Soße mischen.', 'Brokkoliröschen vorgaren (Garmethode im Original nicht festgelegt).', 'Öl stark erhitzen, Fleisch verteilen, 1 Min. anbraten, kurz rühren, Knoblauch und Ingwer 30 Sek. mitbraten.', 'Restliche Soße und 250 ml Wasser zugeben; wenn es blubbert, Brokkoli dazu.', 'Ca. 1 Min. sämig köcheln, sofort vom Herd nehmen und mit Reis servieren.'],
      adaptations: [], notes: ['Reis im Original ohne Mengenangabe.', 'Sesam als Deko optional.'], tags: ['Wok', 'Rind']
    },
    {
      id: 'korean-beef-bowl', name: 'Korean Beef Bowl', cuisine: 'Bowl', type: 'm', servings: 4, minutes: 30, devices: ['Herd'], emoji: '🥢',
      source: { site: 'Cooking Classy', url: 'https://www.cookingclassy.com/korean-beef-bowls/', title: 'Korean Beef Bowls', rating: 4.79, votes: 32 },
      items: [I('Honig', 1.5, 'EL'), I('Brauner Zucker', 1.5, 'EL'), I('Sesamöl', 1, 'EL'), I('Limette', 2, 'TL', 'Saft'), I('Sojasauce', 3, 'EL'), I('Öl', 2, 'TL'),
        I('Hackfleisch', 510, 'g', 'Rinderhack; 18 oz umgerechnet'), I('Frühlingszwiebeln', 80, 'ml', '⅓ Tasse gehackt (helle Teile), Grün zum Bestreuen'), I('Knoblauch', 1, 'EL', 'gehackt'), I('Ingwer', 1, 'EL', 'gehackt'),
        I('Reis', 105, 'g', 'Original: 2 Tassen gekochter Reis „oder mehr“ – ≈ 105 g roh, umgerechnet')],
      steps: ['Honig, Zucker, Sesamöl, Limettensaft, Sojasauce und 2 EL Wasser verrühren.', 'Große beschichtete Pfanne mittelhoch erhitzen, Öl und Hack in groben Stücken mit Abstand hineingeben und 2,5–3 Min. ungestört anbräunen.', 'Helle Frühlingszwiebelteile, Knoblauch und Ingwer zugeben, Hack zerteilen und 2–3 Min. fertig bräunen; überschüssiges Fett abtupfen.', 'Soße zugeben, Hitze auf mittel reduzieren und ca. 1 Min. köcheln; abschmecken.', 'Auf Reis anrichten und mit Frühlingszwiebelgrün und Sesam bestreuen.'],
      adaptations: [], notes: ['Optional laut Original: Chiliflocken, mit 1 TL Stärke binden, Erdnüsse oder Sesam als Topping.', 'Für deinen Bedarf eher mehr Reis kochen.'], tags: ['Bowl', 'Hack', 'Vorkochen']
    },
    {
      id: 'chicken-fajitas', name: 'Hähnchen-Fajitas', cuisine: 'Mexikanisch', type: 'm', servings: 4, minutes: 30, devices: ['Herd'], emoji: '🌮',
      source: { site: 'RecipeTin Eats', url: 'https://www.recipetineats.com/chicken-fajitas/', title: 'Chicken Fajitas', rating: 4.94, votes: 90 },
      items: [I('Limette', 65, 'ml', 'Saft'), I('Orange', 65, 'ml', 'Saft'), I('Olivenöl', 4, 'EL', '2 EL Marinade + 2 EL zum Braten'), I('Knoblauch', 2, 'Stück', 'Zehen'), I('Kreuzkümmel', 1, 'TL'),
        I('Salz', 1, 'TL'), I('Pfeffer', 0.5, 'TL'), I('Hähnchen', 700, 'g', 'Oberschenkel oder 2 große Brustfilets'), I('Paprika', 3, 'Stück'), I('Zwiebel', 1, 'Stück', 'groß'), I('Tortilla', 10, 'Stück', 'klein; Original 8–12')],
      steps: ['Limetten- und Orangensaft, 2 EL Öl, Knoblauch, Kreuzkümmel, Salz und Pfeffer verrühren; Hähnchen darin 1–24 Std. marinieren.', '1 EL Öl in einer schweren Pfanne rauchend heiß werden lassen; Paprika und Zwiebel portionsweise in einer Lage anrösten, nicht ständig rühren. Würzen und beiseitestellen.', '1 EL Öl mittelhoch erhitzen, Hähnchen 3–4 Min. pro Seite braten, bis es karamellisiert.', '3 Min. locker mit Folie abgedeckt ruhen lassen, dann in Streifen schneiden.', 'Tortillas erwärmen und mit Gemüse und Hähnchen füllen.'],
      adaptations: [], notes: ['Vorher mindestens 1 Std. marinieren.', 'Toppings im Original: Avocado, Sauerrahm, Limettenspalten (optional).'], tags: ['Tortilla', 'marinieren']
    },
    {
      id: 'chicken-burrito', name: 'Hähnchen-Burrito', cuisine: 'Mexikanisch', type: 'm', servings: 5, minutes: 30, devices: ['Herd', 'Mikrowelle'], emoji: '🌯',
      source: { site: 'RecipeTin Eats', url: 'https://www.recipetineats.com/chicken-burrito/', title: 'Chicken Burrito', rating: 4.96, votes: 93 },
      items: [I('Tortilla', 5, 'Stück', 'ca. 20 cm'), I('Zwiebelpulver', 1, 'TL'), I('Oregano', 1, 'TL'), I('Salz', 1, 'TL'), I('Kreuzkümmel', 2, 'TL'), I('Paprikapulver', 2, 'TL'), I('Pfeffer', 0.25, 'TL'),
        I('Hähnchen', 600, 'g', 'Brustfilet, waagerecht halbiert'), I('Olivenöl', 2, 'EL'), I('Zwiebel', 0.5, 'Stück'), I('Knoblauch', 2, 'Stück', 'Zehen'), I('Paprika', 1, 'Stück', 'rot'),
        I('Refried Beans (Bohnenmus)', 400, 'g', 'Dose'), I('Reis', 130, 'g', 'Original: 2½ Tassen gekochter Reis – ≈ 130 g roh, umgerechnet'), I('Mais', 400, 'g', 'Dose, abgetropft')],
      steps: ['Gewürze mischen; Hähnchen mit 1 EL Öl und der Gewürzmischung einreiben.', 'In einer heißen Pfanne bei starker Hitze ca. 2 Min., gewendet ca. 1,5 Min. braten, 2 Min. ruhen lassen und klein schneiden.', 'In derselben Pfanne 1 EL Öl, Zwiebel und Knoblauch 1 Min., Paprika ca. 2 Min. braten; Bohnenmus, Hähnchen und 60 ml Wasser zugeben, ca. 2 Min. saftig köcheln, 5 Min. abkühlen lassen.', 'Tortillas in der Mikrowelle anwärmen, mit Reis, Füllung und Mais belegen und fest aufrollen.', 'In einer trockenen Pfanne bei mittelhoher Hitze je Seite ca. 2 Min. rösten – oder in Folie bei 180 °C 10 Min. backen.'],
      adaptations: ['150 g Reibekäse weggelassen – du lehnst die angebotenen Käsesorten ab.', 'Koriander (optional im Original) weggelassen.'], notes: ['Cayennepfeffer im Original optional.', 'Dip im Original optional: Avocadosoße, Sauerrahm oder Salsa.'], tags: ['Tortilla', 'Vorkochen']
    },
    {
      id: 'beef-burritos', name: 'Rindfleisch-Burritos', cuisine: 'Mexikanisch', type: 'm', servings: 6, minutes: 35, devices: ['Herd'], emoji: '🌯',
      source: { site: 'RecipeTin Eats', url: 'https://www.recipetineats.com/beef-burritos/', title: 'Beef Burritos', rating: 4.96, votes: 98 },
      items: [I('Zwiebelpulver', 1, 'TL'), I('Oregano', 1, 'TL'), I('Salz', 1, 'TL'), I('Kreuzkümmel', 2, 'TL'), I('Paprikapulver', 2, 'TL'), I('Pfeffer', 0.25, 'TL'),
        I('Olivenöl', 0.5, 'EL'), I('Knoblauch', 2, 'Stück', 'Zehen'), I('Zwiebel', 1, 'Stück', '½ zum Braten + ½ rote Zwiebel roh'), I('Hackfleisch', 500, 'g', 'mageres Rinderhack'), I('Tomatenmark', 2, 'EL'),
        I('Tortilla', 6, 'Stück', 'groß, ca. 25 cm; Original 6–8'), I('Reis', 160, 'g', 'Original: 3 Tassen gekochter Reis – ≈ 160 g roh, umgerechnet'), I('Kopfsalat', 0.5, 'Stück', 'Original: 3 Tassen fein geschnittener Eisbergsalat'),
        I('Mais', 165, 'g', '1 Tasse, abgetropft, umgerechnet'), I('Tomaten', 3, 'Stück', 'entkernt, gewürfelt')],
      steps: ['Knoblauch und Zwiebel in Öl bei starker Hitze 2 Min. braten, Hack zugeben und krümelig braun braten.', 'Gewürzmischung 1 Min. mitbraten, Tomatenmark und 3 EL Wasser zugeben und ca. 3 Min. garen, bis die Flüssigkeit fast verkocht, das Fleisch aber saftig ist. 10 Min. abkühlen lassen.', 'Tortillas (optional angewärmt) mit Reis, Hack, Salat, Mais, Tomaten und roter Zwiebel belegen, einschlagen, fest rollen und in Folie wickeln.', 'In einer trockenen Pfanne bei mittelhoher Hitze einige Min. pro Seite anrösten – oder in Folie bei 180 °C 20 Min. backen.'],
      adaptations: ['1 Tasse schwarze Bohnen weggelassen – von dir abgelehnt.', '150 g Reibekäse weggelassen – du lehnst die angebotenen Käsesorten ab.'], notes: ['Laut Original gut einfrierbar.', 'Dazu im Original: Sauerrahm/Joghurt, Chilisauce, Salsa oder Guacamole (optional).'], tags: ['Tortilla', 'Hack', 'Vorkochen']
    },
    {
      id: 'penne-arrabbiata', name: 'Penne all’Arrabbiata', cuisine: 'Italienisch', type: 'm', servings: 4, minutes: 25, devices: ['Herd'], emoji: '🍝',
      source: { site: 'RecipeTin Eats', url: 'https://www.recipetineats.com/penne-all-arrabbiata-spicy-tomato-pasta/', title: 'Penne all’Arrabbiata (spicy tomato pasta)', rating: 4.91, votes: 40 },
      items: [I('Nudeln', 400, 'g', 'Penne'), I('Olivenöl', 4, 'EL'), I('Knoblauch', 3, 'Stück', 'Zehen'), I('Chili (frisch)', 1, 'Stück', 'rote Cayenne-Chili; entkernt = milder'), I('Chiliflocken', 0.5, 'TL'),
        I('Tomaten', 800, 'g', 'stückig aus der Dose'), I('Salz', 1.25, 'TL', '+ 1 EL fürs Nudelwasser'), I('Pfeffer', 0.25, 'TL')],
      steps: ['Öl in einem großen Topf bei mittlerer Hitze erwärmen, Knoblauch 10 Sek. anschwitzen, Chili und Chiliflocken ca. 1 Min. mitbraten, bis der Knoblauch hellgolden ist.', 'Tomaten, Salz und Pfeffer zugeben, die Dosen mit etwas Wasser ausspülen und dazugeben.', 'Aufkochen und bei mittlerer Hitze 15 Min. köcheln; nach 10 Min. abschmecken, nur bei zu saurer Soße ½ TL Zucker zugeben.', 'Nudeln in Salzwasser nach Packung garen, 250 ml Nudelwasser abnehmen, abgießen.', 'Nudeln mit der Soße und ca. 125 ml Nudelwasser durchschwenken und sofort servieren.'],
      adaptations: ['Parmesan zum Servieren weggelassen – von dir abgelehnt.'], notes: ['Laut Original mittel bis mittelscharf.', 'Eiweißarm – eigener Hinweis, nicht aus dem Original: z. B. mit gebratenem Hähnchen ergänzen.'], tags: ['Pasta', 'scharf']
    },
    {
      id: 'chicken-risoni', name: 'One-Pot Hähnchen mit Risoni', cuisine: 'Italienisch', type: 'm', servings: 4, minutes: 35, devices: ['Herd'], emoji: '🍅',
      source: { site: 'RecipeTin Eats', url: 'https://www.recipetineats.com/one-pot-italian-chicken-orzo-risoni-pasta/', title: 'One Pot Italian Chicken & Orzo / Risoni Pasta', rating: 4.90, votes: 28 },
      items: [I('Weißweinessig', 2, 'EL'), I('Olivenöl', 2.5, 'EL'), I('Dijon-Senf', 1, 'TL'), I('Italienische Kräuter', 2, 'TL'), I('Knoblauch', 2, 'Stück', 'Zehen'), I('Salz', 0.5, 'TL'), NB('Pfeffer'),
        I('Hähnchen', 460, 'g', '4 Brustfilets à 110–120 g'), I('Zwiebel', 1, 'Stück', 'klein'), I('Paprika', 1, 'Stück', 'rot'), I('Nudeln', 300, 'g', 'Risoni/Orzo; Original 1½ Tassen ≈ 300 g, umgerechnet'),
        I('Tomaten', 400, 'g', 'stückig aus der Dose'), I('Hühnerbrühe', 750, 'ml', '3 Tassen'), I('Basilikum', 20, 'g', '1 Tasse Blätter ≈ 20 g, umgerechnet')],
      steps: ['Optional: Essig, 1 EL Öl, Senf, 1 TL Kräuter, Knoblauch, Salz und Pfeffer verrühren und das Hähnchen 1–24 Std. marinieren.', '1 EL Öl bei mittlerer Hitze erhitzen, Hähnchen ca. 4 Min. pro Seite braten und unter Folie ruhen lassen.', 'Hitze auf mittelhoch, bei Bedarf etwas Öl zugeben; Zwiebel und Knoblauch 2 Min., Paprika 1 Min. braten.', 'Risoni, Tomaten, Brühe, restliche Kräuter, Salz und Pfeffer zugeben, aufkochen und bei mittlerer bis niedriger Hitze 9–10 Min. unter häufigem Rühren garen – es soll saftig bleiben.', 'Basilikum unterrühren, in Schalen füllen und das aufgeschnittene Hähnchen darauflegen.'],
      adaptations: ['Parmesan (optional im Original) weggelassen – von dir abgelehnt.'], notes: ['Chiliflocken im Original optional.'], tags: ['One-Pot', 'Pasta']
    },
    {
      id: 'paprika-geschnetzeltes', name: 'Paprika-Hähnchengeschnetzeltes mit Reis', cuisine: 'Deutsch', type: 'm', servings: 2, minutes: 40, devices: ['Herd'], emoji: '🍲',
      source: { site: 'Kitchen Stories', url: 'https://www.kitchenstories.com/de/rezepte/paprika-hahnchengeschnetzeltes-8ae1', title: 'Paprika Hähnchengeschnetzeltes', rating: 5, votes: 5 },
      items: [I('Hähnchen', 600, 'g', 'Geschnetzeltes'), I('Basmatireis', 250, 'g'), I('Kochcreme (z. B. Rama Cremefine)', 400, 'ml'), I('Tomatenmark', 3, 'EL'), I('Paprika', 2, 'Stück'), I('Tomaten', 150, 'g'),
        I('Olivenöl', 2, 'EL'), I('Gemüsebrühe-Pulver', 1, 'TL'), NB('Knoblauch'), NB('Paprikapulver', 'geräuchert und edelsüß'), NB('Salz'), NB('Pfeffer'), I('Basilikum', 3, 'EL', 'gehackt'), I('Zwiebel', 1, 'Stück')],
      steps: ['Zwiebel fein hacken und in Olivenöl anbraten, Hähnchen zugeben; parallel den Reis kochen.', 'Kräftig mit Knoblauch, beiden Paprikapulvern, Salz und Pfeffer würzen.', 'Paprika und Tomaten klein schneiden.', 'Kochcreme, Tomatenmark und Brühepulver zu einer Soße verrühren und zum Hähnchen geben.', 'Paprika und Tomaten zugeben und kurz köcheln lassen.', 'Basilikum fein hacken und unterrühren.'],
      adaptations: [], notes: ['Große Portionen: 300 g Fleisch pro Person laut Rezept.'], tags: ['Pfanne', 'Reis']
    },
    {
      id: 'frikadellen', name: 'Frikadellen', cuisine: 'Deutsch', type: 'm', servings: 4, minutes: 30, devices: ['Herd'], emoji: '🍔',
      source: { site: 'Kitchen Stories', url: 'https://www.kitchenstories.com/de/rezepte/frikadellen-zubereiten', title: 'Frikadellen zubereiten', rating: 4.6, votes: 30 },
      items: [I('Hackfleisch', 500, 'g'), I('Brot', 50, 'g', 'Brötchen'), I('Milch', 100, 'ml'), I('Zwiebel', 1, 'Stück'), I('Petersilie', 20, 'g'), I('Paprikapulver', 1, 'TL'), I('Majoran', 2, 'TL'),
        I('Senf', 1, 'EL'), I('Eier', 1, 'Stück'), I('Öl', 120, 'ml', 'Pflanzenöl zum Braten'), NB('Salz'), NB('Pfeffer')],
      steps: [], manual: [500, 42, 12, 30],
      adaptations: [], notes: ['Die Zubereitung zeigt Kitchen Stories nur im Video – bitte dort ansehen und die Schritte im Entwurf ergänzen.', 'Nährwerte pro Portion laut Kitchen Stories: 500 kcal, 42 g Eiweiß, 12 g KH, 30 g Fett.', 'Beilage im Rezept offen (z. B. Kartoffeln).'], tags: ['Hack', 'Hausmannskost']
    },
    {
      id: 'energy-balls-erdnuss', name: 'Energy Balls mit Erdnussmus', cuisine: 'Snack', type: 's', servings: 24, minutes: 15, devices: [], emoji: '🥜',
      missingDevices: ['Mixer/Zerkleinerer'],
      source: { site: 'EAT SMARTER', url: 'https://eatsmarter.de/rezepte/energy-balls-mit-erdnussmus', title: 'Energy Balls mit Erdnussmus', rating: 5, votes: 2 },
      items: [I('Dattel', 160, 'g', 'getrocknet, entsteint'), I('Erdnussmus', 60, 'g', 'ungesüßt'), I('Haferflocken', 110, 'g'), I('Leinsamen', 15, 'g', '1 EL geschrotet'), NB('Salz', '1 Prise'),
        I('Erdnüsse', 40, 'g', 'gehackt'), I('Kakao-Nibs', 20, 'g'), I('Kokosraspel', 15, 'g', '3 EL zum Wälzen')],
      steps: ['Datteln 10 Min. in warmem Wasser einweichen, abgießen und etwas Einweichwasser aufheben.', 'Datteln, Erdnussmus und 2 EL Einweichwasser fein pürieren; Haferflocken, Leinsamen und Salz zu einem klebrigen, formbaren Teig unterarbeiten.', 'Erdnüsse hacken und mit den Kakao-Nibs unterkneten; walnussgroße Kugeln formen.', 'In Kokosraspeln wälzen und 30 Min. im Kühlschrank fest werden lassen.'],
      adaptations: [], notes: ['Ergibt 24 Stück – 1 Portion = 1 Kugel.', 'Zusätzlich 30 Min. kühlen.', 'Nur 2 Bewertungen auf der Originalseite.'], tags: ['Snack', 'ohne Backen']
    }
  ]
});
})(typeof window !== 'undefined' ? window : globalThis);
