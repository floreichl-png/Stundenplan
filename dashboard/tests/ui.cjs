// DayFlow-Oberflächentests im echten Browser (Chromium über Playwright).
// Aufruf im Repository-Stamm: `node dashboard/tests/ui.cjs` (braucht das npm-Paket playwright).
// Andere Browser-Engine: BROWSER=webkit node dashboard/tests/ui.cjs
// Startet einen eigenen kleinen Webserver für dashboard/web und liefert die Testkalender als Feed aus.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const engine = process.env.BROWSER || 'chromium';
const launcher = require('playwright')[engine];

const WEB = path.join(__dirname, '..', 'web');
const FIX = path.join(__dirname, 'fixtures');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.ics': 'text/calendar; charset=utf-8' };
const NOW = '2026-12-14T10:40';

function serve() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    let file;
    if (url.pathname === '/feed/Stundenplan.ics') file = path.join(FIX, 'sample.ics');
    else if (url.pathname === '/feed/Stundenplan-arbeiten.ics') file = path.join(FIX, 'sample-arbeiten.ics');
    else file = path.join(WEB, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(WEB) && !file.startsWith(FIX)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('nicht gefunden'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const tests = [];
const only = process.argv[2] || '';
function test(name, fn) { tests.push({ name, fn }); }
function ok(cond, msg) { if (!cond) throw new Error(msg || 'Bedingung nicht erfüllt'); }
function eq(a, b, msg) {
  const ja = JSON.stringify(a), jb = JSON.stringify(b);
  if (ja !== jb) throw new Error((msg ? msg + ': ' : '') + 'erwartet ' + jb + ', erhalten ' + ja);
}

let BASE = '';
let browser;
/** Neue Seite mit leerem Speicher; Konsolenfehler werden gesammelt und am Ende geprüft. */
async function open(query, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Europe/Berlin', locale: 'de-DE', acceptDownloads: true });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('console', m => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', e => page.errors.push(e.message));
  await page.goto(BASE + '/index.html' + query);
  await page.waitForFunction(() => window.DF && DF.app && DF.app._state && DF.app._state.view);
  await page.waitForTimeout(opts.wait || 400);
  return page;
}
async function done(page) {
  let errs = page.errors.concat(await page.evaluate(() => DF.app.errors.slice()));
  await page.context().close();
  // Rechner ohne Grafikkarte (GitHub-Macs): WebKit meldet dort jeden WebGL-Kontext als verloren
  if (engine === 'webkit') errs = errs.filter(e => e !== 'WebGL: context lost.');
  eq(errs, [], 'keine Fehler in der Konsole');
}
const snap = page => page.evaluate(() => DF.app.snapshot());
const food = page => page.evaluate(() => JSON.parse(localStorage.getItem('foodflow-v2') || 'null'));
const frame = page => page.frame({ url: /foodflow\/index\.html/ });

/* ---------------- Heute ---------------- */
test('Heute: Mahlzeit abhaken gibt XP, schreibt FoodFlow-Daten und lässt sich zurücknehmen', async () => {
  const page = await open(`?demo=1&now=${NOW}`);
  const before = await snap(page);
  const tick = page.locator('.tick[aria-pressed="false"]').first();
  const k = await tick.getAttribute('data-k');
  // Die Animation ist kurz: mitschreiben statt nach fester Zeit nachsehen (langsame CI-Rechner)
  await page.evaluate(() => { new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('fly')) window._fly = true; }))).observe(document.body, { childList: true, subtree: true }); });
  await tick.click();
  await page.waitForTimeout(250);
  const after = await snap(page);
  eq(after.xp - before.xp, 10, '+10 XP');
  ok(await page.locator(`.tick[data-k="${k}"][aria-pressed="true"]`).count() === 1, 'Häkchen sichtbar');
  ok(await page.evaluate(() => window._fly === true), '„+10 XP“ fliegt hoch');
  const f = await food(page);
  const entry = f.eaten['2026-12-14:' + k];
  ok(entry && entry.id && entry.name && entry.portions > 0, 'in FoodFlow gespeichert wie bei FoodFlows „gegessen“: ' + JSON.stringify(entry));
  await page.locator(`.tick[data-k="${k}"]`).click();
  await page.waitForTimeout(250);
  eq((await snap(page)).xp, before.xp, 'zurückgenommen = XP wieder weg');
  await done(page);
});

