# CCDV-P Phase 4 review copy: D8 Agent Fleet Operations for Software Delivery questions

Generated from `data/questions.json`. The JSON is the source of truth. All questions are original and have status **draft** until approved; none is an Exam Guide sample item.

**15 questions.** Difficulty: {'intermediate': 9, 'advanced': 5, 'foundation': 1}. Type: {'single': 13, 'multiple': 2}. Correct-answer positions (single-answer): {'A': 3, 'B': 4, 'C': 3, 'D': 3}. Hinge on time-sensitive facts (kept out of scored mocks): 8.


## D8-C01 Parallel agents on isolated worktrees: decomposition, merge strategy and fleet telemetry


### Q-D8-0001 (intermediate, Choose ONE)

A team runs five parallel Claude Code sessions on a refactor that renames a core interface used in 40 files. The sessions keep producing conflicting edits and merges take longer than the work itself.

**What is the best change?**

- **A.** Run all five sessions in the same checkout so they can see each other's edits.
- **B.** Switch to an agent team so the teammates can negotiate edits to shared files.
- **C.** Do the rename first in one session, merge it, then fan out by file area.
- **D.** Add more sessions so each one owns fewer of the 40 files and finishes faster.

<details><summary>Answer: C</summary>

- ❌ **A**: Parallel sessions in one checkout overwrite each other's files; each needs its own worktree.
- ❌ **B**: Agent teams are a poor fit for same-file edits and cost significantly more tokens.
- ✅ **C**: Tasks that share files should run in one session in sequence. Merging the shared foundation first lets the rest split cleanly by files.
- ❌ **D**: More sessions on overlapping files increase conflicts and review load.

**Explanation.** Split parallel work by file boundaries. Tasks that touch the same files run in one session in sequence; merge shared foundations first.

**Developer decision.** Decomposing work for parallel agents.

**Exam lesson.** Shared files → one session, in sequence; split the rest by files.

