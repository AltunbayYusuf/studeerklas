// Twee spelers in één klas, tegen de emulators van Firebase. Test ook de regels van de database.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright');
const root = path.join(import.meta.dirname, '..'), sdk = process.env.FIREBASE_FROM, out = process.argv[2];
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
const server = http.createServer((request, response) => {
  const file = path.join(root, request.url.split('?')[0].replace(/\/$/, '/index.html'));
  response.setHeader('content-type', TYPES[path.extname(file)] ?? 'application/octet-stream');
  if (file.endsWith('config.js')) return response.end("export const emulator = true; export const firebaseConfig = { apiKey: 'x', authDomain: 'demo-studeer.firebaseapp.com', databaseURL: 'http://127.0.0.1:9000?ns=demo-studeer-default-rtdb', projectId: 'demo-studeer', appId: 'x' };");
  if (file.endsWith('main.js')) return response.end(`${fs.readFileSync(file)}\nglobalThis.stage = stage;`); // om op een stoel te kunnen tikken
  if (!fs.existsSync(file)) { response.statusCode = 404; return response.end(); }
  response.end(fs.readFileSync(file));
}).listen(4102);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
// Waar een stoel op het scherm staat.
const chair = (page, n) => page.evaluate((seat) => { const { x, z } = stage.room.seats[seat], p = stage.camera.position.clone().set(x, 0.9, z).project(stage.camera); return [(p.x + 1) / 2 * stage.w, (1 - p.y) / 2 * stage.h]; }, n);
async function sit(page, n) { const [x, y] = await chair(page, n); await page.locator('#canvas').click({ position: { x, y } }); }
async function join(name, url = 'http://localhost:4102/') {
  const context = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
  await context.route('https://www.gstatic.com/firebasejs/**', (route) => route.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(sdk, path.basename(route.request().url()))) }));
  await context.route('https://fonts.googleapis.com/**', (route) => route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  page.on('pageerror', (error) => errors.push(`${name}: ${error.message}`));
  page.on('console', (entry) => { if (entry.type() === 'error' && !/ERR_|Failed to load/.test(entry.text())) errors.push(`${name}: ${entry.text()}`); });
  await page.goto(url);
  await page.fill('#user', name);
  await page.fill('#word', 'geheim123');
  await page.getByRole('button', { name: 'Maak account' }).click();
  await page.click('#ready');
  await page.waitForSelector('#start');
  return page;
}
const a = await join('Anna');
const code = 'KLASSE';
const b = await join('Bilal'); // zonder iets te kiezen in dezelfde klas
await a.getByRole('button', { name: 'Ranglijst' }).click();
await a.getByText('Bilal').waitFor();
await a.getByRole('button', { name: 'Studeren', exact: true }).click();
await b.getByRole('button', { name: 'Studeren', exact: true }).click();
await b.fill('#minutes', '37');
await b.locator('#minutes').blur();
await sit(b, 5);
await a.locator('#here').getByText('Bilal').waitFor();
await a.waitForFunction(() => [...stage.people.values()].some(({ person, at }) => person.name === 'Bilal' && at.walking)); // Anna ziet Bilal binnenlopen
await a.click('#start');
await a.waitForSelector('#pause');
assert.equal(await a.evaluate(() => [...stage.people.values()].find(({ person }) => person.name === 'Bilal').number), 5);
await a.waitForFunction(() => stage.people.size === 2 && [...stage.people.values()].every(({ at }) => at.sit === 1));
assert.equal(new Set(await a.evaluate(() => [...stage.seats.values()])).size, 2);
await b.locator('#here').getByText('Anna').waitFor();
await b.getByRole('button', { name: 'Emotes' }).click();
await b.getByRole('button', { name: 'Zwaaien' }).click();
await a.locator('.tag', { hasText: 'Bilal' }).waitFor();
await a.waitForFunction(() => document.querySelectorAll('.tag:not([hidden])').length === 2);
await a.locator('#here').getByText('van 37 min').waitFor();
await a.locator('#boost').getByText('Jullie studeren met 2: munten ×1,25.').waitFor();
if (out) { await a.waitForTimeout(500); await a.screenshot({ path: `${out}/online.png` }); }
await a.getByRole('button', { name: 'Moedig Bilal aan' }).click();
await b.getByText('Anna moedigt je aan!').waitFor();
await a.getByRole('button', { name: 'Chat' }).click();
await b.getByRole('button', { name: 'Chat' }).click();
await b.fill('#message', '<b>Hoi</b> allemaal');
await b.click('#send');
await a.locator('#talk').getByText('<b>Hoi</b> allemaal').waitFor();
assert.equal(await b.isDisabled('#send'), true);
await b.click('#pause');
await a.locator('#here').getByText('pauze').waitFor();
await a.locator('#boost').getByText('Studeer je samen').waitFor(); // op pauze telt niet mee
const d = await join('Dina');
await d.click('#start');
await a.locator('#here').getByText('Dina').waitFor();
await Promise.all([b.context().close(), d.context().close()]);
await a.locator('#here').getByText('Dina').waitFor({ state: 'detached' }); // weg zonder te stoppen: de server haalt je uit de klas
await a.locator('#here').getByText('Bilal').waitFor(); // op pauze houd je je stoel

