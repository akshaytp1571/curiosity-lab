import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdir, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const artifacts = path.join(root, 'tests', 'artifacts');
await mkdir(artifacts, { recursive: true });
const results = [], errors = [];
let serverProcess = null, browser = null, context = null, page = null;
let url = process.env.TEST_URL?.trim();

function terminateChild() {
  if (serverProcess && serverProcess.exitCode === null && serverProcess.signalCode === null) serverProcess.kill();
}
process.once('exit', terminateChild);
process.once('SIGINT', () => process.exit(130));
process.once('SIGTERM', () => process.exit(143));

async function startServer() {
  serverProcess = spawn(process.execPath, ['serve.mjs'], { cwd: root, env: { ...process.env, LAB_PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  return new Promise((resolve, reject) => {
    let output = '', stderr = '';
    const timeout = setTimeout(() => finish(new Error('Local test server did not report a listening URL within 10 seconds. ' + stderr)), 10000);
    const onError = error => finish(error);
    const onExit = (code, signal) => finish(new Error('Local test server exited before startup: ' + (signal || code) + '. ' + stderr));
    const onData = chunk => {
      output = (output + chunk).slice(-16384);
      const match = output.match(new RegExp('Curiosity Lab: (http://127[.]0[.]0[.]1:[0-9]+)'));
      if (match) finish(null, match[1]);
    };
    function finish(error, address) {
      clearTimeout(timeout); serverProcess.off('error', onError); serverProcess.off('exit', onExit); serverProcess.stdout.off('data', onData);
      if (error) reject(error); else resolve(address);
    }
    serverProcess.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-16384); });
    serverProcess.once('error', onError); serverProcess.once('exit', onExit); serverProcess.stdout.on('data', onData);
  });
}

