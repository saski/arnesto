import assert from 'node:assert/strict';
import test from 'node:test';
import { checkPlan, reviewStream } from '../.agents/skills/cross-review/scripts/neon.mjs';

const model = 'gemini-4-neon-medium';
const cwd = '/private/tmp/review';
const catalog = model + '\tNeon\ngemini-pro-orchestrator-neon\tOrchestrator';
const usage = { status: 'SUCCESS', usage: { total_tokens: 0 }, command: { name: 'usage', data: { groups: [{
  buckets: ['5h', 'weekly'].map(window => ({ id: 'gemini-' + window, window, remaining_fraction: 0.1 })),
}] } } };
const init = { event: 'init', conversation_id: 'a', init: { model, cwd, permission_mode: 'request-review' } };
const result = { event: 'result', result: { status: 'SUCCESS', response: 'Evidence 2 contradicts the conclusion.', conversation_id: 'a', num_turns: 1 } };
const step = { event: 'step_update', step_update: { conversation_id: 'a', step_type: 'agent_response' } };

test('requires the personal plan catalog and two nonempty included-quota windows', () => {
  assert.doesNotThrow(() => checkPlan(catalog, usage));
  assert.throws(() => checkPlan(model, usage), /plan/i);
  for (const fraction of [0, -1, 1.1, null, '1']) {
    const depleted = structuredClone(usage);
    depleted.command.data.groups[0].buckets[0].remaining_fraction = fraction;
    assert.throws(() => checkPlan(catalog, depleted), /quota/i);
  }
  assert.throws(() => checkPlan(catalog, {}), /quota/i);
});

test('submits once, only after the pinned model and isolated directory are confirmed', async () => {
  let submissions = 0;
  const submit = () => { submissions++; };
  assert.equal(await reviewStream([init, step, result].map(JSON.stringify), cwd, submit), result.result.response);
  assert.equal(submissions, 1);
  for (const change of [{ model: 'auto' }, { cwd: '/repo' }, { permission_mode: 'unrestricted' }]) {
    await assert.rejects(reviewStream([JSON.stringify({ ...init, init: { ...init.init, ...change } })], cwd, submit));
  }
  assert.equal(submissions, 1);
});

test('discards tool use, reroutes, mismatched sessions, missing or duplicate results', async () => {
  for (const events of [[step, result], [init, { ...step, step_update: { ...step.step_update, step_type: 'tool' } }, result],
    [init, { event: 'reroute' }, result], [init, { ...step, step_update: { ...step.step_update, conversation_id: 'b' } }, result],
    [init, result, result], [init, { event: 'result', result: { ...result.result, response: '' } }], [init]]) {
    await assert.rejects(reviewStream(events.map(JSON.stringify), cwd, () => {}), /Neon:/);
  }
});
