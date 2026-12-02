import assert from 'node:assert/strict';
import test from 'node:test';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import { bundleHtml } from '../build.mjs';

const execFileAsync = promisify(execFile);

const sources = {
  shell: '<!doctype html><head><!-- LAB_STYLES --></head><body><!-- LAB_SCRIPT --></body>',
  css: ':root { --label: "$& $$ $`"; }',
  engine: 'export const marker = "$& $$";',
  app: ['import { marker } from "./experiments.js";', 'window.marker = marker + "$`";'].join('\n')
};

test('the build inlines styles and executable source without external module imports', () => {
  const html = bundleHtml(sources);
  assert.ok(html.includes('<style>\n' + sources.css + '\n</style>'));
  assert.ok(html.includes('<script type="module">'));
  assert.ok(html.includes('const marker = "$& $$";'));
  assert.ok(html.includes('window.marker = marker + "$`";'));
  assert.ok(!html.includes('export const'));
  assert.ok(!html.includes('import { marker }'));
  assert.ok(!html.includes('<!-- LAB_'));
});

test('dollar replacement syntax remains literal in all inlined source', () => {
  const literal = '$& $$ $` ' + String.fromCharCode(36, 39);
  const html = bundleHtml({ ...sources, css: literal, engine: literal, app: literal });
  assert.equal(html.split(literal).length - 1, 3);
});

for (const marker of ['<!-- LAB_STYLES -->', '<!-- LAB_SCRIPT -->']) {
  test(`the build rejects a missing ${marker} marker`, () => {
    assert.throws(() => bundleHtml({ ...sources, shell: sources.shell.replace(marker, '') }), /Expected exactly one.*found 0/);
  });
  test(`the build rejects a duplicate ${marker} marker`, () => {
    assert.throws(() => bundleHtml({ ...sources, shell: sources.shell + marker }), /Expected exactly one.*found 2/);
  });
}

test('the CLI builds a portable fixture and preserves its previous output when markers are invalid', async t => {
  const fixture = await mkdtemp(path.join(os.tmpdir(), 'curiosity-lab-build-'));
  t.after(() => rm(fixture, { recursive: true, force: true }));
  await mkdir(path.join(fixture, 'src'));
  await copyFile(fileURLToPath(new URL('../build.mjs', import.meta.url)), path.join(fixture, 'build.mjs'));
  for (const [file, source] of [['shell.html', sources.shell], ['styles.css', sources.css], ['experiments.js', sources.engine], ['main.js', sources.app]]) {
    await writeFile(path.join(fixture, 'src', file), source);
  }
  const command = () => execFileAsync(process.execPath, [path.join(fixture, 'build.mjs')], { cwd: fixture, windowsHide: true, timeout: 10000 });
  const result = await command();
  assert.match(result.stdout, /Built index\.html/);
  const html = await readFile(path.join(fixture, 'index.html'), 'utf8');
  assert.equal(html, bundleHtml(sources));
  await writeFile(path.join(fixture, 'src', 'shell.html'), '<p>Both build markers are missing.</p>');
  await assert.rejects(command, error => error.code === 1 && /Expected exactly one/.test(error.stderr));
  assert.equal(await readFile(path.join(fixture, 'index.html'), 'utf8'), html);
});