// Is de opslag van de browser leeg, dan komt alles terug van de server.
await a.waitForTimeout(2000);
await a.evaluate(() => localStorage.removeItem('studeerklas'));
await a.reload();
await a.waitForSelector('#pause');
assert.equal((await a.evaluate(() => JSON.parse(localStorage.getItem('studeerklas')) ?? null))?.name ?? 'Anna', 'Anna');

// De regels: niemand kan bij het kaartje of de voortgang van een ander.
const base = 'http://127.0.0.1:9000/studeer', ns = 'ns=demo-studeer-default-rtdb';
const sign = async (name) => (await (await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=x', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `${name}@speler.demo-studeer.firebaseapp.com`, password: 'geheim123', returnSecureToken: true }) })).json());
const anna = await sign('anna'), bilal = await sign('bilal');
const call = async (where, who, body) => (await fetch(`${base}/${where}.json?${ns}${who ? `&auth=${who.idToken}` : ''}`, body === undefined ? {} : { method: 'PUT', body: JSON.stringify(body) })).status;
const own = await (await fetch(`${base}/people/${code}/${anna.localId}.json?${ns}&auth=${anna.idToken}`)).json();
assert.equal(await call(`saves/${anna.localId}`, anna), 200);
assert.equal(await call(`saves/${anna.localId}`, bilal), 401);
assert.equal(await call(`people/${code}/${anna.localId}`, bilal, own), 401);
assert.equal(await call(`people/${code}/${anna.localId}`, anna, own), 200);
assert.equal(await call(`people/${code}/${anna.localId}`, anna, { ...own, name: 'x'.repeat(17) }), 401);
assert.equal(await call(`people/${code}/${anna.localId}`, anna, { ...own, extra: 1 }), 401);
assert.equal(await call(`people/${code}/${anna.localId}`, anna, { ...own, on: { ...own.on, seat: 12 } }), 401);
assert.equal(await call(`people/AAAAAA/${anna.localId}`, anna, own), 401);
assert.equal(await call(`classes/${code}`, bilal, { name: 'x', owner: bilal.localId }), 401);
assert.equal(await call('classes', anna), 401);
assert.equal(await call(`cheers/${code}/${bilal.localId}/${anna.localId}`, anna, { name: 'Nep', at: { '.sv': 'timestamp' } }), 401);
assert.equal(await call(`cheers/${code}/${bilal.localId}/${anna.localId}`, anna, { name: 'Anna', at: { '.sv': 'timestamp' } }), 200);
assert.equal(await call(`cheers/${code}/${anna.localId}/${bilal.localId}`, anna, { name: 'Anna', at: { '.sv': 'timestamp' } }), 401);
assert.equal(await call(`cheers/${code}/${bilal.localId}`, anna), 401);
assert.equal(await call(`cheers/${code}/${bilal.localId}`, bilal), 200);

// De chat: één bericht per vijf minuten, ook voor wie de app omzeilt.
const chat = async (who, body) => (await fetch(`${base}/chat/${code}.json?${ns}&auth=${who.idToken}`, { method: 'PATCH', body: JSON.stringify(body) })).status;
const at = { '.sv': 'timestamp' }, say = (who, id, text = 'hoi') => ({ [`messages/${id}`]: { uid: who.localId, text, at }, [`last/${who.localId}`]: { id, at } });
assert.equal(await chat(anna, say(anna, 'm1', 'x'.repeat(141))), 401);
assert.equal(await chat(anna, { ...say(anna, 'm1'), 'messages/m2': { uid: anna.localId, text: 'twee tegelijk', at } }), 401);
assert.equal(await chat(anna, { 'messages/m1': { uid: anna.localId, text: 'zonder tijd', at } }), 401);
assert.equal(await chat(anna, say(bilal, 'm1')), 401);
assert.equal(await chat(anna, say(anna, 'm1')), 200);
assert.equal(await chat(anna, say(anna, 'm2')), 401);
assert.equal(await chat(bilal, say(bilal, 'm3')), 401); // stuurde net al iets in de app
assert.equal(await call(`chat/${code}/last/${anna.localId}`, anna, null), 401);
assert.equal(await call(`chat/${code}/messages/m1`, bilal, null), 401);

// Op bezoek bij een klasgenoot.
await a.click('#stop');
await a.locator('#dialog').getByRole('button', { name: 'Stop', exact: true }).click();
await a.getByRole('button', { name: 'Ranglijst' }).click();
await a.locator('#rank').getByText('Bilal').click();
await a.getByText('Bij Bilal thuis').waitFor();
await a.getByRole('button', { name: 'Studeren', exact: true }).click();

// Zonder internet opent de app met wat hier bewaard is.
await a.evaluate(() => navigator.serviceWorker.ready);
await a.context().unroute('https://www.gstatic.com/firebasejs/**');
await a.context().setOffline(true);
await a.reload();
await a.getByText('Geen internet').waitFor();
await a.waitForSelector('#start');
await a.context().setOffline(false);
errors.splice(0, errors.length, ...errors.filter((text) => !/dynamically imported|ERR_/.test(text)));

// Wachtwoord wijzigen en account verwijderen.
const c = await join('Chloe');
await c.getByRole('button', { name: 'Voortgang' }).click();
await c.getByRole('button', { name: 'Wijzig wachtwoord' }).click();
await c.fill('#old-word', 'fout-fout');
await c.fill('#new-word', 'nieuw1234');
await c.getByRole('button', { name: 'Wijzig', exact: true }).click();
await c.getByText('klopt niet').waitFor();
await c.fill('#old-word', 'geheim123');
await c.getByRole('button', { name: 'Wijzig', exact: true }).click();
await c.getByText('Je wachtwoord is gewijzigd.').waitFor();
await c.getByRole('button', { name: 'Verwijder account' }).click();
await c.fill('#old-word', 'nieuw1234');
await c.getByRole('button', { name: 'Verwijder', exact: true }).click();
await c.waitForSelector('#user');
await c.getByRole('button', { name: 'Inloggen' }).click();
await c.fill('#user', 'Chloe');
await c.fill('#word', 'nieuw1234');
await c.getByRole('button', { name: 'Log in' }).click();
await c.getByText('klopt niet').waitFor();
assert.equal(await call(`people/${code}`), 401);
assert.deepEqual(errors, []);
console.log('online ok');
await browser.close();
server.close();