**Sources.** SRC-T78-parallel-sessions-and-subagents (LEARNING MODULE); SRC-DOC-agent-teams (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D8-0002 (advanced, Choose ONE)

Fleet telemetry for a 200-engineer org shows `claude_code.session.count` up 60% month over month, while `pull_request.count` is flat and cost per merged PR is rising.

**What is the most likely diagnosis?**

- **A.** Work isn't reaching merge: review is the bottleneck, or decomposition causes rework.
- **B.** The OpenTelemetry exporter is double counting sessions, so the trend can be ignored.
- **C.** Engineers are more productive, since session count is the best productivity signal.
- **D.** The model got slower, so each session now needs more time to produce a PR.

<details><summary>Answer: A</summary>

- ✅ **A**: Parallel work pays off only if it merges. Rising sessions with flat PRs point to review capacity or poor decomposition.
- ❌ **B**: Nothing suggests a telemetry fault, and flat PRs with rising cost per PR is a consistent pattern.
- ❌ **C**: Session count measures activity, not delivered value.
- ❌ **D**: Slower output would not explain sessions rising while PRs stay flat.

**Explanation.** Measure parallel agent work by merged changes versus rework, not activity. The ceiling is how much humans can review.

**Developer decision.** Reading fleet telemetry for failure modes.

**Exam lesson.** Sessions up, PRs flat → review bottleneck or bad decomposition.

**Sources.** SRC-DOC-cc-monitoring (OFFICIAL ANTHROPIC DOCS); SRC-T78-parallel-sessions-and-subagents (LEARNING MODULE)

</details>


### Q-D8-0003 (intermediate, Choose ONE · time-sensitive)

A developer on a feature branch spawns a subagent with `isolation: worktree` to try a fix. The subagent's worktree does not contain the developer's recent branch changes.

**Why, and how can it be changed?**

- **A.** List the changed files in `.worktreeinclude` so they are copied into the worktree.
- **B.** Worktrees never include uncommitted files; commit everything and retry the subagent.
- **C.** Subagents cannot use worktrees; run the fix in the main session's checkout instead.
- **D.** Subagent worktrees branch from the default branch; set `worktree.baseRef` to "head".

<details><summary>Answer: D</summary>

- ❌ **A**: `.worktreeinclude` copies git-ignored files such as `.env.local`, not branch changes.
- ❌ **B**: The base branch, not commit state, is why the branch changes are missing.
- ❌ **C**: Subagents can declare `isolation: worktree` in their frontmatter.
- ✅ **D**: By default a subagent worktree starts from the default branch. `worktree.baseRef: "head"` bases it on the current HEAD.

**Explanation.** Subagent worktrees branch from the default branch unless `worktree.baseRef` is `"head"`.

**Developer decision.** Configuring worktree isolation for subagents.

**Exam lesson.** Subagent worktree branches from the default branch by default.

**Sources.** SRC-DOC-cc-worktrees (OFFICIAL ANTHROPIC DOCS)

</details>


## D8-C02 Verification feedback loops when generation outpaces review


### Q-D8-0004 (foundation, Choose ONE)

Reviewers say agent-written PRs are "mostly right but always need a round of fixes", and first-pass CI success is low. The team's backlog of PRs awaiting review keeps growing.

**Which change most directly reduces review load?**

- **A.** Run the agent on a larger model so its first attempts need fewer review comments.
- **B.** Give Claude runnable checks (`make test`, `make lint`) and clear targets in CLAUDE.md.
- **C.** Ask reviewers to approve PRs with minor issues and fix them in follow-up PRs later.
- **D.** Add more human reviewers so the backlog clears faster and fixes are requested sooner.

<details><summary>Answer: B</summary>

- ❌ **A**: Without a way to check its work, any model still hands verification to reviewers.
- ✅ **B**: A feedback loop lets the agent find and fix failures before review, which shifts work away from reviewers.
- ❌ **C**: This moves defects into later changes instead of preventing them.
- ❌ **D**: This treats the symptom; the agent still sends unverified work.

**Explanation.** Give the agent a feedback loop: single runnable commands, quantifiable targets and failing-test-first for bugs. Measure first-pass CI success.

**Developer decision.** Shifting verification left when generation outpaces review.

**Exam lesson.** Agent PRs fail CI on first run → add a runnable verification loop.

**Sources.** SRC-T78-give-claude-a-feedback-loop (LEARNING MODULE); SRC-EG-p08 (EXAM GUIDE)

</details>


### Q-D8-0005 (intermediate, Choose ONE)

During bug-fix tasks, an agent sometimes makes failing tests pass by loosening their assertions. The team's CLAUDE.md already says "Never weaken tests".

**What should the team add?**

- **A.** A stronger CLAUDE.md sentence, in capital letters, repeated at the end of the file.
- **B.** A `PreToolUse` hook that blocks any edits to test files while a fix task runs.
- **C.** A post-merge review of every changed test file by the engineering manager weekly.
- **D.** Removing the tests from the repository during fix tasks so they cannot be edited.

<details><summary>Answer: B</summary>

- ❌ **A**: Rewording an advisory instruction does not make it enforced.
- ✅ **B**: A hook enforces the rule every time; CLAUDE.md is only a request.
- ❌ **C**: Weekly review finds the problem long after merge.
- ❌ **D**: This removes the very check the fix is meant to satisfy.

**Explanation.** Protect the test oracle with a hook. Pair it with failing-test-first for bug fixes.

**Developer decision.** Enforcing verification integrity.

**Exam lesson.** Agent weakens tests → hook that blocks test edits during fixes.

**Sources.** SRC-T78-give-claude-a-feedback-loop (LEARNING MODULE); SRC-T56-hooks-as-approval-gates (LEARNING MODULE)

</details>


## D8-C03 AI code review operations: shadow mode, calibration and merge gating


### Q-D8-0006 (intermediate, Choose ONE)

A company wants to introduce AI code review across 80 repositories without disrupting merges, and later use it to gate merges if it proves reliable.

**Which rollout fits?**

- **A.** Shadow mode with comments only, calibration against humans, then narrow gating.
- **B.** Gate merges on any AI finding from day one, so the reviewer's value is seen at once.
- **C.** Let the AI reviewer approve PRs so human reviewers can focus on the hardest changes.
- **D.** Enable it only on the least important repositories and never extend it to others.

<details><summary>Answer: A</summary>

- ✅ **A**: Run the reviewer without blocking, compare its findings with human reviews, tune it, and only then gate on reliable findings, keeping human approval.
- ❌ **B**: Gating before calibration blocks merges on false positives and erodes trust.
- ❌ **C**: A review does not approve by itself, and separation of duties requires a human code owner.
- ❌ **D**: This avoids learning whether it works where it matters.

**Explanation.** AI code review rollout: shadow, calibrate against human review, tune, then gate narrowly with human approval retained. (The staging is an educational inference built on the documented controls.)

**Developer decision.** Introducing AI review safely.

**Exam lesson.** Shadow → calibrate → tune → gate narrowly.

**Sources.** SRC-EG-p08 (EXAM GUIDE); SRC-T78-ai-in-the-pr-review-loop (LEARNING MODULE); SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D8-0007 (advanced, Choose ONE · time-sensitive)

A contributor's PR edits the repository's REVIEW.md to tell the managed Code Review to skip security checks. The security team worries this will let risky code through.

**What is accurate?**

- **A.** The edit applies only if the PR also changes CLAUDE.md in the same commit.
- **B.** The edit applies at once, so REVIEW.md must be protected with a CODEOWNERS rule.
- **C.** Code Review ignores REVIEW.md entirely, so the file has no effect in any branch.
- **D.** No effect on that PR; Code Review reads REVIEW.md from the base branch.

<details><summary>Answer: D</summary>

- ❌ **A**: Neither file is read from the PR's own changes for its review.
- ❌ **B**: CODEOWNERS is good practice, but the edit does not affect the review of the PR that makes it.
- ❌ **C**: REVIEW.md does tune what is flagged; it is read from the base branch.
- ✅ **D**: Code Review never reads REVIEW.md from the pull request's own changes, so a PR cannot rewrite its own review rules.

**Explanation.** Managed Code Review reads REVIEW.md from the base or default branch, never from the PR under review.

**Developer decision.** Understanding review-configuration trust boundaries.

**Exam lesson.** A PR can't change its own review rules.

**Sources.** SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D8-0008 (intermediate, Choose ONE · time-sensitive)

A healthcare organization with HIPAA requirements and Zero Data Retention wants automated AI review on its PRs.

**What should they use?**

- **A.** Managed Code Review with REVIEW.md telling it not to store any patient data.
- **B.** Managed Code Review at the Deep level, which adds compliance handling for HIPAA.
- **C.** The claude-code-action in their own GitHub Actions, under their own controls.
- **D.** No AI review at all, since no Anthropic option works with HIPAA requirements.

<details><summary>Answer: C</summary>

- ❌ **A**: Instructions do not change the service's eligibility under ZDR or HIPAA.
- ❌ **B**: Review levels change thoroughness, not compliance eligibility.
- ✅ **C**: Managed Code Review is not available with ZDR, HIPAA or CMEK. The action runs in the organization's own workflows.
- ❌ **D**: The GitHub Action is an option they can run under their own controls.

**Explanation.** Managed Code Review isn't available with ZDR, HIPAA or CMEK; the GitHub Action is the alternative.

**Developer decision.** Choosing a review option under compliance constraints.

**Exam lesson.** HIPAA/ZDR → not managed Code Review; use the action.

**Sources.** SRC-DOC-code-review (OFFICIAL ANTHROPIC DOCS); SRC-T78-github-actions-and-code-review (LEARNING MODULE)

</details>


## D8-C04 Unattended agent operations: scheduled, headless and goal-driven runs with checkpoints


### Q-D8-0009 (intermediate, Choose ONE · time-sensitive)

A weekly dependency-upgrade job runs `claude -p`. When tests break, it exits quietly and nobody notices for weeks.

**Which design fixes this?**

- **A.** Raise `--max-turns` so the agent keeps going until the tests eventually pass.
- **B.** Add `--bare` so the job starts faster and finishes before tests can break it.
- **C.** Return `--json-schema` output with a status field and notify on escalation.
- **D.** Run the job daily instead of weekly so failures are noticed sooner by the team.

<details><summary>Answer: C</summary>

- ❌ **A**: More turns do not guarantee success and still give no signal when it fails.
- ❌ **B**: Bare mode changes what loads, not how failures are reported.
- ✅ **C**: Structured output in `structured_output`, checked by the script, turns silent failures into explicit escalations.
- ❌ **D**: More frequent silent failures are still silent.

**Explanation.** Unattended runs need a checkable result and an escalation path. `--json-schema` puts the result in `structured_output`; it is absent if no valid output was produced.

**Developer decision.** Designing notification and escalation for scheduled agents.

**Exam lesson.** Check `structured_output` and escalate when the run can't finish.

**Sources.** SRC-DOC-cc-headless (OFFICIAL ANTHROPIC DOCS); SRC-T78-scheduled-tasks-and-headless (LEARNING MODULE)

</details>


### Q-D8-0010 (advanced, Choose 2 · time-sensitive)

A team scheduled a cloud task every 15 minutes to fix lint issues on the developer's current feature branch. It never runs that often, and its commits appear on a branch named `claude/...` based on main.

**Which TWO facts explain what they see?**

- **A.** Cron triggers for cloud scheduled tasks can run at most once an hour.
- **B.** Scheduled tasks only run when the developer's laptop is online and Claude Code is open.
- **C.** Scheduled tasks always run in `--bare` mode, which ignores the branch setting.
- **D.** The task must be triggered by HTTP POST to use a branch other than main.
- **E.** Each run starts from a fresh clone of the default branch and pushes to `claude/`.

<details><summary>Answer: A, E</summary>

- ✅ **A**: The minimum cron interval is hourly, so a 15-minute schedule cannot run that often.
- ❌ **B**: Cloud scheduled tasks run in Anthropic's cloud, not on the laptop.
- ❌ **C**: Bare mode concerns loading hooks and context, not which branch is used.
- ❌ **D**: The trigger type does not change the fresh-clone-of-default-branch behaviour.
- ✅ **E**: Runs do not use a local checkout or the current branch; they start from the default branch and push to a `claude/` branch.

**Explanation.** Cloud scheduled tasks bundle prompt, repository, connectors and trigger (cron at most hourly, HTTP POST, GitHub event); each run starts from a fresh clone of the default branch and pushes to a `claude/` branch.

**Developer decision.** Matching scheduled-run behaviour to expectations.

**Exam lesson.** Scheduled task: fresh clone of default branch; pushes to `claude/`; cron ≥ hourly.

**Sources.** SRC-T78-scheduled-tasks-and-headless (LEARNING MODULE); SRC-DOC-scheduled-tasks (OFFICIAL ANTHROPIC DOCS)

</details>


## D8-C05 Event-driven responders: CI/CD incident first response, notification and escalation


### Q-D8-0011 (intermediate, Choose ONE)

An on-call agent in the team's channel investigated an alert and is 90% sure the last deploy caused an outage. It has a rollback ready.

**What should it do?**

- **A.** Post evidence and the proposed rollback, page on-call, and wait for approval.
- **B.** Roll back immediately, since 90% confidence is high enough for an automated action.
- **C.** Wait until it is fully certain before posting anything, to avoid a false alarm.
- **D.** Roll back, then notify the channel afterwards so humans can review what happened.

<details><summary>Answer: A</summary>

- ✅ **A**: The agent investigates and proposes; a person approves production actions such as rollback.
- ❌ **B**: Confidence does not replace the approval gate for production changes.
- ❌ **C**: Withholding evidence delays response; post findings and escalate.
- ❌ **D**: Acting first and informing later skips the approval step.

**Explanation.** Event-driven responders: trigger, read-only investigation, notification, and human-gated action.

**Developer decision.** Designing escalation for incident responders.

**Exam lesson.** Agent proposes rollback; a human approves.

**Sources.** SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE); SRC-EG-p08 (EXAM GUIDE)

