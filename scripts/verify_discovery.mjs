import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const local = createRequire(import.meta.url);
const packages = process.env.BOOKWISE_NODE_PROJECT
  ? createRequire(join(resolve(process.env.BOOKWISE_NODE_PROJECT), 'package.json'))
  : createRequire(new URL('../../ishu-ai/package.json', import.meta.url));
function dependency(name) {
  if (process.env.BOOKWISE_NODE_PROJECT) return packages.resolve(name);
  try {
    return local.resolve(name);
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    return packages.resolve(name);
  }
}
const { chromium } = local(dependency('playwright-core'));
const axe = await readFile(dependency('axe-core/axe.min.js'), 'utf8');
const viewports = [[1440, 900], [1920, 1080], [768, 1024], [390, 844]];
const baseline = process.argv.includes('--baseline');
const record = process.argv.includes('--record');
const capture = baseline || record || process.argv.includes('--capture');
const output = join(root, 'test-results', `bookwise-b03-${baseline ? 'baseline' : 'discovery'}-${Date.now()}`);
if (capture) await mkdir(output, { recursive: true });

// Serve the checked-in export under a Pages-style subpath without Flask routes in that edition.
const server = spawn(process.env.BOOKWISE_PYTHON || 'python', ['-u', '-c', `
from pathlib import Path
from werkzeug.middleware.dispatcher import DispatcherMiddleware
from werkzeug.middleware.shared_data import SharedDataMiddleware
from werkzeug.serving import make_server
from app import app

assets = SharedDataMiddleware(
    lambda env, start: (start("404 Not Found", [("Content-Length", "0")]), [b""])[1],
    {"/": str(Path("docs").resolve())},
)

def static_edition(env, start):
    if env["PATH_INFO"] in {"/", "/original/"}:
        env = dict(env, PATH_INFO=env["PATH_INFO"] + "index.html")
    return assets(env, start)

server = make_server("127.0.0.1", 0, DispatcherMiddleware(app, {"/bookwise-preview": static_edition}))
print(server.server_port)
server.serve_forever()
`], { cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
const lines = createInterface({ input: server.stdout });

async function checkLayout(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal overflow');
}

async function open(page, url) {
  const response = await page.goto(String(url));
  assert.equal(response.status(), 200);
}

async function screenshot(page, name) {
  if (capture) await page.screenshot({ path: join(output, `${name}.png`), fullPage: true });
}

async function accessibility(page) {
  await checkLayout(page);
  await page.evaluate(axe);
  const violations = await page.evaluate(async () => (await window.axe.run()).violations.map(issue => issue.id));
  assert.deepEqual(violations, []);
}

async function verifyJourney(page, base, edition, screen, touch, recording) {
  const discovery = page.getByRole('region', { name: 'Reading index' });
  const query = page.getByRole('searchbox', { name: 'Search by title or author' });
  const count = discovery.getByRole('status');
  const shelf = page.getByRole('region', { name: 'Reading list' });
  const savedTitle = shelf.getByRole('link', { name: 'The Weather Room', exact: true });
  const slot = name => discovery.getByRole('link', { name, exact: true });
  await count.getByText('8 books', { exact: true }).waitFor();
  assert.equal(await discovery.getAttribute('data-mode'), 'synthetic');
  assert.equal(await discovery.getAttribute('data-source-revision'), 'bookwise-synthetic-v1');
  await accessibility(page);
  const reviewPause = () => recording ? page.waitForTimeout(1500) : Promise.resolve();

  await page.getByRole('link', { name: 'Discover', exact: true }).click();
  await query.fill('mArA VaLe');
  await count.getByText('2 books', { exact: true }).waitFor();
  await slot('Maps at Low Tide').waitFor();
  await slot('The Weather Room').waitFor();
  await slot('The Glass Garden').waitFor({ state: 'hidden' });
  await reviewPause();

  await query.fill('no matching author');
  await count.getByText('0 books', { exact: true }).waitFor();
  await discovery.getByText('No titles or authors match your search.').waitFor();
  assert.equal(await discovery.locator('li:visible').count(), 0);
  await screenshot(page, `${screen}-no-matches`);
  await discovery.getByRole('button', { name: 'Clear search' }).click();
  await count.getByText('8 books', { exact: true }).waitFor();
  assert.ok(await query.evaluate(input => input === document.activeElement));
  assert.equal(new URL(page.url()).searchParams.has('q'), false);

  const term = '  lOw TiDe  ';
  await query.fill(term);
  await count.getByText('1 book', { exact: true }).waitFor();
  assert.equal(await query.inputValue(), term);
  await screenshot(page, `${screen}-search`);
  const seed = slot('Maps at Low Tide');
  if (touch) {
    await seed.tap();
  } else {
    // Starting at the search field, tab past Clear and the cover link to the title link.
    for (let tab = 0; tab < 3; tab += 1) await page.keyboard.press('Tab');
    assert.ok(await seed.evaluate(link => link === document.activeElement && link.matches(':focus-visible')));
    await page.keyboard.press('Enter');
  }
  const related = page.getByRole('region', { name: 'Readers of Maps at Low Tide also liked' });
  await related.waitFor();
  const result = new URL(page.url());
  assert.equal(result.pathname, new URL(edition === 'Flask' ? 'recommend' : 'book-low-tide.html', base).pathname);
  assert.equal(result.searchParams.get('q'), term);
  await page.getByText('Typographic placeholder · Original BookWise CSS', { exact: true }).waitFor();
  assert.equal(await query.inputValue(), term);
  await count.getByText('1 book', { exact: true }).waitFor();
  const first = related.getByRole('listitem').first();
  assert.equal(await first.getByRole('link').innerText(), 'The Weather Room');
  await first.getByText('4 shared fictional readers', { exact: true }).waitFor();
  const save = first.getByRole('button', { name: 'Save recommendation The Weather Room to reading list' });
  await accessibility(page);
  await screenshot(page, `${screen}-recommendations`);
  await reviewPause();
  if (touch) await save.tap();
  else await save.press('Space');
  await savedTitle.waitFor();
  await shelf.getByText('Saved to reading list.', { exact: true }).waitFor();
  assert.equal(await save.getAttribute('aria-pressed'), 'true');
  assert.equal((await page.reload()).status(), 200);
  await savedTitle.waitFor();
  assert.equal(await save.getAttribute('aria-pressed'), 'true');
  await screenshot(page, `${screen}-saved`);
  if (recording) await shelf.scrollIntoViewIfNeeded();
  await reviewPause();

  const remove = shelf.getByRole('button', { name: 'Remove The Weather Room from reading list' });
  if (touch) await remove.tap();
  else await remove.click();
  await shelf.getByText('Removed from reading list.', { exact: true }).waitFor();
  await savedTitle.waitFor({ state: 'detached' });
  assert.equal((await page.reload()).status(), 200);
  await shelf.getByText('Save a title to find it again in this browser.').waitFor();
  assert.equal(await save.getAttribute('aria-pressed'), 'false');
  await page.goBack();
  await query.waitFor();
  assert.equal(await query.inputValue(), term);
  await seed.waitFor();
  await count.getByText('1 book', { exact: true }).waitFor();
}

async function verifyStorageDenied(browser, base) {
  const page = await browser.newPage();
  try {
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => { throw new DOMException('Storage disabled for verification', 'SecurityError'); };
    });
    await open(page, base);
    const save = page.getByRole('button', { name: 'Save The Weather Room to reading list', exact: true });
    await save.click();
    const shelf = page.getByRole('region', { name: 'Reading list' });
    await shelf.getByRole('status').getByText('This browser did not allow the reading list to be saved.').waitFor();
    assert.equal(await save.getAttribute('aria-pressed'), 'false');
    assert.equal(await shelf.getByRole('link').count(), 0);
  } finally {
    await page.close();
  }
}

