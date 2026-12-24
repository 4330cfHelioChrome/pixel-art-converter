# Pixel Art Converter - Design (approved)

## Intent
A web tool that turns any image (photo or drawing) into natural-looking pixel art, deployed to GitHub Pages by GitHub Actions.

## Goals
- Drag and drop (or pick) an image, see original and result side by side, download PNG.
- Controls: pixel size, color count, palette (auto or retro presets).
- Natural result: edge-preserving downscale, perceptual color grouping, stray pixel removal.
- Images never leave the browser.

## Non-goals
- Server, accounts, upload, generative AI, animation/GIF output, batch conversion, manual pixel editing.

## Anti-goals
- A plain nearest-neighbor shrink (noisy, muddy) presented as pixel art.

## Constraints
- Static files only. Plain HTML/CSS/JavaScript (ES modules), no build step, no runtime dependencies.
- English UI. README.md kept current.

## Approaches
1. Classic image processing in the browser (picked): private, free, instant; cannot redraw content.
2. In-browser AI model: may stylize more; large download, slow on phones.
3. Hosted generative AI API: best redraw; needs a server to hide the key, costs money. Ruled out by Pages.

## Pipeline
1. Decode the file, cap the working size at 1024 px on the long side.
2. Downscale by blocks: each output pixel is the average (in OKLab) of the block's dominant color cluster, so edges stay crisp.
3. Palette: k-means in OKLab (deterministic seeding) for auto, or nearest color in a preset (PICO-8, Game Boy, NES-like).
4. Cleanup: replace isolated pixels that match no neighbor, only when the color difference is small (keeps eye highlights).
5. Show and export at integer scale with smoothing off.

## Errors
- Non-image or undecodable file: visible message, previous result kept.
- Transparent pixels stay transparent.

## Testing
- Pipeline is pure functions on {width, height, data}, tested with `node --test`.
- Browser flow checked with Playwright.

## Deployment
- `.github/workflows/deploy.yml`: on push to main, run tests, upload the `site/` folder, deploy to Pages.

## Left to the builder
- Layout, styling, exact thresholds and slider ranges.
