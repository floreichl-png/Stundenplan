/* DayFlow · Körper: welche Muskeln das 3D-Modell enthält und zu welcher Gruppe sie gehören.
   Wird von der App und von tools/build_body.mjs gelesen. Ohne DOM.
   Zeile: Schlüssel | Gruppe | deutscher Name | lateinischer Name | Aufgabe | Quellstrukturen (Z-Anatomy, ohne Seitenkürzel)
   „*“ vor dem Schlüssel = liegt tief (bleibt in der Ansicht „Tiefe Muskeln“ stehen), „!“ = Mittellinie, keine Seite. */
(function (root) {
'use strict';
const TABLE = `
kaumuskel|kiefer|Großer Kaumuskel|M. masseter|Schließt den Kiefer kräftig.|superficial_part_of_masseter,deep_part_of_masseter
schlaefe|kiefer|Schläfenmuskel|M. temporalis|Schließt den Kiefer und zieht ihn zurück.|temporalis_muscle
*fluegel|kiefer|Flügelmuskeln|Mm. pterygoidei|Schieben den Kiefer vor und zur Seite.|medial_pterygoid_muscle,inferior_head_of_lateral_pterygoid_muscle,superior_head_of_lateral_pterygoid_muscle
mimik|kiefer|Mimische Muskeln|Mm. faciei|Bewegen Augen, Nase und Mund.|bucinator,corrugator_supercilii,depressor_anguli_oris,depressor_labii_inferioris,levator_anguli_oris,levator_labii_superioris,levator_nasolabialis,mentalis_muscle,nasalis_muscle,orbicularis_oris_muscle,orbital_part_of_orbicularis_oculi,palpebral_part_of_orbicularis_oculi,procerus_muscle,risorius_muscle,zygomaticus_major_muscle,zygomaticus_minor_muscle
stirn|kiefer|Stirn- und Hinterkopfmuskel|M. occipitofrontalis|Hebt die Augenbrauen und bewegt die Kopfhaut.|frontalis_muscle,occipitalis_muscle,temporoparietalis_muscle,epicranial_aponeurosis
kopfwender|nacken|Kopfwender|M. sternocleidomastoideus|Dreht und neigt den Kopf.|sternocleidomastoid_muscle
*treppen|nacken|Treppenmuskeln|Mm. scaleni|Neigen den Hals zur Seite und heben die oberen Rippen.|scalenus_anterior_muscle,scalenus_medius_muscle,scalenus_posterior_muscle
riemen|nacken|Riemenmuskeln|Mm. splenii|Strecken und drehen Kopf und Hals.|splenius_capitis_muscle,splenius_colli_muscle
*tiefnacken|nacken|Kurze Nackenmuskeln|Mm. suboccipitales|Steuern den Kopf fein auf den obersten Wirbeln.|obliquus_inferior_capitis_muscle,obliquus_superior_capitis_muscle,rectus_posterior_major_capitis_muscle,rectus_posterior_minor_capitis_muscle,semispinalis_colli_muscle,longissimus_capitis_muscle,longissimus_colli_muscle,multifidus_colli_muscle,spinalis_capitis_muscle,spinalis_colli_muscle,interspinales_colli_muscles
*tiefhals|nacken|Tiefe Halsbeuger|M. longus colli, M. longus capitis|Halten den Hals aufrecht und stabil.|longus_capitis_muscle,longus_colli_muscle,rectus_anterior_capitis_muscle,rectus_lateralis_capitis_muscle
zungenbein|nacken|Zungenbeinmuskeln|Mm. infrahyoidei, Mm. suprahyoidei|Helfen beim Schlucken und Sprechen.|omohyoid_muscle,sternohyoid_muscle,sternothyroid_muscle,thyrohyoid_muscle,anterior_belly_of_digastric_muscle,posterior_belly_of_digastric_muscle,intermediate_tendon_of_digastric_muscle,geniohyoid_muscle,mylohyoid_muscle,stylohyoid_muscle
trapezoben|trapez|Trapezmuskel, oberer Teil|M. trapezius, Pars descendens|Hebt die Schulter und dreht das Schulterblatt.|descending_part_of_trapezius_muscle
trapezmitte|trapez|Trapezmuskel, mittlerer Teil|M. trapezius, Pars transversa|Zieht das Schulterblatt zur Wirbelsäule.|transverse_part_of_trapezius_muscle
trapezunten|trapez|Trapezmuskel, unterer Teil|M. trapezius, Pars ascendens|Zieht das Schulterblatt nach unten.|ascending_part_of_trapezius_muscle
*rauten|trapez|Rautenmuskeln|Mm. rhomboidei|Ziehen die Schulterblätter zusammen.|rhomboid_major_muscle,rhomboid_minor_muscle
*schulterheber|trapez|Schulterblattheber|M. levator scapulae|Hebt das Schulterblatt und neigt den Hals.|levator_scapulae
deltavorn|schulter|Deltamuskel, vorderer Teil|M. deltoideus, Pars clavicularis|Hebt den Arm nach vorn.|clavicular_part_of_deltoid_muscle
deltamitte|schulter|Deltamuskel, mittlerer Teil|M. deltoideus, Pars acromialis|Hebt den Arm zur Seite.|acromial_part_of_deltoid_muscle
deltahinten|schulter|Deltamuskel, hinterer Teil|M. deltoideus, Pars spinalis|Zieht den Arm nach hinten.|scapular_spinal_part_of_deltoid_muscle
*supra|rotatoren|Obergrätenmuskel|M. supraspinatus|Leitet das seitliche Heben des Arms ein.|supraspinatus_muscle
*infra|rotatoren|Untergrätenmuskel|M. infraspinatus|Dreht den Arm nach außen.|infraspinatus_muscle
*teresminor|rotatoren|Kleiner Rundmuskel|M. teres minor|Dreht den Arm nach außen.|teres_minor_muscle
*subscap|rotatoren|Unterschulterblattmuskel|M. subscapularis|Dreht den Arm nach innen.|subscapularis_muscle
brustoben|brust|Großer Brustmuskel, oberer Teil|M. pectoralis major, Pars clavicularis|Hebt den Arm nach vorn oben.|clavicular_head_of_pectoralis_major_muscle
brustmitte|brust|Großer Brustmuskel, mittlerer Teil|M. pectoralis major, Pars sternocostalis|Zieht den Arm vor den Körper.|sternocostal_head_of_pectoralis_major_muscle
brustunten|brust|Großer Brustmuskel, unterer Teil|M. pectoralis major, Pars abdominalis|Zieht den Arm nach unten.|abdominal_part_of_pectoralis_major_muscle
*brustklein|brust|Kleiner Brustmuskel|M. pectoralis minor|Zieht das Schulterblatt nach vorn unten.|pectoralis_minor_muscle,subclavius_muscle
lat|lat|Breiter Rückenmuskel|M. latissimus dorsi|Zieht den Arm nach hinten und unten.|latissimus_dorsi_muscle
teresmajor|lat|Großer Rundmuskel|M. teres major|Unterstützt den Latissimus.|teres_major_muscle
*longissimus|ruecken|Längster Rückenmuskel|M. longissimus thoracis|Streckt die Wirbelsäule.|longissimus_thoracis_muscle
*iliocostalis|ruecken|Darmbein-Rippen-Muskel|M. iliocostalis|Streckt und neigt den Rumpf.|iliocostalis_lumborum_muscle,iliocostalis_thoracis_muscle
*multifidus|ruecken|Vielgefiederte Muskeln|Mm. multifidi, Mm. rotatores|Stabilisieren Wirbel für Wirbel.|multifidus_lumborum_muscle,multifidus_thoracis_muscle,rotatores,semispinalis_thoracis_muscle,spinalis_thoracis_muscle,interspinales_lumborum_muscles,interspinales_thoracis_muscles
*lendenviereck|ruecken|Quadratischer Lendenmuskel|M. quadratus lumborum|Neigt den Rumpf und hält das Becken.|quadratus_lumborum_muscle
*saegehinten|ruecken|Hintere Sägemuskeln|Mm. serrati posteriores|Bewegen die Rippen beim Atmen.|serratus_posterior_inferior_muscle,serratus_posterior_superior_muscle
bauchgerade|bauch|Gerader Bauchmuskel|M. rectus abdominis|Beugt den Rumpf und richtet das Becken auf.|rectus_abdominis_muscle,pyramidalis_muscle
!linea|bauch|Weiße Linie|Linea alba|Sehnenstreifen in der Mitte des Bauchs.|linea_alba
*bauchquer|bauch|Querer Bauchmuskel|M. transversus abdominis|Spannt den Bauch wie ein Gürtel.|transversus_abdominis_muscle
schraegaussen|flanke|Äußerer schräger Bauchmuskel|M. obliquus externus abdominis|Dreht und neigt den Rumpf.|external_abdominal_oblique_muscle
*schraeginnen|flanke|Innerer schräger Bauchmuskel|M. obliquus internus abdominis|Dreht und neigt den Rumpf.|internal_abdominal_oblique_muscle
saegevorn|flanke|Vorderer Sägemuskel|M. serratus anterior|Hält das Schulterblatt am Brustkorb.|serratus_anterior_muscle
*!zwerchfell|atmung|Zwerchfell|Diaphragma|Wichtigster Muskel beim Einatmen.|diaphragm
*rippen|atmung|Zwischenrippenmuskeln|Mm. intercostales|Heben und senken die Rippen.|external_intercostal_muscles,internal_intercostal_muscles,transversus_thoracis_muscle
bizepslang|bizeps|Bizeps, langer Kopf|M. biceps brachii, Caput longum|Beugt den Ellenbogen und dreht die Handfläche nach oben.|long_head_of_biceps_brachii
bizepskurz|bizeps|Bizeps, kurzer Kopf|M. biceps brachii, Caput breve|Beugt den Ellenbogen und dreht die Handfläche nach oben.|short_head_of_biceps_brachii
*armbeuger|bizeps|Armbeuger|M. brachialis|Kräftigster Beuger im Ellenbogen.|brachialis_muscle
*hakenarm|bizeps|Hakenarmmuskel|M. coracobrachialis|Führt den Arm an den Körper.|coracobrachialis_muscle
trizepslang|trizeps|Trizeps, langer Kopf|M. triceps brachii, Caput longum|Streckt den Ellenbogen und zieht den Arm nach hinten.|long_head_of_triceps_brachii
trizepsaussen|trizeps|Trizeps, seitlicher Kopf|M. triceps brachii, Caput laterale|Streckt den Ellenbogen.|lateral_head_of_triceps_brachii
trizepsinnen|trizeps|Trizeps, innerer Kopf|M. triceps brachii, Caput mediale|Streckt den Ellenbogen.|medial_head_of_triceps_brachii,anconeus_muscle
handbeuger|unterarmbeuger|Handbeuger|Mm. flexores carpi, M. palmaris longus|Beugen das Handgelenk.|flexor_carpi_radialis,humeral_head_of_flexor_carpi_ulnaris,ulnar_head_of_flexor_carpi_ulnaris,palmaris_longus_muscle
*fingerbeuger|unterarmbeuger|Fingerbeuger|Mm. flexores digitorum|Beugen die Finger und geben Griffkraft.|flexor_digitorum_profundus,flexor_pollicis_longus,humero_ulnar_head_of_flexor_digitorum_superficialis,radial_head_of_flexor_digitorum_superficialis
einwaerts|unterarmbeuger|Einwärtsdreher|M. pronator teres, M. pronator quadratus|Drehen die Handfläche nach unten.|superficial_head_of_pronator_teres,deep_head_of_pronator_teres,pronator_quadratus
oberarmspeiche|unterarmstrecker|Oberarmspeichenmuskel|M. brachioradialis|Beugt den Ellenbogen in Mittelstellung.|brachioradialis_muscle
handstrecker|unterarmstrecker|Handstrecker|Mm. extensores carpi|Strecken das Handgelenk.|extensor_carpi_radialis_brevis,extensor_carpi_radialis_longus,humeral_head_of_extensor_carpi_ulnaris,ulnar_head_of_extensor_carpi_ulnaris
fingerstrecker|unterarmstrecker|Fingerstrecker|Mm. extensores digitorum|Strecken die Finger.|extensor_digitorum,extensor_digiti_minimi,extensor_indicis
*daumenstrecker|unterarmstrecker|Daumenstrecker und Auswärtsdreher|Mm. extensores pollicis, M. supinator|Strecken den Daumen und drehen den Unterarm.|abductor_pollicis_longus,extensor_pollicis_brevis,extensor_pollicis_longus,supinator
daumenballen|hand|Daumenballen|Thenar|Bewegt den Daumen zum Greifen.|abductor_pollicis_brevis,deep_head_of_flexor_pollicis_brevis,superficial_head_of_flexor_pollicis_brevis,opponens_pollicis_muscle,oblique_head_of_adductor_pollicis,transverse_head_of_adductor_pollicis
kleinfinger|hand|Kleinfingerballen|Hypothenar|Bewegt den kleinen Finger.|abductor_digiti_minimi_of_hand,flexor_digiti_minimi_of_hand,opponens_digiti_minimi_muscle_of_hand
handbinnen|hand|Mittelhandmuskeln|Mm. interossei, Mm. lumbricales|Spreizen und schließen die Finger.|dorsal_interossei_muscles_of_hand,palmar_interossei_muscles,lumbrical_muscles_of_hand,palmar_aponeurosis
*psoas|hueftbeuger|Großer Lendenmuskel|M. psoas major|Hebt das Bein, stärkster Hüftbeuger.|psoas_major
*iliacus|hueftbeuger|Darmbeinmuskel|M. iliacus|Hebt das Bein zusammen mit dem Psoas.|iliacus_muscle
sartorius|hueftbeuger|Schneidermuskel|M. sartorius|Beugt Hüfte und Knie, dreht das Bein nach außen.|sartorius_muscle
gluteusmax|gesaess|Großer Gesäßmuskel|M. gluteus maximus|Streckt die Hüfte, stärkster Antrieb nach vorn.|gluteus_maximus_muscle
gluteusmed|gesaess|Mittlerer Gesäßmuskel|M. gluteus medius|Hält das Becken auf einem Bein gerade.|gluteus_medius_muscle
*gluteusmin|gesaess|Kleiner Gesäßmuskel|M. gluteus minimus|Hält das Becken auf einem Bein gerade.|gluteus_minimus_muscle
tfl|gesaess|Schenkelbindenspanner mit Sehnenplatte|M. tensor fasciae latae, Tractus iliotibialis|Stabilisiert Hüfte und Knie an der Außenseite.|tensor_fasciae_latae,iliotibial_tract
*piriformis|tiefhuefte|Birnenförmiger Muskel|M. piriformis|Dreht das Bein nach außen, liegt nah am Ischiasnerv.|piriformis_muscle
*hueftrotatoren|tiefhuefte|Kurze Hüftdreher|Mm. gemelli, Mm. obturatorii, M. quadratus femoris|Drehen das Bein und zentrieren das Hüftgelenk.|inferior_gemellus_muscle,superior_gemellus_muscle,obturator_internus,obturator_externus,quadratus_femoris_muscle
rectusfem|quadrizeps|Gerader Oberschenkelmuskel|M. rectus femoris|Streckt das Knie und beugt die Hüfte.|rectus_femoris_muscle
vastuslat|quadrizeps|Äußerer Schenkelmuskel|M. vastus lateralis|Streckt das Knie.|vastus_lateralis_muscle
vastusmed|quadrizeps|Innerer Schenkelmuskel|M. vastus medialis|Streckt das Knie und führt die Kniescheibe.|vastus_medialis_muscle
*vastusint|quadrizeps|Mittlerer Schenkelmuskel|M. vastus intermedius|Streckt das Knie.|vastus_intermedius_muscle
adduktorlang|adduktoren|Langer Anzieher|M. adductor longus|Zieht das Bein nach innen, am häufigsten gezerrt.|adductor_longus
*adduktorkurz|adduktoren|Kurzer Anzieher|M. adductor brevis|Zieht das Bein nach innen.|adductor_brevis
*adduktorgross|adduktoren|Großer Anzieher|M. adductor magnus|Zieht das Bein nach innen und streckt die Hüfte.|adductor_magnus,adductor_minimus
gracilis|adduktoren|Schlanker Muskel|M. gracilis|Zieht das Bein nach innen und beugt das Knie.|gracilis_muscle
kamm|adduktoren|Kammmuskel|M. pectineus|Zieht das Bein nach innen und beugt die Hüfte.|pectineus_muscle
bizepsfemlang|hamstrings|Beinbizeps, langer Kopf|M. biceps femoris, Caput longum|Streckt die Hüfte und beugt das Knie. Im Sprint am häufigsten verletzt.|long_head_of_biceps_femoris
*bizepsfemkurz|hamstrings|Beinbizeps, kurzer Kopf|M. biceps femoris, Caput breve|Beugt das Knie.|short_head_of_biceps_femoris
semitend|hamstrings|Halbsehnenmuskel|M. semitendinosus|Streckt die Hüfte und beugt das Knie. Arbeitet beim Nordic Curl stark mit.|semitendinosus_muscle
semimem|hamstrings|Halbmembranöser Muskel|M. semimembranosus|Streckt die Hüfte und beugt das Knie.|semimembranosus_muscle
tibant|schienbein|Vorderer Schienbeinmuskel|M. tibialis anterior|Zieht den Fuß nach oben.|tibialis_anterior_muscle
zehenstrecker|schienbein|Lange Zehenstrecker|M. extensor digitorum longus, M. extensor hallucis longus|Heben die Zehen.|extensor_digitorum_longus,tendon_of_extensor_digitorum_longus,extensor_hallucis_longus,fibularis_tertius_muscle
wadenbein|schienbein|Wadenbeinmuskeln|Mm. fibulares|Stabilisieren das Sprunggelenk außen.|fibularis_longus_muscle,fibularis_brevis_muscle
gastroinnen|wade|Zwillingswadenmuskel, innerer Kopf|M. gastrocnemius, Caput mediale|Drückt den Fuß ab. Hier reißt die Wade am häufigsten.|medial_head_of_gastrocnemius
gastroaussen|wade|Zwillingswadenmuskel, äußerer Kopf|M. gastrocnemius, Caput laterale|Drückt den Fuß ab und beugt das Knie.|lateral_head_of_gastrocnemius
soleus|wade|Schollenmuskel|M. soleus|Ausdauernder Abdruckmuskel, arbeitet auch bei gebeugtem Knie.|soleus_muscle,plantaris_muscle
*tibpost|wade|Hinterer Schienbeinmuskel|M. tibialis posterior|Stützt das Fußgewölbe.|tibialis_posterior_muscle
*zehenbeuger|wade|Lange Zehenbeuger|M. flexor hallucis longus, M. flexor digitorum longus|Krallen die Zehen und helfen beim Abdruck.|flexor_hallucis_longus,flexor_digitorum_longus
*kniekehle|wade|Kniekehlenmuskel|M. popliteus|Entriegelt das gestreckte Knie.|popliteus_muscle
achilles|achilles|Achillessehne|Tendo calcaneus|Überträgt die Kraft der Wade auf die Ferse und federt.|calcaneal_tendon
plantarfaszie|fuss|Plantarfaszie|Aponeurosis plantaris|Spannt das Fußgewölbe wie eine Bogensehne.|plantar_aponeurosis
fusssohle|fuss|Fußsohlenmuskeln|Mm. plantares|Halten das Gewölbe und versteifen den Fuß beim Abdruck.|abductor_digiti_minimi_of_foot,abductor_hallucis,oblique_head_of_adductor_hallucis,transverse_head_of_adductor_hallucis,flexor_digiti_minimi_of_foot,flexor_digitorum_brevis,lateral_head_of_flexor_hallucis_brevis,medial_head_of_flexor_hallucis_brevis,lumbrical_muscles_of_foot,plantar_interossei_muscles,quadratus_plantae_muscle,opponens_digiti_minimi_muscle_of_foot
fussruecken|fuss|Fußrückenmuskeln|Mm. dorsales pedis|Heben die Zehen und spreizen sie.|dorsal_interossei_muscles_of_foot,extensor_digitorum_brevis,extensor_hallucis_brevis`;

const PARTS = TABLE.trim().split('\n').map((line, i) => {
  const [head, group, de, la, fn, src] = line.split('|');
  const flags = head.match(/^[*!]*/)[0];
  return { index: i, key: head.slice(flags.length), group, de, la, fn, src: src.split(','), deep: flags.includes('*'), mid: flags.includes('!') };
});
const api = { PARTS, byKey: Object.fromEntries(PARTS.map(p => [p.key, p])), ofGroup: g => PARTS.filter(p => p.group === g) };
root.DF = root.DF || {};
root.DF.bodyParts = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
