// node scripts/subtitles.mjs   Writes the subtitle file and the voice script from src/remotion/cues.ts.
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';

const { outputFiles } = await build({ entryPoints: ['src/remotion/cues.ts'], bundle: true, write: false, format: 'esm' });
const { cues } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const pad = (n, l = 2) => String(n).padStart(l, '0');
const stamp = (s, sep = ',') => { const ms = Math.round(s * 1000); return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}${sep}${pad(ms % 1000, 3)}`; };
mkdirSync('out', { recursive: true });
writeFileSync('out/obliko-explainer.de-AT.srt', cues.map((q, i) => `${i + 1}\n${stamp(q.from)} --> ${stamp(q.to)}\n${q.lines.join('\n')}\n`).join('\n'));
const short = (s) => `${Math.floor(s / 60)}:${pad((s % 60).toFixed(1), 4)}`;
writeFileSync('out/obliko-explainer-sprechertext.md', `# Sprechertext für das Erklärvideo\n\nSprich ruhig und so, als würdest du es einem Freund erzählen. Zwischen den Sätzen ist immer kurz Pause. Der Text ist derselbe wie im Bild.\n\n| Von | Bis | Text |\n| --- | --- | --- |\n${cues.map((q) => `| ${short(q.from)} | ${short(q.to)} | ${q.lines.join(' ')} |`).join('\n')}\n`);
for (const q of cues) { const cps = q.lines.join(' ').length / (q.to - q.from); if (cps > 15) console.log('fast', cps.toFixed(1), q.lines.join(' ')); }
console.log(cues.length, 'cues, last ends at', cues.at(-1).to);
