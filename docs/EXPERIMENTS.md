# The experiments

The lab explores how a simple local update can create a complicated visible pattern. All three scenes are drawn locally with Canvas 2D. None needs a network connection.

## Flow field

Each particle samples a mathematical direction field at its current position, moves a short distance, and leaves a stroke behind. The usual field combines smooth trigonometric terms; Twin vortices uses two opposing centers. The field changes slowly over time. This is a visual vector-field experiment, not a fluid simulation.

**Interact:** press and drag to introduce a local swirl. Releasing the pointer removes the added force; existing paths remain visible as they fade.

| Parameter | Range | Effect |
| --- | --- | --- |
| Flow speed | 0.20–2.00× | Scales the distance traveled in each update |
| Complexity | 1.0–8.0 | Changes the spatial variation and folds of the field |
| Particles | 400–2,200 | Changes particle count without rebuilding the whole scene |

| Preset | Speed | Complexity | Particles |
| --- | ---: | ---: | ---: |
| Silk stream | 1.00× | 3.0 | 1,400 |
| Twin vortices | 0.80× | 4.2 | 1,800 |
| Slow tide | 0.45× | 1.8 | 1,100 |

The population readout is the number of particles, not a measure of turbulence. Trail length depends partly on rendering cadence because fading is applied when frames are drawn. A short initialization warm-up makes the first frame useful even when reduced motion starts playback paused.

**Try:** choose Twin vortices, reduce speed, and press near the space between the two centers.

## Fireflies

Each firefly is a phase oscillator with a slightly different natural frequency. Its phase determines when it glows. A coupling term nudges each phase toward the mean rhythm of its group. At low connection, phases can drift independently; stronger connection encourages alignment.

This is a simplified mathematical oscillator model. It does not model real insect behavior, communication, or ecology.

**Interact:** tap or press in the field to pull nearby phases toward a flash. The expanding ring marks the input, not a physically simulated traveling wave.

| Parameter | Range | Effect |
| --- | --- | --- |
| Connection | 0–100% | Controls coupling strength between oscillators |
| Tempo | 0.30–1.50 Hz | Scales each oscillator's natural clock rate |
| Fireflies | 30–130 | Changes the count and reinitializes the scene |

| Preset | Connection | Tempo | Fireflies |
| --- | ---: | ---: | ---: |
| Loose chorus | 18% | 0.72 Hz | 80 |
| Together | 85% | 0.60 Hz | 100 |
| Two choirs | 65% | 0.65 Hz | 100 |

**Shared rhythm** is the magnitude of the mean unit phase vector, shown as a percentage. A high value means the clocks point in similar directions; it does not mean every light is bright at that moment. Two equally aligned groups in opposite phases can produce a low global value.

Two choirs couples fireflies within each group separately. Together starts with phases already closer to one another. These presets change initial conditions and grouping as well as slider values.

**Try:** choose Loose chorus, turn connection down to zero, then gradually bring it back up. Compare global rhythm with the visible flashes.

## Life garden

Life implements Conway's Game of Life using the B3/S23 rule. Every generation is computed synchronously from the previous grid:

- A dead cell is born with exactly three living neighbors.
- A living cell survives with two or three living neighbors.
- Every other cell is dead in the next generation.

Each cell has eight neighbors. Both edges wrap, so the canvas is a toroidal grid rather than an infinite plane. Once the starting grid is planted, evolution is deterministic until you paint, change the layout parameters, reset, or resize.

**Interact:** pause, then press and drag to plant a small cross-shaped brush of cells. Starting a gesture on a living cell erases instead. The brush can also be used while the simulation is running.

| Parameter | Range | Effect |
| --- | --- | --- |
| Generations | 1–24 per second | Controls how often the discrete grid advances |
| Seed density | 4–45% | Changes the random seeding threshold within Wild garden patches; replants the scene |
| Cell size | 6–18 logical pixels | Changes the grid dimensions and replants the scene |

The density percentage is a seeding control, not the final percentage of occupied cells across the whole canvas. Wild garden places sparse patches and a few gliders rather than filling every grid position independently. Density does not change the fixed Pulsar or Glider gun patterns, though adjusting it still reinitializes them.

| Preset | Generations/sec | Density control | Cell size |
| --- | ---: | ---: | ---: |
| Wild garden | 9 | 18% | 10 px |
| Pulsar | 5 | 18% | 13 px |
| Glider gun | 12 | 18% | 9 px |

The gun can automatically use a smaller effective cell size to fit its starting pattern on a narrow canvas. Wrapping edges and finite space mean emitted gliders can eventually return and interact with the gun or other patterns.

Young live cells use the main accent color; cells that have survived longer use the secondary color. Faint traces mark recently dead cells. These colors are a rendering aid and do not influence the rules.

**Try:** pause Pulsar and use the step button three times. The living pattern returns to its initial arrangement after three generations, although age colors and fading traces may differ. Then add a few cells and see whether it still returns.

## Seeds, settings, and reproducibility

Restarting a seed uses the current parameters and underlying preset. A new seed changes random initial conditions, so fixed patterns can look unchanged. Resizing reinitializes the scene. A theme change repaints without changing the simulation.

The app saves settings rather than evolving particle or cell state. The [getting started guide](GETTING_STARTED.md#settings-seeds-and-resets) describes reset behavior and storage scope.
