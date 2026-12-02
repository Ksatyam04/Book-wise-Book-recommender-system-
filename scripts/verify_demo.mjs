import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { platform, release } from 'node:os';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const load = createRequire(process.env.BOOKWISE_NODE_PROJECT
  ? join(resolve(process.env.BOOKWISE_NODE_PROJECT), 'package.json') : import.meta.url);
const { chromium } = load('playwright-core');
const axe = await readFile(load.resolve('axe-core/axe.min.js'), 'utf8');
const pages = 'https://ksatyam04.github.io/Book-wise-Book-recommender-system-/';
const repository = 'Ksatyam04/Book-wise-Book-recommender-system-';
const viewports = [[1440, 900], [1920, 1080], [768, 1024], [390, 844]];
const recordingViewport = { width: 1920, height: 1080 };
const title = 'The Weather Room';
const emptyMessage = 'Save a title to find it again in this browser.';
const record = process.argv.includes('--record');
const startedAt = new Date().toISOString();
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const source = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const output = join(root, 'test-results', `bookwise-b02-${source.slice(0, 12)}-${startedAt.replace(/[:.]/g, '')}`);
await mkdir(join(root, 'test-results'), { recursive: true });
await mkdir(output);

const receipt = {
  schemaVersion: 1, source, startedAt, data: 'Eight fictional titles and ten synthetic reader profiles',
  verifierSha256: sha256(await readFile(fileURLToPath(import.meta.url))),
  environment: { os: `${platform()} ${release()}`, node: process.version, playwright: load('playwright-core/package.json').version,
    browserChannel: 'msedge', dpr: 1, reducedMotion: 'no-preference' },
  review: { human: 'pending' }, flask: [], pages: [],
};

async function get(url) {
  const response = await fetch(url, { redirect: 'error', cache: 'no-cache', signal: AbortSignal.timeout(20_000) });
  assert.equal(response.status, 200, `Expected HTTP 200 at ${url}`);
  return response;
}

async function checkPublicRelease() {
  const api = `https://api.github.com/repos/${repository}/deployments`;
  const [deployment] = await (await get(`${api}?environment=github-pages&per_page=1`)).json();
  assert.match(deployment.sha, /^[a-f0-9]{40}$/);
  const [status] = await (await get(`${api}/${deployment.id}/statuses`)).json();
  assert.equal(status.state, 'success');
  assert.equal(status.environment_url, pages);

  const exportPath = join(root, 'docs');
  const files = (await readdir(exportPath)).filter(file => /^(?:index\.html|book-[a-z-]+\.html|library\.css|browse\.js|shortlist\.js)$/.test(file)).sort();
  assert.equal(files.length, 12);
  const githubSource = `https://raw.githubusercontent.com/${repository}/${deployment.sha}/docs/`;
  const hashes = await Promise.all(files.map(async file => {
    const [local, served, committed] = await Promise.all([
      readFile(join(exportPath, file)),
      get(new URL(file, pages)).then(response => response.arrayBuffer()),
      get(new URL(file, githubSource)).then(response => response.arrayBuffer()),
    ]);
    assert.ok(local.equals(Buffer.from(served)), `Pages differs from the local export at ${file}`);
    assert.ok(local.equals(Buffer.from(committed)), `Deployment source differs at ${file}`);
    return [file, sha256(local)];
  }));
  assert.equal(sha256(Buffer.from(await (await get(pages)).arrayBuffer())), new Map(hashes).get('index.html'));
  return { url: pages, deploymentId: deployment.id, revision: deployment.sha, deployedAt: status.created_at,
    files: Object.fromEntries(hashes), exportSha256: sha256(JSON.stringify(hashes)) };
}

