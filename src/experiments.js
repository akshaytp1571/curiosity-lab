/* Curiosity Lab · deterministic, dependency-free canvas experiments. */
const TAU = Math.PI * 2;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export const EXPERIMENTS = {
  flow: {
    id: 'flow', title: 'Flow fields', eyebrow: '01 / FOLLOW THE CURRENT',
    description: 'A thousand particles. One invisible current. Endless ways to get lost.',
    hint: 'Press and move through the field to bend the current.',
    params: [
      { key: 'speed', label: 'Flow speed', min: 0.2, max: 2, step: 0.05, default: 1, unit: '×', format: v => `${v.toFixed(2)}×` },
      { key: 'complexity', label: 'Complexity', min: 1, max: 8, step: 0.1, default: 3, format: v => v.toFixed(1) },
      { key: 'density', label: 'Particles', min: 400, max: 2200, step: 100, default: 1400, format: v => Math.round(v).toLocaleString() }
    ],
    presets: [
      { id: 'silk', label: 'Silk stream', description: 'Long, wandering ribbons', params: { speed: 1, complexity: 3, density: 1400 } },
      { id: 'twin', label: 'Twin vortices', description: 'Two quiet centers of gravity', params: { speed: 0.8, complexity: 4.2, density: 1800 } },
      { id: 'still', label: 'Slow tide', description: 'A softer place to drift', params: { speed: 0.45, complexity: 1.8, density: 1100 } }
    ]
  },
  sync: {
    id: 'sync', title: 'Firefly chorus', eyebrow: '02 / FIND A SHARED RHYTHM',
    description: 'Each light keeps its own time. A little connection changes everything.',
    hint: 'Tap anywhere to send a pulse through nearby fireflies.',
    params: [
      { key: 'coupling', label: 'Connection', min: 0, max: 1, step: 0.01, default: 0.45, format: v => `${Math.round(v * 100)}%` },
      { key: 'tempo', label: 'Tempo', min: 0.3, max: 1.5, step: 0.05, default: 0.72, unit: 'Hz', format: v => `${v.toFixed(2)} Hz` },
      { key: 'count', label: 'Fireflies', min: 30, max: 130, step: 5, default: 80, format: v => String(Math.round(v)) }
    ],
    presets: [
      { id: 'chorus', label: 'Loose chorus', description: 'A constellation of individual rhythms', params: { coupling: 0.18, tempo: 0.72, count: 80 } },
      { id: 'unison', label: 'Together', description: 'Many lights, one heartbeat', params: { coupling: 0.85, tempo: 0.6, count: 100 } },
      { id: 'duet', label: 'Two choirs', description: 'Two groups finding their own rhythm', params: { coupling: 0.65, tempo: 0.65, count: 100 } }
    ]
  },
  life: {
    id: 'life', title: 'Life garden', eyebrow: '03 / WATCH SOMETHING EMERGE',
    description: 'Four simple rules. An entire little world of things that grow, move, and disappear.',
    hint: 'Press and drag to plant cells. Start on a living cell to erase.',
    params: [
      { key: 'speed', label: 'Generations', min: 1, max: 24, step: 1, default: 9, unit: '/s', format: v => `${v} / sec` },
      { key: 'density', label: 'Seed density', min: 0.04, max: 0.45, step: 0.01, default: 0.18, format: v => `${Math.round(v * 100)}%` },
      { key: 'cellSize', label: 'Cell size', min: 6, max: 18, step: 1, default: 10, unit: 'px', format: v => `${v} px` }
    ],
    presets: [
      { id: 'garden', label: 'Wild garden', description: 'Small beginnings, unexpected growth', params: { speed: 9, density: 0.18, cellSize: 10 } },
      { id: 'pulsar', label: 'Pulsar', description: 'A pattern that returns every three generations', params: { speed: 5, density: 0.18, cellSize: 13 } },
      { id: 'gun', label: 'Glider gun', description: 'A tiny factory for traveling patterns', params: { speed: 12, density: 0.18, cellSize: 9 } }
    ]
  }
};

