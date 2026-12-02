import { EXPERIMENTS, createExperiment } from './experiments.js';

(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const canvas = $('#world');
  const wrap = $('#canvas-wrap');
  const keys = ['flow', 'sync', 'life'];
  const storageKey = 'curiosity-lab:v1';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const icons = {
    shuffle: '<path d="m16 3 4 4-4 4M4 7h3c4 0 6 10 10 10h3M16 13l4 4-4 4M4 17h3c1.3 0 2.5-1 3.6-2.5M13.4 9.5C14.5 8 15.7 7 17 7h3"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    play: '<path d="m8 5 11 7-11 7Z"/>',
    step: '<path d="m5 5 10 7-10 7ZM19 5v14"/>',
    restart: '<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',
    refresh: '<path d="M4 7h12l-3-3M20 17H8l3 3M20 7l-3 3M4 17l3-3"/>',
    capture: '<path d="M4 7h4l2-3h4l2 3h4v13H4Z"/><circle cx="12" cy="13" r="3.5"/>',
    spark: '<path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6Z"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20.8 13.1A8.8 8.8 0 0 1 10.9 3.2 9 9 0 1 0 20.8 13.1Z"/>'
  };
  function icon(name) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (icons[name] || '') + '</svg>'; }
  $$('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });

  const copy = {
    flow: {
      caption:'A STUDY IN MOTION', hint:'Press & drag. Stir the current.',
      idea:'Every particle follows the same invisible field. Together, their paths become something none of them planned.',
      prompt:'Slow everything down. Sometimes the interesting part is in between.',
      title:'The art of following a field',
      notes:'<p>These particles have no destination. At every point in the canvas, a mathematical field suggests a direction. Each particle follows that suggestion, leaving a little trace behind.</p><p>There is no picture underneath. The ribbons emerge from thousands of independent journeys.</p><div class="note-rule"><span>01</span><p><strong>Flow speed</strong> changes the distance traveled each moment.</p></div><div class="note-rule"><span>02</span><p><strong>Complexity</strong> folds the field into tighter curves and smaller eddies.</p></div><div class="note-rule"><span>03</span><p><strong>Press and drag</strong> to add a local swirl. Release it and watch the current settle.</p></div>'
    },
    sync: {
      caption:'A STUDY IN TOGETHERNESS', hint:'Tap a light. Start a ripple.',
      idea:'Each firefly keeps its own time. Let them listen to one another, and a shared heartbeat begins to emerge.',
      prompt:'Turn connection all the way down. Then slowly let them find each other.',
      title:'A hundred tiny metronomes',
      notes:'<p>Each light has an internal clock and a slightly different natural tempo. Its brightness rises and falls as that clock goes around.</p><p>With a little connection, each clock adjusts toward the others. It is a simplified oscillator model, inspired by the way independent rhythms can fall into step.</p><div class="note-rule"><span>01</span><p><strong>Connection</strong> controls how strongly the fireflies influence one another.</p></div><div class="note-rule"><span>02</span><p><strong>Shared rhythm</strong> measures phase alignment: 100% means the clocks agree, even between flashes.</p></div><div class="note-rule"><span>03</span><p><strong>Two choirs</strong> creates two independently coupled groups with different starting phases. Tap the field to nudge nearby clocks.</p></div>'
    },
    life: {
      caption:'A STUDY IN EMERGENCE', hint:'Press & drag to plant. Start on a cell to erase.',
      idea:'Nobody tells the garden what to become. Each cell only counts its eight neighbors. The rest is an unexpected consequence.',
      prompt:'Pause the garden. Plant a little interruption. Let the future unfold.',
      title:'Life, from four small rules',
      notes:'<p>This is Conway’s Game of Life. There is no randomness after the initial seed: the next generation follows entirely from the current one.</p><div class="note-rule"><span>01</span><p>A living cell with <strong>fewer than two neighbors</strong> dies.</p></div><div class="note-rule"><span>02</span><p>A living cell with <strong>two or three neighbors</strong> survives.</p></div><div class="note-rule"><span>03</span><p>A living cell with <strong>more than three neighbors</strong> dies.</p></div><div class="note-rule"><span>04</span><p>An empty cell with <strong>exactly three neighbors</strong> comes alive.</p></div><p>The edges wrap around. Pale cells are young; warm cells have survived longer. Faint traces mark recently lost cells. Changing seed density or cell size replants the garden.</p>'
    }
  };

  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch { /* Private mode and corrupt settings fall back safely. */ }
  let currentKind = keys.includes(saved.kind) ? saved.kind : 'flow';
  let currentPreset = '';
  let currentParams = {};
  let currentSeed = Number.isSafeInteger(saved.seed) && saved.seed >= 0 ? saved.seed >>> 0 : makeSeed();
  let currentTheme = saved.theme === 'light' ? 'light' : 'dark';
  let playing = !reducedMotion.matches;
  let engine = null;
  let lastTime = 0;
  let animationId = 0;
  let pointerDown = false;
  let toastTimer;
  let lastMetrics = {};
  let dimensions = {width:0, height:0, dpr:0};
  const dialog = $('#notes-dialog');

  function makeSeed() {
    const value = new Uint32Array(1);
    if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(value);
    else value[0] = Math.floor(Math.random() * 4294967296);
    return value[0];
  }

  function palette() {
    const s = getComputedStyle(document.documentElement);
    return {background:s.getPropertyValue('--canvas').trim(), foreground:s.getPropertyValue('--text').trim(), muted:s.getPropertyValue('--muted').trim(), accent:s.getPropertyValue('--accent').trim(), secondary:s.getPropertyValue('--secondary').trim(), grid:s.getPropertyValue('--line').trim()};
  }

  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify({version:1,kind:currentKind,preset:currentPreset,basePreset:engine?.getState().preset || currentPreset,params:currentParams,seed:currentSeed,theme:currentTheme})); } catch { /* The lab works without storage. */ }
  }

  function announce(message) { $('#announcement').textContent = message; }
  function toast(message) {
    clearTimeout(toastTimer);
    const el = $('#toast'); el.textContent = message; el.hidden = false;
    toastTimer = setTimeout(() => { el.hidden = true; }, 3400);
  }

  function applyTheme() {
    document.documentElement.dataset.theme = currentTheme;
    const control = $('[data-action="theme"]');
    control.innerHTML = icon(currentTheme === 'dark' ? 'sun' : 'moon');
    control.setAttribute('aria-label', 'Switch to ' + (currentTheme === 'dark' ? 'light' : 'dark') + ' theme');
    $('meta[name="theme-color"]').content = currentTheme === 'dark' ? '#101817' : '#f2f2e9';
    if (engine?.setPalette) engine.setPalette(palette());
  }

  function formatParameter(spec, value) { return typeof spec.format === 'function' ? spec.format(value) : String(value); }

  function updateRange(input, spec) {
    const value = Number(input.value);
    const label = $('#value-' + spec.key);
    label.value = formatParameter(spec, value);
    label.textContent = label.value;
    input.setAttribute('aria-valuetext', label.value);
    input.style.setProperty('--fill', ((value - spec.min) / (spec.max - spec.min) * 100) + '%');
  }

  function renderControls() {
    const metadata = EXPERIMENTS[currentKind];
    const container = $('#parameter-controls');
    container.replaceChildren();
    for (const spec of metadata.params) {
      const el = document.createElement('div'); el.className = 'parameter-control';
      el.innerHTML = '<div class="parameter-header"><label class="parameter-label" for="param-' + spec.key + '">' + spec.label + '</label><output class="parameter-value" id="value-' + spec.key + '" for="param-' + spec.key + '"></output></div><input type="range" id="param-' + spec.key + '" min="' + spec.min + '" max="' + spec.max + '" step="' + spec.step + '" value="' + currentParams[spec.key] + '">';
      container.append(el);
      const input = el.querySelector('input'); updateRange(input, spec);
      input.addEventListener('input', () => {
        const state = engine.setParams({[spec.key]:Number(input.value)});
        currentParams = state.params; currentPreset = '';
        updateRange(input, spec); updatePresetButtons(); persist();
      });
      input.addEventListener('change', () => announce(spec.label + ': ' + formatParameter(spec, Number(input.value))));
    }
    const list = $('#preset-list'); list.replaceChildren();
    for (const preset of metadata.presets) {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'preset-button'; button.dataset.preset = preset.id;
      button.textContent = preset.label; button.title = preset.description;
      button.setAttribute('aria-pressed', String(preset.id === currentPreset));
      button.addEventListener('click', () => {
        const state = engine.setPreset(preset.id);
        currentPreset = preset.id; currentParams = state.params;
        syncControls(); persist(); announce(preset.label + ' preset selected.');
      });
      list.append(button);
    }
  }

  function updatePresetButtons() { $$('#preset-list button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.preset === currentPreset))); }
  function syncControls() {
    for (const spec of EXPERIMENTS[currentKind].params) {
      const input = $('#param-' + spec.key); input.value = currentParams[spec.key]; updateRange(input, spec);
    }
    updatePresetButtons();
  }

  function measurements(metrics) {
    lastMetrics = metrics;
    if (currentKind === 'flow') {
      $('#metric-value').textContent = Math.round(metrics.population || 0).toLocaleString();
      $('#metric-label').textContent = 'particles following their own path';
      $('#secondary-metric').textContent = 'One shared field.';
    } else if (currentKind === 'sync') {
      $('#metric-value').textContent = Math.round((metrics.coherence || 0) * 100) + '%';
      $('#metric-label').textContent = 'shared rhythm';
      $('#secondary-metric').textContent = Math.round(metrics.population || 0) + ' independent clocks.';
    } else {
      $('#metric-value').textContent = Math.round(metrics.population || 0).toLocaleString();
      $('#metric-label').textContent = 'living cells';
      $('#secondary-metric').textContent = 'Generation ' + Math.round(metrics.generation || 0).toLocaleString();
    }
    canvas.dataset.generation = String(metrics.generation || 0);
    canvas.dataset.population = String(metrics.population || 0);
  }

  function measureCanvas() {
    const rect = wrap.getBoundingClientRect();
    return {width:Math.max(1,Math.round(rect.width)),height:Math.max(1,Math.round(rect.height)),dpr:Math.min(devicePixelRatio || 1,2)};
  }

  function startExperiment(kind, options = {}) {
    engine?.dispose(); currentKind = kind; pointerDown = false;
    const metadata = EXPERIMENTS[kind];
    currentPreset = metadata.presets.some(p => p.id === options.preset) ? options.preset : metadata.presets[0].id;
    dimensions = measureCanvas();
    engine = createExperiment(kind, {canvas,...dimensions,seed:currentSeed,palette:palette(),onMetrics:measurements});
    let state = engine.setPreset(currentPreset);
    if (options.params && typeof options.params === 'object') state = engine.setParams(options.params);
    currentParams = state.params;
    if (options.custom) currentPreset = '';
    renderControls();
    $$('.experiment-tab').forEach(button => {
      const selected = button.dataset.experiment === kind;
      button.classList.toggle('active', selected); button.setAttribute('aria-selected', String(selected)); button.tabIndex = selected ? 0 : -1;
    });
    $('#experiment-panel').setAttribute('aria-labelledby','tab-' + kind);
    $('#canvas-caption').textContent = copy[kind].caption;
    $('#interaction-hint').textContent = copy[kind].hint;
    $('#idea-text').textContent = copy[kind].idea;
    $('#try-text').textContent = copy[kind].prompt;
    $('#observation-number').textContent = '0' + (keys.indexOf(kind)+1) + ' — 03';
    canvas.setAttribute('aria-label', metadata.title + '. ' + metadata.hint); canvas.dataset.experiment = kind;
    updateSeedLabel(); updatePlayback(); lastTime = performance.now(); persist();
  }

  function updateSeedLabel() { $('#seed-label').textContent = 'SEED ' + currentSeed.toString(36).toUpperCase().padStart(7,'0'); }
  function updatePlayback() {
    $('#play-label').textContent = playing ? 'Pause' : 'Play'; $('#play-icon').innerHTML = icon(playing ? 'pause' : 'play');
    $('#play-button').setAttribute('aria-pressed',String(playing)); $('#play-button').setAttribute('aria-label',playing ? 'Pause simulation' : 'Play simulation');
    $('#step-button').disabled = playing; $('#live-label').textContent = playing ? 'LIVE' : 'PAUSED';
    $('#live-badge').classList.toggle('is-paused',!playing); $('#paused-overlay').hidden = playing;
  }
  function setPlaying(value) { playing = value; lastTime = performance.now(); updatePlayback(); announce(playing ? 'Simulation playing.' : 'Simulation paused.'); }
  function reset(newSeed = false) {
    if (newSeed) currentSeed = makeSeed();
    engine.reset(currentSeed); updateSeedLabel(); persist(); announce(newSeed ? 'New seed planted.' : 'Simulation restarted with the same seed.');
  }
  function stepOnce() {
    if (playing) return;
    const seconds = currentKind === 'life' ? 1 / currentParams.speed + 0.00001 : 1 / 30;
    let remaining = seconds;
    while (remaining > 0.000001) { const dt = Math.min(remaining,1/60); engine.update(dt); remaining -= dt; }
    engine.render(); measurements(engine.getState().metrics); announce(currentKind === 'life' ? 'Advanced one generation.' : 'Advanced one step.');
  }
  function frame(now) {
    const dt = lastTime ? Math.min((now-lastTime)/1000,0.05) : 1/60; lastTime = now;
    if (playing && !document.hidden && !dialog.open) { engine.update(dt); engine.render(); }
    animationId = requestAnimationFrame(frame);
  }

  function showNotes(shortcuts = false) {
    $('#dialog-eyebrow').textContent = shortcuts ? 'A FEW LITTLE SHORTCUTS' : 'FIELD NOTES / 0' + (keys.indexOf(currentKind)+1);
    $('#dialog-title').textContent = shortcuts ? 'Keep your hands curious.' : copy[currentKind].title;
    $('#dialog-content').innerHTML = shortcuts ? [
      ['Play / pause','Space'],['Advance one step (paused)','→'],['Restart the same seed','R'],['Plant a new seed','N'],['Switch experiments','1 / 2 / 3'],['Surprise me','S'],['Save a frame','P'],['Close these notes','Esc']
    ].map(([label,key]) => '<div class="shortcut-row"><span>' + label + '</span><kbd>' + key + '</kbd></div>').join('') : copy[currentKind].notes;
    if (!dialog.open) dialog.showModal();
  }

  function captureFrame() {
    const colors = palette(); const out = document.createElement('canvas');
    const frameKind = currentKind, frameSeed = currentSeed;
    const width = Math.max(canvas.width,1200); const scale = width / canvas.width; const imageHeight = Math.round(canvas.height * scale);
    out.width = width; out.height = imageHeight + 150; const context = out.getContext('2d');
    context.fillStyle = colors.background; context.fillRect(0,0,out.width,out.height); context.drawImage(canvas,0,90,width,imageHeight);
    context.fillStyle = colors.foreground; context.font = '24px Georgia,serif'; context.fillText('curiosity lab.',32,48);
    context.fillStyle = colors.muted; context.font = '12px monospace'; context.textAlign = 'right'; context.fillText(copy[currentKind].caption,width-32,46);
    context.textAlign = 'left'; context.fillText(EXPERIMENTS[currentKind].title + '  /  ' + $('#seed-label').textContent,32,out.height-24);
    context.textAlign = 'right'; context.fillText('Small rules. Endless possibilities.',width-32,out.height-24);
    out.toBlob(blob => {
      if (!blob) { toast('Could not save this frame. Please try again.'); return; }
      const url = URL.createObjectURL(blob); const link = document.createElement('a');
      link.href = url; link.download = 'curiosity-lab-' + frameKind + '-' + frameSeed.toString(36) + '.png';
      document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url),10000); toast('A little piece of the universe, saved.');
    },'image/png');
  }

  function surprise() {
    const alternatives = keys.filter(key => key !== currentKind); const next = alternatives[Math.floor(Math.random()*alternatives.length)];
    const presets = EXPERIMENTS[next].presets; const preset = presets[Math.floor(Math.random()*presets.length)];
    currentSeed = makeSeed(); startExperiment(next,{preset:preset.id}); if (!reducedMotion.matches) setPlaying(true);
    toast(EXPERIMENTS[next].title + ' · ' + preset.label);
  }

  $('#play-button').addEventListener('click',() => setPlaying(!playing)); $('#step-button').addEventListener('click',stepOnce);
  $$('.experiment-tab').forEach(button => {
    button.addEventListener('click',() => { if (button.dataset.experiment !== currentKind) { startExperiment(button.dataset.experiment); announce(EXPERIMENTS[currentKind].title + ' selected.'); } });
    button.addEventListener('keydown',event => {
      if (!['ArrowRight','ArrowLeft','Home','End'].includes(event.key)) return;
      event.preventDefault(); let index = keys.indexOf(currentKind);
      index = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (index+(event.key === 'ArrowRight' ? 1 : -1)+keys.length)%keys.length;
      startExperiment(keys[index]); $('#tab-' + keys[index]).focus();
    });
  });
  $$('[data-action]').forEach(button => button.addEventListener('click',() => {
    const action = button.dataset.action;
    if (action === 'theme') { currentTheme = currentTheme === 'dark' ? 'light' : 'dark'; applyTheme(); persist(); }
    else if (action === 'surprise') surprise(); else if (action === 'seed') reset(true); else if (action === 'reset') reset();
    else if (action === 'capture') captureFrame(); else if (action === 'notes') showNotes(); else if (action === 'shortcuts') showNotes(true); else if (action === 'close-dialog') dialog.close();
  }));

  function pointer(event,active) { const rect = canvas.getBoundingClientRect(); engine.interact({x:(event.clientX-rect.left)/rect.width,y:(event.clientY-rect.top)/rect.height,type:event.type,active}); }
  canvas.addEventListener('pointerdown',event => { if (event.button !== 0) return; pointerDown = true; canvas.setPointerCapture(event.pointerId); pointer(event,true); });
  canvas.addEventListener('pointermove',event => { if (pointerDown) pointer(event,true); });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(type,event => {
    if (!pointerDown) return; pointerDown = false; pointer(event,false);
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    if (currentKind === 'life') announce('Garden updated. ' + lastMetrics.population + ' living cells.');
  });
  canvas.addEventListener('contextmenu',event => event.preventDefault());

  document.addEventListener('keydown',event => {
    const target = event.target;
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || target.closest('input,textarea,select,[contenteditable="true"]')) return;
    if (dialog.open) return;
    if (event.key === '?') { event.preventDefault(); showNotes(true); return; }
    if (event.key === ' ' && !target.closest('button,a')) { event.preventDefault(); setPlaying(!playing); }
    else if (['1','2','3'].includes(event.key)) { event.preventDefault(); startExperiment(keys[Number(event.key)-1]); }
    else if (event.key.toLowerCase() === 'r') reset(); else if (event.key.toLowerCase() === 'n') reset(true); else if (event.key.toLowerCase() === 's') surprise(); else if (event.key.toLowerCase() === 'p') captureFrame();
    else if (event.key === 'ArrowRight' && !target.closest('button,a')) { event.preventDefault(); stepOnce(); }
  });
  dialog.addEventListener('click',event => { if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if (event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) dialog.close(); } });
  dialog.addEventListener('close',() => { lastTime = performance.now(); });
  document.addEventListener('visibilitychange',() => { lastTime = performance.now(); });
  reducedMotion.addEventListener('change',event => { if (event.matches) setPlaying(false); });
  new ResizeObserver(() => {
    if (!engine) return; const next = measureCanvas();
    if (next.width !== dimensions.width || next.height !== dimensions.height || next.dpr !== dimensions.dpr) { dimensions = next; engine.resize(next.width,next.height,next.dpr); }
  }).observe(wrap);
  window.addEventListener('pagehide',() => { persist(); cancelAnimationFrame(animationId); });
  window.addEventListener('pageshow',event => { if (event.persisted) { lastTime=performance.now(); animationId=requestAnimationFrame(frame); } });

  applyTheme(); startExperiment(currentKind,{preset:saved.basePreset || saved.preset,params:saved.params,custom:saved.preset === ''});
  animationId = requestAnimationFrame(frame);
  if (reducedMotion.matches) announce('Animation starts paused to respect your motion preference. Press Play when ready.');
})();
