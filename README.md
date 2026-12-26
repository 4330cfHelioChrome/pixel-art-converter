# pixel-art-converter

Turn any image into natural-looking pixel art, entirely in your browser.

Live: https://4330cfheliochrome.github.io/pixel-art-converter/

## Features
- Drag and drop or pick an image; compare original and result.
- Adjust pixel size (2-32) and color count (2-64).
- Palettes: Auto, PICO-8, Game Boy, NES-like.
- Download a sharp, upscaled PNG.
- Conversion runs in a background worker, so the page stays responsive.
- Images never leave your device.
- Monochrome pixel-art favicon (`site/favicon.svg`), matches the Ship Studio theme.
- Dark theme shared with [Starblast Ship Studio](https://github.com/4330cfHelioChrome/starblast-ship-studio): square panels, thin borders, IBM Plex Sans (served from `site/vendor/fonts/`, SIL OFL).

## How it works
1. The image is capped at 1024 px on the long side.
2. Each block takes its dominant color, so edges stay crisp.
3. Colors are grouped in the OKLab color space (or mapped to a preset palette).
4. Stray pixels that differ only slightly from their neighbors are removed.

## Run locally
```bash
python3 -m http.server -d site
```
Then open http://localhost:8000.

## Test
Requires Node.js 22 or later.
```bash
npm test
```

## Deploy
Pushing to `main` runs the tests and publishes `site/` with GitHub Actions.
One-time setup: repository **Settings > Pages > Build and deployment > Source: GitHub Actions**.
