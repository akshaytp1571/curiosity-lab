# Changelog

Notable user-facing changes are recorded here.

## Unreleased

No changes recorded yet.

## 1.0.0 — 2026-12-02

### Added

- Three interactive Canvas 2D experiments: Flow field, Fireflies, and Life garden.
- Three presets and three adjustable parameters for each experiment.
- Conway B3/S23 evolution with wrapping edges, pointer painting, a pulsar, and a glider gun.
- Seeded restarts, new random seeds, pause, single-step, and surprise selection.
- Dark and light themes, responsive layouts, and mouse and touch input.
- Local settings persistence and PNG frame export.
- Keyboard controls, experiment notes, labelled inputs, and paused startup for reduced motion.
- A self-contained offline index.html and dependency-free Node build and local server.
- Engine tests, Playwright browser checks, and contributor documentation.

### Known limitations

- Resizing the canvas reinitializes the experiment.
- Evolving scenes and painted cells are not saved across reloads.
- Life density changes only the random Wild garden pattern; fixed patterns are replanted unchanged.
- Canvas painting and stirring require pointer input; there is no complete nonvisual scene equivalent.
