/* DayFlow · leichte Gamification. Alles wird aus echten Daten abgeleitet (abgehakte Mahlzeiten,
   Eiweißziel, Planung, Reinschauen, Lernen) – nichts wird hochgezählt. Wer einen Haken
   zurücknimmt, verliert genau diese Punkte; doppelte Punkte gibt es nicht. Ohne DOM, testbar. */
(function (root) {
'use strict';

const req = name => (typeof require === 'function' ? require('./' + name + '.js') : null);
const tt = () => (root.DF && root.DF.tt) || req('timetable');
const foodApi = () => (root.DF && root.DF.food) || req('food');

const XP = { meal: 10, allDone: 30, protein: 20, checkin: 5, study: 15, plan: 10 };
const NAMES = ['Startblock', 'Antritt', 'Beschleunigung', 'Topspeed', 'Zielgerade', 'Bestzeit', 'Rekord', 'Champion', 'Weltklasse', 'Legende'];
const ROMAN = ['', '', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/** XP, ab denen ein Level beginnt: 0, 100, 300, 600, 1000, … (100 · n · (n − 1) / 2) */
function threshold(level) { return 50 * level * (level - 1); }
function levelName(level) {
  if (level <= NAMES.length) return NAMES[level - 1];
  const extra = level - NAMES.length + 1;
  return 'Legende ' + (ROMAN[extra] || extra);
}
function levelFor(xp) {
  let level = 1;
  while (threshold(level + 1) <= xp) level++;
  const from = threshold(level), to = threshold(level + 1);
  return { level, name: levelName(level), from, to, progress: Math.round(((xp - from) / (to - from)) * 1000) / 1000 };
}

const BADGES = [
  { id: 'first', icon: 'check', title: 'Erster Haken', desc: 'Die erste Mahlzeit abgehakt.' },
  { id: 'fullday', icon: 'circle', title: 'Volle Runde', desc: 'An einem Tag alle geplanten Mahlzeiten abgehakt.' },
  { id: 'streak7', icon: 'flame', title: 'Wochenserie', desc: '7 Tage in Folge das Tagesziel erreicht.' },
  { id: 'streak30', icon: 'flame2', title: 'Monatsserie', desc: '30 Tage in Folge das Tagesziel erreicht.' },
  { id: 'protein10', icon: 'bolt', title: 'Eiweißprofi', desc: 'An 10 Tagen das Eiweißziel erreicht.' },
  { id: 'early5', icon: 'sunrise', title: 'Frühstarter', desc: 'Fünfmal vor 7 Uhr reingeschaut.' },
  { id: 'study3', icon: 'book', title: 'Gut vorbereitet', desc: 'An drei Tagen für eine Arbeit gelernt.' },
  { id: 'planner5', icon: 'calendar', title: 'Vorausplaner', desc: 'Fünfmal den nächsten Tag fertig geplant.' },
  { id: 'free', icon: 'coffee', title: 'Freistunde', desc: 'Die erste ausgefallene Stunde entdeckt.' },
  { id: 'level5', icon: 'flag', title: 'Zielgerade', desc: 'Level 5 erreicht.' },
  { id: 'level10', icon: 'crown', title: 'Legende', desc: 'Level 10 erreicht.' }
];

function nth(list, n) { return list.length >= n ? list[n - 1] : null; }

/**
 * Wertet alles aus. Eingaben: FF (FoodFlow-Kern), food (DF.food.read(...) oder null), df (DayFlow-Zustand),
 * tt (Stundenplan oder null), today ('JJJJ-MM-TT'), now (Date).
 */
function evaluate({ FF, food, df, tt: T, today, now }) {
  const g = (df && df.game) || {};
  const checkins = g.checkins || {}, study = g.study || {}, latched = g.latch || {}, earned = g.badges || {};
  const T_ = tt(), F_ = foodApi();
  const tomorrow = T_.addDays(today, 1);

  // „Morgen geplant“ rastet ein, sobald es einmal erreicht ist
  const latch = {};
  let planNow = null;
  if (food) {
    planNow = F_.planStatus(food, FF, tomorrow);
    if (planNow.total > 0 && planNow.planned === planNow.total && !(latched[today] && latched[today].plan)) latch[today] = { plan: true };
  }

  const keys = new Set([today, ...Object.keys(checkins), ...Object.keys(study), ...Object.keys(latched)]);
  if (food) for (const k of Object.keys(food.state.eaten)) keys.add(k.slice(0, 10));
  const days = {};
  for (const key of [...keys].sort()) {
    if (key > today) continue; // Zukunft zählt nicht
    const d = {
      xp: 0, meals: 0, done: 0, allDone: false, protein: 0, proteinGoal: 0, proteinHit: false,
      checkin: !!checkins[key], early: !!checkins[key] && checkins[key] < '07:00', study: !!study[key],
      plan: !!((latched[key] && latched[key].plan) || (latch[key] && latch[key].plan))
    };
    if (food) {
      const t = FF.dayTotals(food.state, food.byId, key, food.imap);
      d.meals = t.meals; d.done = t.done;
      d.allDone = t.meals >= 2 && t.done === t.meals;
      d.protein = Math.round(t.eaten[1]);
      d.proteinGoal = FF.goals(food.state, key).p;
      d.proteinHit = t.done > 0 && d.protein >= d.proteinGoal;
    }
    d.xp = XP.meal * d.done + (d.allDone ? XP.allDone : 0) + (d.proteinHit ? XP.protein : 0)
      + (d.checkin ? XP.checkin : 0) + (d.study ? XP.study : 0) + (d.plan ? XP.plan : 0);
    days[key] = d;
  }
  const sorted = Object.keys(days).sort();
  const xp = sorted.reduce((a, k) => a + days[k].xp, 0);

  // Serie: aufeinanderfolgende Tage mit erreichtem Tagesziel
  let best = 0, run = 0, prev = null;
  const streakDates = {};
  for (const k of sorted) {
    if (!days[k].allDone) continue;
    run = prev && T_.addDays(prev, 1) === k ? run + 1 : 1;
    prev = k; best = Math.max(best, run);
    if (!streakDates[run]) streakDates[run] = k;
  }
  const todayDone = !!(days[today] && days[today].allDone);
  let current = 0;
  for (let k = todayDone ? today : T_.addDays(today, -1); days[k] && days[k].allDone; k = T_.addDays(k, -1)) current++;

  // Quests für heute
  const td = days[today];
  const quests = [];
  if (!food) quests.push({ id: 'meals', title: 'FoodFlow einrichten', detail: 'Essensplan anlegen oder Sicherung importieren', progress: 0, done: false, xp: 0, action: 'food' });
  else if (!td.meals) quests.push({ id: 'meals', title: 'Mahlzeiten planen', detail: 'Für heute ist noch nichts geplant', progress: 0, done: false, xp: XP.meal, action: 'food' });
  else quests.push({ id: 'meals', title: 'Alle Mahlzeiten abhaken', detail: `${td.done} von ${td.meals}`, progress: td.done / td.meals, done: td.allDone, xp: XP.meal * td.meals + XP.allDone, action: 'food' });
  if (food) quests.push({ id: 'protein', title: 'Eiweißziel erreichen', detail: `${td.protein} von ${td.proteinGoal} g`, progress: td.proteinGoal ? Math.min(1, td.protein / td.proteinGoal) : 0, done: td.proteinHit, xp: XP.protein, action: 'food' });
  const exam = T ? T_.upcomingExams(T, now).find(x => x.days <= 7) : null;
  if (exam) {
    const when = exam.days === 0 ? 'heute' : exam.days === 1 ? 'morgen' : `in ${exam.days} Tagen`;
    quests.push({ id: 'study', title: `Für ${exam.subject} lernen`, detail: `${exam.kind || 'Arbeit'} ${when}`, progress: td.study ? 1 : 0, done: td.study, xp: XP.study, action: 'study', exam });
  } else if (food) {
    quests.push({ id: 'plan', title: 'Morgen planen', detail: planNow.total ? `${planNow.planned} von ${planNow.total} Mahlzeiten geplant` : 'Morgen ist nichts vorgesehen', progress: planNow.total ? planNow.planned / planNow.total : 1, done: td.plan, xp: XP.plan, action: 'food' });
  }

  // Abzeichen: Datum, an dem die Bedingung erstmals erfüllt war
  const when = {
    first: sorted.find(k => days[k].done > 0) || null,
    fullday: sorted.find(k => days[k].allDone) || null,
    streak7: streakDates[7] || null,
    streak30: streakDates[30] || null,
    protein10: nth(sorted.filter(k => days[k].proteinHit), 10),
    early5: nth(sorted.filter(k => days[k].early), 5),
    study3: nth(sorted.filter(k => days[k].study), 3),
    planner5: nth(sorted.filter(k => days[k].plan), 5),
    free: T ? (T.lessons.find(l => l.kind === 'cancelled' && l.date <= today) || {}).date || null : null,
    level5: null, level10: null
  };
  let cum = 0;
  for (const k of sorted) {
    cum += days[k].xp;
    if (!when.level5 && cum >= threshold(5)) when.level5 = k;
    if (!when.level10 && cum >= threshold(10)) when.level10 = k;
  }
  const badges = BADGES.map(b => ({ ...b, earned: earned[b.id] || when[b.id] || null }));
  const newBadges = BADGES.filter(b => !earned[b.id] && when[b.id]).map(b => ({ id: b.id, date: when[b.id] }));

  return { xp, level: levelFor(xp), streak: { current, best, todayDone }, days, today: td, quests, badges, newBadges, latch };
}

const api = { XP, BADGES, levelFor, threshold, evaluate };
root.DF = root.DF || {};
root.DF.game = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