test('Heute: Lernen für die Arbeit abhaken gibt 15 XP', async () => {
  const page = await open(`?demo=1&now=${NOW}`);
  const before = await snap(page);
  await page.locator('[data-action="study"]').first().click();
  await page.waitForTimeout(250);
  eq((await snap(page)).xp - before.xp, 15);
  await done(page);
});

test('Heute: Arbeit öffnet Details, Esc schließt', async () => {
  const page = await open(`?demo=1&now=${NOW}`);
  await page.locator('.xrow').first().click();
  await page.waitForSelector('#modal .modal, #modal [role="dialog"]', { state: 'visible' });
  ok(await page.evaluate(() => !!DF.app._state.modalExam), 'Arbeit gewählt');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  ok(await page.evaluate(() => !DF.app._state.modalExam), 'geschlossen');
  await done(page);
});

/* ---------------- Navigation ---------------- */
test('Navigation: Tastenkürzel ⌘1–5 und ⌘, wechseln die Ansicht', async () => {
  const page = await open(`?demo=1&now=${NOW}`);
  for (const [key, view] of [['2', 'week'], ['4', 'body'], ['5', 'progress'], [',', 'settings'], ['1', 'today']]) {
    await page.keyboard.press('Meta+' + key);
    await page.waitForTimeout(150);
    eq((await snap(page)).view, view, 'Meta+' + key);
  }
  await page.keyboard.press('Control+2');
  await page.waitForTimeout(150);
  eq((await snap(page)).view, 'week', 'Strg+2');
  await done(page);
});

test('Stundenplan: Woche blättern und Stunde öffnen', async () => {
  const page = await open(`?demo=1&now=${NOW}&view=week`);
  const title = () => page.locator('.page-head .sub span').first().innerText();
  const t0 = await title();
  await page.locator('[data-action="week-step"][data-n="7"]').click();
  await page.waitForTimeout(150);
  ok((await title()) !== t0, 'nächste Woche');
  await page.locator('[data-action="week-step"][data-n="0"]').click();
  await page.waitForTimeout(150);
  eq(await title(), t0, 'zurück zu dieser Woche');
  await page.locator('.blk[data-action="lesson"]').first().click();
  await page.waitForSelector('#modal:not([hidden])');
  await page.keyboard.press('Escape');
  await done(page);
});

/* ---------------- FoodFlow ---------------- */
test('Ernährung: FoodFlow läuft eingebettet und zeigt das Häkchen aus der Heute-Ansicht', async () => {
  const page = await open(`?demo=1&now=${NOW}`);
  const k = await page.locator('.tick[aria-pressed="false"]').first().getAttribute('data-k');
  await page.locator(`.tick[data-k="${k}"]`).click();
  await page.keyboard.press('Meta+3');
  await page.waitForFunction(() => {
    const f = document.querySelector('#foodFrame iframe');
    return f && f.contentWindow && f.contentWindow.FoodFlow && f.contentWindow.FoodFlow.state;
  });
  await page.waitForTimeout(300);
  const ff = frame(page);
  ok(ff, 'FoodFlow-Rahmen');
  const eaten = await ff.evaluate(key => !!window.FoodFlow.state.eaten[key], '2026-12-14:' + k);
  eq(eaten, true, 'FoodFlow kennt das Häkchen');
  const sidebar = await ff.evaluate(() => { const s = document.querySelector('.sidebar'); return s ? getComputedStyle(s).display : 'none'; });
  eq(sidebar, 'none', 'FoodFlow-Seitenleiste ausgeblendet');
  await page.locator('[data-action="food-tab"][data-v="recipes"]').click();
  await page.waitForTimeout(300);
  eq(await ff.evaluate(() => window.FoodFlow.ui.tab), 'recipes', 'Reiter Rezepte');
  await done(page);
});

