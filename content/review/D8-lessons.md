# CCDV-P Phase 3 review copy: D8 Agent Fleet Operations for Software Delivery (10%)

Generated from `data/lessons/D8.json` on 2026-12-08. The JSON is the source of truth; this file is for reading and review. All chapters have status **draft** until approved.

## D8-C01 · Parallel agents on isolated worktrees: decomposition, merge strategy and fleet telemetry

### What you need to know

Exam Guide skill area **Parallel Agent Orchestration for Engineering Work**: running parallel agents on **isolated worktrees**, **task decomposition**, **merge and conflict strategy**, and **diagnosing fleet-level failure modes from fleet telemetry**. [EXAM GUIDE]

The core pattern: one git worktree per session, so each Claude has its own checkout and branch, and work is split along **file boundaries** so parallel branches rarely touch the same files. [LEARNING MODULE]

*Sources: SRC-EG-p08 (EXAM GUIDE), SRC-T78-parallel-sessions-and-subagents (LEARNING MODULE)*

### Why it matters

Parallel sessions multiply output, but the tutorial is blunt about the real ceiling: **how much one person can review**, not how many sessions a machine can run. Start with **2 to 3** sessions and add more only when review keeps up. [LEARNING MODULE] Badly split work turns parallelism into merge conflicts and rework, which wipes out the gain. [EDUCATIONAL INFERENCE]

*Sources: SRC-T78-parallel-sessions-and-subagents (LEARNING MODULE)*

### Developer concepts

- **Worktree session:** `claude --worktree <name>` (or `-w`) creates a separate working directory on its own branch. `.worktreeinclude` lists git-ignored files (for example `.env.local`) to copy into new worktrees. Worktrees with no changes are removed automatically when the session ends. [OFFICIAL ANTHROPIC DOCS]
- **Subagent isolation:** a subagent can declare `isolation: worktree` in its frontmatter. Subagent worktrees branch from the default branch unless `worktree.baseRef` is set to `"head"`; one that made changes is kept until a periodic sweep. `-p` runs don't clean up their worktrees. [OFFICIAL ANTHROPIC DOCS]
- **Decomposition rule:** split by files. Tasks that touch the same files run **in one session, in sequence**. [LEARNING MODULE]
- **Subagents vs parallel sessions:** subagents (`.claude/agents/*.md` with `name`, `description`, `tools`) are focused workers that report back into one session, for example a read-only verifier with `tools: Bash, Read`. [LEARNING MODULE]
- **Agent teams (experimental, off by default):** a lead plus teammates sharing a task list and messaging each other. They cost significantly more tokens and are a poor fit for sequential tasks or same-file edits; `-p` and Agent SDK runs don't spawn teammates. [OFFICIAL ANTHROPIC DOCS]
- **Fleet telemetry:** Claude Code's OpenTelemetry metrics include `claude_code.session.count`, `commit.count`, `pull_request.count`, `lines_of_code.count`, `cost.usage`, `token.usage`, `active_time.total` and `code_edit_tool.decision`. [OFFICIAL ANTHROPIC DOCS] The tutorial's measures are concurrent sessions per engineer and **merged changes versus rework rate**. [LEARNING MODULE]

