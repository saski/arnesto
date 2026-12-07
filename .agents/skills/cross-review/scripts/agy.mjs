import { execFile, spawn } from 'node:child_process';
import { readdir, realpath } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';
import { requireReviewer } from './models.mjs';

const exec = promisify(execFile);
const guard = (condition, message) => { if (!condition) throw new Error('Antigravity: ' + message); };
const settings = JSON.stringify({
  modelProvider: '', useG1Credits: false, toolPermission: 'request-review',
  permissions: { allow: [], deny: ['command(*)', 'unsandboxed(*)', 'read_file(*)', 'write_file(*)',
    'read_url(*)', 'execute_url(*)', 'download_url(*)', 'mcp(*)'] },
});

export function checkPlan(catalog, usage, model) {
  const { quota, label } = requireReviewer(model, 'agy');
  const ids = new Set(catalog.split('\n').map(line => line.trim().split(/\s+/)[0]));
  // The configurable Neon orchestrator is a personal Pro/Ultra entitlement;
  // it is checked, never invoked. Enterprise/ADC has the Carbon row instead.
  guard(ids.has('gemini-pro-orchestrator-neon'), 'personal plan catalog not confirmed; no review sent.');
  guard(ids.has(model), label + ' is not in the signed-in catalog; no review sent.');
  const buckets = usage?.command?.data?.groups?.flatMap(group => group.buckets ?? []);
  guard(usage?.status === 'SUCCESS' && usage?.command?.name === 'usage' && usage?.usage?.total_tokens === 0 &&
    ['5h', 'weekly'].every(window => {
      const matches = buckets?.filter(b => b.id === quota + '-' + window && b.window === window);
      return matches?.length === 1 && Number.isFinite(matches[0].remaining_fraction) &&
        matches[0].remaining_fraction > 0 && matches[0].remaining_fraction <= 1;
    }), 'included quota for ' + label + ' could not be confirmed; no review sent.');
}

export async function reviewStream(lines, cwd, submit, model) {
  requireReviewer(model, 'agy');
  let session, answer, bytes = 0;
  for await (const line of lines) {
    guard((bytes += Buffer.byteLength(line)) <= 2 * 1024 * 1024, 'oversized native response; review discarded.');
    let e;
    try { e = JSON.parse(line); } catch { guard(false, 'invalid native output; review discarded.'); }
    for (const reported of [e?.model, e?.step_update?.model, e?.result?.model]) {
      guard(reported === undefined || reported === model, 'native client reported a different model; review discarded.');
    }
    if (!session) {
      guard(e?.event === 'init' && typeof e.conversation_id === 'string' && e.conversation_id &&
        e.init?.model === model && e.init.cwd === cwd && !e.init.agent &&
        e.init.permission_mode === 'request-review', 'pinned reviewer or isolated directory not confirmed; no review sent.');
      session = e.conversation_id;
      submit();
    } else if (e?.event === 'step_update') {
      const step = e.step_update;
      guard(!answer && step?.conversation_id === session && !step.tool_info && !step.tool_name &&
        !step.subagent_info && ['user_input', 'agent_response', 'checkpoint'].includes(step.step_type),
      'unexpected session, tool or model activity; review discarded.');
    } else {
      const result = e?.result;
      guard(!answer && e?.event === 'result' && result?.status === 'SUCCESS' && result.conversation_id === session &&
        result.num_turns === 1 && typeof result.response === 'string' && result.response.trim(),
      'no single successful review from the pinned session; no retry.');
      answer = result.response.trim();
    }
  }
  guard(answer, 'no final review from the native client; no retry.');
  return answer;
}

