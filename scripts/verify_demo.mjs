import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, relative, resolve, sep } from 'node:path';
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
const repositoryApi = 'https://api.github.com/repos/Ksatyam04/Book-wise-Book-recommender-system-';
const publicAssets = ['original/original-support.css', 'library.css', 'browse.js', 'shortlist.js'];
const viewports = [[1440, 900], [1920, 1080], [768, 1024], [390, 844]];
const recordingViewport = { width: 1920, height: 1080 };
const title = 'The Weather Room';
const emptyMessage = 'Save a title to find it again in this browser.';
const record = process.argv.includes('--record');
const startedAt = new Date().toISOString();
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const gitBlob = bytes => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
const digest = async file => sha256(await readFile(join(output, file)));
const git = (...args) => execFileSync('git', args, { cwd: root });
const source = git('rev-parse', 'HEAD').toString().trim();
const diff = git('diff', '--binary', '--no-ext-diff', 'HEAD', '--');
const output = join(root, 'test-results', `bookwise-b02-${source.slice(0, 12)}-${startedAt.replace(/[:.]/g, '')}`);
await mkdir(join(root, 'test-results'), { recursive: true });
await mkdir(output);

const receipt = {
  schemaVersion: 5, source, startedAt, data: 'Eight fictional titles and ten synthetic reader profiles',
  branch: git('rev-parse', '--abbrev-ref', 'HEAD').toString().trim(),
  trackedDiffSha256: diff.length ? sha256(diff) : null,
  lockfileSha256: sha256(await readFile(join(root, 'requirements.lock'))),
  verifierSha256: sha256(await readFile(fileURLToPath(import.meta.url))),
  environment: { os: `${platform()} ${release()}`, node: process.version, playwright: load('playwright-core/package.json').version,
    axe: load('axe-core/package.json').version, browserChannel: 'msedge', headless: true, dpr: 1, reducedMotion: 'no-preference' },
  review: { human: 'pending' }, flask: [], pages: [],
};

async function get(url) {
  const response = await fetch(url, { redirect: 'error', cache: 'no-cache', signal: AbortSignal.timeout(20_000) });
  assert.equal(response.status, 200, `Expected HTTP 200 at ${url}`);
  return response;
}

async function getPagesDeployment() {
  const api = `${repositoryApi}/deployments`;
  const [deployment] = await (await get(`${api}?environment=github-pages&per_page=1`)).json();
  assert.match(deployment.sha, /^[a-f0-9]{40}$/);
  const [status] = await (await get(`${api}/${deployment.id}/statuses`)).json();
  assert.equal(status.state, 'success');
  assert.equal(status.environment_url, pages);
  return { url: pages, deploymentId: deployment.id, revision: deployment.sha, deployedAt: status.created_at };
}

async function checkPublicRelease() {
  const deployment = await getPagesDeployment();
  const exportPath = join(root, 'docs');
  const files = (await readdir(exportPath, { recursive: true, withFileTypes: true }))
    .filter(entry => entry.isFile())
    .map(entry => relative(exportPath, join(entry.parentPath, entry.name)).split(sep).join('/')).sort();
  const treeUrl = `${repositoryApi}/git/trees/${deployment.revision}?recursive=1`;
  const tree = await (await get(treeUrl)).json();
  assert.equal(tree.truncated, false, 'GitHub returned an incomplete deployment tree');
  const fixture = await readFile(join(root, 'app.py'));
  const fixtureBlob = tree.tree.find(entry => entry.type === 'blob' && entry.path === 'app.py')?.sha;
  assert.equal(gitBlob(fixture), fixtureBlob, 'The local fixture source differs from the Pages deployment commit');
  const committed = new Map(tree.tree.filter(entry => entry.type === 'blob' && entry.path.startsWith('docs/'))
    .map(entry => [entry.path.slice('docs/'.length), entry.sha]));
  assert.deepEqual(files, [...committed.keys()].sort(), 'Local and deployed export paths differ');
  const hashes = await Promise.all(files.map(async file => {
    const [local, served] = await Promise.all([
      readFile(join(exportPath, file)),
      get(new URL(file, pages)).then(response => response.arrayBuffer()),
    ]);
    assert.ok(local.equals(Buffer.from(served)), `Pages differs from the local export at ${file}`);
    assert.equal(gitBlob(local), committed.get(file), `Deployment source differs at ${file}`);
    return [file, sha256(local)];
  }));
  for (const entry of ['', 'original/']) {
    const served = await (await get(new URL(entry, pages))).arrayBuffer();
    assert.equal(sha256(Buffer.from(served)), new Map(hashes).get(`${entry}index.html`));
  }
  return { ...deployment, fixture: { file: 'app.py', gitBlob: fixtureBlob, sha256: sha256(fixture) },
    files: Object.fromEntries(hashes), exportSha256: sha256(JSON.stringify(hashes)) };
}