function randomGenerator(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6D2B79F5;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** Pure toroidal Conway B3/S23 step; optional output buffer avoids allocations. */
export function evolveLife(cells, columns, rows, output = new Uint8Array(cells.length)) {
  for (let y = 0; y < rows; y++) {
    const above = ((y + rows - 1) % rows) * columns;
    const here = y * columns;
    const below = ((y + 1) % rows) * columns;
    for (let x = 0; x < columns; x++) {
      const left = (x + columns - 1) % columns;
      const right = (x + 1) % columns;
      const n = cells[above + left] + cells[above + x] + cells[above + right]
        + cells[here + left] + cells[here + right]
        + cells[below + left] + cells[below + x] + cells[below + right];
      output[here + x] = n === 3 || cells[here + x] && n === 2 ? 1 : 0;
    }
  }
  return output;
}

export function createExperiment(kind, options) {
  if (!EXPERIMENTS[kind]) kind = 'flow';
  const metadata = EXPERIMENTS[kind];
  const canvas = options.canvas;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('A 2D canvas is required.');
  const colors = { background: '#09141b', foreground: '#effbf5', muted: '#819894', accent: '#79dfbf', secondary: '#f1c276', grid: '#29413f', ...options.palette };
  let width = Math.max(1, Number(options.width) || 1);
  let height = Math.max(1, Number(options.height) || 1);
  let dpr = clamp(Number(options.dpr) || 1, 1, 3);
  let seed = Number.isFinite(options.seed) ? options.seed >>> 0 : 742913;
  let rng = randomGenerator(seed);
  let preset = metadata.presets[0].id;
  let params = Object.fromEntries(metadata.params.map(p => [p.key, p.default]));
  let elapsed = 0, metricTimer = 0, disposed = false;
  let metrics = { population: 0, generation: 0, coherence: 0, elapsed: 0 };
  let pointer = { x: 0.5, y: 0.5, active: false };
  let engine;

  function transform() { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function clear(alpha = 1) {
    transform();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colors.background;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  }
  function emit(force = false) {
    metrics = { ...metrics, ...engine.metrics(), elapsed };
    if (force || metricTimer >= 0.25) {
      metricTimer = 0;
      if (typeof options.onMetrics === 'function') options.onMetrics({ ...metrics });
    }
  }
  function sizeCanvas() {
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    transform();
  }

  function flowEngine() {
    let particles = [], time = 0, dirty = true;
    let history = [];
    const buckets = [[], [], [], []];
    function spawn(p = {}) {
      p.x = rng() * width; p.y = rng() * height;
      p.px = p.x; p.py = p.y;
      p.life = rng() * 230; p.ttl = 190 + rng() * 200;
      p.weight = 0.65 + rng() * 0.8;
      p.group = rng() < 0.75 ? 0 : rng() < 0.7 ? 1 : 2;
      p.phase = rng() * TAU;
      return p;
    }
    function advance(dt) {
      time += dt;
      const scale = Math.max(260, Math.min(width, height));
      const speed = dt * params.speed * 38;
      const c = params.complexity;
      const px = pointer.x * width, py = pointer.y * height;
      for (const p of particles) {
        p.px = p.x; p.py = p.y;
        const u = (p.x - width * 0.5) / scale;
        const v = (p.y - height * 0.5) / scale;
        let vx, vy;
        if (preset === 'twin') {
          const d1x = u + 0.36, d2x = u - 0.36;
          const d1 = d1x * d1x + v * v + 0.025;
          const d2 = d2x * d2x + v * v + 0.025;
          vx = -v / d1 * 0.2 + v / d2 * 0.2 + Math.sin(v * c * 2 + time * 0.08) * 0.24;
          vy = d1x / d1 * 0.2 - d2x / d2 * 0.2 + Math.cos(u * c * 1.2) * 0.15;
        } else {
          const angle = Math.sin(u * c * 1.45 + Math.cos(v * c * 0.95 + time * 0.045)) * 1.7
            + Math.cos(v * c * 1.2 - time * 0.06) * 1.05
            + Math.sin((u + v) * c * 0.7) * 0.7;
          vx = Math.cos(angle); vy = Math.sin(angle);
        }
        if (pointer.active) {
          const dx = px - p.x, dy = py - p.y;
          const dist = Math.sqrt(dx * dx + dy * dy) + 1;
          const force = Math.max(0, 1 - dist / (scale * 0.55)) * 3.3;
          vx += (dx * 0.45 - dy * 0.85) / dist * force;
          vy += (dy * 0.45 + dx * 0.85) / dist * force;
        }
        const magnitude = Math.sqrt(vx * vx + vy * vy) || 1;
        const length = speed * p.weight * Math.min(1.8, magnitude);
        p.x += vx / magnitude * length; p.y += vy / magnitude * length;
        p.life += dt * 32;
        if (p.x < -2 || p.y < -2 || p.x > width + 2 || p.y > height + 2 || p.life > p.ttl) spawn(p);
      }
      dirty = true;
    }
    function draw() {
      if (!dirty) return;
      clear(0.027);
      for (const bucket of buckets) bucket.length = 0;
      const frame = new Float32Array(particles.length * 5);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i], j = i * 5;
        buckets[p.group].push(p);
        frame[j] = p.px; frame[j + 1] = p.py; frame[j + 2] = p.x; frame[j + 3] = p.y; frame[j + 4] = p.group;
      }
      history.push(frame);
      if (history.length > 80) history.shift();
      const inks = [colors.accent, colors.secondary, colors.foreground];
      for (let group = 0; group < 3; group++) {
        ctx.beginPath();
        ctx.strokeStyle = inks[group];
        ctx.lineWidth = group === 2 ? 0.8 : 1.05;
        ctx.globalAlpha = group === 2 ? 0.42 : group === 1 ? 0.4 : 0.6;
        for (const p of buckets[group]) {
          if (Math.abs(p.x - p.px) > 8 || Math.abs(p.y - p.py) > 8) continue;
          ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      dirty = false;
    }
    function repaint() {
      clear();
      const inks = [colors.accent, colors.secondary, colors.foreground];
      // Replay only drawing commands, keeping positions, time, RNG, and metrics intact.
      for (const frame of history) {
        clear(0.027);
        for (let group = 0; group < 3; group++) {
          ctx.beginPath(); ctx.strokeStyle = inks[group];
          ctx.lineWidth = group === 2 ? 0.8 : 1.05;
          ctx.globalAlpha = group === 2 ? 0.42 : group === 1 ? 0.4 : 0.6;
          for (let i = 0; i < frame.length; i += 5) {
            if (frame[i + 4] !== group || Math.abs(frame[i + 2] - frame[i]) > 8 || Math.abs(frame[i + 3] - frame[i + 1]) > 8) continue;
            ctx.moveTo(frame[i], frame[i + 1]); ctx.lineTo(frame[i + 2], frame[i + 3]);
          }
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    function reset() {
      time = 0; history = [];
      particles = Array.from({ length: Math.round(params.density) }, () => spawn());
      clear();
      // Begin with visible paths, including when reduced-motion starts paused.
      for (let i = 0; i < 52; i++) { advance(1 / 40); draw(); }
      dirty = false;
    }
    return {
      reset, update: advance, render: draw, repaint,
      resize() { reset(); },
      params(changed) {
        if (changed.includes('density')) {
          const target = Math.round(params.density);
          if (particles.length > target) particles.length = target;
          while (particles.length < target) particles.push(spawn());
        }
        dirty = true;
      },
      interact() { dirty = true; },
      metrics() { return { population: particles.length, generation: 0, coherence: 0 }; }
    };
  }

  function syncEngine() {
    let flies = [], stars = [], time = 0, coherence = 0, pulse = null;
    function reset() {
      time = 0; pulse = null;
      stars = Array.from({ length: 75 }, () => ({ x: rng() * width, y: rng() * height, r: 0.4 + rng() * 0.65, a: 0.12 + rng() * 0.22 }));
      flies = Array.from({ length: Math.round(params.count) }, (_, i) => {
        const group = i % 2;
        const duet = preset === 'duet';
        let x = rng(), y = rng();
        if (duet) x = (group ? 0.7 : 0.3) + (x - 0.5) * 0.5;
        return {
          x: width * (0.06 + x * 0.88), y: height * (0.08 + y * 0.84),
          phase: preset === 'unison' ? rng() * 1.4 : duet ? group * Math.PI + rng() * 0.8 : rng() * TAU,
          frequency: 0.92 + rng() * 0.16, drift: rng() * TAU,
          radius: 1.6 + rng() * 1.1, group
        };
      });
      measure();
      clear();
    }
    function measure() {
      let re = 0, im = 0;
      for (const fly of flies) { re += Math.cos(fly.phase); im += Math.sin(fly.phase); }
      coherence = Math.hypot(re, im) / Math.max(1, flies.length);
      return { re: re / flies.length, im: im / flies.length };
    }
    function advance(dt) {
      time += dt;
      const group = [{ re: 0, im: 0, count: 0 }, { re: 0, im: 0, count: 0 }];
      for (const fly of flies) {
        const g = group[preset === 'duet' ? fly.group : 0];
        g.re += Math.cos(fly.phase); g.im += Math.sin(fly.phase); g.count++;
      }
      for (const g of group) if (g.count) { g.re /= g.count; g.im /= g.count; }
      for (const fly of flies) {
        const g = group[preset === 'duet' ? fly.group : 0];
        const coupling = params.coupling * 4.6 * (g.im * Math.cos(fly.phase) - g.re * Math.sin(fly.phase));
        fly.phase = (fly.phase + dt * (TAU * params.tempo * fly.frequency + coupling)) % TAU;
      }
      if (pulse) { pulse.age += dt; if (pulse.age > 1.35) pulse = null; }
      measure();
    }
    function draw() {
      clear();
      ctx.fillStyle = colors.muted;
      for (const star of stars) {
        ctx.globalAlpha = star.a;
        ctx.beginPath(); ctx.arc(star.x, star.y, star.r, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const fly of flies) {
        const x = fly.x + Math.sin(time * 0.1 + fly.drift) * 9;
        const y = fly.y + Math.cos(time * 0.12 + fly.drift) * 8;
        const brightness = Math.pow((Math.cos(fly.phase) + 1) * 0.5, 12);
        const r = 5 + brightness * 29;
        const ink = fly.group && preset === 'duet' ? colors.accent : colors.secondary;
        const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, ink); glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.06 + brightness * 0.34;
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.18 + brightness * 0.82;
        ctx.fillStyle = brightness > 0.65 ? colors.foreground : ink;
        ctx.beginPath(); ctx.arc(x, y, fly.radius + brightness * 0.9, 0, TAU); ctx.fill();
      }
      if (pulse) {
        ctx.globalAlpha = (1 - pulse.age / 1.35) * 0.35;
        ctx.strokeStyle = colors.secondary; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(pulse.x, pulse.y, 12 + pulse.age * 120, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    return {
      reset, update: advance, render: draw, resize() { reset(); },
      params(changed) { if (changed.includes('count')) reset(); },
      interact(event) {
        if (!event.active || !/down|start|tap|click/.test(event.type || 'down')) return;
        const x = event.x * width, y = event.y * height;
        pulse = { x, y, age: 0 };
        const reach = Math.min(width, height) * 0.55;
        for (const fly of flies) {
          const distance = Math.hypot(fly.x - x, fly.y - y);
          if (distance < reach) fly.phase *= Math.pow(distance / reach, 0.55);
        }
        measure();
      },
      metrics() { return { population: flies.length, generation: 0, coherence }; }
    };
  }

  function lifeEngine() {
    let columns = 1, rows = 1, cell = 10, offsetX = 0, offsetY = 0;
    let cells, next, ages, ghosts, generation = 0, accumulator = 0, population = 0, paint = null;
    function coordinates() {
      cell = Math.min(params.cellSize, preset === 'gun' ? width / 48 : params.cellSize);
      cell = Math.max(1, cell);
      columns = Math.max(1, Math.floor(width / cell));
      rows = Math.max(1, Math.floor(height / cell));
      offsetX = (width - columns * cell) * 0.5;
      offsetY = (height - rows * cell) * 0.5;
    }
    function plant(pattern, x, y, rotate = 0) {
      pattern.forEach((line, py) => [...line].forEach((value, px) => {
        if (value !== '1' && value !== 'O') return;
        let a = px, b = py;
        if (rotate === 1) { a = -py; b = px; }
        if (rotate === 2) { a = -px; b = -py; }
        if (rotate === 3) { a = py; b = -px; }
        a = (a + x + columns * 4) % columns; b = (b + y + rows * 4) % rows;
        cells[b * columns + a] = 1;
      }));
    }
    function reset() {
      coordinates();
      const length = columns * rows;
      cells = new Uint8Array(length); next = new Uint8Array(length);
      ages = new Uint16Array(length); ghosts = new Float32Array(length);
      generation = 0; accumulator = 0; paint = null;
      if (preset === 'pulsar') {
        const pattern = ['0011100011100','0000000000000','1000010100001','1000010100001','1000010100001','0011100011100','0000000000000','0011100011100','1000010100001','1000010100001','1000010100001','0000000000000','0011100011100'];
        const spacingX = Math.max(19, Math.floor(columns / 3));
        const countX = Math.max(1, Math.floor(columns / spacingX));
        for (let i = 0; i < countX; i++) plant(pattern, Math.floor((i + 0.5) * columns / countX - 6), Math.floor(rows * 0.5 - 6));
      } else if (preset === 'gun') {
        const gun = ['000000000000000000000000100000000000', '000000000000000000000010100000000000', '000000000000110000001100000000000011', '000000000001000100001100000000000011', '110000000010000010001100000000000000', '110000000010001011000010100000000000', '000000000010000010000000100000000000', '000000000001000100000000000000000000', '000000000000110000000000000000000000'];
        plant(gun, Math.max(1, Math.floor(columns * 0.2)), Math.max(1, Math.floor(rows * 0.22)));
      } else {
        // Sparse clusters create a garden with room for gliders to travel.
        const patches = Math.max(5, Math.round(columns * rows / 480));
        for (let i = 0; i < patches; i++) {
          const cx = rng() * columns, cy = rng() * rows;
          const radius = 4 + rng() * 5;
          for (let y = Math.max(0, Math.floor(cy - radius)); y < Math.min(rows, cy + radius); y++) {
            for (let x = Math.max(0, Math.floor(cx - radius)); x < Math.min(columns, cx + radius); x++) {
              if (Math.hypot(x - cx, y - cy) < radius && rng() < params.density * 1.8) cells[y * columns + x] = 1;
            }
          }
        }
        for (let i = 0; i < 9; i++) plant(['010', '001', '111'], Math.floor(rng() * columns), Math.floor(rng() * rows), i % 4);
      }
      population = 0;
      cells.forEach((value, i) => { if (value) { ages[i] = 1; population++; } });
    }
    function step() {
      evolveLife(cells, columns, rows, next);
      population = 0;
      for (let i = 0; i < cells.length; i++) {
        if (next[i]) { ages[i] = Math.min(65535, ages[i] + 1); ghosts[i] = 0; population++; }
        else { if (cells[i]) ghosts[i] = 0.55; else ghosts[i] *= 0.62; ages[i] = 0; }
      }
      [cells, next] = [next, cells];
      generation++;
    }
    function advance(dt) {
      accumulator += dt;
      const delay = 1 / params.speed;
      let steps = 0;
      while (accumulator >= delay && steps < 5) { step(); accumulator -= delay; steps++; }
    }
    function rect(x, y, size) {
      const gap = size >= 7 ? 1.4 : 0.75;
      const xx = offsetX + x * size + gap * 0.5;
      const yy = offsetY + y * size + gap * 0.5;
      if (typeof ctx.roundRect === 'function') {
        ctx.beginPath(); ctx.roundRect(xx, yy, Math.max(0.5, size - gap), Math.max(0.5, size - gap), Math.min(1.7, size * 0.14)); ctx.fill();
      } else ctx.fillRect(xx, yy, Math.max(0.5, size - gap), Math.max(0.5, size - gap));
    }
    function draw() {
      clear();
      ctx.strokeStyle = colors.grid; ctx.lineWidth = 0.5; ctx.globalAlpha = 0.22;
      ctx.beginPath();
      for (let x = 0; x <= columns; x += 5) { ctx.moveTo(offsetX + x * cell, 0); ctx.lineTo(offsetX + x * cell, height); }
      for (let y = 0; y <= rows; y += 5) { ctx.moveTo(0, offsetY + y * cell); ctx.lineTo(width, offsetY + y * cell); }
      ctx.stroke();
      for (let i = 0; i < cells.length; i++) {
        if (!cells[i] && ghosts[i] < 0.03) continue;
        const living = cells[i];
        ctx.globalAlpha = living ? (ages[i] > 15 ? 0.88 : 0.64 + Math.min(ages[i], 10) * 0.025) : ghosts[i] * 0.32;
        ctx.fillStyle = living && ages[i] > 15 ? colors.secondary : colors.accent;
        rect(i % columns, Math.floor(i / columns), cell);
      }
      ctx.globalAlpha = 1;
    }
    return {
      reset, update: advance, render: draw, resize() { reset(); },
      params(changed) {
        if (changed.includes('cellSize') || changed.includes('density')) reset();
        else if (changed.includes('speed')) accumulator = 0;
      },
      interact(event) {
        if (!event.active || /up|end|cancel|leave/.test(event.type || '')) { paint = null; return; }
        const x = Math.floor((event.x * width - offsetX) / cell);
        const y = Math.floor((event.y * height - offsetY) / cell);
        if (x < 0 || y < 0 || x >= columns || y >= rows) return;
        const index = y * columns + x;
        if (paint === null || /down|start/.test(event.type || '')) paint = !cells[index];
        const radius = event.type === 'click' ? 0 : 1;
        for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
          if (Math.abs(dx) + Math.abs(dy) > radius || x + dx < 0 || y + dy < 0 || x + dx >= columns || y + dy >= rows) continue;
          const i = (y + dy) * columns + x + dx;
          cells[i] = paint ? 1 : 0; ages[i] = paint ? 1 : 0; ghosts[i] = 0;
        }
        population = cells.reduce((total, value) => total + value, 0);
      },
      metrics() { return { population, generation, coherence: 0 }; }
    };
  }

  sizeCanvas();
  engine = kind === 'sync' ? syncEngine() : kind === 'life' ? lifeEngine() : flowEngine();
  engine.reset(); engine.render(); emit(true);

  const api = {
    resize(w, h, ratio = dpr) {
      if (disposed) return;
      const nw = Math.max(1, Number(w) || 1), nh = Math.max(1, Number(h) || 1);
      const nr = clamp(Number(ratio) || 1, 1, 3);
      if (nw === width && nh === height && nr === dpr) return;
      width = nw; height = nh; dpr = nr;
      rng = randomGenerator(seed); sizeCanvas(); engine.resize(); engine.render(); emit(true);
    },
    update(dt) {
      if (disposed) return;
      const seconds = clamp(Number(dt) || 0, 0, 0.08);
      elapsed += seconds; metricTimer += seconds;
      engine.update(seconds); emit();
    },
    render() { if (!disposed) { transform(); engine.render(); } },
    setPalette(palette = {}) {
      if (disposed) return api.getState();
      for (const key of Object.keys(colors)) {
        if (typeof palette[key] === 'string' && palette[key]) colors[key] = palette[key];
      }
      if (typeof engine.repaint === 'function') engine.repaint();
      else engine.render();
      return api.getState();
    },
    setParams(partial = {}) {
      if (disposed) return api.getState();
      const changed = [];
      for (const specification of metadata.params) {
        if (!Object.hasOwn(partial, specification.key)) continue;
        const value = Number(partial[specification.key]);
        if (!Number.isFinite(value)) continue;
        const normalized = clamp(value, specification.min, specification.max);
        if (params[specification.key] !== normalized) { params[specification.key] = normalized; changed.push(specification.key); }
      }
      engine.params(changed); engine.render(); emit(true);
      return api.getState();
    },
    setPreset(id) {
      const nextPreset = metadata.presets.find(item => item.id === id);
      if (!nextPreset || disposed) return api.getState();
      preset = id; params = { ...params, ...nextPreset.params };
      elapsed = 0; rng = randomGenerator(seed); pointer.active = false;
      engine.reset(); engine.render(); emit(true);
      return api.getState();
    },
    interact(event = {}) {
      if (disposed) return;
      pointer = { x: clamp(Number(event.x) || 0, 0, 1), y: clamp(Number(event.y) || 0, 0, 1), active: Boolean(event.active) };
      engine.interact({ ...event, ...pointer });
      engine.render(); emit(true);
    },
    reset(nextSeed) {
      if (disposed) return api.getState();
      if (Number.isFinite(nextSeed)) seed = nextSeed >>> 0;
      rng = randomGenerator(seed); elapsed = 0; metricTimer = 0; pointer.active = false;
      engine.reset(); engine.render(); emit(true);
      return api.getState();
    },
    getState() { return { kind, preset, params: { ...params }, metrics: { ...metrics }, seed }; },
    dispose() { disposed = true; pointer.active = false; }
  };
  return api;
}