test('Ernährung: bereits geöffnetes FoodFlow übernimmt ein Häkchen aus der Heute-Ansicht (kein Überschreiben)', async () => {
  const page = await open(`?demo=1&now=${NOW}&view=food`, { wait: 900 });
  await page.waitForFunction(() => DF.app._state.frameReady);
  await page.keyboard.press('Meta+1');
  await page.waitForTimeout(200);
  const k = await page.locator('.tick[aria-pressed="false"]').first().getAttribute('data-k');
  await page.locator(`.tick[data-k="${k}"]`).click();
  await page.keyboard.press('Meta+3');
  await page.waitForFunction(key => {
    const f = document.querySelector('#foodFrame iframe');
    try { return !!f.contentWindow.FoodFlow.state.eaten[key]; } catch (e) { return false; }
  }, '2026-12-14:' + k, { timeout: 5000 });
  // FoodFlow speichert seinen Stand im Speicher (z. B. bei der nächsten eigenen Aktion): das Häkchen bleibt
  await frame(page).evaluate(() => { window.FoodFlow.ui.tab = 'plan'; window.FoodFlow.render(); });
  await page.waitForTimeout(200);
  ok((await food(page)).eaten['2026-12-14:' + k], 'Häkchen bleibt gespeichert');
  await done(page);
});

test('Ernährung: Änderung in FoodFlow erscheint sofort in der Heute-Ansicht', async () => {
  const page = await open(`?demo=1&now=${NOW}&view=food`, { wait: 900 });
  const ff = frame(page);
  await page.waitForFunction(() => DF.app._state.frameReady);
  const meal = await page.evaluate(() => DF.app._state.fday.meals.find(m => !m.eaten && !m.empty));
  ok(meal, 'offene Mahlzeit im Beispielplan');
  const k = meal.k;
  // so schreibt FoodFlow selbst beim Abhaken: gesamter Zustand unter foodflow-v2
  await ff.evaluate(m => {
    const s = JSON.parse(localStorage.getItem('foodflow-v2'));
    s.eaten['2026-12-14:' + m.k] = { name: m.name, portions: m.portions, id: m.recipeId, emoji: m.emoji };
    localStorage.setItem('foodflow-v2', JSON.stringify(s));
  }, meal);
  await page.waitForTimeout(500);
  await page.keyboard.press('Meta+1');
  await page.waitForTimeout(200);
  eq(await page.locator(`.tick[data-k="${k}"]`).getAttribute('aria-pressed'), 'true');
  await done(page);
});

/* ---------------- Einrichtung und Feed ---------------- */
test('Einführung: Name, echter Feed über die Adresse, Beispielplan', async () => {
  const page = await open(`?now=${NOW}`);
  await page.waitForSelector('#onbName');
  await page.fill('#onbName', 'Kim');
  await page.locator('[data-action="onb-next"][data-step="1"]').click();
  await page.waitForSelector('#onbUrl');
  await page.fill('#onbUrl', BASE + '/feed/Stundenplan.ics');
  await page.locator('[data-action="onb-feed"]').click();
  await page.waitForFunction(() => DF.app._state.T && DF.app._state.T.lessons.length > 0, null, { timeout: 5000 });
  await page.waitForSelector('[data-action="onb-food-demo"], [data-action="food-demo-on"]');
  await page.locator('[data-action="onb-food-demo"], [data-action="food-demo-on"]').first().click();
  await page.waitForTimeout(300);
  await page.locator('[data-action="onb-done"]').click();
  await page.waitForTimeout(300);
  const s = await snap(page);
  eq([s.view, s.feed, s.lessons > 0, s.food], ['today', 'ok', true, true]);
  ok((await page.locator('#view').innerText()).includes('Kim'), 'Begrüßung mit Name');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('dayflow-v1')).timetable.url);
  eq(stored, BASE + '/feed/Stundenplan.ics', 'Adresse gespeichert');
  ok(await page.evaluate(() => DF.app._state.T.exams.length > 0), 'Arbeiten-Kalender automatisch geladen');
  await done(page);
});