async function stopServer() {
  if (!serverProcess || serverProcess.exitCode !== null || serverProcess.signalCode !== null) return;
  await new Promise(resolve => {
    const timeout = setTimeout(() => { serverProcess.kill('SIGKILL'); resolve(); }, 3000);
    serverProcess.once('exit', () => { clearTimeout(timeout); resolve(); });
    serverProcess.kill();
  });
}
function observe(page, label) {
  page.on('pageerror', error => errors.push(label + ': ' + error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(label + ': ' + message.text()); });
}
async function check(name, fn) {
  try { await fn(); results.push({ name, pass: true }); console.log('PASS ' + name); }
  catch (error) { results.push({ name, pass: false, error: error.stack || String(error) }); console.error('FAIL ' + name + ': ' + error.message); await page.locator('#notes-dialog').evaluate(el => el.close()).catch(() => {}); }
}
const pause = async p => { if (await p.locator('#play-label').textContent() === 'Pause') await p.locator('#play-button').click(); };
const gen = p => p.locator('#world').getAttribute('data-generation').then(Number);
const pop = p => p.locator('#world').getAttribute('data-population').then(Number);
async function hash(p) {
  return p.locator('#world').evaluate(canvas => {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let value = 2166136261;
    for (let i = 0; i < data.length; i += 13) value = Math.imul(value ^ data[i], 16777619);
    return value >>> 0;
  });
}
async function noOverflow(p, width) {
  const d = await p.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth, body: document.body.scrollWidth }));
  assert.equal(d.width, width); assert.ok(d.scroll <= width && d.body <= width, JSON.stringify(d));
}
try {
  if (!url) url = await startServer();
  browser = await playwright.chromium.launch({ headless: true });
  context = await browser.newContext({ viewport: { width: 1440, height: 1080 }, deviceScaleFactor: 1, acceptDownloads: true });
  page = await context.newPage(); observe(page, 'desktop');
  await check('desktop starts animated', async () => {
    await page.goto(url); await page.waitForSelector('#world[data-experiment="flow"]');
    assert.equal(await page.locator('#play-label').textContent(), 'Pause'); assert.ok(await pop(page) >= 400);
    const before = await hash(page); await page.waitForTimeout(350); assert.notEqual(await hash(page), before);
    await noOverflow(page, 1440); await page.screenshot({ path: path.join(artifacts, 'desktop-dark.png'), fullPage: true });
  });
  await check('pause freezes and resume advances', async () => {
    await pause(page); await page.waitForTimeout(60);
    const before = await hash(page); await page.waitForTimeout(350); assert.equal(await hash(page), before);
    assert.equal(await page.locator('#step-button').isEnabled(), true);
    await page.locator('#play-button').click(); await page.waitForTimeout(350); assert.notEqual(await hash(page), before);
    assert.equal(await page.locator('#step-button').isDisabled(), true); await pause(page);
  });
  await check('all experiments and nine presets work while paused', async () => {
    for (const kind of ['flow', 'sync', 'life']) {
      await page.locator('#tab-' + kind).click(); assert.equal(await page.locator('#world').getAttribute('data-experiment'), kind);
      assert.equal(await page.locator('#tab-' + kind).getAttribute('aria-selected'), 'true');
      assert.equal(await page.locator('#play-label').textContent(), 'Play');
      const buttons = page.locator('#preset-list button'); assert.equal(await buttons.count(), 3);
      for (let i = 0; i < 3; i++) { await buttons.nth(i).click(); assert.equal(await buttons.nth(i).getAttribute('aria-pressed'), 'true'); assert.equal(await page.locator('#preset-list button[aria-pressed="true"]').count(), 1); assert.ok(await pop(page) > 0); }
      assert.equal(await page.locator('#parameter-controls input[type="range"]').count(), 3);
    }
  });
  await check('Life steps exactly one generation and reset preserves seed', async () => {
    await page.locator('#tab-life').click(); await pause(page); await page.locator('[data-preset="pulsar"]').click(); assert.equal(await gen(page), 0);
    const before = await hash(page), seed = await page.locator('#seed-label').textContent();
    await page.locator('#step-button').click(); assert.equal(await gen(page), 1);
    await page.locator('#step-button').click(); assert.equal(await gen(page), 2);
    await page.locator('[data-action="reset"]').click(); assert.equal(await gen(page), 0); assert.equal(await page.locator('#seed-label').textContent(), seed); assert.equal(await hash(page), before);
    await page.locator('[data-action="seed"]').click(); assert.notEqual(await page.locator('#seed-label').textContent(), seed); assert.equal(await gen(page), 0);
  });
  await check('keyboard tabs and native range arrows', async () => {
    await page.locator('#tab-flow').click(); await page.locator('#tab-flow').focus(); await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('#world').getAttribute('data-experiment'), 'sync'); assert.equal(await page.locator('#tab-sync').evaluate(el => el === document.activeElement), true);
    await page.keyboard.press('End'); assert.equal(await page.locator('#world').getAttribute('data-experiment'), 'life');
    await page.locator('#param-speed').focus(); const before = Number(await page.locator('#param-speed').inputValue()); await page.keyboard.press('ArrowRight');
    assert.equal(Number(await page.locator('#param-speed').inputValue()), before + 1); assert.equal(await page.locator('#world').getAttribute('data-experiment'), 'life');
    assert.equal(await page.locator('#preset-list button[aria-pressed="true"]').count(), 0); assert.equal(await page.locator('#param-speed').getAttribute('aria-valuetext'), (before + 1) + ' / sec');
  });
  await check('theme repaints without resetting generation', async () => {
    await page.locator('#step-button').click(); const generation = await gen(page), population = await pop(page), before = await hash(page);
    await page.locator('[data-action="theme"]').click(); assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    assert.equal(await gen(page), generation); assert.equal(await pop(page), population); assert.notEqual(await hash(page), before);
    await page.screenshot({ path: path.join(artifacts, 'desktop-light.png'), fullPage: true });
  });
  await check('notes modal and keyboard shortcuts', async () => {
    await page.locator('[data-action="notes"]').click(); assert.equal(await page.locator('#notes-dialog').evaluate(el => el.open), true);
    assert.match(await page.locator('#dialog-title').textContent(), /Life/); assert.equal(await page.locator('#notes-dialog').evaluate(el => el.contains(document.activeElement)), true);
    await page.keyboard.press('Escape'); assert.equal(await page.locator('#notes-dialog').evaluate(el => el.open), false);
    await page.locator('[data-action="shortcuts"]').click(); assert.equal(await page.locator('.shortcut-row').count(), 8); await page.keyboard.press('Escape');
  });
  await check('PNG frame download contains nonempty image', async () => {
    const pending = page.waitForEvent('download'); await page.locator('[data-action="capture"]').click(); const download = await pending;
    assert.ok(download.suggestedFilename().startsWith('curiosity-lab-life-') && download.suggestedFilename().endsWith('.png'));
    const destination = path.join(artifacts, download.suggestedFilename()); await download.saveAs(destination); assert.ok((await stat(destination)).size > 5000);
    const image = await page.evaluate(async () => { const b = await new Promise(resolve => document.querySelector('#world').toBlob(resolve, 'image/png')); return { type: b.type, size: b.size }; });
    assert.equal(image.type, 'image/png'); assert.ok(image.size > 1000);
  });
  await check('localStorage restores kind custom params seed and theme', async () => {
    const before = await page.evaluate(() => JSON.parse(localStorage.getItem('curiosity-lab:v1'))); assert.equal(before.kind, 'life'); assert.equal(before.theme, 'light'); assert.equal(before.preset, '');
    await page.reload(); await page.waitForSelector('#world[data-experiment="life"]');
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem('curiosity-lab:v1'))); assert.deepEqual(after, before);
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light'); assert.equal(Number(await page.locator('#param-speed').inputValue()), before.params.speed); await pause(page);
  });
  await check('custom nondefault preset retains its base and initial scene after reload', async () => {
    const rc = await browser.newContext({ viewport: { width: 1440, height: 1080 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    try {
      const r = await rc.newPage(); observe(r, 'custom-preset'); await r.goto(url);
      await r.locator('#tab-life').click(); await r.locator('[data-preset="pulsar"]').click();
      assert.equal(await r.locator('#play-label').textContent(), 'Play');
      await r.locator('#param-speed').focus(); await r.keyboard.press('ArrowRight');
      const beforeSettings = await r.evaluate(() => JSON.parse(localStorage.getItem('curiosity-lab:v1')));
      assert.equal(beforeSettings.preset, ''); assert.equal(beforeSettings.basePreset, 'pulsar');
      assert.equal(await r.locator('#preset-list button[aria-pressed="true"]').count(), 0);
      const initialHash = await hash(r), initialPopulation = await pop(r);
      await r.locator('#step-button').click(); assert.equal(await gen(r), 1);
      await r.reload(); await r.waitForSelector('#world[data-experiment="life"]');
      assert.equal(await r.locator('#play-label').textContent(), 'Play'); assert.equal(await gen(r), 0);
      const restoredSettings = await r.evaluate(() => JSON.parse(localStorage.getItem('curiosity-lab:v1')));
      assert.deepEqual(restoredSettings, beforeSettings);
      assert.equal(await r.locator('#preset-list button[aria-pressed="true"]').count(), 0);
      assert.equal(await pop(r), initialPopulation); assert.equal(await hash(r), initialHash);
      await r.locator('#step-button').click(); await r.locator('[data-action="reset"]').click();
      assert.equal(await gen(r), 0); assert.equal(await pop(r), initialPopulation); assert.equal(await hash(r), initialHash);
    } finally { await rc.close(); }
  });
  await check('surprise selects another valid experiment', async () => {
    const before = await page.locator('#world').getAttribute('data-experiment'); await page.locator('[data-action="surprise"]').click();
    const after = await page.locator('#world').getAttribute('data-experiment'); assert.ok(['flow', 'sync', 'life'].includes(after)); assert.notEqual(after, before); assert.ok(await pop(page) > 0); await pause(page);
  });
  await check('mobile 320 and 390 layouts fit and canvas resizes', async () => {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 }); await page.waitForTimeout(150); await noOverflow(page, width);
      const sizes = await page.locator('#world').evaluate(el => ({ css: el.getBoundingClientRect().width, backing: el.width })); assert.ok(Math.abs(sizes.css - sizes.backing) <= 3);
      for (const kind of ['flow', 'sync', 'life']) { await page.locator('#tab-' + kind).click(); await noOverflow(page, width); }
      await page.screenshot({ path: path.join(artifacts, 'mobile-' + width + '.png'), fullPage: true });
    }
  });
  await check('reduced motion and touch painting at DPR 2', async () => {
    const mc = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const m = await mc.newPage(); observe(m, 'touch'); await m.goto(url); assert.equal(await m.locator('#play-label').textContent(), 'Play');
    await m.locator('#tab-life').click(); await m.locator('[data-preset="pulsar"]').click(); await m.locator('#world').scrollIntoViewIfNeeded();
    const before = await pop(m), r = await m.locator('#world').boundingBox();
    const cdp = await mc.newCDPSession(m);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x + 39, y: r.y + 100, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r.x + 90, y: r.y + 100, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.notEqual(await pop(m), before); assert.equal(await gen(m), 0);
    const size = await m.locator('#world').evaluate(el => ({ width: el.width, rect: el.getBoundingClientRect().width })); assert.ok(Math.abs(size.width - size.rect * 2) <= 4);
    await m.locator('[data-action="surprise"]').click(); assert.equal(await m.locator('#play-label').textContent(), 'Play'); await noOverflow(m, 390); await mc.close();
  });
  await check('self-contained file URL works entirely offline', async () => {
    const oc = await browser.newContext({ reducedMotion: 'reduce' }), o = await oc.newPage(); observe(o, 'offline-file'); await oc.setOffline(true);
    await o.goto(pathToFileURL(path.join(root, 'index.html')).href); await o.waitForSelector('#world[data-experiment="flow"]'); assert.equal(await o.locator('#play-label').textContent(), 'Play');
    await o.locator('#tab-life').click(); await o.locator('#step-button').click(); assert.equal(await gen(o), 1); await oc.close();
  });
  await check('no runtime or console errors', async () => { assert.deepEqual(errors, []); });
} catch (error) {
  results.push({ name: 'browser test setup and execution', pass: false, error: error.stack || String(error) });
  console.error(error.stack || error);
} finally {
  await context?.close().catch(() => {}); await browser?.close().catch(() => {}); await stopServer();
  const report = { passed: results.filter(x => x.pass).length, failed: results.filter(x => !x.pass).length, errors, results };
  await writeFile(path.join(artifacts, 'browser-report.json'), JSON.stringify(report, null, 2)); console.log(JSON.stringify({ passed: report.passed, failed: report.failed, errors }, null, 2));
  if (report.failed) process.exitCode = 1;
}