// Keep native sign-in and client state available without loading the author's
// checkout, user skills, project customizations, hooks or MCP configuration.
function seatbelt(home, binary, cwd) {
  const q = JSON.stringify;
  const cli = join(home, '.gemini/antigravity-cli');
  const projects = join(home, '.gemini/config/projects');
  return ['(version 1)', '(allow default)', '(deny file-read* file-write* (subpath ' + q(home) + '))',
    '(allow file-read-metadata (literal ' + [home, ...['.local', '.local/bin', '.gemini', '.gemini/config', 'Library'].map(d => join(home, d))].map(p => q(p)).join(' ') + '))',
    '(allow file-read* (literal ' + q(binary) + ' ' + q(join(home,'.gemini/config/config.json')) + '))',
    '(allow file-read* (subpath ' + q(join(home,'Library/Keychains')) + '))',
    '(allow file-read* file-write* (subpath ' + q(cli) + ') (subpath ' + q(projects) + '))',
    '(deny file-read* file-write* (require-all (subpath ' + q(cli) + ') (regex #"/antigravity-cli/(skills|plugins|mcp|plugin_data|knowledge|implicit|commands|hooks|agents|rules|workflows)(/|\\.|$)")))',
    '(deny file-read* file-write* (require-all (subpath ' + q(projects) + ') (regex #"/(\\.agents|skills|rules|hooks|plugins|knowledge)(/|\\.|$)")))',
    '(deny file-write* (subpath ' + q(cwd) + '))'].join('\n');
}

export async function reviewAgy(prompt, cwd, model) {
  requireReviewer(model, 'agy');
  guard(process.platform === 'darwin', 'the isolated native reviewer currently requires macOS.');
  guard((await readdir(cwd)).length === 0 && typeof prompt === 'string' && prompt.trim(), 'expected an empty directory and an approved packet.');
  const home = homedir();
  const candidates = [join(home, '.local/bin/agy'), '/opt/homebrew/bin/agy', '/usr/local/bin/agy'];
  const binary = (await Promise.all(candidates.map(p => realpath(p).catch(() => null)))).find(Boolean);
  guard(binary, 'official Antigravity CLI not found; no review sent.');
  try {
    await exec('/usr/bin/codesign', ['--verify', '--strict', '-R=anchor apple generic and certificate leaf[subject.OU] = "EQHXZ8M8AV" and identifier "cli"', binary], { timeout: 10_000 });
  } catch { guard(false, 'could not verify the installed Google CLI signature; no review sent.'); }
  const args = ['-p', seatbelt(home, binary, cwd), binary, '--settings', settings];
  const env = { HOME: home, TMPDIR: tmpdir(), PATH: '/usr/bin:/bin:/usr/sbin:/sbin', LANG: 'en_US.UTF-8' };
  const metadata = async (...flags) => {
    const p = exec('/usr/bin/sandbox-exec', [...args, ...flags], { cwd, env, timeout: 25_000, maxBuffer: 1024 * 1024 });
    p.child.stdin.end();
    return (await p).stdout;
  };
  let catalog, quota;
  try { catalog = await metadata('models'); quota = JSON.parse(await metadata('usage', '--json')); }
  catch { guard(false, 'could not read the native model catalog or quota; no review sent.'); }
  checkPlan(catalog, quota, model);
  const child = spawn('/usr/bin/sandbox-exec', [...args, '--model', model, '--mode', 'plan', '--disable-slash-commands',
    '--input-format', 'stream-json', '--output-format', 'stream-json'], { cwd, env, stdio: ['pipe', 'pipe', 'ignore'] });
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  const done = new Promise(resolve => {
    child.once('error', () => resolve(false));
    child.once('close', code => resolve(code === 0));
  });
  child.stdin.on('error', () => child.kill('SIGKILL'));
  const timer = setTimeout(() => child.kill('SIGKILL'), 90_000);
  try {
    const answer = await reviewStream(lines, cwd, () => child.stdin.end(JSON.stringify({ event: 'user', message: { content: prompt } }) + '\n'), model);
    guard(await done, 'native process did not complete successfully; no retry.');
    return answer;
  } finally { clearTimeout(timer); lines.close(); child.kill('SIGKILL'); }
}