test('Einstellungen: falsche und nicht erreichbare Adresse geben verständliche Hinweise', async () => {
  const page = await open(`?now=${NOW}&view=settings`);
  await page.evaluate(() => localStorage.setItem('dayflow-v1', JSON.stringify({ onboarded: true })));
  await page.reload();
  await page.waitForSelector('#feedUrl');
  await page.fill('#feedUrl', 'kalender.ics');
  await page.locator('[data-action="feed-save"]').click();
  await page.waitForTimeout(200);
  ok((await page.locator('.toast').last().innerText()).includes('webcal://'), 'Hinweis auf das Format');
  await page.fill('#feedUrl', BASE + '/feed/gibt-es-nicht.ics');
  await page.locator('[data-action="feed-save"]').click();
  await page.waitForFunction(() => DF.app._state.feed.status === 'error', null, { timeout: 5000 });
  const msg = await page.evaluate(() => DF.app._state.feed.error || '');
  ok(/nicht gefunden|404/i.test(msg), 'Meldung bei 404: ' + msg);
  page.errors = page.errors.filter(e => !/404|Failed to load resource/.test(e)); // der 404 ist hier gewollt
  await done(page);
});

/* ---------------- Darstellung und Sicherung ---------------- */
test('Darstellung: Hell/Dunkel gilt für DayFlow und FoodFlow', async () => {
  const page = await open(`?demo=1&now=${NOW}&view=settings`);
  await page.locator('[data-action="mode"][data-v="light"]').click();
  await page.waitForTimeout(200);
  eq((await food(page)).mode, 'light', 'FoodFlow-Zustand');
  ok(await page.evaluate(() => document.documentElement.dataset.mode === 'light' || document.documentElement.classList.contains('light')), 'DayFlow hell');
  await done(page);
});

test('Sicherung: Export enthält DayFlow und FoodFlow, Import stellt beides her', async () => {
  const page = await open(`?demo=1&now=${NOW}&view=settings`);
  await page.evaluate(() => DF.app.command('nav', 'settings'));
  const [download] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => DF.app.command('export'))]);
  const file = path.join(require('node:os').tmpdir(), 'dayflow-ui-test-sicherung.json');
  await download.saveAs(file);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  eq([data.app, data.format, !!data.dayflow, !!data.foodflow], ['DayFlow', 1, true, true]);
  await page.context().close();

  const fresh = await open(`?now=${NOW}`);
  await fresh.evaluate(() => DF.app.command('import'));
  await fresh.setInputFiles('#filePick', file);
  await fresh.waitForTimeout(300);
  const yes = fresh.locator('[data-action="confirm-yes"]');
  if (await yes.count()) await yes.click();
  await fresh.waitForTimeout(500);
  const s = await snap(fresh);
  ok(s.food, 'FoodFlow-Daten wiederhergestellt');
  eq(await fresh.evaluate(() => JSON.parse(localStorage.getItem('dayflow-v1')).profile.name), 'Alex', 'DayFlow-Daten wiederhergestellt');
  await done(fresh);
});

/* ---------------- Modulare Startseite ---------------- */
const widgets = page => page.evaluate(() => JSON.parse(localStorage.getItem('dayflow-v1')).home.widgets);
const ids = async page => (await widgets(page)).map(w => w.id);
async function edit(page) { await page.locator('[data-action="w-edit"]').click(); await page.waitForSelector('.w-over'); }

test('Startseite: Modul hinzufügen, entfernen, rückgängig, bleibt nach Neustart', async () => {
  const page = await open(`?demo=1&now=${NOW}`);
  await edit(page);
  await page.locator('[data-action="w-gallery"]').click();
  await page.locator('[data-action="w-add"][data-type="water"]').click();
  await page.waitForSelector('.w[data-w="water"]');
  await page.locator('[data-action="w-remove"][data-id="quests"]').click();
  eq(await page.locator('.w[data-w="quests"]').count(), 0, 'entfernt');
  await page.locator('[data-action="w-undo"]').click();
  ok((await ids(page)).includes('quests'), 'rückgängig');
  await page.locator('[data-action="w-remove"][data-id="quests"]').click();
  await page.locator('[data-action="w-done"]').click();
  await page.reload(); await page.waitForSelector('.w[data-w="water"]');
  const l = await ids(page);
  ok(l.includes('water') && !l.includes('quests'), 'gespeichert: ' + l);
  await page.locator('[data-action="water"][data-n="1"]').click();
  eq(await page.evaluate(() => DF.app._state.df.tools.water['2026-12-14']), 4, 'Glas gezählt');
  await done(page);
});

