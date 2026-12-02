import assert from 'node:assert/strict';
import test from 'node:test';
import { createExperiment, evolveLife, EXPERIMENTS } from '../src/experiments.js';

function grid(size, points) {
  const cells = new Uint8Array(size * size);
  for (const [x, y] of points) cells[y * size + x] = 1;
  return cells;
}

function mockCanvas() {
  const stats = { calls: 0, marks: 0, hash: 2166136261 };
  const record = (...values) => {
    stats.calls++;
    for (const value of values) {
      if (typeof value !== 'number') continue;
      assert.ok(Number.isFinite(value), 'Canvas geometry must stay finite');
      stats.hash = Math.imul(stats.hash ^ Math.round(value * 1000), 16777619) >>> 0;
    }
  };
  const mark = (...values) => { stats.marks++; record(...values); };
  const context = {
    setTransform: record, fillRect: record, beginPath: record, moveTo: record,
    lineTo: mark, stroke: record, arc: mark, fill: record, roundRect: mark,
    createRadialGradient: (...values) => { record(...values); return { addColorStop: record }; }
  };
  return {
    getContext: () => context, stats,
    resetStats() { stats.calls = 0; stats.marks = 0; stats.hash = 2166136261; }
  };
}

function make(kind, extra = {}) {
  const canvas = mockCanvas();
  const engine = createExperiment(kind, { canvas, width: 900, height: 520, dpr: 1, seed: 123456, ...extra });
  return { engine, canvas };
}

test('Conway block remains stable', () => {
  const cells = grid(7, [[2, 2], [3, 2], [2, 3], [3, 3]]);
  assert.deepEqual(evolveLife(cells, 7, 7), cells);
});

test('Conway blinker alternates and returns after two generations', () => {
  const cells = grid(5, [[1, 2], [2, 2], [3, 2]]);
  const vertical = grid(5, [[2, 1], [2, 2], [2, 3]]);
  const next = evolveLife(cells, 5, 5);
  assert.deepEqual(next, vertical);
  assert.deepEqual(evolveLife(next, 5, 5), cells);
});

test('Conway pulsar returns after three generations', () => {
  const pattern = ['0011100011100', '0000000000000', '1000010100001', '1000010100001', '1000010100001', '0011100011100', '0000000000000', '0011100011100', '1000010100001', '1000010100001', '1000010100001', '0000000000000', '0011100011100'];
  let cells = new Uint8Array(25 * 25);
  pattern.forEach((row, y) => [...row].forEach((value, x) => { cells[(y + 6) * 25 + x + 6] = Number(value); }));
  const initial = cells.slice();
  const populations = [];
  for (let i = 0; i < 3; i++) { populations.push(cells.reduce((a, b) => a + b, 0)); cells = evolveLife(cells, 25, 25); }
  assert.deepEqual(populations, [48, 56, 72]);
  assert.deepEqual(cells, initial);
});

test('Conway wraps both axes at the toroidal boundary', () => {
  const horizontal = grid(5, [[4, 0], [0, 0], [1, 0]]);
  const vertical = grid(5, [[0, 4], [0, 0], [0, 1]]);
  assert.deepEqual(evolveLife(horizontal, 5, 5), vertical);
  assert.deepEqual(evolveLife(vertical, 5, 5), horizontal);
});

test('Conway supports a caller-owned output buffer without mutating input', () => {
  const initial = grid(5, [[1, 2], [2, 2], [3, 2]]);
  const copy = initial.slice(), output = new Uint8Array(25);
  assert.equal(evolveLife(initial, 5, 5, output), output);
  assert.deepEqual(initial, copy);
});

for (const kind of Object.keys(EXPERIMENTS)) {
  test(`${kind}: same seed and reset reproduce state and drawing`, () => {
    const { engine, canvas } = make(kind);
    const sample = () => {
      canvas.resetStats(); engine.reset(7654321);
      for (let i = 0; i < 90; i++) engine.update(1 / 60);
      engine.render();
      return { state: engine.getState(), hash: canvas.stats.hash, marks: canvas.stats.marks };
    };
    const first = sample(), second = sample();
    assert.deepEqual(second, first);
    assert.ok(first.marks > 0); engine.dispose();
  });

  test(`${kind}: all presets draw initially and stay finite for ten seconds`, () => {
    const { engine, canvas } = make(kind);
    for (const preset of EXPERIMENTS[kind].presets) {
      canvas.resetStats(); engine.setPreset(preset.id);
      assert.ok(canvas.stats.marks > 0, `${preset.id} should not begin blank`);
      assert.ok(engine.getState().metrics.population > 0, `${preset.id} should begin populated`);
      for (let i = 0; i < 600; i++) { engine.update(1 / 60); if (i % 30 === 0) engine.render(); }
      for (const value of Object.values(engine.getState().metrics)) assert.ok(Number.isFinite(value));
      engine.resize(320, 260, 2); engine.render();
      engine.resize(900, 520, 1);
    }
    engine.dispose();
  });

  test(`${kind}: parameters clamp to their supported ranges`, () => {
    const { engine } = make(kind);
    for (const parameter of EXPERIMENTS[kind].params) {
      engine.setParams({ [parameter.key]: parameter.min - 1000 });
      assert.equal(engine.getState().params[parameter.key], parameter.min);
      engine.setParams({ [parameter.key]: parameter.max + 1000 });
      assert.equal(engine.getState().params[parameter.key], parameter.max);
      engine.setParams({ [parameter.key]: NaN });
      assert.equal(engine.getState().params[parameter.key], parameter.max);
    }
    engine.dispose();
  });

  test(`${kind}: theme changes repaint paused content without changing simulation state`, () => {
    const { engine, canvas } = make(kind);
    for (let i = 0; i < 90; i++) { engine.update(1 / 60); if (i % 15 === 0) engine.render(); }
    const before = engine.getState();
    canvas.resetStats();
    engine.setPalette({ background: '#eef3f0', foreground: '#142c25', accent: '#197d64', secondary: '#ac681f', muted: '#718078', grid: '#c8d7cf' });
    assert.deepEqual(engine.getState(), before);
    assert.ok(canvas.stats.marks > 0, 'Paused content must repaint after a theme change');
    engine.dispose();
  });
}

test('Fireflies respond to a pointerdown pulse', () => {
  const { engine } = make('sync');
  const before = engine.getState().metrics.coherence;
  engine.interact({ x: 0.5, y: 0.5, type: 'pointerdown', active: true });
  assert.notEqual(engine.getState().metrics.coherence, before);
  engine.dispose();
});

test('increasing Life speed preserves the grid and keeps single-step to one generation', () => {
  const { engine, canvas } = make('life');
  engine.setParams({ speed: 1 });
  for (let i = 0; i < 22; i++) engine.update(0.08);
  const before = engine.getState().metrics;
  assert.equal(before.generation, 1);
  canvas.resetStats(); engine.render();
  const drawing = canvas.stats.hash;
  engine.setParams({ speed: 24 });
  assert.equal(engine.getState().metrics.generation, before.generation);
  assert.equal(engine.getState().metrics.population, before.population);
  canvas.resetStats(); engine.render();
  assert.equal(canvas.stats.hash, drawing, 'Changing speed must preserve the current cells and their ages');
  let remaining = 1 / 24 + 0.00001;
  while (remaining > 0.000001) {
    const dt = Math.min(remaining, 1 / 60);
    engine.update(dt); remaining -= dt;
  }
  assert.equal(engine.getState().metrics.generation, before.generation + 1);
  engine.dispose();
});
