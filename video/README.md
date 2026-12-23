# Obliko videos

Both videos are React code (Remotion). They run on their own and are not part of the app.

```
cd video
npm install
npm run studio      # preview in the browser
npm run viral       # out/obliko-viral-4k.mp4      (2160x3840)
npm run explainer   # out/obliko-explainer-4k.mp4  (2160x3840)
```

- `src/remotion/OblikoViral.tsx`: the ad, 17 seconds
- `src/remotion/OblikoExplainer.tsx`: the explainer, 88 seconds
- `src/remotion/cues.ts`: captions of the explainer. `node scripts/subtitles.mjs` turns them into the .srt file and the voice script.
- `scripts/sfx.py`: makes all sounds (needs numpy and scipy)
- `scripts/manifests.py`: sources and licences of every picture, clip and app screen
- `START_URL` in `OblikoExplainer.tsx`: where the QR code leads
