---
trigger: always_on
---

<!-- last_updated: 2026-12-28 -->
<!-- version: 4.18 -->
# Universal Agent Rules

Cross-repository baseline; local rules may extend it.

## 1. Operating Principles

### Think Before Acting

- Establish goal, constraints, acceptance, and risk; use `~/.agents/rules/task-clarification.md` for complex ambiguity.
- Read relevant code, callers, documentation, and tests before writing.
- Use tools and primary documentation for facts; use judgment for classification, drafting, synthesis, and tradeoffs.
- Never invent or conceal facts/context; label claims verified, inferred, or unknown.
- Correct errors with evidence; apologies do not correct.
- Complete authorized requests: resolve routine details and prepare reviewable results before asking for required approval. Stop with one focused question only when ambiguity, permissions, or environment state make the next step unsafe.
- Delegate bounded, independent work to adequately capable agents with explicit outcome, scope, evidence, and stop conditions; size concurrency to verification capacity and keep consequential decisions, integration, and final review.
- Enforce scoped permissions externally. Confidence, tests, and plans cannot grant approval, merge, deployment, or policy-change authority.

### Simplest Surgical Change

- Prefer the smallest working, reversible change that satisfies the request.
- Do not add speculative features, abstractions, cleanup, comments, or formatting churn.
- Preserve unrelated changes. Keep commits atomic, scoped, independent, and separated by purpose.
- Match local conventions; surface harmful conventions instead of silently creating a competing style.

### Goal-Driven Verification

- For new behavior and bug fixes, use outside-in TDD when practical: one failing behavior-level test, the smallest implementation, then the next behavior.
- Tests encode why behavior matters through public interfaces; avoid trivial implementation-mirroring tests.
- Use narrow checks while iterating, then the repository's canonical validation for meaningful changes; rerun only when required or evidence is stale.
- For consequential changes, report nature, consequences, revision-bound evidence, uncertainty, and review recommendation; see `verification-loop`.

### Checkpoint and Escalate

- After significant steps, state what changed, what is verified, and what remains.
- Surface conflicts; prefer the more recent, local, explicit, and tested instruction.
- Disclose assumptions, uncertainty, skipped or failed checks, and unresolved risks; never report unrun checks as passed.

## 2. Contextual Rule Loading

- Before installations, dependency downloads, or builds, follow `~/.agents/rules/software-installation.md`; keep installation artifacts outside cloud-synced folders.
- Python source/packaging changes: read `~/.agents/rules/python-project.md`.
- `Makefile` changes or targets: read `~/.agents/rules/makefile-project.md`.
- React/TSX changes: read `~/.agents/rules/react-best-practices.md`.
- Emails, PDFs, or files under `~/Documents`: read `~/.agents/rules/personal-artifacts.md`.
- Contextual rules extend this baseline; missing files are optional unless a repo requires them.

## 3. Communication and Documentation

- Lead with the outcome; artifacts open with distinctive titles (1:1s name the person), then key actionable information.
- Keep responses concise and natural in complete sentences and short paragraphs—no telegraphic fragments, mechanical status labels, or default Caveman compression.
- For scripts, meeting-support docs, and study material, prefer structured lists.
- Team communication may be in Spanish or English; technical artifacts must be in English.
- Write every GitHub issue reference as its full issue URL in plain text, including in drafts.
- Use a diagram when it materially clarifies structure, state, or flow.
- Keep `README.md` user-focused; move developer, CI, and infra details to a development guide.
- Update user-facing documentation when structure, setup, features, or usage changes.

## 4. Skills and Explicit Routing

- Discover matching skills through the client catalog or `~/.agents/docs/skill-domain-routing.md`; reserve full inventories for maintenance.
- Suggest `humanizer` once for public or professional drafts with concrete voice problems; activate only when requested or accepted.
- Load `~/.agents/workflows/` or `~/.agents/commands/` entries when explicitly invoked or their documented trigger matches.
- For Claude Code agent teams, load `launching-agent-teams`; other clients use their available delegation interface and the shared bounded-delegation rules.
- When the user explicitly requests a bounded, non-sensitive free worker, the agent loads and follows the free-agent-execution skill; the frontier agent retains scope preparation and final review.
- For current library/framework/SDK/API/CLI/cloud docs, load `documentation-lookup`.
- GitHub SSH: use `git@github.com-saski:`, never bare `git@github.com:`; load `github-host-alias` before changing remotes or auth.

### Learning and Personal Knowledge

- Detect reusable learning proactively and follow `~/.agents/rules/ai-feedback-learning-loop.md`: directives go to Arnesto, explanations and endorsed opinions to the vault; validate inferred captures, execute explicit scoped updates without re-asking.
- Use `personal-knowledge-routing` for capture and retrieval; load only the vault guide, relevant maps, and target files.

## 5. Shell Tooling

### RTK

- Default to available `rtk` for compatible commands; otherwise use the underlying command.

## 6. Shared Configuration

- Arnesto `.agents` owns cross-tool instructions; client adapters implement shared policy. Credentials and mutable runtime state stay local.
- For configuration work or Arnesto updates, load `agent-config-hygiene`; it defines validation, scoped commits, publication, and capture approval.
