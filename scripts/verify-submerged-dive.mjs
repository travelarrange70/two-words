import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'tmp', 'verify_dive');
const PORT = 4173;
const URL = `http://127.0.0.1:${PORT}/`;

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for preview server at ${url}`);
}

async function main() {
  await fs.mkdir(outDir, { recursive: true });

  const server = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
    { cwd: rootDir, stdio: 'pipe', shell: process.platform === 'win32' }
  );

  let browser;
  const errors = [];

  try {
    await waitForServer(URL);
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      geolocation: { latitude: 37.8044, longitude: -122.2712 },
      permissions: ['geolocation'],
    });

    const page = await context.newPage();
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`console.error: ${msg.text()}`);
      }
    });

    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(outDir, 'surface.png') });

    // Try triggering dive cycle via keyboard shortcut or dive button if present
    const diveBtn = page.locator('button:has-text("Dive"), [data-action="dive"], #btn-dive').first();
    const hasDiveBtn = (await diveBtn.count()) > 0;

    if (hasDiveBtn) {
      await diveBtn.click();
    } else {
      await page.keyboard.press('KeyV');
    }
    await page.waitForTimeout(2200);
    await page.screenshot({ path: path.join(outDir, 'midwater.png') });

    if (hasDiveBtn) {
      await diveBtn.click();
    } else {
      await page.keyboard.press('KeyV');
    }
    await page.waitForTimeout(2600);
    await page.screenshot({ path: path.join(outDir, 'seabed.png') });

    console.log(JSON.stringify({
      ok: true,
      url: URL,
      screenshots: ['surface.png', 'midwater.png', 'seabed.png'],
      errorCount: errors.length,
      errors,
    }, null, 2));
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
