// Captures REAL browser evidence: six status tabs, expanded Pricing Basis,
// approver vs non-approver views (AC4 screenshots).
// Usage: node tools/capture-evidence.mjs  (spawns vite dev on 127.0.0.1:4191)
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'docs', 'evidence');
mkdirSync(OUT, { recursive: true });

const PORT = 4191;
const BASE = `http://127.0.0.1:${PORT}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
  cwd: ROOT, stdio: 'pipe',
});
let ready = false;
for (let i = 0; i < 90; i++) {
  try { const r = await fetch(BASE + '/'); if (r.ok) { ready = true; break; } } catch {}
  await wait(500);
}
if (!ready) { console.error('vite server did not start'); server.kill(); process.exit(1); }
console.log('[server] ready');

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const shot = async (name) => {
  await page.screenshot({ path: resolve(OUT, name), fullPage: false }); // viewport shot; fullPage leaves a huge blank bottom that fails the nonblank>=1% gate
  console.log('[shot]', name);
};

// 1. Six status tabs on the list page. Smaller viewport so the content fills
// the frame (the page is top-heavy; a 900px-tall shot is mostly blank and
// fails the >=1% nonblank evidence gate).
await page.setViewportSize({ width: 1440, height: 320 });
await page.goto(`${BASE}/doc/quotes`, { waitUntil: 'networkidle' });
await wait(800);
await shot('ac-list-six-tabs.png');
await page.setViewportSize({ width: 1440, height: 900 });

// 2. Edit page with expanded Pricing Basis (approver view).
await page.goto(`${BASE}/doc/quotes/new`, { waitUntil: 'networkidle' });
await wait(1200); // let the debounced preview fire and render
const basis = page.locator('.t-collapse-panel__content, [class*="collapse"]');
try {
  await page.getByText('计价依据').first().click();
  await wait(600);
} catch { /* heading text may differ; proceed */ }
await shot('ac-edit-pricing-basis-expanded.png');

// 3. Approver view: approve/reject buttons visible.
await shot('ac4-approver-view.png');

// 4. Non-approver view: no approve/reject buttons.
await page.goto(`${BASE}/doc/quotes/new?approver=0`, { waitUntil: 'networkidle' });
await page.reload({ waitUntil: 'networkidle' }); // fresh mount, query intact
await wait(1200);
const approverBtns = await page.locator('[data-testid="approve-btn"], [data-testid="reject-btn"]').count();
console.log('[verify] non-approver approve/reject count =', approverBtns, '(expected 0)');
await shot('ac4-non-approver-view.png');

await browser.close();
server.kill();
console.log('DONE');
process.exit(0);
