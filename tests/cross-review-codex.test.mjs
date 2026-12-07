import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { EventEmitter } from "node:events";
import { mkdtemp, realpath, rmdir, symlink, unlink, writeFile } from "node:fs/promises";
import os, { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough, Writable } from "node:stream";
import { test } from "node:test";
import { reviewCodex } from "../.agents/skills/cross-review/scripts/codex.mjs";

test("Codex rejects unconfirmed billing controls before starting any process", async (t) => {
  const spawn = t.mock.method(childProcess, "spawn", () => assert.fail("unexpected Codex process"));
  for (const model of ["gpt-6.2-sol", "gpt-6.2-astra"]) {
    await assert.rejects(reviewCodex("authorized review packet", "/tmp", { model }), /confirm.*automatic reload.*pay-as-you-go/i);
  }
  assert.equal(spawn.mock.callCount(), 0);
});

test("Codex rejects aliases, other providers and unpinned IDs before starting any process", async (t) => {
  const spawn = t.mock.method(childProcess, "spawn", () => assert.fail("unexpected Codex process"));
  for (const model of ["sol", "claude-opus-5-5-medium", "gpt-6.2-sol-latest", undefined]) {
    await assert.rejects(reviewCodex("authorized review packet", "/tmp", { model, noExtraUsageConfirmed: true }),
      /unsupported reviewer.*no review sent/i);
  }
  assert.equal(spawn.mock.callCount(), 0);
});

const packet = "Authorized evidence: review this mock packet.";
const sent = (messages) => messages.filter(({ method }) => method === "turn/start");

async function fixture(t, changes = {}) {
  const { model = "gpt-6.2-astra" } = changes;
  const cwd = await realpath(await mkdtemp(join(tmpdir(), "codex-review-test-")));
  t.after(() => rmdir(cwd));
  const profile = await realpath(await mkdtemp(join(tmpdir(), "codex-review-test-profile-")));
  const instructions = join(profile, "linked-rules.md");
  await writeFile(instructions, "Mock global instructions");
  await symlink(instructions, join(profile, "AGENTS.md"));
  const previous = process.env.CODEX_HOME;
  process.env.CODEX_HOME = profile;
  t.after(async () => {
    if (previous === undefined) delete process.env.CODEX_HOME;
    else process.env.CODEX_HOME = previous;
    await unlink(join(profile, "AGENTS.md"));
    await unlink(instructions);
    await rmdir(profile);
  });
  t.mock.method(os, "platform", () => "darwin");
  const verify = t.mock.method(childProcess, "spawnSync", () => ({ status: changes.signature ?? 0 }));
  const rateLimits = {
    limitId: "codex",
    primary: { usedPercent: 20, windowDurationMins: 300, resetsAt: Math.floor(Date.now() / 1000) + 3600 },
    secondary: null,
    credits: { hasCredits: false, unlimited: false, balance: "0.00" },
    rateLimitReachedType: null,
    spendControlReached: false,
  };
  const messages = [];
  const threadId = "thread-1";
  const turnId = "turn-1";
  const responses = {
    initialize: { userAgent: "codex_cli/0.167.1" },
    "config/read": { config: {
      model_provider: "openai", chatgpt_base_url: "https://chatgpt.com/backend-api/",
      mcp_servers: { configured: { enabled: true } },
    } },
    "account/read": { account: { type: "chatgpt", email: "private@example.invalid", planType: "pro" }, requiresOpenaiAuth: true },
    "model/list": { data: [{
      id: model, model, hidden: false,
      supportedReasoningEfforts: [{ reasoningEffort: "medium", description: "Medium" }],
    }], nextCursor: null },
    "thread/start": {
      model, modelProvider: "openai", reasoningEffort: "medium",
      serviceTier: "default", approvalPolicy: "never", cwd, sandbox: { type: "readOnly", networkAccess: false },
      instructionSources: [], thread: { id: threadId, ephemeral: true, cwd, turns: [] },
    },
    "mcpServerStatus/list": {
      data: [{ name: "configured", tools: {}, resources: [], resourceTemplates: [], serverCapabilities: null }],
      nextCursor: null,
    },
    "account/rateLimits/read": { ordinaryUsageAllowed: true, rateLimits, rateLimitsByLimitId: { codex: rateLimits } },
    "turn/start": { turn: { id: turnId, status: "inProgress", items: [], error: null } },
  };
  const completed = (status) => ({ method: "turn/completed", params: { threadId, turn: { id: turnId, status } } });
  const notify = (method, item) => ({ method, params: { threadId, turnId, item } });
  Object.assign(responses, changes.responses);
  if (changes.thread) Object.assign(responses["thread/start"], changes.thread);
  Object.assign(responses["account/rateLimits/read"]?.rateLimitsByLimitId ?? {}, changes.dedicatedLimits);

  const spawn = t.mock.method(childProcess, "spawn", () => {
    const process = new EventEmitter();
    process.stdout = new PassThrough();
    process.kill = () => { process.stdout.end(); };
    const send = (data) => process.stdout.write(JSON.stringify(data) + "\n");
    process.stdin = new Writable({ write(chunk, _encoding, done) {
      const request = JSON.parse(chunk);
      messages.push(request);
      if (request.id !== undefined) {
        const result = responses[request.method];
        send(result === undefined
          ? { id: request.id, error: { code: -32601, message: "Secret sentinel" } }
          : { id: request.id, result });
        if (request.method === "turn/start") {
          for (const event of changes.events ?? [
            notify("item/completed", { id: "comment", type: "agentMessage", phase: "commentary", text: "Not the review." }),
            notify("item/completed", { id: "final", type: "agentMessage", phase: "final_answer", text: "Final review." }),
            completed("completed"),
          ]) send(event);
        }
      }
      done();
    } });
    return process;
  });
  return { run: () => reviewCodex(packet, cwd, { model, noExtraUsageConfirmed: true }), messages, spawn, verify, profile, instructions };
}

