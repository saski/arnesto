---
name: planning-with-files
description: Maintain durable task state for work that needs context recovery, a handoff, or coordination across dependent steps. Use when asked for file-backed planning or when losing decisions and evidence would impede continuation. Reuse an existing plan; tool-call count alone is not a trigger.
license: MIT
---

# Planning with Files

Work like Manus: Use persistent markdown files as your "working memory on disk."

## Core Principle

```
Context Window = RAM (volatile, limited)
Filesystem = Disk (persistent, unlimited)

→ Anything important gets written to disk.
```

## Quick Start

Reuse the repository's existing plan or handoff. Create the smallest durable
record that supports continuation; split into these files only when each has
a distinct purpose:

1. **task_plan.md** — Track phases and progress
2. **findings.md** — Store research and discoveries
3. **progress.md** — Session log and test results

See references/ for starting templates.

To resume an existing task after a reset, read its planning files first.
Reconcile the current phase with the latest progress entry, then take the next
action recorded in `task_plan.md`. If the plan has no next action yet, use the
next unchecked item in the active phase and record it. Continue from the
existing files.

## File Purposes

| File | Purpose | When to Update |
|------|---------|----------------|
| `task_plan.md` | Phases, progress, decisions | After each phase |
| `findings.md` | Research, discoveries | After decision-relevant findings |
| `progress.md` | Evidence, blockers, next action | At meaningful checkpoints |

## Critical Rules

### 1. Preserve the Contract
Record the goal, constraints, acceptance checks, important decisions, and next
action when they need to survive a handoff or context loss. Do not duplicate
an existing OpenSpec, FIC plan, or task record merely to match these filenames.

### 2. Checkpoint Valuable Evidence
Save hard-to-recover observations and source references before they can be lost,
and checkpoint at phase boundaries, handoffs, or significant decisions. Avoid
fixed tool-count rituals that produce more record-keeping than useful evidence.

### 3. Read Before Decide
Before major decisions, read the plan file. This keeps goals in your attention window.

### 4. Update After Act
After completing any phase:
- Record the next action in `task_plan.md`
- Mark phase status: `in_progress` → `complete`
- Log any errors encountered
- Note files created/modified

### 5. Record Useful Failures
Record failures that change the next action, explain a blocker, or would be
costly to rediscover. Omit repetitive transient noise and sensitive values.

### 6. Never Repeat Failures
```
if action_failed:
    next_action != same_action
```
Track what you tried. Mutate the approach.

## The 3-Strike Error Protocol

```
ATTEMPT 1: Diagnose & Fix
  → Read error carefully
  → Identify root cause
  → Apply targeted fix

ATTEMPT 2: Alternative Approach
  → Same error? Try different method
  → Different tool? Different library?
  → NEVER repeat exact same failing action

ATTEMPT 3: Broader Rethink
  → Question assumptions
  → Search for solutions
  → Consider updating the plan

WHEN BLOCKED OR THE AGREED RETRY BUDGET IS EXHAUSTED: Escalate
  → Explain what you tried
  → Share the specific error
  → Ask for guidance
```

## When to Use This Pattern

**Use for:**
- Work requiring recovery across sessions or contexts
- Research with evidence that is expensive to reconstruct
- Coordination with dependencies, owners, or acceptance gates

**Skip for:**
- Simple questions
- Single-file edits
- Quick lookups

## Templates

- references/task_plan.md — Phase tracking template
- references/findings.md — Research storage template
- references/progress.md — Session logging template

## Advanced Topics

- **Manus Principles:** See [references/references.md](references/references.md) for complete context engineering patterns
- **Real Examples:** See [references/examples.md](references/examples.md) for practical implementations

## Anti-Patterns

| Don't | Do Instead |
|-------|------------|
| State goals once and forget | Re-read plan before decisions |
| Hide errors and retry silently | Log errors to plan file |
| Stuff everything in context | Store large content in files |
| Lose the task contract | Reuse a durable plan when recovery requires it |
| Repeat failed actions | Track attempts, mutate approach |

---

Reference templates are examples, not mandatory ceremony. Measure recovery
quality and human reading cost before adding more records.