test('Startseite: Ziehen verschiebt, Ecke ändert die Größe, Esc bricht ab', async () => {
  const page = await open(`?demo=1&now=${NOW}`);
  await edit(page);
  const box = async id => page.locator(`.w[data-w="${id}"]`).boundingBox();
  await page.waitForTimeout(500);
  const drag = async (from, to, drop = true) => { await page.mouse.move(...from); await page.mouse.down(); for (let i = 1; i <= 6; i++) { await page.mouse.move(from[0] + (to[0] - from[0]) * i / 6, from[1] + (to[1] - from[1]) * i / 6); await page.waitForTimeout(40); } await page.waitForTimeout(200); await page.mouse.move(to[0] + 1, to[1]); if (drop) await page.mouse.up(); };
  const mid = b => [b.x + b.width / 2, b.y + 90];
  const before = await ids(page);
  await drag(mid(await box('tt')), mid(await box('food')));
  let l = await ids(page);
  ok(l.indexOf('tt') > l.indexOf('food'), 'Reihenfolge geändert: ' + l);
  await page.waitForTimeout(500);
  ok((await box('tt')).x > (await box('food')).x, 'auch auf dem Bildschirm');
  await drag(mid(await box('tt')), mid(await box('food')), false);
  await page.keyboard.press('Escape'); await page.mouse.up();
  eq(await ids(page), l, 'Esc bricht das Ziehen ab');
  await page.locator('[data-action="w-undo"]').click();
  eq(await ids(page), before, 'rückgängig');
  await page.waitForTimeout(500);
  const h = await page.locator('[data-resize="hero"]').boundingBox(), hero = await box('hero');
  await drag([h.x + 15, h.y + 15], [hero.x + hero.width * 0.66, h.y + 75]);
  const w = (await widgets(page)).find(x => x.id === 'hero');
  eq(w.w, 8, 'Breite'); ok(w.h > 0, 'Höhe');
  await page.waitForTimeout(500);
  ok(Math.abs((await box('hero')).height - w.h * 20) < 2, 'Höhe übernommen');
  await done(page);
});

test('Startseite: Tastatur verschiebt und ändert die Breite, Kacheln überlappen nicht', async () => {
  const page = await open(`?demo=1&now=${NOW}`);
  await edit(page);
  await page.locator('[data-over="tt"]').focus();
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('+');
  const l = await widgets(page);
  eq([l.findIndex(w => w.id === 'tt'), l.find(w => w.id === 'tt').w], [2, 6]);
  for (const v of ['alles', 'minimal', 'sport', 'schule', 'standard']) {
    await page.locator('[data-action="w-templates"]').first().click();
    await page.locator(`[data-action="w-template"][data-v="${v}"]`).click();
    for (const width of [1280, 1000, 700]) {
      await page.setViewportSize({ width, height: 800 });
      // Die Kacheln passen sich beim Zeichnen an. Ohne Grafikkarte und mit Hologramm-Tests daneben kommt manchmal sekundenlang
      // kein Bild: deshalb Bilder zählen statt Sekunden. Nach höchstens 12 Bildern muss alles sitzen.
      const bad = await page.evaluate(async () => {
        const check = () => { const r = [...document.querySelectorAll('.w')].map(e => ({ id: e.dataset.w, r: e._r })), g = document.querySelector('.home-grid').clientWidth, out = []; for (const a of r) { if (a.r.x < 0 || a.r.x + a.r.w > g + 1) out.push(a.id + ' ragt hinaus'); for (const b of r) if (a.id < b.id && a.r.x < b.r.x + b.r.w - 1 && b.r.x < a.r.x + a.r.w - 1 && a.r.y < b.r.y + b.r.h - 1 && b.r.y < a.r.y + a.r.h - 1) out.push(a.id + ' über ' + b.id); } return out; };
        const shot = () => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('30 s lang kein Bild gezeichnet')), 30000); requestAnimationFrame(() => { clearTimeout(t); ok(); }); });
        for (let i = 0; i < 4; i++) await shot();
        for (let i = 0; i < 8 && check().length; i++) await shot();
        return check();
      });
      eq(bad, [], v + ' bei ' + width);
    }
  }
  await done(page);
});

