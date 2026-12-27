// Loopt door de hele app op iPhone-formaat. Gebruik: node test/app.mjs <map voor schermafdrukken>
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright');

const root = path.join(import.meta.dirname, '..'), out = process.argv[2];
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
const server = http.createServer((request, response) => {
  const file = path.join(root, request.url.split('?')[0].replace(/\/$/, '/index.html'));
  if (!fs.existsSync(file)) { response.statusCode = 404; return response.end(); }
  response.setHeader('content-type', TYPES[path.extname(file)] ?? 'application/octet-stream');
  if (file.endsWith('config.js')) return response.end('export const firebaseConfig = null; export const emulator = false;');
  if (file.endsWith('main.js')) return response.end(`${fs.readFileSync(file)}\nglobalThis.stage = stage;`); // om op een stoel te kunnen tikken
  response.end(fs.readFileSync(file));
}).listen(4101);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
page.setDefaultTimeout(12_000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (entry) => { if (entry.type() === 'error' && !/ERR_|Failed to load/.test(entry.text())) errors.push(entry.text()); });
const snap = async (name) => { await page.waitForTimeout(400); if (out) await page.screenshot({ path: `${out}/${name}.png` }); };
// Waar een stoel op het scherm staat.
const chair = (page, n) => page.evaluate((seat) => { const { x, z } = stage.room.seats[seat], p = stage.camera.position.clone().set(x, 0.9, z).project(stage.camera); return [(p.x + 1) / 2 * stage.w, (1 - p.y) / 2 * stage.h]; }, n);
async function sit(page, n) { const [x, y] = await chair(page, n); await page.locator('#canvas').click({ position: { x, y } }); }
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('studeerklas')));
await page.clock.install({ time: new Date('2026-12-28T15:10:00') });
await page.goto('http://localhost:4101/');

