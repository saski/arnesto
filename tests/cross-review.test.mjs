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
