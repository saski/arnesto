# Frontier engineering: operating guidance review

Date: 2026-12-01. Baseline: `24bbd4a42429049d9ab85c4dc58a702c9e507080`.
Scope: shared operating rules, planning, knowledge routing, verification, and
delegation entry points. This is a targeted instruction audit, not a review of
every skill or an acceptance test of installed clients.

## Decision

Keep engineering rigor while moving routine execution inside explicit,
verifiable boundaries. Optimize accepted outcomes and human attention rather
than generated code, agent count, or time spent running agents. The engineer
owns direction, acceptance contracts, integration, and the system that performs
the work. Implementation remains replaceable only when behavior, data,
operational constraints, and recovery are preserved.

[Kiro's frontier engineering guide](https://kiro.dev/topics/frontier-engineering/)
is practitioner guidance, not a formal hiring standard. Its
[continuous-tuning principle](https://kiro.dev/topics/frontier-engineering/tune-your-setup/)
explicitly calls for reconsidering workarounds after model improvements. These
sources motivate the review; the decisions below are local adaptations, not
claims that Amazon prescribes these exact rules or that newer models make
existing controls unnecessary.

## Findings and changes

Line references below identify the baseline, before this change. Paths beginning
with `rules/`, `skills/`, or `commands/` are relative to `.agents/`.

| Disposition | Observed baseline | Change or retained rationale |
|---|---|---|
| Revise | `rules/base.md:51` loads `codex-astra.md` only for one model; its lines 7–12 contain generic completion and verification guidance | Move portable behavior into the base; retain the old file as a compatibility reference. Model defaults stay unchanged. |
| Revise | `rules/base.md:21` prefers a “less-capable subagent” for bounded work | Select an adequately capable route and bound concurrency by dependencies, budget, verification and integration capacity. Add explicit scope, evidence and stop conditions. |
| Revise | `rules/ai-feedback-learning-loop.md:29` applies the proposal cycle “whether or not the user requested persistence”; line 64 demands specific approval | Distinguish explicit scoped requests from unsolicited inferred learning. Keep validation for the latter and for material scope expansion. Align knowledge routing and user-facing documentation. |
| Retire | `skills/planning-with-files/SKILL.md:3,22,47–50` uses more than five calls, mandatory three files, and every-two-actions saves | Trigger durable state by recovery, handoff and coordination needs. Reuse an existing plan and record decision-relevant evidence. Remove an unsupported causal acquisition claim. |
| Revise | `commands/fic-implement-plan.md:33,77` stops on any mismatch and trusts completed checkboxes | Adapt routine details within the contract; stop at material requirements, permission or risk changes. Reconcile checkpoints with the current revision and evidence. |
| Revise | `.agents/workflows/tdd-cycle.md:8,27` mandates test-first for every functional change | Align with the base's practical behavior-first approach. Keep repository gates and acceptance integrity; avoid artificial tests for documentation or mechanical work. |
| Retire | `skills/verification-loop/SKILL.md:63` reruns checks every 15 minutes or after each function | Trigger checks by changed behavior, dependencies, integration or stale evidence. Preserve completion gates, separate target acceptance, and challenge shared implementation/test assumptions. |
| Revise | `skills/launching-agent-teams/SKILL.md:3,62,96` has a general trigger, fixed staffing counts, and approval before every spawn | Scope Claude Code runtime details explicitly. Size teams by useful independent deliverables. Reuse existing bounded authorization while retaining unresolved spending, data and consequential-action boundaries. |
| Revise | `skills/personal-knowledge-routing/SKILL.md:80` asserts a scheduled vault workflow runs | Require inspection of current CI; a disabled reference workflow is not evidence of execution. |
| Extend | `skills/agent-config-hygiene/SKILL.md:19–35` already classifies instructions and prefers deletion or narrower triggers | Add version-sensitive workaround review, representative comparisons, rollback and observation of boundaries, abstractions and coupling. |
| Keep | Truthfulness, scoped publication, independent acceptance, repository checks, privacy, reversible changes and separation of permissions | Greater model capability does not remove these controls. Self-reported confidence cannot authorize approval, merge, deployment or policy changes. |
| Experiment | Model routing uses dated cost assumptions; some other skills retain human-sized increments or client-specific ceilings | Do not declare them obsolete from age alone. Compare accepted results, correction time and total cost before changing defaults, budgets or those workflows. |

The always-loaded base was 900 words and the repository extension 109; the
conditional Astra addition was 185. The learning capture rule was 1,687 words
when routed. These are source-word counts, not measured client token loads.
The final base remains at its enforced 900-word limit; the repository extension
remains 109. The 67-word Astra compatibility reference is no longer loaded by
the base. The routed learning rule is now 1,753 words.
No installed runtime loading trace was inspected. Further shortening of the
learning rule and unrelated preferences is deferred to avoid mixing scope.

## Evidence and limits

Six static scenario checks cover explicit save/update authorization, an
unendorsed article, a six-call typo fix, stale plan checkboxes, non-Claude
delegation, and correlated authorization tests. An independent agent read the
changed instructions and returned consistent decisions in all six cases.
This checks interpretability only; it is not a runtime benchmark or proof of
cross-client compliance.

Validation on the edited working tree:

- `make ci-check`: passed, including 21 shell contract scripts, four Node tests,
  shell/JavaScript syntax checks, and Cursor skill validation.
- `make check`: all 23 shell contract scripts and four Node tests passed;
  syntax, shared/ Cursor skill validation, and all three OpenSpec items passed.
  The command then failed at machine-specific symlink validation with 34 absent
  client/runtime setup items. A clean worktree at the baseline commit produced
  the same 34 failures. Neither the managed environment nor user client settings
  were modified to manufacture a pass. Full `make check` is therefore not green.
- OpenSpec 2.2.0 reported the same two baseline warnings: an overlong requirement
  and a placeholder Purpose section. No changed specification failed.
- The five edited skill entry points passed the skill creator's frontmatter
  validator. The existing ECC `origin` field was moved under `metadata`,
  preserving attribution while satisfying that schema.
- Changed JSON/YAML parsed; recorded package/file hashes matched; the adapted
  team package is marked for preservation during upstream sync.
- `git diff --check` and `make check-tracked-ignored`: passed.

Ruby 3.3.14 and OpenSpec were supplied from an isolated temporary dependency
prefix; the external skill repositories were checked out at their recorded
commits. This validates repository content, not installation in a user's
working environment or behavior against live models.

No agent runtime, global model setting, credential, tool permission, production
system, or external worker policy is changed. Imported entry-point adaptations
are recorded in their existing provenance records; upstream revisions are not
silently advanced. Existing private knowledge remains outside this public repo.

## Next evidence and rollback

At the next relevant model or tool upgrade, compare a small set of representative
tasks with unchanged acceptance criteria and record actual model/tool versions.
Measure accepted outcomes, total cost, human verification and correction time,
rework, duplicated effort, and verification backlog. Examine consequences of
changed boundaries and abstractions. More autonomous time alone is insufficient.

Retain an earlier workaround if removing it regresses acceptance, increases
human recovery cost, or weakens a boundary. Revert the affected instruction and
its catalog/provenance changes together through a normal reviewed commit; do
not restore stale personal data, broaden permissions, or rewrite Git history.
