# Architecture

Curiosity Lab is a small browser application written in HTML, CSS, and JavaScript. It renders three Canvas 2D experiments through a shared engine interface. There is no framework, application server, runtime package dependency, or network data source.

## Source map

| File | Responsibility |
| --- | --- |
| [src/shell.html](../src/shell.html) | Semantic page structure, controls, dialog, and build insertion markers |
| [src/styles.css](../src/styles.css) | Responsive layout, dark/light theme variables, controls, and motion preferences |
| [src/main.js](../src/main.js) | DOM events, selected experiment, playback, persistence, notes, and PNG export |
| [src/experiments.js](../src/experiments.js) | Experiment metadata, deterministic random generator, simulation engines, and Conway stepping |
| [build.mjs](../build.mjs) | Inlines the four source files into the standalone application |
| [serve.mjs](../serve.mjs) | Optional loopback-only server for the generated application |
| [index.html](../index.html) | Generated, portable application; committed so users can run it without a build |
| [tests/engine.test.mjs](../tests/engine.test.mjs) | Node tests for model behavior, determinism, parameters, and drawing geometry |
| [tests/server.test.mjs](../tests/server.test.mjs) | Local server routes, methods, port validation, malformed requests, and missing build handling |
| [tests/build.test.mjs](../tests/build.test.mjs) | Source inlining, literal dollar sequences, marker validation, and CLI output preservation |
| [tests/browser.test.mjs](../tests/browser.test.mjs) | Playwright checks against the assembled browser application |

## Build pipeline

Run:

~~~sh
npm run build
~~~

The build reads the shell, stylesheet, engine, and application module. It removes the engine's top-level export declarations and the application's engine import, then inserts both into one module script in the shell. Styles are inserted at the stylesheet marker. It requires exactly one of each insertion marker before writing index.html in the repository root; invalid markers leave the previous output untouched. The exported bundleHtml function also lets tests exercise the transformation without writing a file.

This is a deliberately narrow source combiner, not a general JavaScript bundler. The current import/export forms and the shell markers are part of its contract. New modules, external assets, or different export syntax need corresponding build changes and tests. Replacement callbacks keep literal dollar sequences in source code intact.

No CDN links or external fonts are needed. System fonts and generated canvas graphics keep the built file self-contained. The optional server exposes only the root page, index.html, and an empty favicon response; it does not serve the source tree.

## Engine interface

The engine module exports:

- EXPERIMENTS: the three experiments' titles, descriptions, parameter specifications, and preset definitions.
- evolveLife(cells, columns, rows, output?): one toroidal B3/S23 generation using typed arrays; an optional separate output buffer avoids allocation.
- createExperiment(kind, options): construct and initially render an experiment.

Construction options are a canvas, logical width and height, device pixel ratio, numeric seed, palette, and optional metrics callback. The returned object supports:

| Method | Behavior |
| --- | --- |
| resize(width, height, dpr) | Resize the backing canvas and reinitialize the scene using the current seed |
| update(dt) | Advance simulation time; the public API bounds each call to 0–0.08 seconds |
| render() | Draw the current state |
| setParams(partial) | Clamp known finite parameter values, apply their effects, render, and emit metrics |
| setPreset(id) | Apply a named preset's parameters and reinitialize it with the current seed |
| setPalette(palette) | Repaint in new colors without advancing or resetting simulation state |
| interact(event) | Apply normalized pointer coordinates and the active gesture state |
| reset(seed?) | Restart using the current or supplied seed |
| getState() | Return a shallow snapshot of kind, preset, parameters, metrics, and seed |
| dispose() | Make subsequent updates inactive |

The state snapshot contains public metadata and metrics, not particle positions or cell buffers. It is not a scene serialization format.

## Timing and rendering

The application owns one requestAnimationFrame loop. It caps its frame delta at 0.05 seconds and updates only when playback is enabled, the document is visible, and the notes dialog is closed. The loop refreshes its timestamp after visibility and dialog changes to avoid a catch-up jump.