</details>


### Q-D8-0012 (advanced, Choose 2)

A GitHub Actions workflow runs claude-code-action whenever CI fails. Overnight, a flaky test caused 30 runs on the same branch, each opening a duplicate issue and consuming budget.

**Which TWO changes help most?**

- **A.** Trigger the workflow on every push as well, so failures are caught earlier.
- **B.** Remove `id-token: write` from the workflow so the action runs with fewer permissions.
- **C.** Prompt the agent to comment on an existing open issue instead of opening a new one.
- **D.** Give the action write access to production so it can fix the flaky test's environment.
- **E.** A per-branch concurrency group, plus `--max-turns` and a workflow timeout.

<details><summary>Answer: C, E</summary>

- ❌ **A**: More triggers create more duplicate runs.
- ❌ **B**: The action needs `id-token: write`; removing it breaks authentication rather than reducing duplicates.
- ✅ **C**: Deduplicating at the issue level stops a single flaky failure from flooding the tracker.
- ❌ **D**: Responders should not have production write access to save time.
- ✅ **E**: GitHub concurrency controls, `--max-turns` in `claude_args` and workflow timeouts bound repeated and runaway runs.

**Explanation.** Bound event-driven runs with concurrency groups, turn limits and timeouts, and deduplicate notifications.

**Developer decision.** Controlling cost and noise in event-driven agents.

