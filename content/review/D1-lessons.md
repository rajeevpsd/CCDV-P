# CCDV-P Phase 3 review copy: D1 Advanced Agent Architecture and Orchestration (17%)

Generated from `data/lessons/D1.json` on 2026-12-08. The JSON is the source of truth; this file is for reading and review. All chapters have status **draft** until approved.

## D1-C01 · Multi-agent orchestration: when to split work across agents

### What you need to know

The Exam Guide's first D1 skill area is **Multi-Agent Orchestration**: evaluating orchestration patterns for production multi-agent designs and inter-agent failures, including supervisor/worker hierarchies, parallel subagent dispatch, delegation and context-isolation boundaries, inter-agent communication, and human-in-the-loop and approval flows. [EXAM GUIDE]

At professional level you are not asked *how* to spawn a subagent. You are asked **whether** a design should be multi-agent at all, **where** the boundary between agents belongs, and **what goes wrong** at that boundary. The core facts:

- A subagent runs in its **own context window**. It starts with its own system prompt plus a task description written by the parent, does its work, and returns **only a summary** to the parent. The intermediate tool calls stay in the subagent's transcript. [LEARNING MODULE]
- Anthropic's guidance is to split work **by context, not by job title**. Split only where context can be truly isolated. [OFFICIAL ANTHROPIC DOCS]
- Multi-agent implementations typically use **3 to 10 times more tokens** than a single agent for an equivalent task, because context is duplicated, agents exchange coordination messages, and results are summarized at each handoff. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p04 (EXAM GUIDE), SRC-T12-what-are-subagents (LEARNING MODULE), SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS)*

### Why it matters

Teams often build a planner agent, an implementer agent, a tester agent and a reviewer agent because it mirrors an org chart. Anthropic reports that in one such experiment the subagents spent more tokens coordinating than doing the work, and fidelity dropped at every handoff (the "telephone game"). [OFFICIAL ANTHROPIC DOCS]

In production that shows up as higher cost per task, longer latency, and bugs that nobody can trace, because the detail that mattered was dropped from a summary two hops earlier. Choosing the right boundary is one of the most expensive decisions in an agent system to get wrong, and the hardest to change after launch.

*Sources: SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Orchestrator (supervisor) / worker:** a lead agent breaks a task down, delegates pieces, and synthesizes results. Anthropic's "orchestrator-workers" pattern fits tasks where you cannot predict the subtasks in advance. [OFFICIAL ANTHROPIC DOCS]
- **Parallel dispatch (fan-out / fan-in):** several workers run independent subtasks at the same time, and the orchestrator merges their findings. Two variants from Anthropic's patterns: *sectioning* (different subtasks) and *voting* (the same task several times). [OFFICIAL ANTHROPIC DOCS]
- **Context isolation boundary:** the line across which only a task description goes in and only a summary comes out. Everything else stays on one side. [LEARNING MODULE]
- **Context pollution:** irrelevant detail from one subtask degrading the agent's work on the next one. Isolation is the main benefit a subagent buys you. [OFFICIAL ANTHROPIC DOCS]
- **Specialization:** routing work to agents with focused tools and prompts. Signals that it would help: too many tools (often 20+), tools from unrelated domains, or confusion between similar operations. [OFFICIAL ANTHROPIC DOCS]
- **Verification subagent:** a fresh agent that black-box tests an artifact against explicit criteria. It needs very little context, so it avoids the telephone-game problem. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS), SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS), SRC-T12-what-are-subagents (LEARNING MODULE)*

### How it works

**In Claude Code and the Agent SDK.** The main agent sees the name and description of every available subagent and decides when to delegate. It writes the subagent's input prompt, guided by that description. The subagent works in its own conversation and only its final message comes back. Subagents can nest: in the Agent SDK the default limit is 3 layers below the main agent (`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`), concurrency is capped by `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`, and total spend can be capped with `max_budget_usd` / `maxBudgetUsd`. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]

**In Claude Managed Agents.** An agent's `multiagent` block (type `multiagent_20261001`) offers three ways to hand off work: **subagents** (the agent delegates and reads reports), **dynamic workflows** (the agent writes a program that runs many agents in the background and combines results), and an **advisor** model it can consult mid-turn. All agents in a session share the same sandbox, file system and vault credentials, but each runs in its own **session thread** with its own history. A subagent's thread persists, so the coordinator can send follow-ups. Delegation is **one level deep**: listing an agent that itself has `multiagent` set fails with a 400 error. [OFFICIAL ANTHROPIC DOCS]

**The flow, either way:**
1. Coordinator decides a subtask can be isolated.
2. It writes a task description (the only context the worker gets, unless the worker is a fork).
3. Worker runs with its own tools and prompt.
4. Worker returns a summary. Coordinator integrates it.