async function confirmPublicRelease() {
  const current = await getPagesDeployment();
  for (const [field, value] of Object.entries(current)) {
    assert.equal(value, receipt.release[field], `Pages deployment changed during verification (${field})`);
  }
  receipt.release.recheckedAt = new Date().toISOString();
}

async function checkDocument(response, publishedFile) {
  assert.equal(response.status(), 200);
  if (publishedFile) {
    const path = publishedFile.replace(/(^|\/)index\.html$/, '$1');
    assert.equal(response.url(), new URL(path, pages).href);
    assert.equal(sha256(await response.body()), receipt.release.files[publishedFile],
      `Browser received a different public version of ${publishedFile}`);
  }
}

function observePublicAssets(page) {
  const expected = new Map(publicAssets.map(file => [new URL(file, pages).href, file]));
  const responses = new Map();
  page.on('response', response => {
    const file = expected.get(response.url());
    if (!file || responses.has(file)) return;
    // Read the body while this document is active, before subsequent navigations.
    responses.set(file, response.body().then(body => ({ status: response.status(), sha256: sha256(body) }),
      error => ({ error })));
  });

  return async () => {
    const verified = {};
    for (const file of publicAssets) {
      assert.ok(responses.has(file), `Edge did not load ${file}`);
      const observed = await responses.get(file);
      assert.ifError(observed.error);
      assert.equal(observed.status, 200, `Edge received an unexpected status for ${file}`);
      assert.equal(observed.sha256, receipt.release.files[file], `Edge received a different version of ${file}`);
      verified[file] = observed.sha256;
    }
    return verified;
  };
}

async function checkLayout(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Page overflows horizontally');
}

async function originalJourney(page, { screen, mark = async () => {} } = {}) {
  const original = new URL('original/', pages);
  await checkDocument(await page.goto(original.href), 'original/index.html');
  await page.getByRole('heading', { name: 'Discover Your Next Favorite Book' }).waitFor();
  await page.getByText('Demo titles and ratings are synthetic.', { exact: false }).waitFor({ state: 'attached' });
  assert.equal(await page.locator('.book-card').count(), 8);
  await checkLayout(page);
  if (screen) await page.screenshot({ path: join(output, `${screen}-original-index.png`), fullPage: true });
  await mark('Opened the authored BookWise design with the synthetic sample library', 4500, 'BookWise Pages uses synthetic ratings', 8);

  const [form] = await Promise.all([
    page.waitForNavigation(),
    page.getByRole('link', { name: 'Get Recommendations' }).click(),
  ]);
  await checkDocument(form, 'original/recommend.html');
  await page.getByRole('heading', { name: 'No Recommendations Yet' }).waitFor();
  await page.getByLabel('Choose a title').selectOption('low-tide');
  assert.equal(await page.getByLabel('Choose a title').inputValue(), 'low-tide');
  await mark('Selected Maps at Low Tide in the authored recommendation form', 3000, 'Choose Maps at Low Tide', 14);
  const [result] = await Promise.all([
    page.waitForNavigation(),
    page.getByRole('button', { name: 'Find Recommendations' }).click(),
  ]);
  await checkDocument(result, 'original/book-low-tide.html');
  await page.getByRole('heading', { name: title }).waitFor();
  assert.equal(await page.locator('.book-card h3').first().innerText(), title);
  await checkLayout(page);
  if (screen) await page.screenshot({ path: join(output, `${screen}-original-result.png`), fullPage: true });
  await mark('The authored recommendation screen returned The Weather Room for Maps at Low Tide', 4500,
    'Maps at Low Tide → The Weather Room', 14);

  const [index] = await Promise.all([page.waitForNavigation(), page.getByRole('link', { name: 'Reading index' }).click()]);
  await checkDocument(index, 'index.html');
  return index;
}

