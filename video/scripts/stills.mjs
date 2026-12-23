// node scripts/stills.mjs COMPOSITION OUT_DIR SCALE frame frame …   Single frames for checking.
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const [id, out, scale, ...frames] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browserExecutable = process.env.CHROME || undefined;
const serveUrl = process.env.BUNDLE || await bundle({ entryPoint: path.resolve('src/remotion/index.ts') });
const browser = await openBrowser('chrome', { browserExecutable });
const composition = await selectComposition({ serveUrl, id, browserExecutable, puppeteerInstance: browser });
const todo = frames.map(Number);
await Promise.all([0, 1, 2].map(async () => {
  while (todo.length) {
    const frame = todo.shift();
    await renderStill({ serveUrl, composition, frame, scale: Number(scale), imageFormat: 'jpeg', jpegQuality: 90, output: `${out}/${id}-${String(frame).padStart(4, '0')}.jpg`, puppeteerInstance: browser, browserExecutable, overwrite: true });
  }
}));
await browser.close({ silent: true });