async function verifyTitleForm(browser, base, edition) {
  const page = await browser.newPage();
  try {
    const isStatic = edition === 'Static';
    const url = new URL(isStatic ? 'original/recommend.html' : 'recommend', base);
    // The authored preview's remote assets are outside this loopback interaction check.
    await page.route('**/*', route => (
      new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort()
    ));
    await open(page, url);
    await page.getByLabel('Choose a title').selectOption('night-train');
    await page.getByRole('button', { name: isStatic ? 'Find Recommendations' : 'Find related', exact: true }).click();
    await page.getByRole('heading', {
      name: isStatic ? 'A City of Street Lamps' : 'Readers of The Last Night Train also liked',
      exact: true,
    }).waitFor();
    assert.equal(new URL(page.url()).pathname, new URL(isStatic ? 'original/book-night-train.html' : 'recommend', base).pathname);
    if (isStatic) {
      await page.getByRole('link', { name: 'Reading index' }).click();
      await page.getByRole('searchbox', { name: 'Search by title or author' }).waitFor();
    }
  } finally {
    await page.close();
  }
}

let browser;
try {
  const port = await new Promise((fulfill, reject) => {
    const timeout = setTimeout(() => reject(new Error('Timed out starting BookWise')), 15_000);
    lines.once('line', line => { clearTimeout(timeout); fulfill(line.trim()); });
    server.once('error', error => { clearTimeout(timeout); reject(error); });
    server.once('exit', code => { clearTimeout(timeout); reject(new Error(`BookWise exited with code ${code}`)); });
  });
  assert.match(port, /^\d+$/);
  const origin = `http://127.0.0.1:${port}/`;
  browser = await chromium.launch({ channel: 'msedge' });
  console.log(`Edge ${browser.version()}`);

  for (const [edition, base] of [['Flask', origin], ['Static', new URL('bookwise-preview/', origin).href]]) {
    for (const [width, height] of viewports) {
      const touch = width === 390;
      const recording = record && !baseline && edition === 'Flask' && width === 1440;
      const viewport = { width, height };
      const context = await browser.newContext({
        viewport, isMobile: touch, hasTouch: touch,
        recordVideo: recording ? { dir: output, size: viewport } : undefined,
      });
      let video;
      try {
        const page = await context.newPage();
        video = page.video();
        const pageErrors = [];
        const consoleErrors = [];
        page.on('pageerror', error => pageErrors.push(error.name));
        page.on('console', entry => {
          if (entry.type() === 'error') consoleErrors.push({ message: entry.text(), url: entry.location().url });
        });
        const screen = `${edition.toLowerCase()}-${width}x${height}`;
        await open(page, base);
        await checkLayout(page);
        await screenshot(page, `${screen}-index`);
        if (baseline) {
          const result = edition === 'Flask' ? 'recommend?book=low-tide' : 'book-low-tide.html';
          await open(page, new URL(result, base));
          await page.getByRole('heading', { name: 'Readers of Maps at Low Tide also liked' }).waitFor();
          await checkLayout(page);
          await screenshot(page, `${screen}-recommendations`);
        } else {
          await verifyJourney(page, base, edition, screen, touch, recording);
          assert.deepEqual(pageErrors, []);
          assert.deepEqual(consoleErrors, []);
          console.log(`${edition} ${width}x${height}: title and author search, reset, recommend, save, reload, remove, back, layout and axe passed`);
        }
      } finally {
        await context.close();
        if (video) {
          await video.saveAs(join(output, 'flask-discovery-review.webm'));
          await video.delete();
        }
      }
    }
    if (!baseline) {
      await verifyStorageDenied(browser, base);
      console.log(`${edition}: denied storage preserves the prior reading list`);
      await verifyTitleForm(browser, base, edition);
      console.log(`${edition}: existing title form still opens its recommendation`);
    }
  }
} finally {
  await browser?.close();
  lines.close();
  server.kill();
  if (capture) console.log(`Private captures: ${output}`);
}
