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

## UGC ad (15 s)

`npm run ugc` makes `out/obliko-ugc-4k.mp4` (needs numpy and scipy for the sounds).

- `src/remotion/UgcAd.tsx`, sounds from `scripts/sfx_ugc.py`
- `public/assets/ugc/0*.png`: the five photos from Julius. Their C2PA data says they were made with OpenAI image generation. Label the video as AI content when posting, or replace them with real photos (the screen corners in `UgcAd.tsx` and the hand cut-outs belong to these photos).
- `public/assets/ugc/app_*.png`: screens recorded from the real app with demo data. The lock screen is rebuilt from `src/lib/lock/phone.ts`.
- Caption font: TikTok Sans (SIL Open Font License).

## Keynote (16:9, 3:16 min)

`npm run keynote` renders `OblikoKeynote` in 3840 x 2160. It explains every feature, one thought at a time. There is no music on purpose, only a few quiet sounds from `scripts/sfx_keynote.py`, which reads the scene lengths from `Keynote.tsx`.

- `src/remotion/Keynote.tsx` holds the scenes and, in `SCENES`, their order and length. `keynote-ui.tsx` holds text, phone, sheet, keyboard and touch.
- It runs at 60 pictures per second, while all times in the scenes count in thirtieths of a second. To keep it from stuttering: long pages are one picture that really scrolls (`Scroll`), and the phone is drawn once at its biggest size and only made smaller (`KPhone`).
- `public/assets/keynote/` are pages of the real app with made-up people, groups and events. Their photos are listed in the two manifests.
- Redrawn, because iOS draws them and they cannot be filmed here: the lock page, the keyboard, the notification and the maps.
- `walk.webp` and the maps in the app pages: map data (c) OpenStreetMap contributors, Overture Maps Foundation, ODbL. The credit is on screen in both scenes.
- Facts come from `docs/OBLIKO_ALLES.md` on `main`. If a rule of the app changes, change the text here too.
