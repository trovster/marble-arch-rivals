# Marble Arch Rivals artwork

Install the game dependencies and start the dev server with `npm run dev`. With ImageMagick and a Playwright Chromium headless shell or Chrome installed, run `npm run artwork` in another terminal. If needed, set `CHROME_BIN` to the browser executable and pass the server URL with a trailing slash, for example `npm run artwork -- http://127.0.0.1:5196/`.

- `brand/logo.html` draws the transparent wordmark and flags using the local Barlow font. The script trims the PNG and writes a lossless WebP.
- The dev view `?atlas` renders the same 18 designs as the race in a six-column grid. The tray, timing strip and results share that image.
- `?icon` renders one marble, Jellied Eel, in the same pose as the tray. The script puts it on the logo's navy (`#172135`) and exports opaque square PNGs at 32, 180, 192 and 512 pixels.
- `?card` frames the starting ramp. The script adds the logo and tagline and captures a 1200 × 630 JPEG. Check that the nearest marble is fully visible and the text clears the arch.
- The intermediate PNGs in `brand/` are disposable. Commit the outputs under `public/assets/ui/` and `public/assets/img/`.

Run `npm run startup` with Python 3 and Pillow to generate launch images locally. GitHub Actions does this before each build. To change the supported sizes, update `DEVICES` in `scripts/startup-images.py`, run the script directly and copy the printed link tags into `index.html`. Keep the launch background, splash, theme and manifest at `#a8201a`.