test('Startseite: Notiz und Aufgaben überstehen Uhr, Vorlage und Neustart', async () => {
  const page = await open(`?demo=1&now=${NOW}`);
  await page.evaluate(() => { DF.home.setEditing(false); });
  await edit(page);
  await page.locator('[data-action="w-templates"]').first().click();
  await page.locator('[data-action="w-template"][data-v="alles"]').click();
  await page.locator('[data-action="w-done"]').click();
  await page.locator('.note-area').fill('Bus um 7');
  await page.evaluate(() => { DF.app._state.minute = ''; window.dispatchEvent(new Event('focus')); });
  eq(await page.locator('.note-area').inputValue(), 'Bus um 7', 'Uhr lässt das Feld in Ruhe');
  ok(await page.evaluate(() => document.activeElement.classList.contains('note-area')), 'Fokus bleibt');
  await page.locator('[data-todo-input]').fill('<b>Tasche</b>'); await page.keyboard.press('Enter');
  ok((await page.locator('.todos').innerText()).includes('<b>Tasche</b>'), 'Text wird nicht als HTML gelesen');
  await page.waitForTimeout(500);
  await edit(page);
  await page.locator('[data-action="w-remove"][data-id="note-1"]').click();
  await page.locator('[data-action="w-gallery"]').click();
  await page.locator('[data-action="w-add"][data-type="note"]').click();
  eq(await page.locator('.note-area').inputValue(), 'Bus um 7', 'Notiz kommt zurück');
  await page.reload(); await page.waitForSelector('.note-area');
  eq(await page.locator('.note-area').inputValue(), 'Bus um 7', 'nach Neustart');
  await done(page);
});

/* ---------------- Körper ---------------- */
test('Körper: Liste, Schmerzbild, Schmerz eintragen, erscheint auf der Startseite', async () => {
  const page = await open(`?demo=1&now=${NOW}&view=body`);
  await page.fill('#bodyQ', 'bizeps');
  ok((await page.locator('.bl').allInnerTexts()).some(t => t.includes('Beinbizeps')), 'Suche findet Muskeln');
  await page.fill('#bodyQ', '');
  await page.locator('.bl[data-group="adduktoren"]').click();
  ok((await page.locator('#bodyCard').innerText()).includes('Oberschenkel innen'), 'Karte');
  await page.locator('[data-action="body-pattern"]').nth(1).click();
  ok(/So fühlt es sich an[\s\S]*Zum Arzt, wenn/.test(await page.locator('#bodyCard').innerText()), 'Schmerzbild');
  await page.locator('[data-action="body-pain"][data-side="l"][data-n="3"]').click();
  ok((await page.locator('#bodyCard').innerText()).includes('Stoppzeichen'), 'Hinweis bei starkem Schmerz');
  eq(await page.evaluate(() => JSON.parse(localStorage.getItem('dayflow-v1')).body.log['2026-12-14'].adduktoren), { l: 3 }, 'gespeichert');
  await page.keyboard.press('Escape');
  ok(await page.locator('#bodyCard').isHidden(), 'Esc schließt');
  await page.keyboard.press('Meta+1'); await page.waitForTimeout(300);
  ok((await page.locator('.w-body').innerText()).includes('Oberschenkel innen links: stark'), 'Kachel');
  ok((await page.locator('.w-recovery').innerText()).includes('heute nicht belasten'), 'Regeneration');
  await done(page);
});

