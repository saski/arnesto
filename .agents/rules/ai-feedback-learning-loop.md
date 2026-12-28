---
description: How the AI detects reusable learning, proposes captures, and applies them with the right authorization.
---

# AI Feedback and Learning Capture

## Detect and route

The AI currently assisting the user owns detection. When how-to guidance, a directive for doing or solving something, an explanation, or an opinion the user identifies with appears, prepare a capture proposal without waiting for a "save" or "remember" request.

- Route how-to guidance and directives to the smallest fitting Arnesto rule, skill, workflow, command, or policy, preserving their original scope.
- Route explanations and user-endorsed opinions to the personal knowledge vault. Preserve attribution and distinguish source claims, verified facts, opinions, and inference; do not infer endorsement from sharing material or silence.
- Use `personal-knowledge-routing` to select the destination and `agent-config-hygiene` for Arnesto changes. Prefer updating an existing artifact over creating a new one; split mixed procedural and explanatory content when needed.

## Authorization

- An unsolicited, inferred capture needs user validation of its exact content and destination before persistence and publication. Detection alone is not approval, and standing publication authorization does not approve newly inferred learning. Keep unapproved drafts outside active rules and canonical vault content.
- An explicit request to save, incorporate, or update scoped material authorizes the necessary edits, validation, and publication under the owning repository's rules. Do not ask again for routine wording or implementation choices. Ask only if the destination, endorsement, expanded scope, or a consequential action remains unresolved.
- A request to review authorizes findings, not policy changes. Material expansion beyond an authorized scope needs fresh validation.

## Proposal content

For an inferred capture, show:

- The target repository, path, and the exact lines affected.
- The exact proposed change, as a diff when that aids review.
- The feedback that prompted it and how it should improve future behavior.
- For foundational rules such as `base.md`, any obvious ripple effects on related rules or `README.md`.
- That the capture awaits validation.

## Apply

- Apply exactly what was approved or explicitly requested, without unrelated rule changes, and update `last_updated`/`version` metadata where the target has it.
- Publish through the owning repository: `agent-config-hygiene` for Arnesto, `personal-knowledge-routing` and the vault's rules for the vault. Approval includes commit and push unless the user asks for local-only persistence. Handle each repository separately.
- Update `PROJECT_STATUS.md` when the change affects feature inventory, the skills catalog, or completion status.
- Report the saved artifacts, checks, commit, remote verification, and available CI status. If blocked, distinguish the local result from what reached the remote.