test("Sol's exact model is sent in both the thread and the single Standard/medium turn", async (t) => {
  const { run, messages } = await fixture(t, { model: "gpt-6.2-sol" });
  assert.equal(await run(), "Final review.");
  assert.equal(messages.find(({ method }) => method === "thread/start").params.model, "gpt-6.2-sol");
  assert.equal(sent(messages).length, 1);
  assert.equal(sent(messages)[0].params.model, "gpt-6.2-sol");
  assert.equal(sent(messages)[0].params.effort, "medium");
  assert.equal(sent(messages)[0].params.serviceTierForTurn, "default");
});

const spentWindow = { usedPercent: 100, windowDurationMins: 300, resetsAt: Math.floor(Date.now() / 1000) + 3600 };
for (const [label, model, quotaId, limit, diagnostic] of [
  ["the Sol family bucket is exhausted", "gpt-6.2-sol", "codex_sol", { limitId: "codex_sol", primary: spentWindow, secondary: null }, /included quota for Sol/i],
  ["a bucket explicitly mapped to Astra is exhausted", "gpt-6.2-astra", "meter_2", {
    limitId: "meter_2", normalModelSlug: "gpt-6.2-astra", primary: spentWindow, secondary: null,
  }, /included quota for Astra/i],
  ["the key and explicit model disagree", "gpt-6.2-sol", "codex_sol", {
    limitId: "codex_sol", normalModelSlug: "gpt-6.2-astra", primary: { ...spentWindow, usedPercent: 0 }, secondary: null,
  }, /included quota for Sol was ambiguous/i],
  ["the map key and the bucket identifier disagree", "gpt-6.2-sol", "codex_sol", {
    limitId: "codex", primary: { ...spentWindow, usedPercent: 0 }, secondary: null,
  }, /included quota for Sol was ambiguous/i],
]) {
  test(`Codex never sends the packet when ${label}`, async (t) => {
    const { run, messages } = await fixture(t, { model, dedicatedLimits: { [quotaId]: limit } });
    await assert.rejects(run(), diagnostic);
    assert.equal(sent(messages).length, 0);
    assert.ok(!JSON.stringify(messages).includes(packet));
  });
}

test("Sol does not use a separate Astra bucket or a substring match as Sol limits", async (t) => {
  const { run, messages } = await fixture(t, { model: "gpt-6.2-sol", dedicatedLimits: {
    codex_astra: { limitId: "codex_astra", primary: spentWindow, secondary: null },
    codex_console: { limitId: "codex_console", primary: spentWindow, secondary: null },
  } });
  assert.equal(await run(), "Final review.");
  assert.equal(sent(messages).length, 1);
});

test("Codex stops when the native thread selected Astra instead of requested Sol", async (t) => {
  const { run, messages } = await fixture(t, { model: "gpt-6.2-sol", thread: { model: "gpt-6.2-astra" } });
  await assert.rejects(run(), /isolated Sol.*route/i);
  assert.equal(sent(messages).length, 0);
});

test("Astra returns the final review from one Standard, medium, isolated ChatGPT turn", async (t) => {
  const { run, messages, spawn, verify, profile, instructions } = await fixture(t);
  assert.equal(await run(), "Final review.");
  assert.equal(spawn.mock.callCount(), 1);
  assert.equal(verify.mock.calls[0].arguments[0], "/usr/bin/codesign");
  const [command, args] = spawn.mock.calls[0].arguments;
  assert.equal(command, "/usr/bin/sandbox-exec");
  assert.match(args[1], /deny file-read\*/);
  assert.equal(args[args.indexOf("--") + 1], "/opt/homebrew/bin/codex");
  assert.ok(args.some((arg) => arg.endsWith("=" + join(profile, "AGENTS.md"))));
  assert.ok(args.some((arg) => arg.endsWith("=" + join(profile, "AGENTS.override.md"))));
  assert.ok(args.some((arg) => arg.endsWith("=" + instructions)));
  assert.equal(spawn.mock.calls[0].arguments[2].env.OPENAI_API_KEY, undefined);
  assert.equal(spawn.mock.calls[0].arguments[2].env.HTTPS_PROXY, undefined);
  const start = messages.find(({ method }) => method === "thread/start").params;
  assert.deepEqual(start.environments, []);
  assert.deepEqual(start.dynamicTools, []);
  assert.equal(start.config.mcp_servers.configured.enabled, false);
  assert.equal(start.approvalPolicy, "never");
  assert.equal(start.ephemeral, true);
  assert.equal(sent(messages).length, 1);
  assert.equal(sent(messages)[0].params.model, "gpt-6.2-astra");
  assert.equal(sent(messages)[0].params.effort, "medium");
  assert.equal(sent(messages)[0].params.serviceTierForTurn, "default");
  assert.deepEqual(sent(messages)[0].params.input, [{ type: "text", text: packet }]);
  assert.equal(messages.at(-2).method, "account/rateLimits/read");
});