await page.fill('#name', 'Yusuf');
await page.getByRole('button', { name: 'Krullen' }).click();
await snap('1-mannetje');
await page.click('#ready');
await page.getByText('Hier is nog niemand').waitFor();
assert.equal((await saved()).coins, 0);
await snap('2-klas');
await page.fill('#subject', 'Wiskunde');
assert.equal(await page.locator('input[type=checkbox]').count(), 0); // er valt niets uit te zetten
await page.getByText('Verlaat je de app').waitFor();
await page.fill('#minutes', '37');
await page.locator('#minutes').blur();
assert.equal((await saved()).goal, 37);
await page.getByRole('button', { name: '5 minuten meer' }).click();
assert.equal((await saved()).goal, 40);
await snap('2b-doel');
await page.getByRole('button', { name: '25 min', exact: true }).click();
await sit(page, 6);
await page.waitForSelector('#pause');
assert.equal((await saved()).session.seat, 6);
await page.waitForFunction(() => stage.people.get('ik').at.walking);
assert.equal(await page.evaluate(() => stage.arrows.some(({ visible }) => visible)), false);
await page.waitForFunction(() => stage.people.get('ik').at.sit === 1);
await snap('3-studeren');
await sit(page, 1); // van plaats wisselen
await page.waitForFunction(() => stage.people.get('ik').at.walking);
assert.equal((await saved()).session.seat, 1);
await page.clock.fastForward(5 * 60_000);
await page.waitForFunction(() => JSON.parse(localStorage.getItem('studeerklas')).coins === 15);
await page.getByRole('button', { name: 'Emotes' }).click();
await page.getByRole('button', { name: 'Zwaaien' }).click();
await snap('4-emote');
await page.getByRole('button', { name: 'Chat' }).click();
await page.fill('#message', 'Wie doet mee tot 16 uur?');
await page.click('#send');
await page.locator('#talk .mine').waitFor();
assert.equal(await page.isDisabled('#send'), true);
await page.clock.runFor(4500);
await snap('4b-chat');
const hide = (hidden, on = page) => on.evaluate((value) => { Object.defineProperty(document, 'hidden', { value, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
await hide(true); // kort weg: de tijd staat stil en loopt daarna verder
await page.clock.fastForward(40_000);
await hide(false);
await page.getByText('Die tijd telt niet mee').waitFor();
await hide(true); // lang weg: dan blijft het pauze
await page.clock.fastForward(8 * 60_000);
await hide(false);
await page.getByRole('button', { name: 'Ga verder' }).waitFor();
await page.clock.fastForward(10 * 60_000);
await page.click('#pause');
await page.clock.fastForward(20 * 60_000 + 2000);
await page.getByText('Doel gehaald!').waitFor();
await snap('5-klaar');
assert.equal((await saved()).coins, 40);
assert.equal((await saved()).total, 1500);
await page.getByRole('button', { name: '5 min pauze' }).click();
await page.waitForSelector('#rest');
await snap('5b-pauze');
await page.clock.fastForward(5 * 60_000 + 1000);
await page.waitForSelector('#rest', { state: 'detached' });
await page.evaluate(() => { const state = JSON.parse(localStorage.getItem('studeerklas')); state.coins += 100; localStorage.setItem('studeerklas', JSON.stringify(state)); }); // genoeg om te kopen
await page.reload();
await page.waitForSelector('#start');
await page.click('#quiet'); // rustige modus: geen klas, wel gewoon studeren
assert.equal(await page.locator('#canvas').isVisible(), false);
await snap('q1');
await page.click('#start');
await page.locator('.focus #clock').waitFor();
await page.locator('#here').getByText('Yusuf').waitFor();
assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('clock')).color), 'rgb(236, 236, 238)'); // licht op donker
await snap('q2');
await page.reload();
await page.locator('.focus').waitFor(); // je keuze blijft bewaard
assert.equal(await page.locator('#canvas').isVisible(), false);
await page.click('#loud');
await page.locator('#canvas').waitFor();
await page.waitForFunction(() => !stage.stopped && stage.people.get('ik').at.sit === 1);
await page.click('#stop');
await page.locator('#dialog').getByRole('button', { name: 'Stop', exact: true }).click();
await snap('q3');
await page.click('#start'); // te lang op pauze: uit de klas
await page.click('#pause');
await page.clock.fastForward(29 * 60_000);
await page.getByText('Pauze, nog').waitFor();
await page.clock.fastForward(61_000);
await page.getByText('dus je bent uit de klas').waitFor();
await page.waitForSelector('#start');
await page.getByRole('button', { name: 'Voortgang' }).click();
await snap('5c-voortgang');
await page.locator('#panel').evaluate((panel) => panel.scrollTo(0, 520));
await snap('5d-medailles');
await page.getByRole('button', { name: 'Mannetje' }).click();
await page.getByRole('button', { name: 'Hoofd', exact: true }).click();
await page.getByRole('button', { name: /^Pet/ }).click();
await page.click('#buy');
assert.equal((await saved()).look.hat, 'hat-pet');
await page.getByRole('button', { name: /^Kroon/ }).click();
assert.equal(await page.isDisabled('#buy'), true);
await snap('6-winkel');
await page.getByRole('button', { name: 'Huis', exact: true }).click();
await page.getByRole('button', { name: /^Tapijt/ }).click();
await page.click('#buy');
await snap('7-huis');
assert.equal((await saved()).home.items.length, 3);
assert.equal((await saved()).coins, 45);
await page.getByRole('button', { name: 'Draai' }).click();
await page.getByRole('button', { name: 'Klaar' }).click();
await page.getByRole('button', { name: 'Ranglijst' }).click();
await snap('8-ranglijst');
await page.getByRole('button', { name: 'Studeren' }).click();
await page.waitForSelector('#here-title');
assert.equal(await page.locator('.rooms').count(), 0);
await page.reload();
await page.waitForSelector('#start');
assert.equal((await saved()).coins, 45);
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
await page.setViewportSize({ width: 1280, height: 780 });
await snap('11-breed');

// Op een laptop: volledig scherm, en pauze als je eruit gaat.
const wide = await (await browser.newContext({ viewport: { width: 1280, height: 760 } })).newPage();
wide.setDefaultTimeout(12_000);
wide.on('pageerror', (error) => errors.push(error.message));
await wide.goto('http://localhost:4101/');
await wide.fill('#name', 'Lena');
await wide.click('#ready');
await wide.click('#start');
await wide.waitForFunction(() => document.fullscreenElement);
const resting = () => wide.getByRole('button', { name: 'Ga verder' }).waitFor();
const running = () => wide.getByRole('button', { name: 'Pauze', exact: true }).waitFor();
await wide.evaluate(() => document.exitFullscreen());
await wide.getByText('Je ging uit volledig scherm').waitFor();
await resting();
await wide.click('#pause');
await wide.waitForFunction(() => document.fullscreenElement);
await running();
await wide.click('#quiet');
assert.ok(Math.abs(await wide.evaluate(() => { const { left, width } = document.getElementById('clock').getBoundingClientRect(); return left + width / 2 - innerWidth / 2; })) < 5); // in het midden
await wide.screenshot({ path: `${out ?? '/tmp'}/q4.png` });
await wide.click('#loud');
await wide.click('#stop');
await wide.locator('#dialog').getByRole('button', { name: 'Stop', exact: true }).click();
await wide.waitForFunction(() => !document.fullscreenElement);
await wide.click('#start');
await wide.waitForFunction(() => document.fullscreenElement);
await hide(true, wide); // wie van tabblad wisselt, verlaat ook het volledige scherm
await wide.evaluate(() => document.exitFullscreen());
await hide(false, wide);
await resting();
assert.deepEqual(errors, []);
console.log('app ok');
await browser.close();
server.close();