*Sources: SRC-T12-designing-effective-subagents (LEARNING MODULE), SRC-DOC-agent-sdk-subagents (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-multiagent (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Practical example

Fan out three read-only investigations in parallel with the Agent SDK, while capping depth, concurrency and spend so one prompt cannot grow into an unbounded tree of agents.

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition

options = ClaudeAgentOptions(
    allowed_tools=["Read", "Grep", "Glob", "Agent"],
    agents={
        "log-investigator": AgentDefinition(
            description="Investigates one service's logs. Tell it exactly which service and time window.",
            prompt=("You analyse logs for ONE service. Return: 1) Findings 2) Evidence (file:line) "
                    "3) Confidence 4) Obstacles encountered."),
            tools=["Read", "Grep", "Glob"],   # read-only worker
        ),
    },
    env={"CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH": "1",   # workers may not spawn workers
         "CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS": "3"},
    max_budget_usd=5.0,
)

async def main():
    async for msg in query(
        prompt="Payments latency spiked at 14:05. Investigate api-gateway, payments and ledger "
               "logs in parallel, then give one root-cause summary.",
        options=options,
    ):
        print(msg)

asyncio.run(main())
```

Why this shape: the three log investigations do not depend on each other, the main thread only needs conclusions, and each worker returns a fixed format with an obstacles section so nothing learned is lost at the handoff. Exact option names follow the Agent SDK docs as of the verified date.

*Sources: SRC-DOC-agent-sdk-subagents (OFFICIAL ANTHROPIC DOCS), SRC-T12-designing-effective-subagents (LEARNING MODULE), SRC-T12-using-subagents-effectively (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### Decision framework

Ask these questions in order:

1. **Does the intermediate work matter to the main thread?** If the main thread needs to see and react to each step, keep it in one agent. If it only needs the result, delegation is a candidate. [LEARNING MODULE]
2. **Can the context be cleanly isolated?** Split only when the worker can succeed from a short task description. If each step depends on discoveries from the previous one (reproduce, then debug, then fix), keep it together. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]
3. **Is there real parallelism or specialization to gain?** Independent searches across sources, separate files, or a tool set too large or mixed for one agent are good reasons. [OFFICIAL ANTHROPIC DOCS]
4. **Is the gain worth 3 to 10 times the tokens?** If not, use a single agent, or a deterministic workflow. [OFFICIAL ANTHROPIC DOCS]
5. **How will the boundary fail?** Define the worker's output format, its tools, and how the coordinator detects a bad or missing report (see D1-C02).

*Sources: SRC-T12-using-subagents-effectively (LEARNING MODULE), SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

| Option | Gains | Costs |
| --- | --- | --- |
| Single agent | Full context, simplest to debug, lowest tokens | Context pollution on long tasks; one tool set and prompt for everything |
| Orchestrator + parallel workers | Wider search, faster wall-clock time, clean main context | 3-10x tokens; detail lost in summaries; harder tracing |
| Specialized agents by tool domain | Better tool selection, focused prompts | Routing errors between agents; more configs to maintain |
| Sequential pipeline of agents | Clear stages | Fails when stages depend on each other's discoveries; telephone game |
| Verification subagent | Fresh, unbiased check with little context | Extra run per artifact |

[OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS), SRC-T12-using-subagents-effectively (LEARNING MODULE)*

### Exam decision signals

- "Agents split by role (planner, coder, tester, reviewer) are slow and lose details" → re-split **by context**, or collapse to one agent plus a verifier.
- "Independent lookups across many sources" → parallel fan-out to workers.
- "Agent has 40+ tools across CRM, marketing and messaging and picks the wrong one" → specialization by tool domain (or tool search, see D1-C07).
- "Each step depends on what the previous step found" → keep it in one thread.
- "Need an unbiased check of finished work" → verification subagent with explicit success criteria.
- "Cost jumped after moving to multi-agent" → expected overhead; check whether the split buys anything.

*Sources: SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS), SRC-T12-using-subagents-effectively (LEARNING MODULE)*

### Common traps

- **Expert personas.** "You are a Kubernetes expert" adds nothing the main thread lacks. A subagent must do something the main thread cannot: isolate context, run in parallel, or use a genuinely different prompt or tool set. [LEARNING MODULE]
- **Sequential pipelines for dependent work.** Reproduce → debug → fix across three agents loses the key observation in each handoff. [LEARNING MODULE]
- **Test-runner subagents.** They hide the full failure output you need. In the tutorial's testing this pattern performed worst. [LEARNING MODULE]
- **Assuming more agents means better quality.** Multi-agent wins only for context protection, parallelization, specialization and verification. [OFFICIAL ANTHROPIC DOCS]
- **Unbounded fan-out.** Newer models delegate more readily; without depth, concurrency and budget caps a single prompt can spawn a tree of agents. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T12-using-subagents-effectively (LEARNING MODULE), SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-sdk-subagents (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Subagent = own context window; only the summary returns.
- Split by **context**, not by job role.
- Multi-agent ≈ **3-10x tokens** of a single agent.
- Good reasons: context protection, parallel search, tool specialization, verification.
- Managed Agents: subagents, dynamic workflows, advisor; shared sandbox, separate session threads; **one level** of delegation.
- Agent SDK caps: spawn depth (default 3), concurrency, `max_budget_usd`.

*Sources: SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-multiagent (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-sdk-subagents (OFFICIAL ANTHROPIC DOCS), SRC-T12-what-are-subagents (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### Quick recall

1. What crosses a subagent boundary? *A task description in, a summary out.*
2. Name the four situations where multi-agent pays off. *Context protection, parallelization, specialization, verification.*
3. Why do role-based agent teams underperform? *Each handoff loses fidelity (telephone game) and coordination costs tokens.*
4. How deep can Managed Agents delegation go? *One level.*

*Sources: SRC-T12-what-are-subagents (LEARNING MODULE), SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-multiagent (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A team's research assistant answers vendor-comparison questions by searching 12 independent sources, one after another, in a single agent. Answers are good but take 9 minutes. What change best fits?
*Answer:* Fan the 12 searches out to parallel workers that each return distilled findings, and let the lead agent synthesize. The searches are independent and the lead only needs conclusions. Expect higher token cost.

**Check 2.** A bug-fix system uses three agents: reproducer, debugger, fixer. Fixes often miss the real cause. Why, and what would you change?
*Answer:* Each step depends on the previous step's discoveries, so detail is lost at each handoff. Keep reproduce-debug-fix in one agent; add a separate verification agent that checks the fix against explicit criteria.

**Check 3.** True or false: giving a subagent the prompt "You are a senior Python expert" is a good reason to create it.
*Answer:* False. It adds no capability the main thread lacks.

*Sources: SRC-T12-using-subagents-effectively (LEARNING MODULE), SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS)*

## D1-C02 · Designing the agent boundary: delegation contracts and inter-agent failures

### What you need to know

Once you decide to delegate, the quality of the system depends on the **contract** at each boundary: what the worker is told, what tools it has, and what it must return. Most inter-agent failures are contract failures. [EDUCATIONAL INFERENCE based on the sources below]

From the tutorials, an effective subagent has four properties: a **specific description**, a **structured output format**, an **obstacles section** in that format, and **limited tool access**. [LEARNING MODULE]

From Anthropic's docs: in the Agent SDK a subagent starts fresh unless it is a **fork** (which starts with a copy of the parent conversation); intermediate tool calls stay inside it and only its final message returns. Skills the parent already invoked are **not** visible to a fresh subagent; a custom subagent can preload skills listed in its `skills` field. [OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-T12-designing-effective-subagents (LEARNING MODULE), SRC-DOC-agent-sdk-subagents (OFFICIAL ANTHROPIC DOCS), SRC-T12-sharing-skills (LEARNING MODULE)*

### Why it matters

The Exam Guide asks you to evaluate **inter-agent failures**, not just patterns. [EXAM GUIDE] In production these look like: a worker that runs far too long because it never knows when it is done; a worker that "succeeds" but returns a summary the coordinator cannot use; a fix that the main thread re-discovers because the worker never reported the workaround; or a worker that edits files it was only meant to read. Each has a design-time fix.

*Sources: SRC-EG-p04 (EXAM GUIDE), SRC-T12-designing-effective-subagents (LEARNING MODULE)*

### Developer concepts

- **Description as routing and prompting signal.** The parent sees every subagent's name and description, uses them to pick one, *and* uses the description to write the input prompt. Adding "You must tell the agent precisely which files to review" makes the parent pass a file list. [LEARNING MODULE]
- **Output format as stopping condition.** A defined format tells the worker when it is finished and stops it running long. The tutorial calls this the single most important improvement. [LEARNING MODULE]
- **Obstacle reporting.** An "Obstacles encountered" section surfaces setup quirks, workarounds and special flags so the parent does not rediscover them. [LEARNING MODULE]
- **Least-privilege tools.** Research: Glob, Grep, Read. Reviewer: add Bash for `git diff`, no Edit/Write. Modifier: Edit/Write. [LEARNING MODULE]
- **Fresh vs fork.** Fresh subagents get only the task description. Forks start with a copy of the conversation. [OFFICIAL ANTHROPIC DOCS]
- **Persistent threads (Managed Agents).** A subagent's session thread keeps its history, so the coordinator can send a follow-up instead of re-briefing. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T12-designing-effective-subagents (LEARNING MODULE), SRC-T12-sharing-skills (LEARNING MODULE), SRC-DOC-agent-sdk-subagents (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-multiagent (OFFICIAL ANTHROPIC DOCS)*

### How it works

**Failure modes at the boundary and their controls:**

| Failure | Typical cause | Control |
| --- | --- | --- |
| Worker wanders or runs too long | No definition of done | Structured output format; budget/turn caps |
| Coordinator cannot use the report | Free-form summary | Fixed sections; evidence with locations; confidence |
| Work repeated by the parent | Workarounds not reported | "Obstacles encountered" section |
| Unintended side effects | Over-broad tools | Per-agent tool allow-list |
| Worker lacks a needed standard | Assumed it inherits skills or context | Preload skills in `skills`; keep `Skill` in its tools; or fork |
| Runaway fan-out or cost | Model delegates freely | Depth, concurrency and spend caps |
| Silent partial failure | One of N workers fails | Coordinator checks every expected report and retries or flags the gap |

[LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]. The last row is an [EDUCATIONAL INFERENCE]: none of the sources prescribe a retry policy for failed workers, but treating each report as a required result is standard distributed-systems practice.

*Sources: SRC-T12-designing-effective-subagents (LEARNING MODULE), SRC-T12-sharing-skills (LEARNING MODULE), SRC-DOC-agent-sdk-subagents (OFFICIAL ANTHROPIC DOCS)*

### Practical example

A Claude Code subagent file (`.claude/agents/api-reviewer.md`) that applies all four design rules and preloads a team skill:

```yaml
---
name: api-reviewer
description: >-
  Reviews changed REST endpoints against the API security standard.
  You must tell this agent exactly which files to review.
tools: Bash, Read, Grep, Glob, Skill
model: sonnet
skills: secure-api-review
---
Review only the files you are given. Run `git diff` to see changes.
Return exactly these sections:
1. Summary
2. Critical issues (file:line, why, fix)
3. Major issues
4. Minor issues
5. Approval status: APPROVE or CHANGES REQUIRED
6. Obstacles encountered (setup quirks, workarounds, commands that needed special flags)
```

No Edit or Write: a reviewer must not change code. `Skill` stays in the tool list so the agent can still invoke skills that are not preloaded. [LEARNING MODULE]

*Sources: SRC-T12-designing-effective-subagents (LEARNING MODULE), SRC-T12-sharing-skills (LEARNING MODULE)*

### Decision framework

For each boundary, write down:

1. **Trigger:** what in the description makes the coordinator choose this worker, and what must the coordinator pass in?
2. **Inputs:** fresh task description or fork? Fork only when the worker truly needs the conversation so far (it costs context).
3. **Tools:** the minimum set for the job.
4. **Output contract:** fixed sections, evidence, confidence, obstacles.
5. **Failure handling:** what the coordinator does if a report is missing, malformed, or low confidence.
6. **Limits:** depth, concurrency, budget.

If you cannot write a short, self-contained task description, the boundary is in the wrong place. [EDUCATIONAL INFERENCE from the "split only when context can be truly isolated" guidance]

*Sources: SRC-T12-designing-effective-subagents (LEARNING MODULE), SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-sdk-subagents (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Strict output format** gives predictable, parseable reports and natural stopping points, but can force the worker to omit something important that does not fit. Mitigate with an "Other findings" or "Obstacles" section. [LEARNING MODULE]
- **Fork vs fresh:** a fork avoids re-briefing and keeps nuance, but carries the parent's full context (cost, and any confusion in it). A fresh worker is cheaper and unbiased but only as good as its brief. [OFFICIAL ANTHROPIC DOCS]
- **Persistent subagent threads** (Managed Agents) allow cheap follow-ups but keep growing; archive threads you no longer need. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T12-designing-effective-subagents (LEARNING MODULE), SRC-DOC-agent-sdk-subagents (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-multiagent (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Subagent runs much longer than expected" → define an output format.
- "Main thread keeps re-solving the same setup problem" → add obstacle reporting.
- "Research subagent modified files" → restrict tools to read-only.
- "Subagent ignores the team standard the main session applied" → subagents do not inherit invoked skills; preload via `skills` or give it the `Skill` tool.
- "Parent's delegated prompts are vague" → sharpen the subagent **description**, because it shapes the prompt the parent writes.

*Sources: SRC-T12-designing-effective-subagents (LEARNING MODULE), SRC-T12-sharing-skills (LEARNING MODULE)*

### Common traps

- Thinking the description only controls *when* a subagent runs. It also shapes *what* the parent tells it. [LEARNING MODULE]
- Assuming built-in agents such as Explore and Plan preload skills. They do not; only custom subagents list skills to preload. [LEARNING MODULE]
- Giving a reviewer Edit/Write "just in case". [LEARNING MODULE]
- Treating a worker's summary as complete truth. The parent never sees how it reached its conclusion; ask for evidence. [LEARNING MODULE]

*Sources: SRC-T12-designing-effective-subagents (LEARNING MODULE), SRC-T12-sharing-skills (LEARNING MODULE), SRC-T12-what-are-subagents (LEARNING MODULE)*

### Must-remember facts

- Four design rules: specific description, structured output, obstacle reporting, least-privilege tools.
- Output format = definition of done.
- Fresh subagents do not see the parent's invoked skills; preload with `skills`, keep `Skill` in tools.
- Fork = starts with a copy of the conversation.

*Sources: SRC-T12-designing-effective-subagents (LEARNING MODULE), SRC-T12-sharing-skills (LEARNING MODULE), SRC-DOC-agent-sdk-subagents (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. What is the single most important subagent improvement in the tutorial? *An output format in its system prompt.*
2. Which tools does a code-review subagent need? *Read-type tools plus Bash for `git diff`; no Edit/Write.*
3. Does a subagent see skills the main session invoked? *No, unless it is a fork or preloads them.*

*Sources: SRC-T12-designing-effective-subagents (LEARNING MODULE), SRC-T12-sharing-skills (LEARNING MODULE)*

### Knowledge checks

**Check 1.** A documentation subagent sometimes returns after 2 minutes and sometimes after 25, with very different depth. What is the first fix?
*Answer:* Define a structured output format so the subagent knows when it is done.

**Check 2.** Your frontend-review subagent never applies the accessibility skill, although the main session uses it daily. Why?
*Answer:* Subagents do not inherit skills the main session invoked. Add the skill to the subagent's `skills` field (and keep `Skill` in its tools).

**Check 3.** Name two failure modes that an "Obstacles encountered" section prevents.
*Answer:* The parent rediscovering a workaround, and the parent hitting the same environment quirk or special flag without knowing it.

*Sources: SRC-T12-designing-effective-subagents (LEARNING MODULE), SRC-T12-sharing-skills (LEARNING MODULE)*

## D1-C03 · Human-in-the-loop and approval flows in agent systems

### What you need to know

The Exam Guide lists **human-in-the-loop and approval flows** inside Multi-Agent Orchestration. [EXAM GUIDE] The design question is where a person must approve an action, how the agent pauses and resumes around that approval, and how to keep approvals from becoming a bottleneck.

In **Claude Managed Agents**, server-executed tools (the prebuilt agent toolset and MCP toolsets) have a **permission policy**:
- `always_allow`: runs with no confirmation.
- `always_ask`: the session pauses and waits for your approval.
- `auto`: the server evaluates each call and runs it, denies it, or pauses for approval.

Defaults: the agent toolset defaults to `always_allow`; **MCP toolsets default to `always_ask`**. Custom tools run in your own application, so you control them directly. [OFFICIAL ANTHROPIC DOCS]

When a session needs you, it goes idle with `stop_reason.type` = `requires_action`, and the blocking event IDs are listed in `stop_reason.event_ids`. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p04 (EXAM GUIDE), SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-events (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

The tutorials' incident-response example shows the pattern: specialists investigate, the coordinator drafts a summary, and **before the message goes to Slack the permission policy fires**; a person approves the draft. Sensitive actions wait for a human. [LEARNING MODULE]

Put approvals in the wrong place and either risky actions go out unchecked, or a human becomes the critical path for every agent running in parallel. The tutorials make the second point explicitly: an approval prompt during the build phase "puts a person back on the critical path"; approvals belong with deploy-stage gates. [LEARNING MODULE]

*Sources: SRC-T12-what-are-managed-agents (LEARNING MODULE), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE)*

### Developer concepts

- **Approval gate:** a point where execution pauses for a human decision.
- **Blocking event:** the tool call or confirmation request the session is waiting on.
- **Policy per toolset:** approvals are configured on the agent's tools, not in the prompt. [OFFICIAL ANTHROPIC DOCS]
- **Disable vs ask:** to remove a tool entirely, disable it; a permission policy only controls *when* an enabled tool runs. [OFFICIAL ANTHROPIC DOCS]
- **Config snapshot:** running sessions keep the toolset configuration they started with; updating an agent's policy affects new sessions. [OFFICIAL ANTHROPIC DOCS]
- **Advisory vs deterministic control:** a prompt or skill makes good behaviour likely; a hook, policy or required check enforces it. [LEARNING MODULE]

*Sources: SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE)*

### How it works

**Managed Agents approval loop:**
1. The agent calls a tool whose policy is `always_ask` (or `auto` decides to ask).
2. The session emits the tool event and then `session.status_idle` with `stop_reason.type: "requires_action"` and the blocking `event_ids`.
3. Your application shows the pending action to a person.
4. Your application sends the decision back as an event; the session resumes.
5. For **custom tools**, your back end runs the tool and returns the result as an event; the session also reports `requires_action` for it.

Because the session's event history is stored on the server, your approval UI can disconnect and reconnect: list past events, then skip live events you already have. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]

**Claude Code:** permission modes and hooks play the same role; that is covered in depth in D7. [LEARNING MODULE]

*Sources: SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-events (OFFICIAL ANTHROPIC DOCS), SRC-T12-building-your-first-managed-agent (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### Practical example

Handle a paused Managed Agents session in Python. Event shapes follow the tutorial and docs as of the verified date; check the current API reference for the exact confirmation event type before you ship.

```python
import anthropic
client = anthropic.Anthropic()

def run(session_id: str, approver) -> None:
    with client.beta.sessions.events.stream(session_id=session_id) as stream:
        for event in stream:
            if event.type == "agent.message":
                for block in event.content:
                    if block.type == "text":
                        print(block.text, end="")
            elif event.type == "session.status_idle":
                reason = event.stop_reason.type
                if reason == "end_turn":
                    return                      # finished (or interrupted)
                if reason == "requires_action":
                    # One or more tool calls are waiting on us.
                    for event_id in event.stop_reason.event_ids:
                        approver.queue(session_id, event_id)   # show to a human
                    return                      # resume after the decision is sent
```

The important design point: the agent loop never blocks a thread in your server while a person decides. The session waits on Anthropic's side, and your code resumes it later. [OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-ma-events (OFFICIAL ANTHROPIC DOCS), SRC-T12-building-your-first-managed-agent (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### Decision framework

Classify each action the agent can take:

1. **Read-only, reversible, internal** → allow.
2. **Writes that are reversible and internal** (draft files, branches) → allow, verify after.
3. **External or irreversible** (messages to customers, production changes, payments, deletes) → require approval, or remove the tool.
4. **Unknown third-party tools (MCP)** → start at ask; relax only with evidence.

Then decide **where** the gate sits: at the risky action itself, not earlier. Batch approvals where possible so one human decision unblocks many agents. [EDUCATIONAL INFERENCE built on the permission-policy semantics and the tutorial's "approvals belong at deploy gates" guidance]

*Sources: SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE)*

### Alternatives and trade-offs

| Choice | Benefit | Cost |
| --- | --- | --- |
| `always_ask` on many tools | Maximum oversight | Human becomes the bottleneck; throughput collapses |
| `auto` | Server screens each call; fewer prompts | Less predictable which calls pause |
| `always_allow` + post-hoc review | Fast | Mistakes are already made; only fits reversible actions |
| Remove the tool | Strongest control | Agent cannot do that task at all |

[OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE for the trade-off judgements]

*Sources: SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Agent must never send external messages without sign-off" → `always_ask` on that tool (or keep the send in your own custom tool behind your approval).
- "Engineers wait on approval prompts all day across parallel sessions" → move approvals to the deploy or PR gate.
- "We changed the policy but a running session still behaves the old way" → running sessions keep their starting configuration.
- "Session is idle but not finished" → check `stop_reason.type` for `requires_action`.

*Sources: SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-events (OFFICIAL ANTHROPIC DOCS), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE)*

### Common traps

- Treating `session.status_idle` as "done". Idle can mean waiting for you (`requires_action`). [OFFICIAL ANTHROPIC DOCS]
- Relying on a system-prompt instruction ("ask before sending") as the control. It is advisory. [LEARNING MODULE]
- Forgetting MCP toolsets default to `always_ask` and then wondering why sessions stall. [OFFICIAL ANTHROPIC DOCS]
- Using a permission policy to "remove" a tool. Disable it instead. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-events (OFFICIAL ANTHROPIC DOCS), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE)*

### Must-remember facts

- Policies: `always_allow`, `always_ask`, `auto`.
- Defaults: agent toolset `always_allow`; MCP toolsets `always_ask`.
- Pause signal: `session.status_idle` + `stop_reason.type: requires_action` + `event_ids`.
- Running sessions keep their config.
- Approvals belong at the risky action and at deploy gates, not in the middle of the build.

*Sources: SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-events (OFFICIAL ANTHROPIC DOCS), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### Quick recall

1. Which Managed Agents toolset asks by default? *MCP toolsets.*
2. What does `requires_action` mean? *A tool call needs an answer or approval from you.*
3. Advisory or deterministic: a skill that says "always ask first"? *Advisory.*

*Sources: SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-events (OFFICIAL ANTHROPIC DOCS), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE)*

### Knowledge checks

**Check 1.** An incident agent drafts customer-facing status updates. Leadership wants a person to approve each one, but investigation should run unattended. How do you configure it?
*Answer:* Leave investigation tools on `always_allow` (read-only) and put the publish tool on `always_ask`, so only the external send pauses.

**Check 2.** Your dashboard shows a session as idle for 40 minutes, but no report arrived. What do you check first?
*Answer:* `stop_reason.type`. If it is `requires_action`, the session is waiting on a tool result or approval listed in `event_ids`.

*Sources: SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-events (OFFICIAL ANTHROPIC DOCS)*

## D1-C04 · Durable execution: sessions, checkpoints and resumability

### What you need to know

Exam Guide skill area **Durable Execution and State Management**: applying session persistence, checkpointing, resumability, and memory architecture patterns to long-running agents that must survive interruption, restart, and model version change. [EXAM GUIDE]

Three different things get called "state", and each survives differently:

| State | Where it lives | Survives |
| --- | --- | --- |
| **Conversation** (messages, tool calls, results) | Agent SDK session file; Managed Agents server-side event history | Process restart (SDK resume), dropped connection (Managed Agents) |
| **Files / workspace** | Disk, sandbox, Git | Only what you snapshot or commit; SDK sessions do **not** persist the file system |
| **Durable knowledge** (decisions, preferences, findings) | Memory tool store, memory store, application DB | New sessions, compaction, model changes |

[OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-EG-p04 (EXAM GUIDE), SRC-DOC-agent-sdk-sessions (OFFICIAL ANTHROPIC DOCS), SRC-T12-building-your-first-managed-agent (LEARNING MODULE), SRC-DOC-memory-tool (OFFICIAL ANTHROPIC DOCS)*

### Why it matters

A long agent run (minutes to hours, many tools, files to write) will be interrupted: a network drop, a deploy, a container recycle, a model upgrade. If the only copy of progress is the in-memory message list in one process, you restart from zero and pay for all the tokens again. The tutorials put it plainly: when the loop "would run too long, do too much, or need to survive a hiccup", delegate it to a managed agent; otherwise keep control of your own loop. [LEARNING MODULE]

*Sources: SRC-T12-building-your-first-managed-agent (LEARNING MODULE)*

### Developer concepts

- **Continue / resume / fork (Agent SDK).** *Continue* picks up the most recent session in the directory. *Resume* takes a specific session ID (needed for multi-user apps). *Fork* creates a new session with a copy of the history and leaves the original unchanged. [OFFICIAL ANTHROPIC DOCS]
- **Session files are local.** To resume on another host (CI, containers, serverless), attach a session store, move the `.jsonl` session file, or pass the results you need into a fresh session. Anthropic notes the last option is often more robust. [OFFICIAL ANTHROPIC DOCS]
- **Server-side event history (Managed Agents).** If your connection drops, open a new stream, list past events, and skip live events the list already returned. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]
- **Checkpoints (Claude Code).** Every prompt creates a checkpoint; `/rewind` restores code, conversation, or both. Bash-only file changes and most subagent edits are **not** captured; use Git for those. File snapshots are kept for the 100 most recent checkpoints. [OFFICIAL ANTHROPIC DOCS]
- **Agent versions (Managed Agents).** References to other agents can pin a specific `version`; without one, the reference pins to the latest version at create or update time. Running sessions keep the toolset configuration they started with. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-agent-sdk-sessions (OFFICIAL ANTHROPIC DOCS), SRC-T12-building-your-first-managed-agent (LEARNING MODULE), SRC-DOC-checkpointing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-multiagent (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

**Resumability checklist for a long-running agent:**
1. **Identify the unit of work** (a session) and store its ID with your job record.
2. **Persist conversation** where another host can reach it (session store, or Managed Agents' server-side history).
3. **Persist workspace changes** separately (Git commits on a branch, or the sandbox).
4. **Write durable progress notes** (what is done, what is next, key decisions) to memory or your DB at milestones.
5. **On restart:** resume the session if it is reachable and compatible; otherwise start a fresh session seeded with the progress notes and the workspace state.

**Model version change.** The sources do not describe resuming one transcript across model versions. The safe pattern, and an [EDUCATIONAL INFERENCE] from the docs' "pass results into a fresh session" advice: pin model IDs explicitly, pin agent versions, and when you move to a new model, start new sessions from saved application state rather than replaying old transcripts. Re-run your evals before switching (see D5).

*Sources: SRC-DOC-agent-sdk-sessions (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-multiagent (OFFICIAL ANTHROPIC DOCS), SRC-DOC-memory-tool (OFFICIAL ANTHROPIC DOCS)*

### Practical example

Resume a specific Agent SDK session after a worker restart, or fall back to a fresh session seeded from saved state.

```typescript
import { query } from "@anthropic-ai/claude-agent-sdk";

async function runJob(job: { sessionId?: string; progressNotes: string }) {
  const options = job.sessionId
    ? { resume: job.sessionId }               // same host, session file still present
    : {};                                      // fresh session

  const prompt = job.sessionId
    ? "Continue the migration from where you stopped."
    : `Continue this migration. Progress so far:\n${job.progressNotes}`;

  for await (const message of query({ prompt, options })) {
    if (message.type === "system" && message.subtype === "init") {
      job.sessionId = message.session_id;      // store it with the job record
    }
    if (message.type === "result") console.log(message.subtype);
  }
}
```

Capture the session ID from the init message and save it with your job. On a different host, either restore the session file or take the fresh-session path. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-agent-sdk-sessions (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Decision framework

- **Short task, one process** → no session handling; one call.
- **Multi-turn in one process** → automatic session management (Python `ClaudeSDKClient`, TypeScript `continue: true`).
- **Must survive restarts on the same host** → continue or resume.
- **Runs on ephemeral or multiple hosts** → session store, or seed fresh sessions from app state.
- **Hours-long, file-heavy, must survive hiccups, you do not want to host the loop** → Managed Agents session.
- **Need to try an alternative without losing the original** → fork (SDK) or `/branch` (Claude Code).
- **Need to undo file edits** → checkpoints for Claude's file-tool edits; Git for everything else.

[OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-agent-sdk-sessions (OFFICIAL ANTHROPIC DOCS), SRC-DOC-checkpointing (OFFICIAL ANTHROPIC DOCS), SRC-T12-building-your-first-managed-agent (LEARNING MODULE)*

### Alternatives and trade-offs

- **Resume full transcript:** keeps every detail, but carries all past tokens forward and ties you to the host and model it ran on.
- **Fresh session from saved state:** portable and cheaper, but only as good as what you chose to save.
- **Managed Agents:** resumability and sandbox handled for you; less control over the loop and data stays as server-side session state until deleted (relevant for data-retention reviews). [OFFICIAL ANTHROPIC DOCS]
- **Checkpoints vs Git:** checkpoints are fast and local but miss Bash and most subagent edits and are cleaned up after about 30 days; Git is complete and durable. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-agent-sdk-sessions (OFFICIAL ANTHROPIC DOCS), SRC-DOC-checkpointing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-multiagent (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Agent restarts lose all progress on our serverless workers" → session files are local; use a session store or seed fresh sessions from app state.
- "Need to explore two approaches from the same point" → fork.
- "Rewind did not undo a file changed by a shell command" → checkpoints do not track Bash-only changes; use Git.
- "Client lost connection mid-run" (Managed Agents) → reconnect, list past events, de-duplicate.
- "Upgrading the model mid-project" → pin versions; new sessions from saved state; re-run evals.

*Sources: SRC-DOC-agent-sdk-sessions (OFFICIAL ANTHROPIC DOCS), SRC-DOC-checkpointing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-events (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Believing a resumed session restores files. Sessions persist the **conversation**, not the file system. [OFFICIAL ANTHROPIC DOCS]
- Using *continue* in a multi-user app. It picks the most recent session in the directory; use *resume* with a stored ID. [OFFICIAL ANTHROPIC DOCS]
- Opening the Managed Agents stream **after** sending the kickoff. The stream only delivers events that occur after it opens. [LEARNING MODULE]
- Assuming `/rewind` reverts a subagent's edits. Usually it does not. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-agent-sdk-sessions (OFFICIAL ANTHROPIC DOCS), SRC-T12-building-your-first-managed-agent (LEARNING MODULE), SRC-DOC-checkpointing (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Continue = latest session; resume = by ID; fork = copy, original unchanged.
- SDK sessions persist conversation only; files need Git or checkpoints.
- Session files are local to the host.
- Managed Agents keep event history server-side; open the stream before the kickoff.
- Checkpoints: one per prompt; miss Bash-only and most subagent edits.

*Sources: SRC-DOC-agent-sdk-sessions (OFFICIAL ANTHROPIC DOCS), SRC-T12-building-your-first-managed-agent (LEARNING MODULE), SRC-DOC-checkpointing (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. Which option starts a new session with a copy of the history? *Fork.*
2. What three ways let you resume on another host? *Session store, move the session file, or seed a fresh session from saved results.*
3. What does `/rewind` not restore? *Bash-only file changes and most subagent edits.*

*Sources: SRC-DOC-agent-sdk-sessions (OFFICIAL ANTHROPIC DOCS), SRC-DOC-checkpointing (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A nightly code-migration agent runs in a container that can be replaced at any time. After a replacement, `resume` with the saved session ID fails. Why, and what are two fixes?
*Answer:* Session files are local to the old container. Attach a session store so another host can resume, or save progress notes and branch state and start a fresh session from them.

**Check 2.** Which is more robust across a model upgrade: replaying the old transcript on the new model, or starting new sessions from saved application state? Why?
*Answer:* Starting from saved state: it is portable, cheaper, and avoids depending on transcript compatibility. Pin versions and re-run evals first.

*Sources: SRC-DOC-agent-sdk-sessions (OFFICIAL ANTHROPIC DOCS)*

## D1-C05 · Architecture selection at scale: workflow or agent, and which harness

### What you need to know

Exam Guide skill area **Architecture Selection at Scale**: evaluating production cost, reliability, and quality data to decide whether to evolve a running system between workflow and agentic patterns, and selecting the agent harness, framework, and reusable-pattern standards a team should adopt. [EXAM GUIDE]

Anthropic's definitions: **workflows** orchestrate LLMs and tools through predefined code paths; **agents** let the LLM dynamically direct its own process and tool use. The recommendation is to find the simplest solution that works and add complexity only when needed, which may mean not building an agent at all. Agentic systems trade latency and cost for better task performance; agents bring higher costs and the potential for compounding errors. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p05 (EXAM GUIDE), SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS)*

### Why it matters

The professional twist is **evolving a running system with evidence**. You will be given production data (cost per task, failure rates, quality scores, how often the "fixed" path is wrong) and asked whether to move from workflow to agent, or back. Moving the wrong way burns money (agent on a predictable task) or quality (rigid workflow on open-ended work).

*Sources: SRC-EG-p05 (EXAM GUIDE)*

### Developer concepts

**Workflow patterns** [OFFICIAL ANTHROPIC DOCS]:
- *Prompt chaining:* fixed sequence of calls, optional programmatic gates between steps.
- *Routing:* classify input, send to a specialized follow-up.
- *Parallelization:* sectioning (independent subtasks) or voting (same task several times).
- *Orchestrator-workers:* a central LLM breaks down tasks it cannot predict in advance.
- *Evaluator-optimizer:* one call generates, another evaluates, in a loop, when criteria are clear.

**Agents** fit open-ended problems where you cannot predict the steps or hard-code a path, and where you trust the model's decisions; test extensively in sandboxes with guardrails. [OFFICIAL ANTHROPIC DOCS]

**Harness options on the Claude platform:**
- *Messages API + your own loop:* full control; you run the `tool_use` → execute → `tool_result` loop. [LEARNING MODULE]
- *SDK tool runner (beta):* the SDK handles the tool loop; tools are defined once (e.g. Zod in TypeScript). [LEARNING MODULE]
- *Claude Agent SDK:* the Claude Code agent loop as a library: built-in tools, subagents, sessions. [OFFICIAL ANTHROPIC DOCS]
- *Claude Managed Agents:* Anthropic hosts the loop, sandbox, and resumability; you send and read events. Primitives: agent, environment, session, events. [LEARNING MODULE]

**Reusable-pattern standards:** skills (institutional knowledge, version controlled), plugins (one installable unit bundling skills, subagents, hooks, MCP configs), and managed settings (organization-wide, highest priority). [LEARNING MODULE]

*Sources: SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS), SRC-T12-what-is-tool-use (LEARNING MODULE), SRC-T12-building-your-first-managed-agent (LEARNING MODULE), SRC-DOC-agent-sdk-subagents (OFFICIAL ANTHROPIC DOCS), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE), SRC-T12-plugins (LEARNING MODULE), SRC-T12-sharing-skills (LEARNING MODULE)*

### How it works

**Reading production evidence:**

| Signal in the data | Direction |
| --- | --- |
| Most inputs follow 2-3 predictable paths; agent cost per task is high; failures are "wandering" | Agent → workflow (routing or chaining) for the common paths, agent only for the long tail |
| Fixed workflow fails on a growing share of inputs that need steps nobody coded | Workflow → agent (or orchestrator-workers) for those inputs |
| Quality varies and criteria are clear | Add evaluator-optimizer |
| Latency is the complaint and subtasks are independent | Parallelization |

This table is an [EDUCATIONAL INFERENCE] applying the "when to use" guidance from Building effective agents to production signals.

**Harness choice drivers:** how long the loop runs; whether it must survive interruptions; who should host the sandbox; how much control you need over each step; data-residency and retention requirements. [LEARNING MODULE] [EDUCATIONAL INFERENCE]

**Standards:** encode a policy once as a skill, back it with a hook or required check where it must always hold, distribute via repo, plugin, or managed settings. [LEARNING MODULE]

*Sources: SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS), SRC-T12-building-your-first-managed-agent (LEARNING MODULE), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE)*

### Practical example

A hybrid: a deterministic router handles the predictable 80%, and an agent handles the rest. TypeScript, Messages API.

```typescript
import Anthropic from "@anthropic-ai/sdk";
const client = new Anthropic();

type Route = "refund_status" | "address_change" | "other";

async function classify(ticket: string): Promise<Route> {
  const r = await client.messages.create({
    model: "claude-haiku-5-5",
    max_tokens: 10,
    system: "Classify the ticket. Reply with exactly one of: refund_status, address_change, other.",
    messages: [{ role: "user", content: ticket }],
  });
  const text = r.content[0].type === "text" ? r.content[0].text.trim() : "other";
  return (["refund_status", "address_change"].includes(text) ? text : "other") as Route;
}

export async function handle(ticket: string) {
  switch (await classify(ticket)) {
    case "refund_status":  return refundWorkflow(ticket);   // fixed code path
    case "address_change": return addressWorkflow(ticket);  // fixed code path
    default:               return runSupportAgent(ticket);  // open-ended: agent with tools
  }
}
```

Routing is a workflow pattern; only the unpredictable "other" bucket pays for an agent. Model choice per step is a D6 topic. [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Decision framework

1. **Can you write the steps down?** Yes → workflow. No → agent.
2. **What does the data say?** Use cost per successful task, failure taxonomy and quality scores, not anecdotes.
3. **Which harness?**
   - Need per-step control, short loops → Messages API (own loop or tool runner).
   - Want Claude Code's tools, subagents and sessions in your app → Agent SDK.
   - Long, file-heavy, must survive hiccups, don't want to host it → Managed Agents.
4. **Which standards?** Repo skills for project conventions; plugins for cross-repo reuse; managed settings for mandatory policy; hooks or CI checks behind any rule that must always hold.

[OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS), SRC-T12-building-your-first-managed-agent (LEARNING MODULE), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE), SRC-T12-sharing-skills (LEARNING MODULE)*

### Alternatives and trade-offs

| Choice | For | Against |
| --- | --- | --- |
| Workflow | Predictable cost, latency and behaviour; easy to test | Brittle on inputs nobody planned for |
| Agent | Handles open-ended work | Higher cost; compounding errors; harder to test |
| Own loop | Full control, any infrastructure | You own retries, state, sandboxing |
| Managed Agents | Hosted loop, sandbox, resumability, built-in compaction | Less control; session data is server-side state |
| Skill only | Easy to write and share | Advisory; nothing forces compliance |
| Skill + hook/CI check | Deterministic enforcement | More to build and maintain |

[OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS), SRC-T12-building-your-first-managed-agent (LEARNING MODULE), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE), SRC-DOC-compaction-threshold (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "80% of requests follow the same three steps; agent is expensive" → move those to a workflow.
- "Fixed pipeline misses a growing class of inputs" → agentic handling for that class.
- "Loop runs for hours and must survive restarts; team doesn't want to run sandboxes" → Managed Agents.
- "Policy must hold without exception" → skill **plus** hook or required PR check.
- "Mandatory standard for every developer in the org" → managed settings (highest priority).
- "Share our setup across repositories" → plugin.

*Sources: SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS), SRC-T12-building-your-first-managed-agent (LEARNING MODULE), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE), SRC-T12-sharing-skills (LEARNING MODULE), SRC-T12-plugins (LEARNING MODULE)*

### Common traps

- Picking an agent because it is newer. The guidance is to start simple. [OFFICIAL ANTHROPIC DOCS]
- Treating a skill as an enforcement mechanism. It is advisory. [LEARNING MODULE]
- Installing plugins without reading them. A plugin runs code with your privileges and its hooks stack with yours; its `agent` setting can change Claude Code's default behaviour. [LEARNING MODULE]
- Forgetting Edit/Write hooks don't fire when a shell command rewrites a file; run the same check in CI. [LEARNING MODULE]

*Sources: SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE), SRC-T12-plugins (LEARNING MODULE)*

### Must-remember facts

- Workflow = predefined code paths; agent = model directs its own process.
- Five workflow patterns: chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer.
- Start simple; add complexity with evidence.
- Managed Agents primitives: agent, environment, session, events.
- Skill = advisory; hook/CI = deterministic. Managed-settings skills override personal and project skills.

*Sources: SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS), SRC-T12-building-your-first-managed-agent (LEARNING MODULE), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE), SRC-T12-sharing-skills (LEARNING MODULE)*

### Quick recall

1. Which workflow pattern fits "clear criteria, iterative refinement adds value"? *Evaluator-optimizer.*
2. Which pattern fits "can't predict the subtasks"? *Orchestrator-workers.*
3. Highest-priority skill source? *Enterprise managed settings.*

*Sources: SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS), SRC-T12-sharing-skills (LEARNING MODULE)*

### Knowledge checks

**Check 1.** An invoice-processing agent costs 6x the budget. Logs show 92% of invoices follow the same extract-validate-post steps. What do you recommend?
*Answer:* Move the common path to a workflow (prompt chaining with validation gates); route only exceptions to an agent.

**Check 2.** Security wants "no PII in logs" enforced across all repos. A skill exists. Is that enough?
*Answer:* No. Back it with a hook on edits and the same check as a required PR status, and distribute the skill org-wide (plugin or managed settings).

*Sources: SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS), SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE)*

## D1-C06 · Context policy for long-running agents: compaction, context editing and memory

### What you need to know

Exam Guide skill area **Context and Memory Architecture**: evaluating context-policy options for long-running agents approaching context limits or cost ceilings, including context compaction and editing, persistent memory, cache-safe instruction changes mid-conversation, and tool-use techniques that keep large tool catalogs out of the context window. [EXAM GUIDE] This chapter covers compaction, editing and memory; D1-C07 covers instructions and tool catalogs.

Context is everything Claude sees on a turn: system prompt, message history, tool definitions and results, attached files and skills, and thinking blocks. You pay for it on every request, and the whole window is re-sent every turn. [LEARNING MODULE] Current flagship models have a **1M-token** window (Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5, among others); other models have 200k. More context is not automatically better: response quality degrades as a conversation grows. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p05 (EXAM GUIDE), SRC-T12-context-management (LEARNING MODULE), SRC-DOC-context-windows (OFFICIAL ANTHROPIC DOCS), SRC-DOC-compaction (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

In the tutorial's token example, the user's question was 28 tokens, the system prompt 345, and one search result 184: most of what you pay for is context you didn't write. Long agent runs hit three walls: the **window** fills and the request fails, **cost** per turn rises with history, and **quality** drops as irrelevant history accumulates. Each context technique targets a different wall. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T12-how-context-affects-claude-s-performance-and-cos (LEARNING MODULE), SRC-T12-context-management (LEARNING MODULE), SRC-DOC-compaction (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Just-in-time context** (design pattern): load what is needed now; let tools fetch the rest. [LEARNING MODULE]
- **Compaction:** replaces older turns with a summary Claude writes on the server. Two API forms [OFFICIAL ANTHROPIC DOCS]:
  - *At a token threshold:* `compact_20260112` edit in `context_management.edits` (beta header `compact-2026-01-12`). Default trigger 150,000 input tokens, minimum 50,000. Optional custom `instructions` (they replace the default prompt) and `pause_after_compaction`.
  - *On demand:* you decide when; beta `compact-2026-09-04` with a top-level `compaction` parameter. The docs recommend on-demand wherever it is available.
  - *Managed Agents:* compaction is always on.
- **Compaction is lossy.** It keeps the gist and drops texture; you can't always predict which detail mattered. [LEARNING MODULE]
- **Context editing:** removes specific content by rule instead of summarizing: `clear_tool_uses_20250919` (old tool results) and `clear_thinking_20251015` (old thinking), beta `context-management-2025-06-27`. Parameters include `trigger`, `keep`, `clear_at_least`, `exclude_tools`. [OFFICIAL ANTHROPIC DOCS]
- **Memory tool:** `memory_20250818`, client-side. Claude reads and writes files under `/memories`; your app stores them. Claude checks memory before starting a task. [OFFICIAL ANTHROPIC DOCS]
- **Written vs parametric memory:** what is in the weights vs notes the agent writes and reads back later. [LEARNING MODULE]

*Sources: SRC-T12-context-management (LEARNING MODULE), SRC-T12-how-context-affects-claude-s-performance-and-cos (LEARNING MODULE), SRC-DOC-compaction (OFFICIAL ANTHROPIC DOCS), SRC-DOC-compaction-threshold (OFFICIAL ANTHROPIC DOCS), SRC-DOC-context-editing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-memory-tool (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

**Threshold compaction flow:** when input tokens reach the trigger, the API writes a summary into a `compaction` block and continues the response. You append the response as usual; on later requests the API drops everything before the `compaction` block. [OFFICIAL ANTHROPIC DOCS]

**Context editing and caching:** clearing tool results invalidates the cached prefix from that point. Use `clear_at_least` so each clearing removes enough tokens to be worth the new cache write. Keeping thinking blocks preserves the cache; clearing them invalidates it at that point. [OFFICIAL ANTHROPIC DOCS]

**Memory + compaction together:** compaction keeps the active context small without bookkeeping; memory preserves what must survive summarization. Anthropic recommends using both for long-running agents. [OFFICIAL ANTHROPIC DOCS]

**Claude Code equivalents:** `/compact <instructions>` steers what the summary keeps; the rewind menu's "Summarize from here / up to here" compresses part of the conversation; CLAUDE.md files are Claude Code's written memory. [LEARNING MODULE]

*Sources: SRC-DOC-compaction-threshold (OFFICIAL ANTHROPIC DOCS), SRC-DOC-context-editing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-memory-tool (OFFICIAL ANTHROPIC DOCS), SRC-T78-steering-long-sessions (LEARNING MODULE), SRC-T12-how-context-affects-claude-s-performance-and-cos (LEARNING MODULE)*

### Practical example

Threshold compaction plus tool-result clearing, with the memory tool for facts that must survive. Python; beta names as verified on the date shown.

```python
import anthropic
client = anthropic.Anthropic()

response = client.beta.messages.create(
    model="claude-opus-5-5",
    max_tokens=8192,
    betas=["compact-2026-01-12", "context-management-2025-06-27"],
    tools=[{"type": "memory_20250818", "name": "memory"}, *project_tools],
    context_management={
        "edits": [
            # Drop stale tool results first, in big enough chunks to justify a cache rewrite.
            {"type": "clear_tool_uses_20250919",
             "trigger": {"type": "input_tokens", "value": 120000},
             "keep": {"type": "tool_uses", "value": 5},
             "clear_at_least": {"type": "input_tokens", "value": 20000},
             "exclude_tools": ["memory"]},
            # Then summarise the conversation if it still grows.
            {"type": "compact_20260112",
             "trigger": {"type": "input_tokens", "value": 300000},
             "instructions": "Keep open TODOs, file paths changed, and every decision with its reason."},
        ]
    },
    messages=messages,
)
```

Your memory handler must reject any path outside `/memories` (for example `/memories/../../secrets.env`); resolve paths canonically and check they stay inside the directory. Combining these two edits in one request is an [EDUCATIONAL INFERENCE]; confirm the current docs allow both strategies together before you rely on it.

*Sources: SRC-DOC-compaction-threshold (OFFICIAL ANTHROPIC DOCS), SRC-DOC-context-editing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-memory-tool (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Decision framework

Match the technique to what is breaking [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]:

| Symptom | First choice |
| --- | --- |
| Window fills during one long task | Compaction (on demand or threshold) |
| Old tool results dominate the tokens | Context editing (`clear_tool_uses`) or programmatic tool calling (D1-C07) |
| Agent forgets things between sessions | Memory tool / written memory |
| Detail lost after compaction | Custom compaction instructions; write key facts to memory before compaction |
| Cost high, content stable | Prompt caching |
| Everything loaded up front "just in case" | Just-in-time retrieval via tools |

What to remember vs look up: keep stable facts (project, preferences, decisions) in memory; look up volatile details (counts, quotes, prices) fresh. [LEARNING MODULE]

*Sources: SRC-T12-context-management (LEARNING MODULE), SRC-T12-how-context-affects-claude-s-performance-and-cos (LEARNING MODULE), SRC-DOC-compaction (OFFICIAL ANTHROPIC DOCS), SRC-DOC-context-editing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-memory-tool (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Compaction:** unlimited-feeling sessions, but lossy and occasionally drops a detail a later turn needed.
- **Context editing:** precise and predictable, but each clearing costs a cache write.
- **Memory tool:** survives sessions and compaction, but you own storage, size caps, expiry, sensitive-data filtering and path-traversal protection.
- **Starting a new session:** often the cheapest, fastest answer for an unrelated question late in a long conversation.

[OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-compaction (OFFICIAL ANTHROPIC DOCS), SRC-DOC-context-editing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-memory-tool (OFFICIAL ANTHROPIC DOCS), SRC-T12-how-context-affects-claude-s-performance-and-cos (LEARNING MODULE)*

### Exam decision signals

- "Agent loses an early instruction after long runs" → compaction dropped it; add compaction instructions or store it in memory / system prompt.
- "Hundreds of old search results in history" → clear tool uses (keep the last few).
- "Agent must remember a customer's preferences next week" → memory tool.
- "Cache hit rate dropped after enabling clearing" → expected; raise `clear_at_least`.
- "Managed Agents session hitting context limits" → compaction is already on there; look at what is filling the window.

*Sources: SRC-DOC-compaction-threshold (OFFICIAL ANTHROPIC DOCS), SRC-DOC-context-editing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-memory-tool (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Treating compaction as infinite memory. It is a lossy reset. [LEARNING MODULE]
- Running `/compact` with no instructions on a long Claude Code session. Tell it what to keep. [LEARNING MODULE]
- Writing volatile details to memory and serving them stale later. [LEARNING MODULE]
- Trusting memory paths from the model without validation. [OFFICIAL ANTHROPIC DOCS]
- Using tutorial-era beta names without checking: the on-demand compaction beta (`compact-2026-09-04`) is newer than the threshold one in the tutorial. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T12-how-context-affects-claude-s-performance-and-cos (LEARNING MODULE), SRC-T78-steering-long-sessions (LEARNING MODULE), SRC-DOC-memory-tool (OFFICIAL ANTHROPIC DOCS), SRC-DOC-compaction (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Threshold compaction: `compact_20260112`, beta `compact-2026-01-12`, default trigger 150k, min 50k.
- On-demand compaction: beta `compact-2026-09-04`, top-level `compaction`; preferred where available.
- Context editing: `clear_tool_uses_20250919`, `clear_thinking_20251015`, beta `context-management-2025-06-27`.
- Memory tool: `memory_20250818`, client-side, `/memories`, validate paths.
- Managed Agents: compaction always on.

*Sources: SRC-DOC-compaction (OFFICIAL ANTHROPIC DOCS), SRC-DOC-compaction-threshold (OFFICIAL ANTHROPIC DOCS), SRC-DOC-context-editing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-memory-tool (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. Compaction vs context editing? *Compaction summarizes; editing removes specific blocks by rule.*
2. Where does memory-tool data live? *In storage your application controls.*
3. Why does clearing tool results raise cost briefly? *It invalidates the cached prefix, so the next request writes a new cache.*

*Sources: SRC-DOC-compaction (OFFICIAL ANTHROPIC DOCS), SRC-DOC-context-editing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-memory-tool (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A research agent runs 300 web searches per task. By turn 200 most input tokens are old search results, and quality is dropping. Best first move?
*Answer:* Context editing to clear old tool results (keep the last few, clear in large chunks), possibly with programmatic tool calling so raw results never enter history.

**Check 2.** After enabling compaction, the agent sometimes forgets the customer's chosen deployment region. Two fixes?
*Answer:* Add compaction instructions that preserve decisions; and store the decision in memory (or the system prompt) so it does not depend on the summary.

*Sources: SRC-DOC-context-editing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-manage-tool-context (OFFICIAL ANTHROPIC DOCS), SRC-DOC-compaction-threshold (OFFICIAL ANTHROPIC DOCS), SRC-DOC-memory-tool (OFFICIAL ANTHROPIC DOCS)*

## D1-C07 · Cache-safe instruction changes and keeping large tool catalogs out of context

### What you need to know

The remaining parts of **Context and Memory Architecture**: cache-safe instruction changes mid-conversation, and tool-use techniques that keep large tool catalogs out of the context window. [EXAM GUIDE]

Anthropic's "Manage tool context" page names four approaches, each aimed at a different source of pressure [OFFICIAL ANTHROPIC DOCS]:

| Approach | Reduces | Fits |
| --- | --- | --- |
| Tool search | Tool definitions loaded up front | 10+ tools, most not needed every turn |
| Programmatic tool calling | `tool_result` round trips | Chains of calls that can run as one script |
| Prompt caching | Cost of repeated definitions | Stable tool definitions |
| Context editing | Old `tool_result` blocks | Long conversations |

*Sources: SRC-EG-p05 (EXAM GUIDE), SRC-DOC-manage-tool-context (OFFICIAL ANTHROPIC DOCS)*

### Why it matters

A typical multi-server setup (GitHub, Slack, Sentry, Grafana, Splunk) can consume about 55k tokens of tool definitions before Claude does any work, and tool-selection accuracy degrades once you exceed 30-50 tools. [OFFICIAL ANTHROPIC DOCS] In the tutorial's case study, one question answered by a classic tool loop took 42 requests and 1,124,799 input tokens; with programmatic tool calling it took 3 requests and 28,486 input tokens. [LEARNING MODULE]

Separately, editing the top-level `system` prompt or the `tools` array mid-conversation invalidates the prompt cache for the whole conversation, which can multiply cost for long sessions. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-tool-search (OFFICIAL ANTHROPIC DOCS), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-DOC-mid-conversation-system (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Developer concepts

- **Tool search tool:** mark tools `defer_loading: true` and include `tool_search_tool_regex_20251119` or `tool_search_tool_bm25_20251119`. Claude searches names, descriptions and argument names/descriptions; the API returns up to 5 matches by default as `tool_reference` blocks and expands them into full definitions. At least one tool must stay non-deferred. Typical reduction of definition tokens: over 85%. [OFFICIAL ANTHROPIC DOCS]
- **Programmatic tool calling (PTC):** Claude writes a script; the code execution tool runs it and calls your tools; only what the script prints returns to Claude. Tools opt in with `allowed_callers` naming the code-execution tool version; you send the `container` ID back on later requests. Fits independent lookups, not steps that need reasoning over each result. [LEARNING MODULE]
- **Prompt caching tool definitions:** put `cache_control` on the last tool to cache the whole list; changing any tool definition loses the cache. A deferred tool cannot carry `cache_control` (400 error). [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]
- **Mid-conversation system messages:** append `{"role": "system"}` to `messages` where a new instruction starts to apply, instead of editing the top-level `system`. The cached prefix stays intact. Not available on Claude Sonnet 5. Managed Agents equivalent: a `system.message` event. [OFFICIAL ANTHROPIC DOCS]
- **Mid-conversation tool changes:** `tool_addition` / `tool_removal` blocks inside a system message add or withdraw tools without editing `tools` (beta headers `inline-tools-2026-09-15` or `mid-conversation-tool-changes-2026-07-01`, depending on platform). [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-tool-search (OFFICIAL ANTHROPIC DOCS), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS), SRC-DOC-mid-conversation-system (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

**Why the order of the request matters for caching:** the cache key is the request prefix. `tools` sits before `system`, which sits before `messages`. Any change early in that order invalidates everything after it. So: keep `tools` and `system` stable, add new instructions *later* in the message list, and add or remove tools with `tool_addition` / `tool_removal` instead of rewriting the array. [OFFICIAL ANTHROPIC DOCS]

**Placement rules for mid-conversation system messages:** a content-carrying system message cannot be the first entry in `messages`; it must follow a `user` turn (including one carrying `tool_result` blocks) or an assistant turn ending in a server tool result. Don't edit or remove one after it was sent; that invalidates the cache from that point. [OFFICIAL ANTHROPIC DOCS]

**Recommended rollout for a high-volume agent** [OFFICIAL ANTHROPIC DOCS]:
1. Cache tool definitions from the start (cache writes carry a 25% markup that pays back on the second hit).
2. Add tool search at 10+ tools or when baseline context becomes noticeable.
3. Add context editing when conversations run long enough that early results stop mattering.
4. Consider PTC for repetitive chains of small, independent calls.

*Sources: SRC-DOC-mid-conversation-system (OFFICIAL ANTHROPIC DOCS), SRC-DOC-manage-tool-context (OFFICIAL ANTHROPIC DOCS)*

### Practical example

Defer a large catalog behind tool search, cache the always-loaded tools, and inject a new policy mid-conversation without breaking the cache. TypeScript; versions as verified.

```typescript
import Anthropic from "@anthropic-ai/sdk";
const client = new Anthropic();

const tools = [
  { type: "tool_search_tool_bm25_20251119", name: "tool_search_tool_bm25" },
  { ...createTicketTool, cache_control: { type: "ephemeral" } },      // always loaded, cache point
  ...crmTools.map(t => ({ ...t, defer_loading: true })),               // 60 tools, loaded on demand
  ...billingTools.map(t => ({ ...t, defer_loading: true })),
];

messages.push({
  role: "system",   // appended after a user turn; top-level `system` and `tools` stay unchanged
  content: "From now on, this customer is under a legal hold: do not delete or modify any records.",
});

const response = await client.messages.create({
  model: "claude-opus-5-5",
  max_tokens: 4096,
  system: SUPPORT_SYSTEM_PROMPT,   // unchanged, still cached
  tools,
  messages,
});
```

Note: a deferred tool cannot also carry `cache_control`, so the cache point sits on a non-deferred tool. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-tool-search (OFFICIAL ANTHROPIC DOCS), SRC-DOC-mid-conversation-system (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Decision framework

- **Many tools, few used per turn** → tool search.
- **Many small independent lookups in a row** → programmatic tool calling.
- **Stable large definitions, high request volume** → prompt caching (start here; it's one line).
- **Old results bloating history** → context editing.
- **New instruction mid-session** → mid-conversation system message, not a `system` edit.
- **Tool needs to appear or disappear mid-session** → `tool_addition` / `tool_removal`, or start it deferred.
- **Too many tools across unrelated domains even with search** → split into specialized agents (D1-C01).

[OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-manage-tool-context (OFFICIAL ANTHROPIC DOCS), SRC-DOC-mid-conversation-system (OFFICIAL ANTHROPIC DOCS), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Tool search:** large context savings and better selection; costs an extra turn of latency to look up a tool, and depends on good names and descriptions. [OFFICIAL ANTHROPIC DOCS]
- **PTC:** huge token savings on independent lookups; code execution time is billed separately, it doesn't support `strict: true` tools or `disable_parallel_tool_use`, and it helps little when each step needs reasoning. [LEARNING MODULE]
- **Caching:** big savings on repeated prefixes; any definition change resets it, and prefixes below the minimum are silently not cached. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]
- **Mid-conversation system messages:** cache-safe; but they must follow placement rules and are model-dependent. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-tool-search (OFFICIAL ANTHROPIC DOCS), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS), SRC-DOC-mid-conversation-system (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Exam decision signals

- "50+ MCP tools, 55k tokens before the first word, wrong tool picked" → tool search with `defer_loading`.
- "41 sequential lookups, each result re-sent every turn" → programmatic tool calling.
- "Cost spiked after we started updating the system prompt each turn" → mid-conversation system messages.
- "Adding a tool mid-session reset our cache" → `tool_addition` or deferred loading.
- "400 error after adding cache_control" → it was on a deferred tool.

*Sources: SRC-DOC-tool-search (OFFICIAL ANTHROPIC DOCS), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-DOC-mid-conversation-system (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Deferring **every** tool. At least one must stay non-deferred (normally the search tool). [OFFICIAL ANTHROPIC DOCS]
- Using the tutorial's caching minimum. The tutorial says 1,024 tokens on Sonnet 5; Anthropic's current docs give 512 tokens on current models (verified 2026-12-08). Check before quoting numbers. [OFFICIAL ANTHROPIC DOCS]
- Reading `input_tokens` as the total when caching is on. True total = `input_tokens` + `cache_read_input_tokens` + `cache_creation_input_tokens`. [LEARNING MODULE]
- Putting a content-carrying system message first in `messages`. Use top-level `system` for start-of-conversation instructions. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-tool-search (OFFICIAL ANTHROPIC DOCS), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-DOC-mid-conversation-system (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Must-remember facts

- Four tool-context approaches: tool search, PTC, caching, context editing.
- Tool search: `defer_loading: true`; regex or BM25 variant `_20251119`; up to 5 results default.
- Selection degrades past roughly 30-50 tools.
- Request prefix order: tools → system → messages. Change early = invalidate later.
- Mid-conversation `role: "system"` messages keep the cache; not on Sonnet 5.

*Sources: SRC-DOC-manage-tool-context (OFFICIAL ANTHROPIC DOCS), SRC-DOC-tool-search (OFFICIAL ANTHROPIC DOCS), SRC-DOC-mid-conversation-system (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. Which approach reduces round trips, not definitions? *Programmatic tool calling.*
2. What blocks does tool search return? *`tool_reference` blocks, expanded by the API.*
3. How do you add a tool mid-session without breaking the cache? *A `tool_addition` block in a system message (or a deferred tool).*

*Sources: SRC-DOC-manage-tool-context (OFFICIAL ANTHROPIC DOCS), SRC-DOC-tool-search (OFFICIAL ANTHROPIC DOCS), SRC-DOC-mid-conversation-system (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A support agent has 70 tools from five MCP servers. It's slow and often calls `crm_update_contact` when it should call `marketing_update_contact`. Two complementary fixes?
*Answer:* Tool search with deferred loading so only relevant tools load; and clearer, distinct tool names and descriptions (or split by domain into specialized agents).

**Check 2.** Your app adds a compliance instruction to the top-level `system` prompt halfway through long sessions, and costs doubled. Fix?
*Answer:* Append the instruction as a mid-conversation system message instead, so the cached prefix (tools and system) stays unchanged. Check the model supports it.

*Sources: SRC-DOC-tool-search (OFFICIAL ANTHROPIC DOCS), SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS), SRC-DOC-mid-conversation-system (OFFICIAL ANTHROPIC DOCS)*

