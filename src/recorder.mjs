import { createReadStream, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolveConfinedPath } from './paths.mjs';
import { installOverlay } from './cursor-overlay.mjs';
import { launchBrowser, loadPlaywright } from './playwright-loader.mjs';
import { ReplayDriftError } from './spec.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

function startStaticServer(rootDir) {
  const absRoot = resolve(rootDir);
  return new Promise((res, rej) => {
    const server = createServer((req, reply) => {
      let reqPath;
      try {
        reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
      } catch {
        reply.writeHead(400);
        reply.end('Bad request');
        return;
      }
      const relativeRequest = reqPath.endsWith('/') ? `${reqPath}index.html` : reqPath;
      let safePath;
      try {
        safePath = resolveConfinedPath(absRoot, relativeRequest.replace(/^\/+/, '')).fullPath;
      } catch {
        reply.writeHead(404);
        reply.end('Not found');
        return;
      }
      if (!existsSync(safePath) || !statSync(safePath).isFile()) {
        reply.writeHead(404);
        reply.end('Not found');
        return;
      }
      reply.writeHead(200, { 'Content-Type': MIME[extname(safePath).toLowerCase()] ?? 'application/octet-stream' });
      createReadStream(safePath).pipe(reply);
    });
    server.on('error', rej);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      res({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

export function resolveTarget(urlOrFile, baseDir, serverUrl, allowHosts = []) {
  if (!urlOrFile) return serverUrl;
  if (/^https?:\/\//i.test(urlOrFile)) {
    const target = new URL(urlOrFile);
    const localHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
    const allowed = new Set(allowHosts.map(String));
    if (!localHosts.has(target.hostname) && !allowed.has(target.hostname) && !allowed.has(target.origin)) {
      throw new Error(`Remote target host is not allowed: ${target.hostname}`);
    }
    return target.href;
  }
  if (/^file:\/\//i.test(urlOrFile)) {
    const abs = fileURLToPath(urlOrFile);
    const rel = relative(resolve(baseDir), abs);
    resolveConfinedPath(baseDir, rel);
    return pathToFileURL(abs).href;
  }
  if (serverUrl) {
    const target = new URL(urlOrFile.replace(/^\/+/, ''), serverUrl);
    if (target.origin !== new URL(serverUrl).origin) throw new Error('Relative target escaped the local static server.');
    return target.href;
  }
  const rel = relative(resolve(baseDir), resolve(baseDir, urlOrFile));
  const safe = resolveConfinedPath(baseDir, rel);
  if (!existsSync(safe.fullPath)) throw new Error(`Target file not found: ${safe.fullPath}`);
  return pathToFileURL(safe.fullPath).href;
}

/**
 * Generates a clean PNG title card using Playwright (portable across macOS/Linux CI
 * without relying on FFmpeg's libfreetype/drawtext fonts).
 */
async function safeScreenshot(page, options) {
  try {
    return await page.screenshot(options);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (!/Unable to capture screenshot|Target crashed/i.test(msg)) throw error;
    await new Promise((r) => setTimeout(r, 80));
    return page.screenshot(options);
  }
}

export async function renderTitleCard({ title, subtitle, width, height, outPath }) {
  const playwright = await loadPlaywright();
  const browser = await launchBrowser(playwright);
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const safeTitle = String(title ?? '').replace(/</g, '&lt;');
    const safeSub = String(subtitle ?? '').replace(/</g, '&lt;');
    const html = `<!doctype html>
      <html>
        <head><meta charset="utf-8"><style>
          html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #0f172a; }
          .card { width: ${width}px; height: ${height}px; display: flex; flex-direction: column; align-items: center; justify-content: center;
            background: radial-gradient(circle at 20% 20%, #1e293b 0%, #0f172a 60%, #020617 100%);
            font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #f8fafc; text-align: center; padding: 0 8%; box-sizing: border-box; }
          .title { font-size: ${Math.round(height * 0.082)}px; font-weight: 800; letter-spacing: -0.04em; line-height: 1.05; }
          .sub { margin-top: 18px; font-size: ${Math.round(height * 0.032)}px; color: #94a3b8; font-weight: 500; }
        </style></head>
        <body><div class="card"><div class="title">${safeTitle}</div>${safeSub ? `<div class="sub">${safeSub}</div>` : ''}</div></body>
      </html>`;
    await page.goto(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts?.ready).catch(() => {});
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await safeScreenshot(page, { path: outPath, animations: 'disabled' });
  } finally {
    await browser.close();
  }
}

export async function recordReplay(spec, { baseDir = process.cwd(), framesDir, allowHosts = [] }) {
  if (existsSync(framesDir) && readdirSync(framesDir).length > 0) throw new Error(`Frames directory must be empty: ${framesDir}`);
  mkdirSync(framesDir, { recursive: true });
  let staticSrv = null;
  let browser = null;
  let frameCount = 0;

  const stepMs = Math.round(1000 / spec.fps);
  const captureFrame = async (page) => {
    const filename = `frame-${String(frameCount).padStart(4, '0')}.png`;
    await safeScreenshot(page, { path: join(framesDir, filename) });
    frameCount += 1;
  };

  try {
    if (spec.serveDir) {
      staticSrv = await startStaticServer(resolveConfinedPath(baseDir, spec.serveDir, { allowRoot: true }).fullPath);
    }

    const playwright = await loadPlaywright();
    browser = await launchBrowser(playwright);
    const context = await browser.newContext({
      viewport: spec.viewport,
      reducedMotion: 'no-preference',
      locale: 'en-US',
    });
    const page = await context.newPage();

    // Virtual clock guarantees zero dropped frames even on slow 2-core CI runners.
    const startMs = Date.parse(spec.clockStart) || Date.parse('2026-01-01T12:00:00Z');
    await page.clock.install({ time: new Date(startMs) });
    await page.clock.pauseAt(new Date(startMs + 2000));

    if (spec.url) {
      const target = resolveTarget(spec.url, baseDir, staticSrv?.url, allowHosts);
      await page.goto(target, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts?.ready).catch(() => {});
      await page.clock.runFor(400);
      await installOverlay(page, { showCursor: spec.cursor });
    }

    for (const [index, step] of spec.steps.entries()) {
      try {
        switch (step.action) {
          case 'goto': {
            const target = resolveTarget(step.url ?? spec.url, baseDir, staticSrv?.url, allowHosts);
            await page.goto(target, { waitUntil: step.waitUntil ?? 'load' });
            await page.evaluate(() => document.fonts?.ready).catch(() => {});
            await page.clock.runFor(300);
            await installOverlay(page, { showCursor: spec.cursor });
            break;
          }
          case 'waitFor': {
            await page.locator(step.selector).first().waitFor({ timeout: step.timeoutMs ?? 4000 });
            break;
          }
          case 'assertVisible': {
            const visible = await page.locator(step.selector).first().isVisible();
            if (!visible) {
              throw new ReplayDriftError(index, step, `Element is not visible.`);
            }
            break;
          }
          case 'assertText': {
            const el = page.locator(step.selector).first();
            await el.waitFor({ timeout: step.timeoutMs ?? 3000 });
            const text = (await el.innerText()).trim();
            if (!text.includes(step.includes)) {
              throw new ReplayDriftError(index, step, `Expected text containing "${step.includes}", got "${text}".`);
            }
            break;
          }
          case 'caption': {
            await page.evaluate((text) => window.__README_REPLAY__?.setCaption(text), step.text ?? '');
            break;
          }
          case 'click': {
            const loc = page.locator(step.selector).first();
            await loc.waitFor({ timeout: step.timeoutMs ?? 3000 });
            const box = await loc.boundingBox();
            if (box && spec.cursor) {
              const targetX = box.x + box.width / 2;
              const targetY = box.y + box.height / 2;
              const start = await page.evaluate(() => window.__README_REPLAY__?.position() ?? { x: 200, y: 150 });
              const moveFrames = 4;
              for (let i = 1; i <= moveFrames; i += 1) {
                const t = i / moveFrames;
                const ease = 1 - (1 - t) ** 3;
                await page.evaluate(
                  ([x, y]) => window.__README_REPLAY__?.moveTo(x, y),
                  [start.x + (targetX - start.x) * ease, start.y + (targetY - start.y) * ease],
                );
                await page.clock.runFor(stepMs);
                await captureFrame(page);
              }
              await loc.click();
              for (let r = 1; r <= 3; r += 1) {
                await page.evaluate(([x, y, p]) => window.__README_REPLAY__?.showRipple(x, y, p), [targetX, targetY, r / 3]);
                await page.clock.runFor(stepMs);
                await captureFrame(page);
              }
              await page.evaluate(() => window.__README_REPLAY__?.showRipple(0, 0, 0));
            } else {
              await loc.click();
            }
            break;
          }
          case 'fill': {
            const loc = page.locator(step.selector).first();
            await loc.waitFor({ timeout: step.timeoutMs ?? 3000 });
            await loc.fill(String(step.value ?? ''));
            break;
          }
          case 'select': {
            const loc = page.locator(step.selector).first();
            await loc.waitFor({ timeout: step.timeoutMs ?? 3000 });
            await loc.selectOption(String(step.value ?? ''));
            break;
          }
          case 'setRange': {
            const loc = page.locator(step.selector).first();
            await loc.waitFor({ timeout: step.timeoutMs ?? 3000 });
            await loc.evaluate((el, val) => {
              const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
              if (setter) setter.call(el, String(val));
              else el.value = String(val);
              el.dispatchEvent(new Event('input', { bubbles: true }));
              el.dispatchEvent(new Event('change', { bubbles: true }));
            }, step.value);
            break;
          }
          case 'press': {
            await page.keyboard.press(String(step.key));
            break;
          }
          case 'scroll': {
            if (step.selector) {
              await page.locator(step.selector).first().evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
            } else {
              await page.evaluate((top) => window.scrollTo(0, top), Number(step.top ?? 0));
            }
            break;
          }
          case 'capture': {
            const count = Number(step.frames);
            const delta = Number(step.stepMs ?? stepMs);
            for (let i = 0; i < count; i += 1) {
              await page.clock.runFor(delta);
              await captureFrame(page);
            }
            break;
          }
        }
      } catch (error) {
        if (error instanceof ReplayDriftError) throw error;
        throw new ReplayDriftError(index, step, error instanceof Error ? error.message : String(error));
      }
    }

    if (frameCount === 0) {
      await captureFrame(page);
    }

    return { frameCount, framesDir };
  } finally {
    await browser?.close();
    staticSrv?.server.close();
  }
}
