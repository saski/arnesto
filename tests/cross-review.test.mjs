import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const cli = fileURLToPath(new URL('../.agents/skills/cross-review/scripts/cross-review.mjs', import.meta.url));
const packet = { conclusion: 'Both parcels arrived.', evidence: ['One parcel arrived.'] };
const run = (args, input = JSON.stringify(packet)) => spawnSync(process.execPath, [cli, ...args], {
  input, encoding: 'utf8', env: { PATH: '/no-provider-binaries' }, timeout: 5000,
});

test('rejects transcripts, extra fields, and oversized packets without echoing input or calling a reviewer', () => {
  for (const input of [
    'NOT-A-HANDOFF', JSON.stringify({ ...packet, history: 'NOT-A-HANDOFF' }),
    JSON.stringify({ conclusion: 'NOT-A-HANDOFF', evidence: [false] }),
    JSON.stringify({ conclusion: 'NOT-A-HANDOFF'.repeat(2000), evidence: [] }),
  ]) {
    const result = run(['neon-to-astra', '--dry-run'], input);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /packet/i);
    assert.ok(!result.stderr.includes('NOT-A-HANDOFF'));
    assert.equal(result.stdout, '');
  }
});

test('preview identifies the one requested independent reviewer without credentials or inference', () => {
  const result = run(['astra-to-neon', '--dry-run']);
  assert.equal(result.status, 0, result.stderr);
  const preview = JSON.parse(result.stdout);
  assert.equal(preview.reviewer, 'gemini-4-neon-medium');
  assert.equal(preview.client, 'agy');
  assert.equal(preview.status, 'not-run');
  assert.ok(!result.stdout.includes('parcels'));
});

test('reverse preview pins Astra and declines to run without explicit billing confirmation', () => {
  const preview = run(['neon-to-astra', '--dry-run']);
  assert.equal(preview.status, 0, preview.stderr);
  assert.deepEqual(JSON.parse(preview.stdout), { status: 'not-run', author: 'Neon', reviewer: 'gpt-6.2-astra', client: 'codex' });
  const blocked = run(['neon-to-astra']);
  assert.notEqual(blocked.status, 0);
  assert.match(blocked.stderr, /automatic reload/);
  assert.equal(blocked.stdout, '');
});

test('unknown routes, paid fallback flags, and a Google run with an OpenAI flag are rejected', () => {
  for (const args of [['auto'], ['astra-to-neon', '--confirm-no-openai-overage'], ['neon-to-astra', '--allow-api']]) {
    assert.notEqual(run(args).status, 0);
  }
});

test('previews Sol to Claude Sonnet via the Google subscription without calling either model', () => {
  const result = run(['--from', 'sol', '--to', 'sonnet', '--dry-run']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    status: 'not-run', author: 'Sol', reviewer: 'claude-sonnet-5-5-medium', client: 'agy',
  });
});

test('the offline catalog and previews cover every ordered pair of distinct supported models', () => {
  const expected = {
    astra: ['Astra', 'gpt-6.2-astra', 'codex'], sol: ['Sol', 'gpt-6.2-sol', 'codex'],
    neon: ['Neon', 'gemini-4-neon-medium', 'agy'], sonnet: ['Claude Sonnet 5.5', 'claude-sonnet-5-5-medium', 'agy'],
    opus: ['Claude Opus 5.5', 'claude-opus-5-5-medium', 'agy'],
  };
  const list = run(['--list'], '');
  assert.equal(list.status, 0, list.stderr);
  const catalog = JSON.parse(list.stdout);
  assert.equal(catalog.status, 'configured');
  assert.deepEqual(catalog.models.map(m => m.key).sort(), Object.keys(expected).sort());
  for (const [from, [author]] of Object.entries(expected)) for (const [to, [, reviewer, client]] of Object.entries(expected)) {
    const r = run(['--from', from, '--to', to, '--dry-run']);
    if (from === to) { assert.notEqual(r.status, 0); assert.match(r.stderr, /different/); continue; }
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(JSON.parse(r.stdout), { status: 'not-run', author, reviewer, client });
  }
});

test('asks which Claude when either role is ambiguous, without echoing the packet', () => {
  for (const [from, to] of [['sol', 'claude'], ['claude', 'neon']]) {
    const r = run(['--from', from, '--to', to, '--dry-run']);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /sonnet.*opus/i);
    assert.equal(r.stdout, '');
    assert.ok(!r.stderr.includes('parcels'));
  }
});

test('rejects equivalent aliases, unsafe flags, and mixed author declarations', () => {
  for (const args of [['--from', 'opus', '--to', 'claude-opus-5-5-medium'],
    ['--from', 'sonnet', '--to', 'claude-sonnet'], ['sol-to-opus', '--to', 'sol'],
    ['--from', 'sol', '--to', 'neon', '--to', 'opus'], ['--from', 'sol', '--to', 'opus', '--confirm-no-openai-overage']]) {
    const r = run(args);
    assert.notEqual(r.status, 0);
    assert.equal(r.stdout, '');
    assert.ok(!r.stderr.includes('parcels'));
  }
});

test('a Claude-authored packet to Sol retains the OpenAI cost guard; no packet reaches a reviewer', () => {
  const r = run(['--from', 'claude-opus', '--to', 'sol']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /automatic reload/);
  assert.equal(r.stdout, '');
});