Life uses an accumulator based on its generations-per-second setting. At most five generations run in one engine update. A UI single-step advances enough bounded updates for one Life generation, or 1/30 second in Flow field and Fireflies.

Canvas backing dimensions follow logical size times device pixel ratio. The application caps that ratio at 2 to limit rendering cost; the engine interface independently accepts ratios up to 3. A ResizeObserver updates dimensions when the canvas wrapper changes size. Resizing currently reinitializes each scene rather than mapping its live state into a new coordinate system.

The engine emits regular metrics approximately every quarter second and immediately after direct changes. The UI uses those callbacks for population, coherence, and generation readouts. Live-region announcements are reserved for deliberate actions rather than every animation frame.

## The three engines

### Flow field

Particles follow an analytic direction field built from trigonometric terms, with a separate twin-vortex formula for that preset. Pointer input adds a nearby swirl. Particles have finite lifetimes and respawn through a seeded pseudo-random generator.

Rendering blends a faint background over previous strokes to create trails. A bounded history of 80 drawing frames allows palette changes to replay the strokes without changing particle state. Initialization advances a short warm-up so a paused first frame already contains visible paths.

### Fireflies

Each oscillator stores a phase and a slightly different natural frequency. The engine computes mean sine and cosine components, then adjusts phases with a coupling term. Two choirs computes a separate mean for each group; the readout still reports global phase coherence. Mean-field aggregation keeps each update linear in oscillator count.

Brightness is a narrow peak derived from phase, and a radial gradient draws each glow. The visible position drifts slightly around a stored anchor. A pointer press nudges phases within a local radius and starts a decorative expanding ring.

### Life garden

The grid uses Uint8Array buffers for the current and next generations, Uint16Array for live-cell ages, and Float32Array for fading dead-cell traces. Each update counts the eight wrapping neighbors and applies B3/S23 synchronously, then swaps buffers.

The random Wild garden seeds sparse circular patches and several gliders. Pulsar and Glider gun use fixed patterns. The gun's cell size can be reduced automatically to fit enough columns on narrow canvases. Pointer painting updates the current cell buffer immediately, including while playback is paused.

## State and persistence

Application state tracks the selected kind, named preset, underlying base preset, slider values, seed, theme, playback, and pointer gesture. Local storage keeps the setup and a settings version, but not playback or evolving engine buffers. Storage access is guarded so the lab remains usable when it is unavailable or contains invalid JSON.

Reloading constructs a new scene from saved settings. A slider change clears the UI's selected preset while retaining its underlying base behavior for the custom setup. The storage key is curiosity-lab:v1.

New seeds use crypto.getRandomValues when available and fall back to Math.random. Each engine reset uses the same internal seeded generator. Repeatability assumes the same dimensions, preset, parameters, and update/interaction sequence; browser rendering and live frame cadence are not a cross-device replay format.

## Themes and export

CSS custom properties define surfaces, text, accents, and grid colors. The application resolves those values before passing a plain color palette to Canvas 2D. Theme changes call setPalette, which repaints without resetting the model.

PNG export draws the current canvas into a separate canvas with a title and seed caption. It encodes the result with toBlob, triggers a local download, and revokes its temporary object URL afterward. It exports an image, not a restorable simulation or video.

## Boundaries

- The app has no analytics, account system, data ingestion, or remote API integration.
- Canvas interactions require pointer input; the controls provide keyboard access, but there is no complete nonvisual model of each scene.
- The local server is a development convenience, not a hardened public service.
- Flow and Fireflies are illustrative mathematical systems; only Life implements a specific discrete automaton rule set.
- The build and engine tests remain dependency-free. Playwright is used only for browser development tests.

## Test server lifecycle

The browser suite starts its own child server with LAB_PORT=0, reads the actual loopback address from its startup output, and stops the child during cleanup, including when browser launch fails. It does not need a separately running server. TEST_URL can point the suite at an existing instance instead; PLAYWRIGHT_MODULE optionally overrides the installed Playwright module. The default uses the project's pinned development dependency.
