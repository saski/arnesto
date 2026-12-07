---
name: cross-review
description: Get one independent second opinion on an existing conclusion when the user explicitly asks for Gemini 4 Neon to review Astra or GPT-6.2 Astra to review Neon. Use the signed-in official client and included quota only. Do not activate for ordinary code review, authoring, two blind audits, automated debate, or a request for Claude.
metadata:
  category: verification-testing
  pattern: reviewer
  owner: engineering
  status: draft
  review_cycle_days: 60
  benchmark_after_model_update: true
---

# Cross-review

The arrow is **author → reviewer**. Run only the reviewer, from either host.
There is no second author run, forwarding of the chat, or automatic rebuttal.

| Direction | Client that receives the packet | Model and billing |
| --- | --- | --- |
| `astra-to-neon` | Official Antigravity CLI (`agy`), personal Google sign-in | `gemini-4-neon-medium`, included quota, AI credit overages disabled for the run |
| `neon-to-astra` | Official Codex CLI, ChatGPT sign-in | `gpt-6.2-astra`, medium, Standard; included quota and billing guard required |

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
   an external request, or model usage. It is not a review.
3. Use a fresh call from this Mac; do not resume a thread. For the Astra route,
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
  node .agents/skills/cross-review/scripts/cross-review.mjs astra-to-neon --dry-run
```

Remove `--dry-run` for one authorized Google review. From either app you can
also ask: “Use cross-review: have Neon check Astra's conclusion against only
these two observations.” The feature is on demand, not a global router.

## If a guard stops the run

No automatic retry, fallback model, API key, proxy, OmniRoute, credential
copy, or billing change. Use the official client's normal sign-in yourself
if needed. If included quota is exhausted, wait for the reset. If a client
update changes model, isolation, or quota metadata, report the failed guard
and revalidate it; do not bypass it. A failure after submission may still consume
included quota. First-party clients may retain their own ordinary service records.
For local contract tests (no external calls), run `make test-cross-review`.
