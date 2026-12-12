# Landing-page video

Remotion project for `public/landing-demo.mp4`. Separate from the app (own `package.json`).

```bash
cd video && npm install
# with the app running on :3000 (npm run dev in the parent folder):
npm run shots                      # real screenshots into public/shots
npx remotion render src/index.ts Landing out/landing-web.mp4 --codec h264 --crf 30 --scale 0.6667
cp out/landing-web.mp4 ../public/landing-demo.mp4
```

The scenes and copy live in `src/Landing.tsx`; colours and easing in `src/theme.ts`. The video is silent (it plays muted on the landing page).