*Sources: SRC-DOC-cc-worktrees (OFFICIAL ANTHROPIC DOCS), SRC-T78-parallel-sessions-and-subagents (LEARNING MODULE), SRC-DOC-sub-agents (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-teams (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cc-monitoring (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-claude-code (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

1. **Decompose** the goal into tasks with disjoint file sets; give each a clear done-condition and a verification command. [LEARNING MODULE]
2. **Launch** one worktree session per task (2 to 3 to start). [LEARNING MODULE]
3. **Verify inside each branch** before review: tests, lint, a verifier subagent. [LEARNING MODULE]
4. **Merge strategy** [EDUCATIONAL INFERENCE]: merge the branch that touches shared foundations (schemas, interfaces) first; rebase the others onto it; resolve conflicts in a fresh session that is given both diffs and the tests; never auto-resolve by keeping one side wholesale.
5. **Watch the fleet** [EDUCATIONAL INFERENCE] using the documented metrics: rising sessions with flat PRs/commits, rising cost per merged PR, or rising rework all point to a decomposition or review bottleneck rather than a model problem.

*Sources: SRC-T78-parallel-sessions-and-subagents (LEARNING MODULE), SRC-DOC-cc-monitoring (OFFICIAL ANTHROPIC DOCS)*

### Practical example

Three parallel tasks split by file boundary, plus a read-only verifier subagent:

```shell
# Each task gets its own checkout and branch
claude --worktree billing-api      # owns src/billing/**
claude --worktree billing-ui       # owns web/billing/**
claude --worktree billing-docs     # owns docs/billing/**

# .claude/agents/verifier.md  (frontmatter + prompt)
# ---
# name: verifier
# description: Runs the test suite and reports failures. Never edits files.
# tools: Bash, Read
# ---
# Run `make test`. Report failing tests with file and line. Do not fix anything.
```

The API contract change is merged first; the UI branch is then rebased on it before review.

*Sources: SRC-DOC-cc-worktrees (OFFICIAL ANTHROPIC DOCS), SRC-T78-parallel-sessions-and-subagents (LEARNING MODULE), SRC-DOC-sub-agents (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

| Situation | Choose |
|---|---|
| Independent tasks, disjoint files | Parallel worktree sessions |
| Tasks share files or depend on each other | One session, in sequence |
| Side task whose result feeds the main task (search, verify) | Subagent |
| Workers must debate or share findings as they go, and token cost is acceptable | Agent team (experimental) |
| Reviews are already backing up | Fewer sessions, not more |

[LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T78-parallel-sessions-and-subagents (LEARNING MODULE), SRC-DOC-agent-teams (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **More sessions** raise throughput but also review load, token spend and conflict risk. [LEARNING MODULE]
- **Agent teams** coordinate richer work but cost more and are experimental. [OFFICIAL ANTHROPIC DOCS]
- **Fine-grained tasks** reduce conflicts but add coordination and merge steps. [EDUCATIONAL INFERENCE]

*Sources: SRC-T78-parallel-sessions-and-subagents (LEARNING MODULE), SRC-DOC-agent-teams (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Two agents keep producing conflicting edits to the same module" → re-split by file boundary or run those tasks in sequence.
- "Engineers run 8 sessions but PR review time doubled" → review is the bottleneck; reduce concurrency.
- "Which metric shows parallel work is paying off?" → merged changes versus rework, not session count.

[EDUCATIONAL INFERENCE] built on [LEARNING MODULE]

*Sources: SRC-T78-parallel-sessions-and-subagents (LEARNING MODULE)*

### Common traps

- Treating session count or lines of code as productivity. [EDUCATIONAL INFERENCE]
- Running parallel sessions in one checkout (they overwrite each other's files). [OFFICIAL ANTHROPIC DOCS]
- Assuming a subagent worktree starts from your current branch: by default it branches from the default branch. [OFFICIAL ANTHROPIC DOCS]
- Choosing agent teams for same-file or sequential work. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-cc-monitoring (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cc-worktrees (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-teams (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- One worktree per parallel session; split by files; shared files → one session, sequential. [LEARNING MODULE]
- Start with 2 to 3 sessions; the limit is review capacity. [LEARNING MODULE]
- Measure merged changes versus rework, not activity. [LEARNING MODULE]

*Sources: SRC-T78-parallel-sessions-and-subagents (LEARNING MODULE)*

### Quick recall

1. What sets the ceiling on parallel sessions? *Human review capacity.*
2. Where does a subagent worktree branch from by default? *The default branch (`worktree.baseRef: "head"` changes it).*
3. Do `-p` runs spawn agent teams? *No.*

*Sources: SRC-T78-parallel-sessions-and-subagents (LEARNING MODULE), SRC-DOC-cc-worktrees (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-teams (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A team runs five parallel sessions on a refactor that renames a core interface used in 40 files. Conflicts are constant. What do you change?
*Answer:* Do the interface rename first in one session and merge it, then fan out the dependent work by file area on worktrees rebased on that change.

**Check 2.** Fleet telemetry shows sessions up 60% month over month, PRs flat and cost per merged PR up. What is the most likely diagnosis?
*Answer:* Work is not reaching merge (review bottleneck, poor decomposition or rework), so add review capacity or reduce concurrency before adding sessions.

*Sources: SRC-T78-parallel-sessions-and-subagents (LEARNING MODULE), SRC-DOC-cc-monitoring (OFFICIAL ANTHROPIC DOCS)*

## D8-C02 · Verification feedback loops when generation outpaces review

### What you need to know

Exam Guide skill area **Verification and AI Code Review Operations** starts from a fleet problem: **generation can outpace review**. [EXAM GUIDE] The first answer is to make each agent verify its own work before a human looks: give Claude a **feedback loop** it can run itself. [LEARNING MODULE]

*Sources: SRC-EG-p08 (EXAM GUIDE), SRC-T78-give-claude-a-feedback-loop (LEARNING MODULE)*

### Why it matters

An agent that cannot check its work hands the checking to a reviewer, which is exactly the scarce resource. A loop that runs tests and fixes failures before the PR opens shifts defects left. [LEARNING MODULE]

*Sources: SRC-T78-give-claude-a-feedback-loop (LEARNING MODULE)*

### Developer concepts

- **Single verification commands:** one command per check (`make test`, `make lint`) that Claude can run and read. [LEARNING MODULE]
- **"Verifying your work" block in CLAUDE.md:** tells Claude which commands to run and when. [LEARNING MODULE]
- **Quantifiable targets:** "all tests pass, coverage does not drop, p95 under 200 ms" instead of "make it good". [LEARNING MODULE]
- **Failing test first** for bug fixes: reproduce, then fix. **Visual checks** (screenshots) for UI work. [LEARNING MODULE]
- **Guard the oracle:** a hook that blocks edits to test files during a fix task, so Claude cannot "pass" by weakening tests. [LEARNING MODULE]
- **Measures:** first-pass CI success rate, review time per PR, change failure rate. [LEARNING MODULE]
- **Continuous evals in CI** apply the same idea to prompts and agents (D5). [LEARNING MODULE]

*Sources: SRC-T78-give-claude-a-feedback-loop (LEARNING MODULE), SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### How it works

1. Put the commands and targets in CLAUDE.md. [LEARNING MODULE]
2. For a bug: Claude writes a failing test, confirms it fails, fixes, confirms it passes. [LEARNING MODULE]
3. A `PreToolUse` hook denies `Edit`/`Write` on `tests/**` while the task is a fix. [LEARNING MODULE]
4. Only after the loop is green does the branch go to review. [LEARNING MODULE]
5. Track first-pass CI success; if it falls, tighten the loop rather than adding reviewers. [EDUCATIONAL INFERENCE]

*Sources: SRC-T78-give-claude-a-feedback-loop (LEARNING MODULE)*

### Practical example

A hook script that blocks test-file edits during fix tasks (registered as a `PreToolUse` hook on `Edit|Write`):

```python
#!/usr/bin/env python3
import json, os, sys
evt = json.load(sys.stdin)
path = evt.get("tool_input", {}).get("file_path", "")
if os.environ.get("TASK_KIND") == "fix" and "/tests/" in path:
    print("Fix tasks may not edit tests. Make the code pass the existing test.", file=sys.stderr)
    sys.exit(2)   # exit 2 blocks the call; stderr goes back to Claude
sys.exit(0)
```

`TASK_KIND` is an illustrative variable set by the team's launcher. [EDUCATIONAL INFERENCE]

*Sources: SRC-T78-give-claude-a-feedback-loop (LEARNING MODULE), SRC-T56-hooks-as-approval-gates (LEARNING MODULE)*

### Decision framework

- Can Claude run the check itself? Then it belongs in the loop, not in review. [LEARNING MODULE]
- Must it hold every time? Then enforce it with a hook, not a CLAUDE.md sentence (D7-C02). [LEARNING MODULE]
- Is it judgment (design, readability)? Leave it to human or AI review (C03). [EDUCATIONAL INFERENCE]

*Sources: SRC-T78-give-claude-a-feedback-loop (LEARNING MODULE), SRC-T56-hooks-as-approval-gates (LEARNING MODULE)*

### Alternatives and trade-offs

- Longer loops cost tokens and wall time per task, but save reviewer time and failed CI runs. [EDUCATIONAL INFERENCE]
- Blocking test edits prevents gaming but also blocks legitimate test fixes; scope the hook to fix tasks. [EDUCATIONAL INFERENCE]

*Sources: SRC-T78-give-claude-a-feedback-loop (LEARNING MODULE)*

### Exam decision signals

- "Agent-written PRs often fail CI on first run" → add a runnable verification loop and measure first-pass CI success.
- "The agent made tests pass by changing the assertions" → hook that blocks test edits during fixes; failing test first.

[EDUCATIONAL INFERENCE] built on [LEARNING MODULE]

*Sources: SRC-T78-give-claude-a-feedback-loop (LEARNING MODULE)*

### Common traps

- Answering a review backlog by adding reviewers instead of verification. [EDUCATIONAL INFERENCE]
- Vague targets ("improve performance") that Claude cannot check. [LEARNING MODULE]

*Sources: SRC-T78-give-claude-a-feedback-loop (LEARNING MODULE)*

### Must-remember facts

- Feedback loop = runnable commands + quantifiable targets + failing-test-first. [LEARNING MODULE]
- Protect the test oracle with a hook during fixes. [LEARNING MODULE]
- Measures: first-pass CI success, review time per PR, change failure rate. [LEARNING MODULE]

*Sources: SRC-T78-give-claude-a-feedback-loop (LEARNING MODULE)*

### Quick recall

1. What does a bug-fix loop start with? *A failing test that reproduces the bug.*
2. Which metric shows the loop works? *First-pass CI success.*

*Sources: SRC-T78-give-claude-a-feedback-loop (LEARNING MODULE)*

### Knowledge checks

**Check 1.** Reviewers say agent PRs are "mostly right but always need a round of fixes". Which change reduces review load most directly?
*Answer:* Give Claude runnable verification commands and targets in CLAUDE.md so it fixes failures before opening the PR.

**Check 2.** Why use a hook rather than a CLAUDE.md rule to stop test edits?
*Answer:* CLAUDE.md is a request; a hook is enforced every time.

*Sources: SRC-T78-give-claude-a-feedback-loop (LEARNING MODULE), SRC-T56-hooks-as-approval-gates (LEARNING MODULE)*

## D8-C03 · AI code review operations: shadow mode, calibration and merge gating

### What you need to know

The Exam Guide asks how to introduce **AI code review in shadow mode**, **calibrate it against human review before using it to gate merges**, and design **human oversight**. [EXAM GUIDE]

Two documented options: **managed Code Review** (Team/Enterprise, enabled by an Owner, runs on Anthropic infrastructure) and the open-source **claude-code-action** in your own GitHub Actions. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p08 (EXAM GUIDE), SRC-T78-github-actions-and-code-review (LEARNING MODULE), SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

An AI reviewer that blocks merges before it is trusted either annoys engineers with false positives or creates false confidence. The docs warn that **a review with no findings doesn't mean your code is error-free**. [OFFICIAL ANTHROPIC DOCS] Calibration first, gating second. [EXAM GUIDE]

*Sources: SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS), SRC-EG-p08 (EXAM GUIDE)*

### Developer concepts

- **Managed Code Review pipeline:** Find (parallel agents) → Verify (filter false positives) → Rank (dedupe, severity) → Post (inline comments, summary, a check run). Read-only: it doesn't push, build or run code. Review levels **Quick / Standard (default) / Deep**, set by an Owner, overridable per repository. Not available with ZDR, HIPAA or CMEK. [OFFICIAL ANTHROPIC DOCS]
- **By itself a review doesn't approve or block** a PR. [OFFICIAL ANTHROPIC DOCS] Severity counts in the check run can be used to gate merges through your own branch protection. [LEARNING MODULE]
- **REVIEW.md** tunes what is flagged and is read from the base or default branch, **never from the PR's own changes**, so a PR can't rewrite its own review rules. [OFFICIAL ANTHROPIC DOCS] The tutorial's pattern: passes for Bugs, Security, and Compliance against `spec.md`/`plan.md`; "Important" versus Nit; at most 5 nits. [LEARNING MODULE]
- **claude-code-action:** `@claude` in a comment can push a fix; managed Code Review doesn't push fixes (use `/code-review --fix` locally). [LEARNING MODULE]
- **Separation of duties:** the agent that wrote the code can't approve it; branch protection still requires a code owner. [LEARNING MODULE]
- **Learning loop:** repeated mistakes go into CLAUDE.md; findings are rated monthly. Measures: time to first review; defects caught before merge versus escaped. [LEARNING MODULE]

*Sources: SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS), SRC-T78-ai-in-the-pr-review-loop (LEARNING MODULE), SRC-T78-github-actions-and-code-review (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### How it works

A staged rollout [EDUCATIONAL INFERENCE] using the documented controls:
1. **Shadow:** enable review on a set of repositories; findings are comments only; no branch-protection rule uses the check.
2. **Calibrate:** for each finding, record whether the human reviewer agreed (useful, nit, wrong). Track precision of "Important" findings and how many escaped defects the AI flagged but humans missed (and the reverse). The tutorial's monthly rating of findings is this step. [LEARNING MODULE]
3. **Tune:** adjust REVIEW.md and the review level; add repeat mistakes to CLAUDE.md. [OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]
4. **Gate narrowly:** once "Important" findings are reliably right, require zero unresolved Important findings via branch protection, while keeping a required human code-owner approval. [LEARNING MODULE]
5. **Keep watching:** if precision drops after a model or level change, return to shadow for that repository.

*Sources: SRC-T78-ai-in-the-pr-review-loop (LEARNING MODULE), SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS)*

### Practical example

A REVIEW.md in the default branch (the tutorial's structure):

```yaml
# REVIEW.md (shown as YAML-style outline for brevity)
passes:
  - Bugs: logic errors, null handling, off-by-one, concurrency
  - Security: injection, authz checks, secrets in code
  - Compliance: does the change match spec.md and plan.md?
severity:
  Important: must fix before merge
  Nit: style or naming; report at most 5
never_flag:
  - generated files under gen/
```

The real file is Markdown prose; the structure above mirrors the tutorial. [LEARNING MODULE]

*Sources: SRC-T78-ai-in-the-pr-review-loop (LEARNING MODULE), SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

| Need | Choose |
|---|---|
| Org-wide review with no CI maintenance, Team/Enterprise, no ZDR/HIPAA/CMEK requirement | Managed Code Review |
| Custom prompts, your own runners or cloud provider, `@claude` fixes | claude-code-action |
| ZDR or HIPAA environment | Not managed Code Review; use the action under your own controls |

[OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS), SRC-T78-github-actions-and-code-review (LEARNING MODULE)*

### Alternatives and trade-offs

- **Deep** reviews find more but cost and take more; use per-repository levels by criticality. [OFFICIAL ANTHROPIC DOCS]
- **Gating early** speeds the payoff but risks blocking on false positives and teaching engineers to ignore findings. [EDUCATIONAL INFERENCE]
- **Running on every push** gives fast feedback at higher cost than running on PR open or on request. [LEARNING MODULE]

*Sources: SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS), SRC-T78-github-actions-and-code-review (LEARNING MODULE)*

### Exam decision signals

- "Roll out AI review without disrupting merges" → shadow mode, then calibrate against human reviewers.
- "Can the AI reviewer approve the PR the agent wrote?" → no; separation of duties and a required code owner.
- "A PR edits REVIEW.md to skip security checks" → no effect; REVIEW.md is read from the base branch.

[EDUCATIONAL INFERENCE] built on [LEARNING MODULE] and [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T78-ai-in-the-pr-review-loop (LEARNING MODULE), SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Treating "no findings" as proof of correctness. [OFFICIAL ANTHROPIC DOCS]
- Expecting managed Code Review to push fixes or run tests. [OFFICIAL ANTHROPIC DOCS]
- Gating on all findings including nits. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Shadow → calibrate → tune → gate narrowly, with human code-owner approval kept. [EXAM GUIDE] [LEARNING MODULE]
- Code Review is read-only, doesn't approve or block by itself, and isn't available with ZDR/HIPAA/CMEK. [OFFICIAL ANTHROPIC DOCS]
- REVIEW.md comes from the base branch. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p08 (EXAM GUIDE), SRC-T78-ai-in-the-pr-review-loop (LEARNING MODULE), SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. Name the four Code Review stages. *Find, Verify, Rank, Post.*
2. Which metric tells you the AI reviewer adds value? *Defects caught before merge versus escaped.*

*Sources: SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS), SRC-T78-ai-in-the-pr-review-loop (LEARNING MODULE)*

### Knowledge checks

**Check 1.** After two weeks in shadow mode, 70% of "Important" findings were confirmed by humans but nits were mostly ignored. What next?
*Answer:* Tune REVIEW.md to cap or drop nits, keep calibrating Important findings, and gate only on unresolved Important findings once precision is stable, with human approval still required.

**Check 2.** A healthcare team with HIPAA requirements wants managed Code Review. What do you tell them?
*Answer:* It isn't available under HIPAA (or ZDR/CMEK); use claude-code-action under their own controls.

*Sources: SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS), SRC-T78-ai-in-the-pr-review-loop (LEARNING MODULE), SRC-T78-github-actions-and-code-review (LEARNING MODULE)*

## D8-C04 · Unattended agent operations: scheduled, headless and goal-driven runs with checkpoints

### What you need to know

The Exam Guide's **Unattended and Event-Driven Agent Operations** covers **goal-driven, schedule-driven and event-driven** agents, with **checkpointing, notification and escalation** design. [EXAM GUIDE] This chapter covers goal- and schedule-driven runs and headless execution; C05 covers event-driven responders.

*Sources: SRC-EG-p08 (EXAM GUIDE)*

### Why it matters

Recurring work (dependency bumps, nightly triage, report generation) is where unattended agents pay off, but nobody is watching: the run must be bounded, resumable and able to stop and ask. [LEARNING MODULE]

*Sources: SRC-T78-scheduled-tasks-and-headless (LEARNING MODULE), SRC-T78-put-recurring-work-on-a-schedule (LEARNING MODULE)*

### Developer concepts

- **Cloud scheduled tasks** (formerly "routines", research preview) bundle **prompt + repository + connectors + trigger**. Triggers: **cron (at most hourly)**, **HTTP POST**, or a **GitHub event**. Each run starts from a **fresh clone of the default branch** and pushes to a `claude/` branch. Create them at claude.ai/code/routines or with `/schedule`. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]
- **Headless `claude -p`:** loads the normal context (CLAUDE.md, hooks, MCP) unless you add **`--bare`**, which skips them and is recommended for scripted calls. `--output-format json` returns `total_cost_usd`; add `--json-schema` and the result lands in **`structured_output`** (absent if the run ended without valid output, so check it). `--resume <session_id>` continues a run. [OFFICIAL ANTHROPIC DOCS]
- **Agent SDK** `query()` with allowed tools, system prompt and permission mode for programmatic agents. [LEARNING MODULE]
- **Goal-driven:** `/goal <condition>` keeps working until an evaluator, which reads only the transcript, judges the condition met; `/goal clear` cancels. `/loop` runs fixed or self-paced; a fixed loop stops after 7 days. [LEARNING MODULE]
- **Checkpointing:** Claude Code checkpoints let you rewind code and/or conversation (double-Esc). For unattended work, the durable checkpoints are git commits on the run's branch plus the session ID for `--resume`. [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]
- **Non-interactive permission:** nobody can answer an `ask`, so it is denied; pre-approve only what the run needs. [LEARNING MODULE]

*Sources: SRC-T78-scheduled-tasks-and-headless (LEARNING MODULE), SRC-DOC-scheduled-tasks (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cc-headless (OFFICIAL ANTHROPIC DOCS), SRC-T78-steering-long-sessions (LEARNING MODULE), SRC-DOC-checkpointing (OFFICIAL ANTHROPIC DOCS), SRC-T56-hooks-as-approval-gates (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### How it works

Design for an unattended run [EDUCATIONAL INFERENCE] using documented features:
1. **Bound it:** allowed tools only, `--max-turns`, a workflow timeout, a cost check on `total_cost_usd`.
2. **Define done** as a checkable condition (`/goal`, or a JSON schema result).
3. **Checkpoint** progress as commits to a `claude/` branch; record the session ID.
4. **Notify** with a structured summary (what changed, what failed, cost) to the channel or issue.
5. **Escalate** when it hits a gate (permission denied, failing test it may not edit, ambiguity): stop, write what it needs, and leave the branch for a human. Never widen its own permissions.

*Sources: SRC-DOC-cc-headless (OFFICIAL ANTHROPIC DOCS), SRC-T78-scheduled-tasks-and-headless (LEARNING MODULE), SRC-DOC-cc-github-actions (OFFICIAL ANTHROPIC DOCS)*

### Practical example

A nightly headless run with a structured, checkable result:

```shell
claude --bare -p "Upgrade patch-level dependencies, run make test, commit to a claude/ branch. \
If tests fail after one fix attempt, stop and explain." \
  --allowedTools "Read,Edit,Bash(make test),Bash(git commit:*)" \
  --output-format json \
  --json-schema '{"type":"object","properties":{"status":{"enum":["done","escalate"]},"summary":{"type":"string"}},"required":["status","summary"]}' \
  > result.json

jq -e '.structured_output' result.json >/dev/null || echo "No structured output: escalate"
jq '.total_cost_usd' result.json
```

*Sources: SRC-DOC-cc-headless (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

| Need | Choose |
|---|---|
| Recurring repo work in Anthropic's cloud, no CI setup | Cloud scheduled task |
| Runs inside your CI with your runners and secrets | GitHub Actions with a `prompt` (cron supported) |
| Script or service calling Claude Code | `claude -p --bare` or the Agent SDK |
| Keep going until a condition holds, interactively | `/goal` |
| Repeat a check on an interval in a session | `/loop` |

[LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T78-scheduled-tasks-and-headless (LEARNING MODULE), SRC-DOC-cc-github-actions (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cc-headless (OFFICIAL ANTHROPIC DOCS), SRC-T78-steering-long-sessions (LEARNING MODULE)*

### Alternatives and trade-offs

- **`--bare`** is faster and more predictable but drops hooks and CLAUDE.md, so put any required policy in flags or settings. [OFFICIAL ANTHROPIC DOCS]
- **Higher frequency** catches issues sooner but costs more; cloud schedules are at most hourly. [LEARNING MODULE]
- **Self-paced loops** adapt but are less predictable in cost than fixed ones. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-cc-headless (OFFICIAL ANTHROPIC DOCS), SRC-T78-scheduled-tasks-and-headless (LEARNING MODULE)*

### Exam decision signals

- "Nightly job sometimes produces nothing parseable" → `--json-schema` and check `structured_output` exists.
- "Scheduled run needs a decision nobody is there to make" → escalate by notification and stop; `ask` is denied.
- "Run must not load untrusted repo hooks" → `--bare`.

[EDUCATIONAL INFERENCE] built on [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-cc-headless (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Assuming a cloud scheduled task runs on your local checkout or current branch (fresh clone of the default branch). [LEARNING MODULE]
- Assuming `-p` without `--bare` ignores the repo's hooks and MCP servers (it loads them, even in an untrusted folder). [OFFICIAL ANTHROPIC DOCS]
- Scheduling a cloud task every 15 minutes (cron minimum is hourly). [LEARNING MODULE]

*Sources: SRC-T78-scheduled-tasks-and-headless (LEARNING MODULE), SRC-DOC-cc-headless (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Scheduled task = prompt + repo + connectors + trigger; fresh clone; pushes to `claude/`. [LEARNING MODULE]
- `--json-schema` → `structured_output`; `--bare` skips local context; `--resume` continues. [OFFICIAL ANTHROPIC DOCS]
- Bound, checkpoint, notify, escalate. [EDUCATIONAL INFERENCE]

*Sources: SRC-T78-scheduled-tasks-and-headless (LEARNING MODULE), SRC-DOC-cc-headless (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. Three scheduled-task triggers? *Cron, HTTP POST, GitHub event.*
2. What does the `/goal` evaluator read? *Only the transcript.*

*Sources: SRC-T78-scheduled-tasks-and-headless (LEARNING MODULE), SRC-T78-steering-long-sessions (LEARNING MODULE)*

### Knowledge checks

**Check 1.** A weekly dependency-upgrade agent fails silently when tests break. Which design fixes it?
*Answer:* Structured output with a status field, a check on `structured_output`, and a notification that escalates with the branch and failure when status is `escalate`.

**Check 2.** Why might a `-p` script behave differently in two repositories with the same prompt?
*Answer:* Without `--bare`, it loads each repository's CLAUDE.md, hooks and MCP servers.

*Sources: SRC-DOC-cc-headless (OFFICIAL ANTHROPIC DOCS)*

## D8-C05 · Event-driven responders: CI/CD incident first response, notification and escalation

### What you need to know

**Event-driven** agents react to something happening: a failed CI run, an alert, a PR comment. The Exam Guide names **CI/CD incident first response** with notification and escalation. [EXAM GUIDE]

*Sources: SRC-EG-p08 (EXAM GUIDE)*

### Why it matters

First response is where minutes matter and humans are slowest (paging, context gathering). An agent can gather evidence and propose a fix, but production-changing actions such as rollback wait for human approval. [LEARNING MODULE]

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE)*

### Developer concepts

- **Triggers:** GitHub events and HTTP POST for scheduled tasks; GitHub workflow events for claude-code-action; a `prompt` input runs the action in automation mode on any GitHub event. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]
- **Claude Tag on-call:** Claude investigates the alert in the channel, posts findings, and **waits for human approval before rollback**. [LEARNING MODULE]
- **Routines in Claude Tag:** set one up in a single message, shape it by replying to its first post; anyone in the channel can list, change or stop it; it survives its creator leaving. [LEARNING MODULE]
- **Approval gates:** hooks or permission rules make destructive steps (deploy, rollback, migration) deterministic stops (D7-C02). [LEARNING MODULE]
- **Action controls:** `--max-turns` in `claude_args`, workflow timeouts and GitHub concurrency controls bound cost and runaway runs. The workflow needs `id-token: write`. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T78-scheduled-tasks-and-headless (LEARNING MODULE), SRC-DOC-cc-github-actions (OFFICIAL ANTHROPIC DOCS), SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-T56-claude-tag-admin-guide (LEARNING MODULE), SRC-T56-hooks-as-approval-gates (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### How it works

A first-response flow [EDUCATIONAL INFERENCE] built from [LEARNING MODULE] steps:
1. CI fails or an alert fires → event triggers the agent with the run ID or alert payload.
2. Agent reads logs, recent commits and dashboards (read-only tools).
3. Posts a triage note: likely cause, blast radius, evidence, proposed action.
4. **Escalation rules:** page a human if severity is high, confidence is low, or the proposed action is destructive; otherwise open a fix PR on a `claude/` branch.
5. Rollback or deploy happens only after a named human approves.
6. Afterwards, feed the incident into the postmortem and learning loop (D4).

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-T12-ci-cd-integration-and-deployment (LEARNING MODULE)*

### Practical example

A GitHub Actions job that triages a failed CI workflow and comments, with cost bounds:

```yaml
on:
  workflow_run:
    workflows: ["CI"]
    types: [completed]
permissions:
  contents: read
  issues: write
  actions: read
  id-token: write
concurrency: { group: ci-triage-${{ github.event.workflow_run.head_branch }}, cancel-in-progress: true }
jobs:
  triage:
    if: ${{ github.event.workflow_run.conclusion == 'failure' }}
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: |
            CI run ${{ github.event.workflow_run.id }} failed. Read its logs, find the likely cause,
            and open an issue with evidence and a proposed fix. Do not push or re-run deploys.
          claude_args: "--max-turns 8"
```

Tool permissions (via `--allowedTools` in `claude_args`) must be granted for any API access the prompt needs. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-cc-github-actions (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Decision framework

- **Read-only investigation:** let the agent act alone. [LEARNING MODULE]
- **Reversible, low-risk change (fix PR):** agent acts; humans review the PR. [LEARNING MODULE]
- **Production-changing (rollback, deploy, data):** human approval gate. [LEARNING MODULE]
- **Low confidence or high severity:** escalate to on-call with evidence. [EDUCATIONAL INFERENCE]

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-T56-hooks-as-approval-gates (LEARNING MODULE)*

### Alternatives and trade-offs

- Auto-remediation shortens recovery but risks compounding an incident; approval adds minutes but keeps a human accountable. [EDUCATIONAL INFERENCE]
- Triggering on every failure can flood channels; dedupe by branch with concurrency groups. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-cc-github-actions (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Agent should roll back production on alert" → it proposes; a human approves.
- "Triage bot runs many times for the same failing branch" → concurrency group with cancel-in-progress.

[EDUCATIONAL INFERENCE] built on [LEARNING MODULE]

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-DOC-cc-github-actions (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Giving the responder write access to production "to save time". [LEARNING MODULE]
- Forgetting `id-token: write` in the workflow permissions. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-DOC-cc-github-actions (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Event-driven = trigger + read-only investigation + notification + human-gated action. [LEARNING MODULE]
- Bound runs with `--max-turns`, timeouts and concurrency. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-DOC-cc-github-actions (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. Who approves a rollback proposed by the on-call agent? *A human.*
2. Who can stop a routine in a Claude Tag channel? *Anyone in the channel.*

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-T56-claude-tag-admin-guide (LEARNING MODULE)*

### Knowledge checks

**Check 1.** A CI responder opened 30 duplicate issues for one flaky test overnight. Which two changes help?
*Answer:* A concurrency group per branch with cancel-in-progress, and dedupe logic that comments on an existing open issue instead of opening a new one.

**Check 2.** The on-call agent is 90% sure a deploy caused an outage. What should it do?
*Answer:* Post evidence and a proposed rollback, page the on-call human, and wait for approval.

*Sources: SRC-DOC-cc-github-actions (OFFICIAL ANTHROPIC DOCS), SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE)*

## D8-C06 · Organization-wide configuration: managed settings, MCP allowlists, telemetry, gateways and governance

### What you need to know

**Organization-Wide Coding Agent Configuration**: **managed settings and policies**, **MCP allowlists**, **telemetry**, **gateway routing**, and **governance** with a quality and safety bar for sharing prompts, Skills and MCP servers. [EXAM GUIDE]

*Sources: SRC-EG-p08 (EXAM GUIDE)*

### Why it matters

At fleet scale, per-developer configuration drifts. Managed settings give one enforced policy; nothing in a developer's own files or `--settings` overrides a managed key. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-cc-settings (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Precedence, highest first:** managed → command line → local project → shared project → user. A few security keys keep their stricter value from a lower level. [OFFICIAL ANTHROPIC DOCS]
- **Delivery:** `managed-settings.json` in the system directory (`/Library/Application Support/ClaudeCode/`, `/etc/claude-code/`, `C:\Program Files\ClaudeCode\`), MDM/OS policy, or **server-managed settings** from the claude.ai admin console. Only server-managed settings reach cloud sessions. Check with `/status` (Setting sources). [OFFICIAL ANTHROPIC DOCS]
- **Locks:** `allowManagedPermissionRulesOnly` (ignore user/project allow rules and `--allowedTools`), `allowManagedHooksOnly`, `permissions.disableBypassPermissionsMode`. Developers can add list entries unless the matching `allowManaged*Only` lock is set. [OFFICIAL ANTHROPIC DOCS]
- **MCP allowlists:** `allowedMcpServers` (restriction allowlist), `deniedMcpServers` (entries from any admin source apply), `allowManagedMcpServersOnly` lock; managed servers via `managed-mcp.json` or `managedMcpServers`. Entries match by `serverUrl` (wildcards allowed), `serverCommand` or `serverName`; **a `serverName` entry is not a security control** because users choose the label, so enforce with URL or command entries. Unset = nothing blocked; `[]` = nothing allowed. An invalid `allowedMcpServers` value is enforced as an empty allowlist until fixed. [OFFICIAL ANTHROPIC DOCS]
- **Telemetry:** OpenTelemetry metrics and events; tool, skill and MCP names are redacted unless `OTEL_LOG_TOOL_DETAILS=1`. [OFFICIAL ANTHROPIC DOCS]
- **Gateway routing:** an LLM gateway centralizes credentials, usage attribution, cost controls, audit logging and provider switching. Rollout: deploy → per-developer credentials → distribute via managed settings → verify. `allowedProviders: ["customEndpoint"]` with `ANTHROPIC_BASE_URL` makes the gateway the only destination. Anthropic doesn't endorse or audit third-party gateways, and an out-of-date gateway can break features. [OFFICIAL ANTHROPIC DOCS]
- **Governance of customizations:** four distribution controls (Owner provisioning, skill sharing, share with groups, Publishing: Off / Requires review / Open) and three postures: **open build with reviewed spread, centralized, fully open**. Loosening later is easy; tightening is the move to make deliberately. [LEARNING MODULE]

*Sources: SRC-DOC-cc-settings (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cc-managed-settings (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cc-managed-mcp (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cc-monitoring (OFFICIAL ANTHROPIC DOCS), SRC-DOC-llm-gateway (OFFICIAL ANTHROPIC DOCS), SRC-T78-governing-customizations (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### How it works

1. **Decide what to enforce** (deny rules, bypass off, hook and MCP locks, model list). [OFFICIAL ANTHROPIC DOCS]
2. **Deliver** via server-managed settings (reaches cloud sessions) and/or MDM/file. [OFFICIAL ANTHROPIC DOCS]
3. **Route** traffic through the gateway with per-developer credentials. [OFFICIAL ANTHROPIC DOCS]
4. **Export telemetry** to your backend and verify `claude_code.session.count` arrives. [OFFICIAL ANTHROPIC DOCS]
5. **Govern sharing:** pick a posture; require review before Skills, plugins or MCP servers are published org-wide. [LEARNING MODULE]
6. **Quality and safety bar for shared assets** [EDUCATIONAL INFERENCE]: an owner, a clear description, least-privilege tools, evals or example runs, a security review for anything with network or write access, and a version history.

*Sources: SRC-DOC-cc-managed-settings (OFFICIAL ANTHROPIC DOCS), SRC-DOC-llm-gateway (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cc-monitoring (OFFICIAL ANTHROPIC DOCS), SRC-T78-governing-customizations (LEARNING MODULE), SRC-T12-sharing-skills (LEARNING MODULE)*

### Practical example

A managed policy that locks permissions and MCP servers and routes through a gateway (values illustrative):

```json
{
  "permissions": {
    "deny": ["Read(./.env)", "Read(./secrets/**)"],
    "disableBypassPermissionsMode": "disable"
  },
  "allowManagedPermissionRulesOnly": true,
  "allowManagedHooksOnly": true,
  "allowManagedMcpServersOnly": true,
  "allowedMcpServers": [
    { "serverUrl": "https://mcp.github.example.com/*" },
    { "serverCommand": ["npx", "-y", "@acme/jira-mcp"] }
  ],
  "allowedProviders": ["customEndpoint"],
  "env": {
    "ANTHROPIC_BASE_URL": "https://llm-gateway.internal.example.com",
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1"
  }
}
```

Check exact key shapes against the settings reference before deploying. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-cc-managed-settings (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cc-managed-mcp (OFFICIAL ANTHROPIC DOCS), SRC-DOC-llm-gateway (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cc-monitoring (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Decision framework

| Goal | Control |
|---|---|
| Rule must hold on every machine | Managed settings (not CLAUDE.md or project settings) |
| Policy must reach cloud sessions | Server-managed settings |
| Only approved MCP servers | `allowedMcpServers` (URL or command entries) + `allowManagedMcpServersOnly` |
| Central keys, attribution, budgets, provider choice | LLM gateway + `allowedProviders` |
| Fast spread of useful Skills with a safety check | "Open build with reviewed spread" posture |

[OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-cc-managed-settings (OFFICIAL ANTHROPIC DOCS), SRC-DOC-llm-gateway (OFFICIAL ANTHROPIC DOCS), SRC-T78-governing-customizations (LEARNING MODULE)*

### Alternatives and trade-offs

- **Strict locks** stop drift but also block legitimate local needs; host-supplied allow rules are dropped under `allowManagedPermissionRulesOnly`. [OFFICIAL ANTHROPIC DOCS]
- **Gateways** add control and a dependency you must keep updated. [OFFICIAL ANTHROPIC DOCS]
- **Centralized publishing** is safe but slow; fully open is fast but unreviewed. [LEARNING MODULE]

*Sources: SRC-DOC-cc-managed-settings (OFFICIAL ANTHROPIC DOCS), SRC-DOC-llm-gateway (OFFICIAL ANTHROPIC DOCS), SRC-T78-governing-customizations (LEARNING MODULE)*

### Exam decision signals

- "Developers keep adding an unapproved MCP server" → managed `allowedMcpServers` plus the `allowManagedMcpServersOnly` lock.
- "Policy works on laptops but not in cloud sessions" → it was delivered by file/MDM; use server-managed settings.
- "Need per-team cost attribution across providers" → gateway with per-developer credentials, plus telemetry.

[EDUCATIONAL INFERENCE] built on [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-cc-managed-settings (OFFICIAL ANTHROPIC DOCS), SRC-DOC-llm-gateway (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Believing a project `.claude/settings.json` can override managed policy. [OFFICIAL ANTHROPIC DOCS]
- Assuming a local `managed-settings.json` reaches cloud sessions. [OFFICIAL ANTHROPIC DOCS]
- Assuming Anthropic certifies third-party gateways. [OFFICIAL ANTHROPIC DOCS]
- Allowlisting MCP servers by `serverName`: any server can be labelled `github`. [OFFICIAL ANTHROPIC DOCS]
- Opening publishing fully on day one; tightening later is the hard direction. [LEARNING MODULE]

*Sources: SRC-DOC-cc-settings (OFFICIAL ANTHROPIC DOCS), SRC-DOC-llm-gateway (OFFICIAL ANTHROPIC DOCS), SRC-T78-governing-customizations (LEARNING MODULE), SRC-DOC-cc-managed-mcp (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Managed > CLI > local > project > user. [OFFICIAL ANTHROPIC DOCS]
- Lists merge unless the `allowManaged*Only` lock is on. [OFFICIAL ANTHROPIC DOCS]
- Gateway rollout: deploy, credentials, distribute via managed settings, verify. [OFFICIAL ANTHROPIC DOCS]
- Three governance postures; loosen freely, tighten deliberately. [LEARNING MODULE]

*Sources: SRC-DOC-cc-settings (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cc-managed-settings (OFFICIAL ANTHROPIC DOCS), SRC-DOC-llm-gateway (OFFICIAL ANTHROPIC DOCS), SRC-T78-governing-customizations (LEARNING MODULE)*

### Quick recall

1. Which delivery reaches cloud sessions? *Server-managed settings.*
2. What happens if `allowedMcpServers` is invalid? *Treated as an empty allowlist until fixed.*

*Sources: SRC-DOC-cc-managed-settings (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** Security wants no engineer to run Claude Code in bypass mode or add their own hooks. Which keys?
*Answer:* Managed `permissions.disableBypassPermissionsMode` and `allowManagedHooksOnly`.

**Check 2.** The platform team wants Skills to spread quickly but with a review step before they go org-wide. Which posture?
*Answer:* Open build with reviewed spread (Publishing: Requires review).

*Sources: SRC-DOC-cc-managed-settings (OFFICIAL ANTHROPIC DOCS), SRC-T78-governing-customizations (LEARNING MODULE)*