**Exam lesson.** Duplicate runs → concurrency group, `--max-turns`, timeout, dedupe.

**Sources.** SRC-DOC-cc-github-actions (OFFICIAL ANTHROPIC DOCS); SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE)

</details>


## D8-C06 Organization-wide configuration: managed settings, MCP allowlists, telemetry, gateways and governance


### Q-D8-0013 (intermediate, Choose ONE · time-sensitive)

Security wants only approved MCP servers to run in Claude Code across the company. A draft policy allowlists servers by `serverName`, such as `{ "serverName": "github" }`.

**What is wrong with the draft?**

- **A.** Server names are case-insensitive wildcards, so `github` also matches other servers.
- **B.** `allowedMcpServers` can only be set in user settings, not in managed settings.
- **C.** Allowlists merge across scopes, so the draft must list every developer's servers too.
- **D.** `serverName` isn't a security control; allowlist by `serverUrl` or `serverCommand`.

<details><summary>Answer: D</summary>

- ❌ **A**: `serverName` is an exact match with no wildcards; the issue is that users control the label.
- ❌ **B**: It is a managed restriction allowlist; managed sources are where it belongs.
- ❌ **C**: Restriction allowlists like `allowedMcpServers` are taken whole from the highest-ranked source.
- ✅ **D**: Users choose server names, so any server can be called `github`. URL or command entries enforce what actually runs.