async function journey(page, base, { screen, mark = async () => {} } = {}) {
  const published = base === pages;
  const resultUrl = new URL(published ? 'book-low-tide.html' : 'recommend?book=low-tide', base).href;
  const errors = [];
  page.on('pageerror', error => errors.push(error.name));

  async function checkDocument(response, file) {
    assert.equal(response.status(), 200);
    if (published) {
      assert.equal(sha256(await response.body()), receipt.release.files[file],
        `Browser received a different public version of ${file}`);
    }
  }

  await checkDocument(await page.goto(base), 'index.html');
  assert.equal(page.url(), base);
  await page.getByRole('heading', { name: 'Reading index' }).waitFor();
  if (published) await page.getByText('Static demo', { exact: true }).waitFor();
  const save = page.getByRole('button', { name: `Save ${title} to reading list` });
  const shelf = page.getByRole('region', { name: 'Reading list' });
  const savedTitle = shelf.getByRole('link', { name: title });
  await shelf.getByText(emptyMessage).waitFor();
  if (screen) await page.screenshot({ path: join(output, `${screen}-index.png`), fullPage: true });
  await mark('BookWise Pages demo with fictional titles and synthetic ratings', 5000);

  for (let tab = 0; tab < 30; tab++) {
    await page.keyboard.press('Tab');
    if (await save.evaluate(button => button === document.activeElement)) break;
  }
  assert.ok(await save.evaluate(button => button === document.activeElement && button.matches(':focus-visible')));
  await page.keyboard.press('Space');
  await savedTitle.waitFor();
  assert.equal(await save.getAttribute('aria-pressed'), 'true');
  await shelf.getByText('Saved to reading list.').waitFor();
  await mark(`Saved ${title} with Space`, 6000);

  await page.getByLabel('Choose a title').selectOption('low-tide');
  const [recommendation] = await Promise.all([
    page.waitForResponse(response => response.url() === resultUrl && response.request().isNavigationRequest()),
    page.getByRole('button', { name: 'Find related' }).click(),
  ]);
  await checkDocument(recommendation, 'book-low-tide.html');
  await page.getByRole('heading', { name: 'Readers of Maps at Low Tide also liked', exact: true }).waitFor();
  const firstResult = page.locator('.suggestions li').first();
  assert.equal(await firstResult.getByRole('link').innerText(), title);
  await firstResult.getByText('4 shared fictional readers', { exact: true }).waitFor();
  await savedTitle.waitFor();
  await mark('Maps at Low Tide recommends The Weather Room with four shared fictional readers', 6000);

  await checkDocument(await page.reload(), 'book-low-tide.html');
  await savedTitle.waitFor();
  assert.equal(await save.getAttribute('aria-pressed'), 'true');
  await mark('Reloaded recommendations and confirmed the title is still saved', 6000);
  if (screen) {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.evaluate(axe);
    assert.deepEqual(await page.evaluate(async () => (await window.axe.run()).violations.map(issue => issue.id)), []);
    await page.screenshot({ path: join(output, `${screen}-saved.png`), fullPage: true });
  }

  await save.click();
  await shelf.getByText('Removed from reading list.').waitFor();
  await savedTitle.waitFor({ state: 'detached' });
  await mark('Removed the title with a pointer click', 6000);
  await checkDocument(await page.reload(), 'book-low-tide.html');
  await shelf.getByText(emptyMessage).waitFor();
  assert.equal(await savedTitle.count(), 0);
  assert.equal(await save.getAttribute('aria-pressed'), 'false');
  await mark('Reloaded and confirmed the browser-local reading list stayed empty', 6000);
  assert.deepEqual(errors, []);
  return resultUrl;
}

async function verifyViewports(browser, base, label) {
  for (const [width, height] of viewports) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: false, hasTouch: width === 390 });
    try {
      const resultUrl = await journey(await context.newPage(), base, { screen: `${label}-${width}x${height}` });
      receipt[label].push({ width, height, resultUrl, overflow: false, axeViolations: [], pageErrors: [] });
      console.log(`${label} ${width}x${height} passed save, recommend, reload, remove and reload`);
    } finally {
      await context.close();
    }
  }
}