async function journey(page, base, { screen, entry, touch, mark = async () => {} } = {}) {
  const published = base === pages;
  const resultUrl = new URL(published ? 'book-low-tide.html' : 'recommend?book=low-tide', base).href;

  await checkDocument(entry ?? await page.goto(base), published ? 'index.html' : undefined);
  assert.equal(page.url(), base);
  await page.getByRole('heading', { name: 'Reading index' }).waitFor();
  if (published) await page.getByText('Static demo', { exact: true }).waitFor();
  const save = page.getByRole('button', { name: `Save ${title} to reading list` });
  const shelf = page.getByRole('region', { name: 'Reading list' });
  const savedTitle = shelf.getByRole('link', { name: title });
  await shelf.getByText(emptyMessage).waitFor();
  await checkLayout(page);
  if (screen) await page.screenshot({ path: join(output, `${screen}-index.png`), fullPage: true });
  await mark('Opened the reading index with an empty browser-local reading list', 4000, 'The reading list starts empty');

  for (let tab = 0; tab < 30; tab++) {
    await page.keyboard.press('Tab');
    if (await save.evaluate(button => button === document.activeElement)) break;
  }
  assert.ok(await save.evaluate(button => button === document.activeElement && button.matches(':focus-visible')));
  await page.keyboard.press('Space');
  await savedTitle.waitFor();
  assert.equal(await save.getAttribute('aria-pressed'), 'true');
  await shelf.getByText('Saved to reading list.').waitFor();
  await mark(`Saved ${title} with Space`, 5000);

  await page.getByLabel('Choose a title').selectOption('low-tide');
  const [recommendation] = await Promise.all([
    page.waitForResponse(response => response.url() === resultUrl && response.request().isNavigationRequest()),
    page.getByRole('button', { name: 'Find related' }).click(),
  ]);
  await checkDocument(recommendation, published ? 'book-low-tide.html' : undefined);
  await page.getByRole('heading', { name: 'Readers of Maps at Low Tide also liked', exact: true }).waitFor();
  const firstResult = page.locator('.suggestions li').first();
  assert.equal(await firstResult.getByRole('link').innerText(), title);
  await firstResult.getByText('4 shared fictional readers', { exact: true }).waitFor();
  await savedTitle.waitFor();
  await mark('Maps at Low Tide recommends The Weather Room with four shared fictional readers', 5000,
    'Four shared fictional readers');

  await checkDocument(await page.reload(), published ? 'book-low-tide.html' : undefined);
  await savedTitle.waitFor();
  assert.equal(await save.getAttribute('aria-pressed'), 'true');
  await mark('Reloaded recommendations and confirmed the title is still saved', 5000, 'Reloaded. The title stays saved');
  if (screen) {
    await checkLayout(page);
    await page.evaluate(axe);
    assert.deepEqual(await page.evaluate(async () => (await window.axe.run()).violations.map(issue => issue.id)), []);
    await page.screenshot({ path: join(output, `${screen}-saved.png`), fullPage: true });
  }

  if (touch) await save.tap();
  else await save.click();
  await shelf.getByText('Removed from reading list.').waitFor();
  await savedTitle.waitFor({ state: 'detached' });
  await mark(touch ? 'Removed the title with a tap' : 'Removed the title with a pointer click', 5000, 'Selected Saved to remove the title');
  await checkDocument(await page.reload(), published ? 'book-low-tide.html' : undefined);
  await shelf.getByText(emptyMessage).waitFor();
  assert.equal(await savedTitle.count(), 0);
  assert.equal(await save.getAttribute('aria-pressed'), 'false');
  await mark('Reloaded and confirmed the browser-local reading list stayed empty', 5000, 'Reloaded. The list stays empty');
  return resultUrl;
}

