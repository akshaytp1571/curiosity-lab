# Curiosity Lab

**Small rules. Endless possibilities.**

An offline playground for the pleasure of figuring things out. Stir an invisible current, help a constellation find its rhythm, or plant a little interruption in Conway's Game of Life.

![Curiosity Lab showing the flow field experiment in its dark theme](docs/assets/preview.png)

## Start exploring

Open [index.html](index.html) in a modern browser. That's the whole installation: the application is one self-contained file, with no runtime packages, accounts, external fonts, or network requests.

For a local web address, install Node.js 20 or newer and run:

~~~sh
npm start
~~~

Then visit **http://127.0.0.1:4173**. See [Getting started](docs/GETTING_STARTED.md) for controls, setup, and troubleshooting.

## Three small worlds

| Experiment | What happens | Try this |
| --- | --- | --- |
| **Flow field** | Particles trace a changing mathematical direction field. | Press and drag to bend the current. |
| **Fireflies** | Coupled phase oscillators gradually adjust toward a shared rhythm. | Turn connection down, then let the clocks listen to each other. |
| **Life garden** | Cells follow Conway's B3/S23 rules on a grid with wrapping edges. | Pause, paint a few cells, and advance one generation. |

Each experiment has three presets and three adjustable parameters. The lab also includes:

- Play, pause, single-step, repeatable seed reset, and new random seeds.
- Dark and light themes, responsive controls, mouse and touch interaction.
- PNG frame export with the experiment name and seed.
- Local storage of the selected experiment, parameters, seed, preset, and theme.
- Keyboard controls, labelled form inputs, and paused startup for reduced motion preferences.

These are mathematical toys for exploration. The flow field is not a fluid solver, and the fireflies are not a biological model. [Experiment notes](docs/EXPERIMENTS.md) explain the rules, controls, and limitations.

## Develop

Node.js 20+ is needed for development tools. The application itself still runs without Node.js.

~~~sh
npm ci
npm run build
npm test
~~~

The build combines the editable source files into the committed, portable [index.html](index.html). Rebuild after changing anything under [src/](src/); the local server serves that generated file and does not rebuild automatically.

Browser tests use Playwright as a development dependency:

~~~sh
npx playwright install chromium
npm run test:browser
~~~

See [Architecture](docs/ARCHITECTURE.md) for the engine interface and build pipeline, or [Contributing](CONTRIBUTING.md) for the change workflow.

## A few useful keys

| Key | Action |
| --- | --- |
| Space | Play or pause |
| Right arrow | Advance one step while paused |
| R / N | Restart the seed / generate a new seed |
| 1 / 2 / 3 | Flow field / fireflies / life garden |
| S / P | Surprise me / save a PNG |
| ? / Escape | Show shortcuts / close notes |

Arrow keys control a focused slider or experiment tab instead of stepping the world. Canvas painting currently requires a mouse, stylus, or touch input.

## What is remembered?

The lab remembers settings on this browser and origin; it does **not** save the evolving scene or painted cells. Resizing the canvas reinitializes the experiment for its new dimensions. Changing Life's cell size or seed density also replants it. See [state and reset behavior](docs/GETTING_STARTED.md#settings-seeds-and-resets) before relying on a particular world.

## Documentation

- [Getting started](docs/GETTING_STARTED.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Experiments and parameter reference](docs/EXPERIMENTS.md)
- [Contributing](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

## License

[MIT](LICENSE). Copyright 2026 Curiosity Lab contributors.
