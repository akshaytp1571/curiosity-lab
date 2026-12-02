# Getting started

## Open the lab

Download or clone the repository, then open [index.html](../index.html) directly in a modern desktop or mobile browser. The generated application contains its own styles and scripts and makes no network requests. You can copy that one file to another computer and use it offline.

A browser with Canvas 2D, JavaScript modules, Pointer Events, ResizeObserver, and the native dialog element is required. Recent Chromium-based browsers are exercised by the automated browser tests; other browsers may render fonts and canvas strokes slightly differently.

## Optional local server

Install Node.js 20 or newer, open a terminal in the repository directory, and run:

~~~sh
npm start
~~~

Open **http://127.0.0.1:4173**. Stop the server with Ctrl+C. This server listens on the local loopback interface only; it is not a production or public hosting server.

To select a different port:

~~~sh
# macOS / Linux
LAB_PORT=4180 npm start
~~~

~~~powershell
# PowerShell
$env:LAB_PORT = '4180'
npm start
~~~

The server reads the generated index.html on each request. It does not watch or rebuild source files.

## Explore an experiment

1. Choose **Flow field**, **Fireflies**, or **Life garden**.
2. Select a preset under **A place to start**.
3. Change a slider and watch what happens.
4. Use **Pause** to stop time, then the step button to advance it deliberately.
5. Choose **Save frame** to download a PNG of the canvas with an experiment label and seed.

Press and drag in Flow field to add a local swirl. Tap in Fireflies to nudge nearby phases. Press and drag in Life garden to paint cells; starting on a living cell selects erase mode for that gesture. The Life brush affects a small cross around the pointer, rather than only one cell.

The notes link explains the current experiment. **Surprise me** switches to a different experiment, chooses a preset, and generates a new seed. It starts playback unless reduced motion is requested.

## Playback and keyboard

The step button is available while paused. A step advances Life by one generation; in the other experiments it advances approximately 1/30 second of simulation time.

| Key | Action |
| --- | --- |
| Space | Toggle playback when focus is outside a native button, link, or input |
| Right arrow | Advance one step while paused and outside a native control |
| R | Restart the current seed |
| N | Generate a new seed |
| 1, 2, 3 | Select an experiment |
| S | Surprise me |
| P | Save the current canvas as a PNG |
| ? | Open keyboard shortcuts |
| Escape | Close an open notes dialog |

Use Tab to move between controls. Arrow keys move between focused experiment tabs and adjust focused sliders; Home and End select the first and last experiment when a tab has focus. Shortcuts do not run while an input is focused or a notes dialog is open. Native buttons retain their normal Space and Enter behavior.

If the operating system or browser requests reduced motion, the lab starts paused. You can still choose Play. Opening notes or hiding the browser tab suspends updates without trying to catch up for the time spent away.

The controls have keyboard labels and focus indicators, but canvas planting and stirring require a pointing device. The visual simulations do not have a complete nonvisual equivalent.

## Settings, seeds, and resets

The browser stores a small settings record under the local storage key `curiosity-lab:v1`. It includes the experiment, preset, slider values, numeric seed, and theme. No account or server is involved. Browser storage restrictions are handled by falling back to a session without persistence.

**Restart** keeps the seed and current parameters and reinitializes the experiment. With the same dimensions, preset, seed, and sequence of updates and interactions, the engine is repeatable. A different frame cadence or pointer history can produce a different live trajectory.

**New seed** chooses a new 32-bit seed. Fixed Life presets such as Pulsar and Glider gun do not use randomness for their starting pattern, so a new seed may leave those initial layouts looking the same.

**Reloading** restores settings, not the current evolving scene, playback state, or painted cells. Changing a slider removes the selected preset highlight, while retaining the underlying preset behavior for the custom setup.

**Resizing** the canvas, including rotating a device, reinitializes the scene at the new dimensions. A theme change repaints the current scene and preserves its simulation state.

In Life garden, changing cell size or seed density replants the scene. Density affects the Wild garden's random seeding, not the fixed Pulsar or Glider gun patterns. See the [parameter reference](EXPERIMENTS.md) for the exact ranges.

Storage is scoped to the browser and origin. Opening the file directly and visiting the local server may have separate settings, and file URL storage behavior varies between browsers. To clear remembered choices, remove this site's local storage through the browser's developer tools.

## Build and test

For development, install the locked development dependencies and build the single-file application:

~~~sh
npm ci
npm run build
npm test
~~~

Run the browser tests after installing Chromium for Playwright:

~~~sh
npx playwright install chromium
npm run test:browser
~~~

The browser suite starts and stops its own server on an available loopback port; you do not need to run npm start first. Set TEST_URL to use an existing instance instead, or PLAYWRIGHT_MODULE to select another installed Playwright module. The default uses the locked project dependency.

The app and Node-based model, build, and server tests do not require Playwright at runtime. See [Contributing](../CONTRIBUTING.md) for the full workflow.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Source edits are not visible | Run npm run build and reload the page. The server serves index.html, not the separate source modules. |
| Port 4173 is already in use | Stop the other local server or choose another LAB_PORT. |
| Animation starts paused | Check the system's reduced motion preference; press Play if you want animation. |
| The garden changes after device rotation | Canvas resize currently reinitializes the experiment. Save a frame before resizing if you want to keep an image. |
| A density change does not alter the Life pattern | Pulsar and Glider gun are fixed patterns. Try Wild garden. |
| Browser tests cannot find Chromium | Run npx playwright install chromium after npm ci. |
| Settings are not remembered | Browser privacy settings may block local storage. The simulations still work without it. |