for (const [label, responses, diagnostic] of [
  ["missing ChatGPT login", { "account/read": { account: null, requiresOpenaiAuth: true } }, /ChatGPT sign-in/i],
  ["non-ChatGPT login", { "account/read": { account: { type: "apiKey" }, requiresOpenaiAuth: true } }, /ChatGPT sign-in/i],
  ["API endpoint override", { "config/read": { config: { model_provider: "openai", chatgpt_base_url: "https://chatgpt.com/backend-api/", openai_base_url: "https://example.invalid" } } }, /official ChatGPT route/i],
  ["unavailable Astra", { "model/list": { data: [], nextCursor: null } }, /Astra.*medium/i],
  ["management override", { "thread/start": { modelProvider: "gateway" } }, /isolated Astra.*route/i],
  ["unexpected MCP capability", { "mcpServerStatus/list": { data: [{
    name: "configured", tools: {}, resources: [], resourceTemplates: [], serverCapabilities: {},
  }], nextCursor: null } }, /MCP isolation/i],
  ["unexpected MCP server", { "mcpServerStatus/list": { data: [{
    name: "unexpected", tools: {}, resources: [], resourceTemplates: [], serverCapabilities: null,
  }], nextCursor: null } }, /MCP isolation/i],
  ["unavailable quota", { "account/rateLimits/read": undefined }, /usage.*preflight/i],
  ["missing credits", { "account/rateLimits/read": { ordinaryUsageAllowed: true, rateLimits: { limitId: "codex" } } }, /zero.*credits/i],
  ["paid usage", { "account/rateLimits/read": { ordinaryUsageAllowed: true, rateLimits: {
    limitId: "codex", credits: { hasCredits: true, unlimited: false, balance: "999" },
  } } }, /zero.*credits/i],
  ["empty included quota", { "account/rateLimits/read": { ordinaryUsageAllowed: false, rateLimits: {
    limitId: "codex", credits: { hasCredits: false, unlimited: false, balance: "0" },
  } } }, /included.*quota/i],
]) {
  test(`Astra never sends the packet on ${label}`, async (t) => {
    const { run, messages } = await fixture(t, { responses });
    await assert.rejects(run(), (error) => diagnostic.test(error.message) && !/Secret sentinel|999|example\.invalid/.test(error.message));
    assert.equal(sent(messages).length, 0);
    assert.ok(!JSON.stringify(messages).includes(packet));
  });
}

test("Astra discards output on reroute and does not retry the turn", async (t) => {
  const { run, messages } = await fixture(t, { events: [
    { method: "model/rerouted", params: { threadId: "thread-1", turnId: "turn-1", toModel: "gpt-6.2-sol" } },
  ] });
  await assert.rejects(run(), /rerouted/i);
  assert.equal(sent(messages).length, 1);
});

test("Astra refuses to transmit with inherited global instructions", async (t) => {
  const { run, messages } = await fixture(t, { thread: { instructionSources: ["/private/profile/AGENTS.md"] } });
  await assert.rejects(run(), (error) => /inherited instructions/i.test(error.message) && !error.message.includes("AGENTS.md"));
  assert.equal(sent(messages).length, 0);
});

test("Astra returns a sanitized diagnostic when the only turn fails", async (t) => {
  const { run, messages } = await fixture(t, { events: [
    { method: "turn/completed", params: {
      threadId: "thread-1", turn: { id: "turn-1", status: "failed", error: { message: "Secret sentinel" } },
    } },
  ] });
  await assert.rejects(run(), (error) => /no automatic retry/.test(error.message) && !error.message.includes("Secret sentinel"));
  assert.equal(sent(messages).length, 1);
});

test("Astra times out without attempting a second turn", async (t) => {
  const realSetTimeout = globalThis.setTimeout;
  t.mock.method(globalThis, "setTimeout", (fn, delay, ...args) =>
    realSetTimeout(fn, delay === 180_000 ? 50 : delay, ...args));
  const { run, messages } = await fixture(t, { events: [] });
  await assert.rejects(run(), /timed out/i);
  assert.equal(sent(messages).length, 1);
});

test("Astra does not run an unsigned binary on macOS", async (t) => {
  const { run, spawn } = await fixture(t, { signature: 1 });
  await assert.rejects(run(), /verified.*official Codex/i);
  assert.equal(spawn.mock.callCount(), 0);
});