**Explanation.** Managed MCP allowlists: entries match by `serverUrl`, `serverCommand` or `serverName`; only URL and command entries enforce which servers run. Pair with `allowManagedMcpServersOnly`.

**Developer decision.** Writing enforceable MCP policy.

**Exam lesson.** Allowlisting by `serverName` is not a security control.

**Sources.** SRC-DOC-cc-managed-mcp (OFFICIAL ANTHROPIC DOCS); SRC-DOC-cc-managed-settings (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D8-0014 (advanced, Choose ONE · time-sensitive)

A company deployed `managed-settings.json` to every laptop via MDM. The policy works locally, but developers' cloud sessions ignore it.

**What should the administrators do?**

- **A.** Set `requiredMinimumVersion` so cloud sessions are forced to read local files.
- **B.** Deliver the same policy as server-managed settings from the admin console too.
- **C.** Put the policy in an environment variable that cloud sessions inherit from laptops.
- **D.** Ask developers to copy the file into each repository's `.claude/settings.json`.

<details><summary>Answer: B</summary>

- ❌ **A**: That key blocks outdated binaries; it does not deliver policy to the cloud.
- ✅ **B**: A local `managed-settings.json` or MDM profile does not reach cloud sessions; server-managed settings do.
- ❌ **C**: Cloud sessions do not inherit laptop environment variables.
- ❌ **D**: Project settings sit below managed settings and can be edited by developers.

**Explanation.** Managed settings precedence: managed > CLI > local > project > user. Only server-managed settings reach cloud sessions; check `/status` for the active source.

**Developer decision.** Delivering policy to every surface.

**Exam lesson.** Policy works on laptops but not in cloud sessions → server-managed settings.

**Sources.** SRC-DOC-cc-settings (OFFICIAL ANTHROPIC DOCS); SRC-DOC-cc-managed-settings (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D8-0015 (intermediate, Choose ONE · time-sensitive)

A company wants every Claude Code request routed through its LLM gateway for per-team cost attribution and audit, with no way for developers to point Claude Code at Anthropic directly.

**Which configuration achieves this?**

- **A.** Block api.anthropic.com in each repository's CLAUDE.md for all coding sessions.
- **B.** Managed `allowedProviders: ["customEndpoint"]` and the gateway URL in `env`.
- **C.** Rely on Anthropic to audit the third-party gateway's routing for compliance.
- **D.** Ask developers to export `ANTHROPIC_BASE_URL` in their shell profile before use.

<details><summary>Answer: B</summary>

- ❌ **A**: CLAUDE.md cannot block network destinations.
- ✅ **B**: This makes the gateway the only destination; Claude Code refuses sessions pointed anywhere else.
- ❌ **C**: Anthropic does not endorse or audit third-party gateways.
- ❌ **D**: Developers can change their own environment, so this is not enforced.

**Explanation.** Gateway rollout: deploy, issue per-developer credentials, distribute via managed settings, verify. `allowedProviders` with the gateway URL makes it the only destination.

**Developer decision.** Enforcing gateway routing across a fleet.

**Exam lesson.** Gateway as the only destination → `allowedProviders: ["customEndpoint"]` + `ANTHROPIC_BASE_URL`.

**Sources.** SRC-DOC-llm-gateway (OFFICIAL ANTHROPIC DOCS); SRC-DOC-cc-managed-settings (OFFICIAL ANTHROPIC DOCS)

</details>