async function verifyFlask(browser) {
  const server = spawn(process.env.BOOKWISE_PYTHON || 'python', ['-u', '-c',
    'from app import app; from werkzeug.serving import make_server; server = make_server("127.0.0.1", 0, app); print(server.server_port); server.serve_forever()'],
  { cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
  const lines = createInterface({ input: server.stdout });
  try {
    const port = await new Promise((fulfill, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timed out starting Flask')), 30_000);
      lines.once('line', line => { clearTimeout(timeout); fulfill(line.trim()); });
      server.once('error', error => { clearTimeout(timeout); reject(error); });
      server.once('exit', code => { clearTimeout(timeout); reject(new Error(`Flask exited with code ${code}`)); });
    });
    assert.match(port, /^\d+$/);
    const base = `http://127.0.0.1:${port}/`;
    await verifyViewports(browser, base, 'flask');
    const post = await fetch(new URL('recommend_books', base), {
      method: 'POST', body: new URLSearchParams({ book: 'night-train' }), signal: AbortSignal.timeout(5000),
    });
    assert.equal(post.status, 200);
    assert.match(await post.text(), /Readers of The Last Night Train also liked/);
    receipt.flaskPost = { path: '/recommend_books', book: 'night-train', status: 200 };
  } finally {
    lines.close();
    server.kill();
  }
}

async function recordJourney(browser) {
  const raw = 'bookwise-reading-list-raw.webm';
  const edited = 'bookwise-reading-list.webm';
  const context = await browser.newContext({ viewport: recordingViewport,
    recordVideo: { dir: output, size: recordingViewport } });
  const steps = [];
  let video;
  const capturedAt = new Date().toISOString();
  try {
    const page = await context.newPage();
    video = page.video();
    await journey(page, pages, { mark: async (observation, holdMs) => {
      steps.push({ observation, observedAt: new Date().toISOString(), holdMs });
      await delay(holdMs);
    } });
  } finally {
    await context.close();
  }
  await video.saveAs(join(output, raw));
  await video.delete();
  receipt.video = {
    status: 'captured', capturedAt, url: pages, steps, viewport: recordingViewport,
    raw: { file: raw, sha256: sha256(await readFile(join(output, raw))) },
  };

  const ffmpeg = process.env.BOOKWISE_FFMPEG || 'ffmpeg';
  const sourceStartSeconds = 0.25;
  const args = ['-nostdin', '-v', 'error', '-n', '-i', raw, '-ss', String(sourceStartSeconds),
    '-an', '-c:v', 'libvpx-vp9', '-deadline', 'good', '-cpu-used', '4',
    '-crf', '32', '-b:v', '0', '-r', '30', '-threads', '2', edited];
  execFileSync(ffmpeg, args, { cwd: output, windowsHide: true, timeout: 120_000 });
  receipt.video.status = 'encoded';
  receipt.video.edit = {
    file: edited, sha256: sha256(await readFile(join(output, edited))), sourceStartSeconds,
    tool: execFileSync(ffmpeg, ['-version'], { encoding: 'utf8' }).split(/\r?\n/, 1)[0], args,
  };

  const player = await browser.newPage();
  try {
    await player.goto(pathToFileURL(join(output, edited)).href);
    const media = player.locator('video');
    await player.waitForFunction(() => Number.isFinite(document.querySelector('video')?.duration));
    receipt.video.playback = await media.evaluate(video => ({ width: video.videoWidth, height: video.videoHeight,
      durationSeconds: video.duration }));
    assert.equal(receipt.video.playback.width, recordingViewport.width);
    assert.equal(receipt.video.playback.height, recordingViewport.height);
    const minimumDuration = steps.reduce((total, step) => total + step.holdMs, 0) / 1000 - sourceStartSeconds;
    assert.ok(receipt.video.playback.durationSeconds >= minimumDuration - 0.5);
    await media.evaluate(video => { video.muted = true; return video.play(); });
    await player.waitForFunction(() => document.querySelector('video')?.ended, undefined, { timeout: 45_000 });
    receipt.video.playback.ended = true;
    receipt.video.status = 'playback_verified';
  } finally {
    await player.close();
  }
}

let browser;
let stage = 'browser launch';
try {
  browser = await chromium.launch({ channel: 'msedge' });
  receipt.environment.browserVersion = browser.version();
  stage = 'flask';
  await verifyFlask(browser);
  stage = 'release';
  receipt.release = await checkPublicRelease();
  stage = 'pages';
  await verifyViewports(browser, pages, 'pages');
  if (record) {
    stage = 'recording';
    await recordJourney(browser);
  }
  receipt.completedAt = new Date().toISOString();
} catch (error) {
  receipt.failedStage = stage;
  throw error;
} finally {
  await browser?.close();
  await writeFile(join(output, 'manifest.json'), JSON.stringify(receipt, null, 2) + '\n');
  console.log(`Local artifacts: ${output}`);
}
