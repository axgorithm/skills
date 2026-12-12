#!/usr/bin/env node
// Runs measure.js against a URL at several screen widths with Playwright and prints one
// JSON report: per-width results plus a cross-width comparison of every frame's gutters.
//
//   node check.mjs <url> [--widths 375,768,1280,1920] [--root "<css selector>"] [--shots <dir>]
//
// Playwright is resolved from the current working directory, so run it from a project that
// has `playwright` (or `playwright-core`) installed, or from a scratch folder where you ran
// `npm i playwright-core`. It uses Playwright's Chromium if installed, else your local Chrome.
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const url = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!url) { console.error('usage: node check.mjs <url> [--widths 375,768,1280,1920] [--root selector] [--shots dir]'); process.exit(2); }
const widths = opt('widths', '375,768,1280,1920').split(',').map(Number);
const rootSel = opt('root');
const shots = opt('shots');

const require = createRequire(pathToFileURL(join(process.cwd(), 'noop.js')));
let pw;
for (const name of ['playwright', 'playwright-core', '@playwright/test']) {
  try { pw = require(name); break; } catch {}
}
if (!pw) {
  console.error('Playwright not found from this directory. Either run from a project that has it, or:\n  mkdir -p <scratch>/align && cd <scratch>/align && npm i playwright-core && node ' + fileURLToPath(import.meta.url) + ' ' + url);
  process.exit(3);
}

let browser;
try { browser = await pw.chromium.launch(); }
catch { browser = await pw.chromium.launch({ channel: 'chrome' }); }

const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'measure.js'), 'utf8');
const page = await browser.newPage();
const results = [];
for (const width of widths) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => document.fonts && document.fonts.ready);
  if (rootSel) await page.evaluate((s) => { window.__ALIGN_ROOT = s; }, rootSel);
  const report = await page.evaluate(source);
  if (shots) {
    mkdirSync(shots, { recursive: true });
    report.screenshot = join(shots, `${width}.png`);
    await page.screenshot({ path: report.screenshot, fullPage: true });
  }
  results.push(report);
}
await browser.close();

// Page margins: the same page-wide frame (the page, or a band/section spanning >= 90% of the
// viewport) with a different declared gutter at different widths. Component padding that
// changes per breakpoint is easier to find in the code (see SKILL.md).
const byFrame = new Map();
for (const r of results) {
  for (const e of r.edges) {
    if (e.frameWidth < r.viewport.width * 0.9) continue;
    const key = `${e.frame} ${e.in}`.trim();
    if (!byFrame.has(key)) byFrame.set(key, {});
    byFrame.get(key)[r.viewport.width] = `${e.left ? e.left.gutter : '-'} / ${e.right ? e.right.gutter : '-'}`;
  }
}
const gutterChanges = [...byFrame]
  .filter(([, w]) => Object.keys(w).length > 1 && new Set(Object.values(w)).size > 1)
  .map(([frame, w]) => ({ frame, 'gutter left / right by width': w }));

console.log(JSON.stringify({ url, gutterChanges, widths: results }, null, 2));