test('Körper: Klick ins Hologramm wählt Gruppe, zweiter Klick den Muskel', async () => {
  const page = await open(`?demo=1&now=${NOW}&view=body`);
  await page.waitForTimeout(500);
  if (!(await page.evaluate(() => !!DF.bodyView.holo))) { console.log('  (kein WebGL 2 in dieser Umgebung, Klicktest übersprungen)'); await done(page); return; }
  await page.waitForFunction(() => DF.bodyView.holo.ready, null, { timeout: 20000 });
  // Bildpunkt suchen, an dem das Modell selbst den gewünschten Muskel meldet
  const find = (group, yaw, not) => page.evaluate(([g, y, n]) => { const H = DF.bodyView.holo; H.spin = false; if (y !== null) H.flyTo({ yaw: y }, 0); const c = document.querySelector('canvas.holo'), r = c.getBoundingClientRect(); for (let j = 0.15; j < 0.95; j += 0.02) for (let i = 0.24; i < 0.72; i += 0.01) { const x = i * r.width, yy = j * r.height, a = H.pickAt(x, yy); if (a && a.group === g && a.key !== n && document.elementFromPoint(r.left + x, r.top + yy) === c) return [r.left + x, r.top + yy, a.key]; } return null; }, [group, yaw, not || '']);
  const p = await find('hamstrings', Math.PI);
  ok(p, 'Hamstrings von hinten sichtbar');
  await page.mouse.click(p[0], p[1]);
  eq(await page.evaluate(() => [DF.bodyView.state.group, DF.bodyView.state.part]), ['hamstrings', ''], 'erster Klick: Gruppe');
  await page.evaluate(() => DF.bodyView.holo.focus('back', 0)); await page.waitForTimeout(300);
  const q = await find('hamstrings', null);
  await page.mouse.click(q[0], q[1]);
  eq(await page.evaluate(() => [DF.bodyView.state.group, DF.bodyView.state.part]), ['hamstrings', q[2]], 'zweiter Klick: Muskel');
  const px = await page.evaluate(() => { const H = DF.bodyView.holo; H.flyTo({ yaw: 0 }, 0); return DF.bodyParts.PARTS.length && H.items.length; });
  ok(px > 280, 'Modell vollständig: ' + px);
  // In der Nerven-Ebene trifft derselbe Klick Nerven statt Muskeln
  eq(await page.evaluate(() => { DF.bodyView.back(); DF.bodyView.back(); DF.bodyView.setLayer(2); const H = DF.bodyView.holo, c = document.querySelector('canvas.holo'); H.home(0); let n = 0, other = 0; for (let j = 0.1; j < 0.8; j += 0.02) for (let i = 0.3; i < 0.9; i += 0.01) { const a = H.pickAt(i * c.clientWidth, j * c.clientHeight); if (a) a.kind === 'nerve' ? n++ : other++; } return [n > 20, other]; }), [true, 0], 'Nerven anklickbar');
  await done(page);
});

test('Körper: Ebenen-Regler wechselt zu Faszien und Nerven, Nerv führt zum Muskel', async () => {
  const page = await open(`?demo=1&now=${NOW}&view=body`);
  const layer = () => page.evaluate(() => DF.bodyView.state.layer), list = () => page.locator('#bodyList').innerText();
  await page.locator('[data-action="body-depth"][data-v="2"]').click();
  eq(await layer(), 2); ok((await list()).includes('Ischiasnerv'), 'Nervenliste');
  await page.locator('#bodyLayer').focus(); await page.keyboard.press('ArrowLeft'); eq(await layer(), 1, 'Pfeiltaste');
  await page.keyboard.press('ArrowLeft'); eq(await layer(), 0); ok((await list()).includes('Plantarfaszie'), 'Faszienliste');
  const b = await page.locator('#bodyLayer').boundingBox(); // ziehen: dazwischen bleibt stehen, nahe der Raste rastet es ein
  await page.mouse.move(b.x + 11, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width * 0.74, b.y + b.height / 2, { steps: 6 }); await page.mouse.up();
  const mid = await layer(); ok(mid > 1.3 && mid < 1.7, 'Zwischenstellung: ' + mid);
  ok((await page.locator('#bodyLayer').getAttribute('aria-valuetext')).includes('Zwischen Muskeln und Nerven'));
  await page.fill('#bodyQ', 'ischias'); await page.locator('.bl[data-group="n_ischiadicus"]').click();
  eq(await layer(), 2, 'Auswahl schaltet die Ebene um');
  const card = page.locator('#bodyCard'); ok(/Gibt Befehle an[\s\S]*Zum Arzt, wenn/.test(await card.innerText()), 'Nervenkarte');
  await card.locator('[data-v="studien"]').click(); ok((await card.innerText()).includes('Andrade 2020'), 'Studien');
  await card.locator('[data-v="info"]').click(); await card.locator('[data-action="body-goto"][data-part="semitend"]').click();
  eq(await page.evaluate(() => [DF.bodyView.state.layer, DF.bodyView.state.group, DF.bodyView.state.part]), [1, 'hamstrings', 'semitend'], 'Sprung zum Muskel');
  await done(page);
});

