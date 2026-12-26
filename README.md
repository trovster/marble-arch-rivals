![Marble Arch Rivals: Pick a side. Let it roll.](public/assets/img/og-image.jpg)

# Marble Arch Rivals

> **Pick a side. Let it roll.**

[![Play Marble Arch Rivals](play-the-game.svg)](https://trovster.github.io/marble-arch-rivals/)
<br>
[Find out more](https://games.trovster.com/marble-arch-rivals/)

Back a glass marble and watch it race down a London circuit. The gate draw is random. From the moment the bar drops, gravity, friction and collisions decide the order. Every marble has the same size, mass and grip.

## Race day

- Pick one of 18 marbles. Drag the big marble to see its pattern from another angle.
- Use the arrows to choose Park Lane, The Serpentine, Oxford Circus, Piccadilly or Tyburn Drop. Pick a field of 6, 12 or 18, then press **Race**.
- Find the yellow **You** marker. **You**, **Leader** and **Track** (or **1**, **2** and **3**) follow your marble, follow the leading racer or show the whole course. With reduced motion enabled, the camera starts on the whole course.
- Choose a marble in the running order to follow that one instead. Drag the track left or right, or use the arrow keys, to look around. Choosing a view again straightens it.
- The camera button, or **C**, saves a photo of the race without the controls. It works while paused too.
- **P** or **Escape** pauses and resumes. **M** toggles the sound. The buttons work in both orientations on phones and tablets.
- Everyone rolls over the line into a tray, and the camera stays there with whoever it was following. The results appear when the last marble settles. Once you cross the line, **Results** runs the remaining physics to the end. Your rival is the marble that hit you most often. A marble that comes to a permanent stop is listed as *Still out there*.

The game remembers the marble, course, field size and sound setting on this device. It works offline after the first complete load over HTTPS. It needs WebGL 2.

## Development

Use Node 24 or later. Run `npm ci`, then `npm run dev`. Run `npm test` for the solver, track, race, tray and haptics checks. The race tests simulate 2,100 starts. Run `npm run build` and `npm run preview` to try the production build locally.

Use [this seeded start](https://trovster.github.io/marble-arch-rivals/?track=tyburn-drop&marbles=18&marble=pea-souper&seed=7&camera=you&at=2) to try the query options.

| Option | Effect |
| --- | --- |
| `track=tyburn-drop`, `marble=pea-souper`, `marbles=18` | Choose a circuit, marble and field size. Names use lower case with hyphens. |
| `seed=7` | Start a reproducible race. Race again makes a fresh draw. |
| `camera=you`, `camera=leader`, `camera=track` | Start with this camera. |
| `at=20` | Start 20 simulated seconds in. Use 90 for the results. |
| `slow` | Run at quarter speed. |
| `stats`, `touch=1` | Show rendering statistics or touch hints. |

The dev server exposes `window.game`. In `src/sim/`, the track is a banked surface built from straights and arcs. The solver advances in 1/480 second steps and resolves contact at the surface of each spinning sphere. Race order is timed across the finish line within each step. Marbles that have finished only touch each other, so the tray never changes a result. The renderer in `src/view/` draws that same surface and interpolates positions. The glass shader bends the viewing ray through each marble. Web Audio synthesises the rolling and impacts. On iPhones a vibration during play requires a moving finger on the screen.

## Publishing and artwork

Pushing to `main` runs the tests, generates the iOS startup images, builds and deploys to GitHub Pages. The workflow sets `VITE_SITE_URL` and Vite’s base from Pages. The service worker precaches the game, including its local fonts, and skips the device-specific launch images.

See [artwork](docs/artwork.md) for the logo, icons and social card. The game uses [three.js](public/assets/licenses/three.txt) under the MIT licence and [Barlow](public/assets/licenses/barlow.txt) under the SIL Open Font License.