async function verifyViewports(browser, base, label) {
  for (const [width, height] of viewports) {
    const touch = width === 390;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
    try {
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.name));
      const screen = `${label}-${width}x${height}`;
      const checkAssets = label === 'pages' ? observePublicAssets(page) : undefined;
      const entry = label === 'pages' ? await originalJourney(page, { screen }) : undefined;
      const resultUrl = await journey(page, base, { screen, entry, touch });
      const browserAssets = await checkAssets?.();
      assert.deepEqual(pageErrors, []);
      receipt[label].push({ width, height, resultUrl, removalInput: touch ? 'touch' : 'pointer',
        originalPreview: label === 'pages' ? 'original/book-low-tide.html' : undefined,
        browserAssets, overflow: false, axeViolations: [], pageErrors });
      console.log(`${label} ${width}x${height} passed save, recommend, reload, remove and reload`);
    } finally {
      await context.close();
    }
  }
}

async function verifyStorageDenied(browser, base, label) {
  const context = await browser.newContext();
  try {
    await context.addInitScript(() => {
      Storage.prototype.setItem = function () { throw new DOMException('Verification: blocked write', 'SecurityError'); };
    });
    const page = await context.newPage();
    await checkDocument(await page.goto(base), label === 'pages' ? 'index.html' : undefined);
    const save = page.getByRole('button', { name: `Save ${title} to reading list` });
    const shelf = page.getByRole('region', { name: 'Reading list' });
    await save.click();
    const message = 'This browser did not allow the reading list to be saved.';
    await shelf.getByRole('status').getByText(message).waitFor();
    assert.equal(await save.getAttribute('aria-pressed'), 'false');
    assert.equal(await shelf.getByRole('link', { name: title }).count(), 0);
    await shelf.getByText(emptyMessage).waitFor();
    (receipt.storageDenied ??= {})[label] = { message, pressed: false, savedTitles: 0 };
  } finally {
    await context.close();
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
    await verifyStorageDenied(browser, base, 'flask');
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

function webvttTime(milliseconds) {
  return new Date(Math.round(milliseconds)).toISOString().slice(11, 23);
}

function captionTrack(steps, trimMs) {
  const cues = steps.map(({ caption, line, elapsedMs, holdMs }) => {
    // Leave space around scene changes and keep captions within the observed hold.
    const start = Math.max(0, elapsedMs - trimMs + 300);
    const end = elapsedMs - trimMs + holdMs - 300;
    return `${webvttTime(start)} --> ${webvttTime(end)} line:${line}%\n${caption}`;
  });
  return `WEBVTT\n\n${cues.join('\n\n')}\n`;
}

async function recordJourney(browser) {
  const version = 6;
  const raw = 'bookwise-reading-list-raw.webm';
  const edited = `bookwise-reading-list-preview-v${version}.webm`;
  const captionFile = `bookwise-reading-list-preview-v${version}.vtt`;
  const context = await browser.newContext({ viewport: recordingViewport,
    recordVideo: { dir: output, size: recordingViewport } });
  const steps = [];
  const pageErrors = [];
  let video;
  let browserAssets;
  const capturedAt = new Date().toISOString();
  const captureStart = performance.now();
  try {
    const page = await context.newPage();
    video = page.video();
    page.on('pageerror', error => pageErrors.push(error.name));
    const checkAssets = observePublicAssets(page);
    const mark = async (observation, holdMs, caption = observation, line = 19) => {
      steps.push({ observation, caption: `${caption}.`, line, holdMs,
        observedAt: new Date().toISOString(), elapsedMs: Math.round(performance.now() - captureStart) });
      await delay(holdMs);
    };
    const entry = await originalJourney(page, { mark });
    await journey(page, pages, { entry, mark });
    browserAssets = await checkAssets();
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
  await video.saveAs(join(output, raw));
  await video.delete();
  receipt.video = {
    status: 'captured', capturedAt, url: new URL('original/', pages).href, steps, viewport: recordingViewport,
    version, visibility: 'private', deploymentId: receipt.release.deploymentId, browserAssets,
    releaseRevision: receipt.release.revision, exportSha256: receipt.release.exportSha256,
    fixtureSha256: receipt.release.fixture.sha256, pageErrors,
    raw: { file: raw, sha256: await digest(raw) },
  };

  const ffmpeg = process.env.BOOKWISE_FFMPEG || 'ffmpeg';
  // Keep a short lead-in once the opening screen has loaded.
  const sourceStartSeconds = Math.max(250, steps[0].elapsedMs - 750) / 1000;
  const args = ['-nostdin', '-v', 'error', '-n', '-i', raw, '-ss', String(sourceStartSeconds),
    '-an', '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-row-mt', '1',
    '-crf', '32', '-b:v', '0', '-r', '30', '-threads', '4', edited];
  console.log('Encoding the private BookWise walkthrough');
  execFileSync(ffmpeg, args, { cwd: output, windowsHide: true, timeout: 300_000 });
  receipt.video.status = 'encoded';
  receipt.video.edit = {
    file: edited, sha256: await digest(edited), sourceStartSeconds, playbackSpeed: 1, fps: 30, hasAudio: false,
    tool: execFileSync(ffmpeg, ['-version'], { encoding: 'utf8' }).split(/\r?\n/, 1)[0], args,
  };

  const captions = captionTrack(steps, sourceStartSeconds * 1000);
  await writeFile(join(output, captionFile), captions);
  receipt.video.captions = { file: captionFile, sha256: await digest(captionFile), language: 'en', cues: steps.length };

  const player = await browser.newPage({ viewport: recordingViewport });
  try {
    await player.goto(pathToFileURL(join(output, edited)).href);
    const media = player.locator('video');
    await player.waitForFunction(() => Number.isFinite(document.querySelector('video')?.duration));
    receipt.video.playback = await media.evaluate(video => ({ width: video.videoWidth, height: video.videoHeight,
      durationSeconds: video.duration }));
    assert.equal(receipt.video.playback.width, recordingViewport.width);
    assert.equal(receipt.video.playback.height, recordingViewport.height);
    const minimumDuration = steps.reduce((total, step) => total + step.holdMs, 0) / 1000;
    assert.ok(receipt.video.playback.durationSeconds >= minimumDuration - 0.5);
    await media.evaluate((video, captions) => {
      video.pause();
      video.controls = false;
      const track = document.createElement('track');
      track.kind = 'captions';
      track.srclang = 'en';
      track.src = URL.createObjectURL(new Blob([captions], { type: 'text/vtt' }));
      video.append(track);
      track.track.mode = 'showing';
    }, captions);
    await player.waitForFunction(() => document.querySelector('track')?.readyState >= 2);
    const cues = await media.evaluate(video => {
      const track = video.querySelector('track');
      if (track.readyState !== 2) throw new Error('Could not load WebVTT captions');
      URL.revokeObjectURL(track.src);
      return Array.from(track.track.cues, cue => ({ start: cue.startTime, end: cue.endTime, text: cue.text }));
    });
    assert.deepEqual(cues.map(cue => cue.text), steps.map(step => step.caption));
    assert.ok(cues.every((cue, index) => cue.start < cue.end && cue.end <= receipt.video.playback.durationSeconds &&
      (index === 0 || cue.start >= cues[index - 1].end)), 'Caption cues overlap or extend past the edit');

    receipt.video.playback.stills = [];
    for (const [index, cue] of cues.entries()) {
      const seconds = (cue.start + cue.end) / 2;
      await media.evaluate((video, seconds) => {
        video.currentTime = seconds;
      }, seconds);
      await player.waitForFunction(text => {
        const video = document.querySelector('video');
        return !video.seeking && video.textTracks[0].activeCues?.[0]?.text === text;
      }, cue.text);
      const file = `preview-v${version}-step-${index + 1}.png`;
      await media.screenshot({ path: join(output, file) });
      receipt.video.playback.stills.push({ file, sha256: await digest(file), seconds, observation: steps[index].observation });
    }
    await media.evaluate(video => { video.currentTime = 0; });
    await media.evaluate(video => { video.muted = true; return video.play(); });
    await player.waitForFunction(() => document.querySelector('video')?.ended, undefined,
      { timeout: (receipt.video.playback.durationSeconds + 10) * 1000 });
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
  await verifyStorageDenied(browser, pages, 'pages');
  if (record) {
    stage = 'recording';
    await recordJourney(browser);
  }
  stage = 'release recheck';
  await confirmPublicRelease();
  receipt.completedAt = new Date().toISOString();
} catch (error) {
  receipt.failedStage = stage;
  throw error;
} finally {
  await browser?.close();
  await writeFile(join(output, 'manifest.json'), JSON.stringify(receipt, null, 2) + '\n');
  console.log(`Local artifacts: ${output}`);
}
