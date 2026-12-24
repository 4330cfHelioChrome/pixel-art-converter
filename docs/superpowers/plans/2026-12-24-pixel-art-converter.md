# Pixel Art Converter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Browser-only image to pixel art converter on GitHub Pages.
**Architecture:** Pure pipeline functions on `Img = {width, height, data: Uint8ClampedArray}` (RGBA), wrapped by a small DOM layer.
**Tech Stack:** HTML, CSS, ES modules, `node --test`, GitHub Actions.
**Spec:** docs/superpowers/specs/2026-12-24-pixel-art-converter-design.md

## Global Constraints
- No build step, no runtime dependencies, images never leave the browser.
- English UI and files. README.md updated with each feature.
- Commit author `4330cfHelioChrome <4330cfHelioChrome@users.noreply.github.com>`, no co-author trailers, one file per commit, push to main.

## Review Focus
- Image smaller than pixel size: output is at least 1x1 (Task 1).
- Fully transparent image: no crash, stays transparent (Task 2).
- Fewer distinct colors than requested: no extra colors, no NaN (Task 2).
- Huge photo: capped at 1024 px long side (Task 3).
- Non-image file: message shown, previous result kept (Task 3).

---

### Task 1: Downscale
**Files:** Create `package.json` (`"type":"module"`, `"test":"node --test"`), `site/pipeline.js`, `test/pipeline.test.js`
**Produces:** `rgbToOklab(r,g,b): [L,a,b]`, `oklabToRgb(L,a,b): [r,g,b]`, `downscale(img: Img, block: number): Img`
- [ ] Tests: `color round trip` (within 1 per channel); `keeps hard edge` (4x4 half black/half white, block 2: only 0 and 255); `dominant color wins` (block of 3 red + 1 blue gives red); `tiny image` (1x1, block 8 gives 1x1); `output size` (10x6, block 4 gives 3x2).
- [ ] `npm test` fails.
- [ ] Implement: per block, 2-means in OKLab over opaque pixels, mean of larger cluster; alpha is 0 if most pixels have alpha < 128, else 255.
- [ ] `npm test` passes. Commit each file.

### Task 2: Palette and cleanup
**Files:** Create `site/palettes.js`; modify `site/pipeline.js`, `test/pipeline.test.js`
**Produces:** `PALETTES: {pico8, gameboy, nes}` (arrays of `[r,g,b]`); `quantize(img, {colors: number, palette?: number[][]}): Img`; `cleanup(img, threshold = 0.1): Img`; `convert(img, {block, colors, palette}): Img`
- [ ] Tests: `limits colors` (gradient, colors 4: at most 4 distinct); `few colors unchanged` (2 colors, colors 16: same 2); `deterministic` (two runs equal); `preset only` (every output in gameboy); `transparent stays` (all alpha 0); `removes close stray` (slightly different center pixel replaced); `keeps highlight` (white on black center kept).
- [ ] `npm test` fails.
- [ ] Implement: k-means with farthest-point seeding; cleanup replaces a pixel matching no 4-neighbor with the nearest neighbor color if OKLab distance < threshold.
- [ ] `npm test` passes. Commit each file.

### Task 3: UI
**Files:** Create `site/index.html`, `site/style.css`, `site/app.js`, `test/app.test.js`, `README.md`
**Consumes:** `convert`, `PALETTES`
**Produces:** `fitSize(w, h, max = 1024): {width, height}` in `site/fit.js`
- [ ] Test `fitSize`: (4000,2000) gives (1024,512); (100,50) unchanged; (5000,1) height 1.
- [ ] Implement: drop zone and file picker, original/result panes, sliders pixel size 2-32 (default 8) and colors 2-64 (default 16), palette select, download PNG at integer upscale, `image-rendering: pixelated`, error text on decode failure keeping the last result.
- [ ] `npm test` passes; Playwright check: upload generated PNG, result renders, download works, bad file shows error.
- [ ] README: features, local run (`npx serve site` or `python3 -m http.server -d site`), tests, deploy. Commit each file.

### Task 4: Deploy
**Files:** Create `.github/workflows/deploy.yml`; modify `README.md`
- [ ] Workflow: push to main and `workflow_dispatch`; permissions `contents: read`, `pages: write`, `id-token: write`; `checkout`, `setup-node`, `npm test`, `configure-pages`, `upload-pages-artifact` (path `site`), `deploy-pages`.
- [ ] Commit, push, set Pages source to GitHub Actions, confirm run succeeds and the page loads.
