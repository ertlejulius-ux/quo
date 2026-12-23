// node scripts/render.mjs COMPOSITION OUT.mp4 [firstFrame lastFrame] [scale]   Renders and logs its speed.
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import path from 'node:path';

const [id, out, a, b, scale = '1'] = process.argv.slice(2);
const browserExecutable = process.env.CHROME || undefined;
const serveUrl = process.env.BUNDLE || await bundle({ entryPoint: path.resolve('src/remotion/index.ts') });
const composition = await selectComposition({ serveUrl, id, browserExecutable });
const started = Date.now();
let logged = 0;
await renderMedia({
  serveUrl, composition, browserExecutable, outputLocation: out, codec: 'h264', crf: 17, imageFormat: 'jpeg', jpegQuality: 95, colorSpace: 'bt709',
  scale: Number(scale), concurrency: Number(process.env.JOBS || 4), frameRange: a ? [Number(a), Number(b)] : null, overwrite: true, offthreadVideoCacheSizeInBytes: 1_500_000_000,
  onProgress: ({ renderedFrames, encodedFrames }) => { if (Date.now() - logged > 10000) { logged = Date.now(); console.log(renderedFrames, encodedFrames, Math.round((Date.now() - started) / 1000) + 's'); } },
});
console.log('done', out, Math.round((Date.now() - started) / 1000) + 's');