test('Körper: Dehnübung öffnet das passende Video erst nach dem Klick', async () => {
  const page = await open(`?demo=1&now=${NOW}&view=body`), asked = [];
  await page.route(/youtube/, r => { asked.push(r.request().url()); r.fulfill({ contentType: 'text/html', body: '<p>Video</p>' }); });
  await page.locator('.bl[data-group="wade"]').click(); await page.locator('#bodyCard .seg [data-v="dehnen"]').click();
  ok(await page.locator('#bodyCard .ex').count() >= 3, 'mehrere Übungen'); eq(asked, [], 'vor dem Klick keine Verbindung');
  const id = await page.locator('#bodyCard .ex').first().getAttribute('data-id');
  await page.locator('#bodyCard .ex').first().click(); await page.locator('#vid iframe').waitFor();
  ok((await page.locator('#vid iframe').getAttribute('src')).startsWith('https://www.youtube-nocookie.com/embed/' + await page.evaluate(i => DF.stretches.EX[i].vid, id)), 'richtiges Video');
  ok(/Wie oft\?[\s\S]*So fühlt es sich richtig an/.test(await page.locator('#modal').innerText()), 'Schritte daneben');
  await page.keyboard.press('Escape'); eq(await page.locator('#vid').count(), 0, 'Esc schließt das Video');
  eq(await page.evaluate(() => DF.bodyView.state.group), 'wade', 'Auswahl bleibt');
  await done(page);
});

test('Körper: ohne Grafikkarte bleiben Liste und Texte nutzbar, erneuter Versuch klappt', async () => {
  const page = await open(`?demo=1&now=${NOW}`);
  await page.evaluate(() => { const real = DF.body3d.create; window._real = real; DF.body3d.create = () => null; if (DF.bodyView.holo) DF.bodyView.ACTIONS['body-retry'](); });
  await page.keyboard.press('Meta+4');
  await page.locator('#body [data-action="body-retry"]').waitFor();
  await page.locator('.bl[data-group="wade"]').click();
  ok((await page.locator('#bodyCard').innerText()).includes('Wade'), 'Karte ohne Hologramm');
  await page.evaluate(() => { DF.body3d.create = window._real; });
  await page.locator('#body [data-action="body-retry"]').click();
  if (await page.evaluate(() => !!DF.bodyView.holo)) await page.waitForFunction(() => DF.bodyView.status() === 'bereit', null, { timeout: 20000 });
  await done(page);
});

test('Körper: verlorene Grafik baut sich von selbst wieder auf', async () => {
  const page = await open(`?demo=1&now=${NOW}`);
  await page.keyboard.press('Meta+4');
  await page.waitForFunction(() => DF.bodyView.status() === 'bereit', null, { timeout: 30000 });
  const lost = await page.evaluate(() => { const c = document.querySelector('canvas.holo'); window._old = c; c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); return true; });
  ok(lost);
  await page.waitForFunction(() => DF.bodyView.status() === 'bereit' && document.querySelector('canvas.holo') !== window._old, null, { timeout: 30000 });
  page.errors = page.errors.filter(e => !/context lost/i.test(e));
  await done(page);
});

/* ---------------- Ablauf ---------------- */
(async () => {
  const server = await serve();
  BASE = 'http://127.0.0.1:' + server.address().port;
  browser = await launcher.launch(engine === 'chromium' ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {});
  console.log(`Oberflächentests mit ${engine} ${browser.version()}`);
  const list = tests.filter(t => !only || t.name.includes(only)), count = list.length;
  let failed = 0, next = 0;
  // Jeder Test hat seinen eigenen Speicher, deshalb dürfen mehrere gleichzeitig laufen
  await Promise.all(Array.from({ length: Number(process.env.JOBS) || 3 }, async () => {
    while (next < list.length) {
      const t = list[next++];
      try { await t.fn(); console.log('✓ ' + t.name); } catch (e) { failed++; console.log('✗ ' + t.name + '\n    ' + String(e.message).split('\n')[0]); }
    }
  }));
  await browser.close();
  server.close();
  console.log(failed ? `\n${failed} von ${count} Oberflächentests fehlgeschlagen.` : `\nOK: ${count} Oberflächentests bestanden.`);
  process.exit(failed ? 1 : 0);
})();
