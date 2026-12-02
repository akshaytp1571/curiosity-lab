import assert from 'node:assert/strict';
import test, { before, after } from 'node:test';
import { spawn } from 'node:child_process';
import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../serve.mjs', import.meta.url));
const fixtureHtml = '<!doctype html><title>Curiosity Lab test fixture</title><p>Offline and self-contained.</p>';
let fixture, child, port, stderr = '';

function start(file, value) {
  return spawn(process.execPath, [file], { env: { ...process.env, LAB_PORT: value }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
}

function request(route = '/', method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port, path: route, method }, res => {
      let body = '';
      res.setEncoding('utf8'); res.on('data', chunk => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.setTimeout(5000, () => req.destroy(new Error('HTTP response timed out')));
    req.end();
  });
}

before(async () => {
  fixture = await mkdtemp(path.join(os.tmpdir(), 'curiosity-lab-server-'));
  const file = path.join(fixture, 'serve.mjs');
  await copyFile(source, file); await writeFile(path.join(fixture, 'index.html'), fixtureHtml);
  child = start(file, '0');
  child.stderr.on('data', chunk => { stderr += chunk; });
  port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Server did not announce a port')), 10000);
    let output = '';
    child.stdout.on('data', chunk => {
      output += chunk; const match = output.match(/http:\/\/127\.0\.0\.1:(\d+)/);
      if (match) { clearTimeout(timeout); resolve(Number(match[1])); }
    });
    child.once('error', error => { clearTimeout(timeout); reject(error); });
    child.once('exit', code => { clearTimeout(timeout); reject(new Error('Server exited before listening: ' + code + ' ' + stderr)); });
  });
});

after(async () => {
  if (child && child.exitCode === null) {
    const stopped = new Promise(resolve => child.once('exit', resolve));
    child.kill(); await stopped;
  }
  if (fixture) await rm(fixture, { recursive: true, force: true });
});

test('LAB_PORT=0 announces the actual ephemeral loopback port', async () => {
  assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
  assert.equal(child.exitCode, null); assert.equal(stderr, '');
});

test('GET serves the standalone document and HEAD has no response body', async () => {
  for (const route of ['/', '/index.html']) {
    const get = await request(route);
    assert.equal(get.status, 200); assert.equal(get.body, fixtureHtml);
    assert.match(get.headers['content-type'], /text\/html/);
    assert.equal(get.headers['cache-control'], 'no-store');
    const head = await request(route, 'HEAD');
    assert.equal(head.status, 200); assert.equal(head.body, '');
  }
});

test('unsupported routes and methods are bounded to the standalone document', async () => {
  assert.equal((await request('/src/main.js')).status, 404);
  assert.equal((await request('/package.json')).status, 404);
  assert.equal((await request('/favicon.ico')).status, 204);
  const post = await request('/', 'POST');
  assert.equal(post.status, 405); assert.equal(post.headers.allow, 'GET, HEAD');
});

test('a malformed absolute URL returns 400 and does not terminate the server', async () => {
  const response = await new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    let output = '';
    socket.setEncoding('utf8');
    socket.on('connect', () => socket.write(['GET http://[ HTTP/1.1', 'Host: localhost', 'Connection: close', '', ''].join('\r\n')));
    socket.on('data', chunk => { output += chunk; });
    socket.on('error', reject); socket.on('end', () => resolve(output));
    socket.setTimeout(5000, () => { socket.destroy(); reject(new Error('Malformed URL response timed out')); });
  });
  assert.match(response, /^HTTP\/1\.1 400 /);
  assert.equal((await request('/')).status, 200);
  assert.equal(child.exitCode, null); assert.equal(stderr, '');
});

for (const value of ['-1', '65536', '1.5', '1e3', 'not-a-port', 'Infinity']) {
  test(`invalid LAB_PORT=${value} fails with an actionable error`, async t => {
    const invalid = start(source, value);
    t.after(() => { if (invalid.exitCode === null) invalid.kill(); });
    let output = '', error = '';
    invalid.stdout.on('data', chunk => { output += chunk; });
    invalid.stderr.on('data', chunk => { error += chunk; });
    const exitCode = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { invalid.kill(); reject(new Error('Invalid port unexpectedly started a server')); }, 5000);
      invalid.once('error', error => { clearTimeout(timeout); reject(error); });
      invalid.once('exit', code => { clearTimeout(timeout); resolve(code); });
    });
    assert.equal(exitCode, 1); assert.equal(output, '');
    assert.match(error, /LAB_PORT must be an integer between 0 and 65535/);
    assert.doesNotMatch(error, /at Server|node:internal/);
  });
}

test('a missing build returns 500 without crashing the server', async () => {
  await rm(path.join(fixture, 'index.html'));
  const result = await request('/');
  assert.equal(result.status, 500); assert.match(result.body, /node build\.mjs/);
  assert.equal(child.exitCode, null);
});
