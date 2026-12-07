---
name: cross-review
description: Get one independent second opinion on an existing conclusion when the user asks for Astra, Sol, Gemini Neon, Claude Sonnet, or Claude Opus to review another model's work. Use only a signed-in official client and included quota. Not for ordinary code review, generating both answers, or automated debate.
metadata:
  category: verification-testing
  pattern: reviewer
  owner: engineering
  status: draft
  review_cycle_days: 60
  benchmark_after_model_update: true
---

# Cross-review

Choose two different models: **author → reviewer**. The first is attribution
for an existing conclusion; only the second runs. Either Codex or Antigravity
can start it. The reviewer's identity determines where the packet is sent:

| Reviewer aliases | Official client and quota |
| --- | --- |
| `astra`, `sol` | Codex, signed in with ChatGPT; medium effort, Standard speed |
| `neon` | Antigravity (`agy`), personal Google plan; Gemini quota |
| `sonnet`, `opus` | Antigravity with the same Google sign-in; the separate Claude/partner quota. No Anthropic key or Claude Code login |

Run `node <skill-dir>/scripts/cross-review.mjs --list` for the pinned model IDs.
This list is offline, not proof of account access. For Google reviewers the
runner checks the live catalog and both quota windows with credit overages
disabled. It never uses leftover Gemini quota as evidence of Claude capacity.
If the user says only “Claude”, ask **Sonnet or Opus?** Do not silently choose.

## Run a review

1. Identify the existing conclusion, author, reviewer, and **the exact evidence
   the user authorizes for that reviewer**. If an excerpt or destination is
   ambiguous, show the proposed packet and ask. Do not send secrets, personal
   data, private source, session logs, or the rest of the conversation. Do not
   attribute a conclusion to a model if its origin is unknown.
2. Resolve `scripts/cross-review.mjs` relative to this skill. Send one UTF-8
   JSON object through stdin: `conclusion` is a nonempty string, `evidence` an
   array of strings, 16 KiB total. An empty array means no evidence was supplied.
   Never interpolate user input into shell syntax or pass it as a CLI argument.
   `--dry-run` validates the packet and previews the reviewer without sign-in,
   an external request, or model usage. It does not echo the evidence. When
   asking for approval, show the same JSON object you will pass on stdin.
3. Use a fresh call from this Mac; do not resume a thread. For a Codex reviewer,
   add `--confirm-no-openai-overage` **only** after the account holder has
   verified that pay-as-you-go and automatic credit reload are off. ChatGPT
   sign-in alone is insufficient. The runner independently requires zero
   available extra credits and usable included quota; it stops on unknowns.
4. Report the reviewer, what the evidence supports, specific objections, and
   what would settle them. Say when a result was unavailable. The review is
   advice, not a vote, an edit, or authorization to implement changes.

From a checkout, with a **synthetic** input:

```sh
printf '%s\n' '{"conclusion":"Both parcels arrived.","evidence":["A was delivered.","B is in transit."]}' |
  node .agents/skills/cross-review/scripts/cross-review.mjs --from sol --to sonnet --dry-run
```

Remove `--dry-run` for one authorized Google review. For the reverse direction
use `--from sonnet --to sol` and the billing check above. The original
`astra-to-neon` and `neon-to-astra` commands still work. From either app:
“Use cross-review: have Opus check Sol's conclusion against only these two
observations.” There is no second author run or automatic rebuttal.

## If a guard stops the run

No automatic retry, fallback model, API key, proxy, OmniRoute, credential
copy, or billing change. Use the official client's normal sign-in yourself
if needed. If included quota is exhausted, wait for the reset. If a client
update changes model, isolation, or quota metadata, report the failed guard
and revalidate it; do not bypass it. A failure after submission may still consume
included quota. First-party clients may retain their own ordinary service records.
For local contract tests (no external calls), run `make test-cross-review`.
