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
  const errs = page.errors.concat(await page.evaluate(() => DF.app.errors.slice()));
  await page.context().close();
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
  await tick.click();
  await page.waitForTimeout(250);
  const after = await snap(page);
  eq(after.xp - before.xp, 10, '+10 XP');
  ok(await page.locator(`.tick[data-k="${k}"][aria-pressed="true"]`).count() === 1, 'Häkchen sichtbar');
  ok(await page.locator('.fly').count() >= 1, '„+10 XP“ fliegt hoch');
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
test('Navigation: Tastenkürzel ⌘1–4 und ⌘, wechseln die Ansicht', async () => {
  const page = await open(`?demo=1&now=${NOW}`);
  for (const [key, view] of [['2', 'week'], ['4', 'progress'], [',', 'settings'], ['1', 'today']]) {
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

/* ---------------- Ablauf ---------------- */
(async () => {
  const server = await serve();
  BASE = 'http://127.0.0.1:' + server.address().port;
  browser = await launcher.launch();
  console.log(`Oberflächentests mit ${engine} ${browser.version()}`);
  let failed = 0, count = 0;
  for (const t of tests) {
    if (only && !t.name.includes(only)) continue;
    count++;
    try { await t.fn(); console.log('✓ ' + t.name); } catch (e) { failed++; console.log('✗ ' + t.name + '\n    ' + String(e.message).split('\n')[0]); }
  }
  await browser.close();
  server.close();
  console.log(failed ? `\n${failed} von ${count} Oberflächentests fehlgeschlagen.` : `\nOK: ${count} Oberflächentests bestanden.`);
  process.exit(failed ? 1 : 0);
})();
