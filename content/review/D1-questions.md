# CCDV-P Phase 4 review copy: D1 Advanced Agent Architecture and Orchestration questions

Generated from `data/questions.json`. The JSON is the source of truth. All questions are original and have status **draft** until approved; none is an Exam Guide sample item.

**25 questions.** Difficulty: {'intermediate': 11, 'foundation': 6, 'advanced': 8}. Type: {'single': 21, 'multiple': 4}. Correct-answer positions (single-answer): {'A': 5, 'B': 5, 'C': 5, 'D': 6}. Hinge on time-sensitive facts (kept out of scored mocks): 3.


## D1-C01 Multi-agent orchestration: when to split work across agents


### Q-D1-0001 (intermediate, Choose ONE)

An insurer built a claims-automation system from four agents named Planner, Coder, Tester and Reviewer. Each agent passes a summary to the next. The system costs about six times more than the single-agent prototype, takes longer, and the Reviewer often misses details that the Planner found early on.

**What is the most effective change to the architecture?**

- **A.** Run every agent on the largest available model so that the summaries keep more detail.
- **B.** Add a coordinator agent that relays each role agent's full transcript to the next role so that no detail is lost between stages.
- **C.** Start each role agent as a fork of the previous one so it inherits the whole conversation history.
- **D.** Re-split by context: keep the dependent build work in one agent and add a verification subagent.

<details><summary>Answer: D</summary>

- ❌ **A**: A stronger model does not fix information lost at a boundary that should not exist, and it raises cost.
- ❌ **B**: This adds another agent and more duplicated context, raising cost further. The problem is the role-based split, not the lack of a relay.
- ❌ **C**: Forking every step removes the context isolation that is the main benefit of subagents and makes each handoff even more expensive.
- ✅ **D**: Anthropic's guidance is to split by context, not job title. Dependent steps lose information at every summary handoff; a fresh verifier needs little context and gives an unbiased check.

**Explanation.** Role-based pipelines ("planner, coder, tester, reviewer") split dependent work across context boundaries, so key observations are lost in summaries while token use rises 3 to 10 times. Split only where context can be isolated; a verification subagent is one of the few splits that reliably pays off.

**Developer decision.** Whether a multi-agent split is justified, and where the boundary belongs.

**Exam lesson.** Split by context, not by job title. Collapse dependent stages; keep subagents for isolation, parallelism, specialization or verification.

**Sources.** SRC-EG-p04 (EXAM GUIDE); SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS); SRC-T12-using-subagents-effectively (LEARNING MODULE)

</details>


### Q-D1-0002 (foundation, Choose ONE)

A compliance team needs an assistant that checks a new product against 12 independent regulatory databases. Each lookup is unrelated to the others, and the final answer must combine all 12 findings into one report.

**Which orchestration pattern fits best?**

- **A.** A single agent that queries the databases one after another in the same conversation.
- **B.** Parallel fan-out: one worker per database, with the orchestrator merging the 12 findings.
- **C.** An evaluator-optimizer loop where one call drafts the report and another critiques it until it passes.
- **D.** Parallel voting: run the same full check several times and keep the majority answer.

<details><summary>Answer: B</summary>

- ❌ **A**: It works, but it is slower, and twelve sets of raw results accumulate in one context window even though no step depends on another.
- ✅ **B**: Independent subtasks with a merge step are the textbook case for parallel fan-out with sectioning. Each worker keeps its search results out of the others' context.
- ❌ **C**: Evaluator-optimizer refines one output against clear criteria. It does not address gathering twelve independent inputs.
- ❌ **D**: Voting repeats the same task for confidence. Here the subtasks are different from each other, which is sectioning.

**Explanation.** Anthropic describes two parallelization variants: sectioning (different independent subtasks) and voting (the same task repeated). Independent lookups whose results are merged call for sectioning, run by an orchestrator.

**Developer decision.** Choosing between sequential, parallel-sectioning and parallel-voting patterns.

**Exam lesson.** Independent subtasks plus a merge step → fan-out/fan-in with sectioning.

**Sources.** SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS); SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D1-0003 (advanced, Choose 2)

A platform team moved its research assistant to the Claude Agent SDK with subagents enabled. One user prompt produced a tree of 40 agents and an unexpected bill. The team wants this to be impossible in future without losing the ability to delegate.

**Which TWO controls should they configure?**

- **A.** Cap how deep and how many subagents can be spawned, using the SDK's limits.
- **B.** Set a hard spending cap for each run with the SDK's `max_budget_usd` option.
- **C.** Make every subagent a fork so that it can see what the others are already doing.
- **D.** Add a clear rule to the orchestrator's system prompt limiting it to a small number of subagents per request.
- **E.** Remove the structured output format from the subagents so they finish faster.

<details><summary>Answer: A, B</summary>

- ✅ **A**: Newer models delegate readily. Depth and concurrency caps bound the shape of the agent tree deterministically.
- ✅ **B**: A budget cap stops the run when spend reaches a limit, whatever the prompt or model decides.
- ❌ **C**: Forks copy the parent conversation into each worker, which increases tokens per agent and does nothing to limit the number of agents.
- ❌ **D**: A prompt instruction is advisory. It may reduce spawning but cannot guarantee a limit.
- ❌ **E**: The output format is what tells a subagent when it is done. Removing it tends to make workers run longer.

**Explanation.** Unbounded fan-out is a known multi-agent failure. The Agent SDK provides deterministic limits: spawn depth (default 3), concurrency, and `max_budget_usd`. Prompt wording does not enforce anything.

**Developer decision.** Bounding a multi-agent system with enforced limits rather than instructions.

**Exam lesson.** Multi-agent designs need explicit depth, concurrency and budget caps.

**Sources.** SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS); SRC-DOC-agent-sdk-subagents (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D1-0004 (advanced, Choose ONE)

A telecom's customer-service agent has 45 tools covering CRM, billing, marketing campaigns and messaging. Tool search is already enabled, so only a handful of definitions load per turn. The agent still confuses similar operations, for example issuing a billing refund when a CRM goodwill credit was intended. Each area also has its own policies, written in separate long sections of one system prompt.

**What should the team do next?**

- **A.** Consolidate all 45 tools into a single MCP server so that names, descriptions and auth share one consistent namespace.
- **B.** Merge the similar tools into one generic `perform_action` tool with a free-text action field.
- **C.** Route each request to a specialized agent per domain with its own tools and policy.
- **D.** Raise the number of tool search results returned per query from 5 to 20.

<details><summary>Answer: C</summary>

- ❌ **A**: Where tools are hosted does not change how the model chooses among them.
- ❌ **B**: A free-text action removes the schema that distinguishes the operations, making mistakes harder to detect, not easier to avoid.
- ✅ **C**: Tools from unrelated domains, confusion between similar operations and domain-specific policy are the documented signals that specialization will help, and tool search alone has not fixed it.
- ❌ **D**: Loading more candidate tools per turn adds similar-looking options and makes confusion more likely.

**Explanation.** Tool search reduces the tokens spent on definitions, but it does not separate unrelated domains or their policies. When an agent mixes up similar operations across domains, give each domain its own agent with focused tools and prompt.

**Developer decision.** Telling apart a token problem (tool search) from a selection and policy problem (specialization).

**Exam lesson.** Many tools across unrelated domains with confusion between similar operations → specialized agents.

**Sources.** SRC-DOC-multi-agent-when-how (OFFICIAL ANTHROPIC DOCS); SRC-DOC-manage-tool-context (OFFICIAL ANTHROPIC DOCS)

</details>


## D1-C02 Designing the agent boundary: delegation contracts and inter-agent failures


### Q-D1-0005 (foundation, Choose ONE)

A logistics company added a code-research subagent in Claude Code. It often runs for many minutes, reads far more files than needed, and returns a long, loosely organised essay that the main thread has to sift through.

**Which single change is most likely to fix this?**

- **A.** Give the subagent a structured output format with fixed sections.
- **B.** Raise the subagent's maximum turns so it can finish its exploration.
- **C.** Start the subagent as a fork so it knows what the main thread already found.
- **D.** Give the subagent more tools so it can find answers faster.

<details><summary>Answer: A</summary>

- ✅ **A**: The tutorials call the output format the most important improvement: it tells the worker what done looks like, so it stops when the sections are filled.
- ❌ **B**: This allows even longer runs, which is the opposite of the fix.
- ❌ **C**: A fork carries the whole conversation into the worker, which costs context and still gives it no definition of done.
- ❌ **D**: More tools widen what it can do but give it no stopping condition. Research subagents should stay read-only and minimal.

**Explanation.** A defined output format acts as the subagent's definition of done, which stops long, open-ended runs and makes the report easy for the parent to use.

**Developer decision.** Designing the output contract at an agent boundary.

**Exam lesson.** Output format = stopping condition. Long-running, rambling subagents usually lack one.

**Sources.** SRC-T12-designing-effective-subagents (LEARNING MODULE)

</details>


### Q-D1-0006 (intermediate, Choose ONE)

A retail engineering team uses a test-investigation subagent. Each time it runs, it figures out that the integration tests need a local Redis container and the `--runInBand` flag. The main thread never hears about this, so the next subagent run, and the main thread itself, rediscover it from scratch.

**What is the best change to the subagent design?**

- **A.** Run the subagent on a larger model so it finds the setup faster.
- **B.** Add an "Obstacles encountered" section to the subagent's output format.
- **C.** Make the subagent a fork so it shares the parent's memory of earlier runs.
- **D.** Remove the subagent and run the integration tests directly in the main thread, where the setup knowledge will naturally persist.

<details><summary>Answer: B</summary>

- ❌ **A**: It might find it faster, but the knowledge still stays inside the subagent's transcript and is lost to the parent.
- ✅ **B**: Obstacle reporting is one of the four design rules for subagents. It carries setup discoveries back across the boundary so they are not rediscovered.
- ❌ **C**: A fork copies the parent's conversation in; it does not send the subagent's discoveries back out.
- ❌ **D**: This floods the main context with test output and gives up the isolation the subagent provides.

**Explanation.** Only the subagent's final report crosses the boundary. If the report format has no place for obstacles and workarounds, the parent never learns them. An obstacles section fixes that.

**Developer decision.** What a worker must return so the coordinator does not repeat work.

**Exam lesson.** Main thread keeps re-solving the same setup problem → add obstacle reporting to the output contract.

**Sources.** SRC-T12-designing-effective-subagents (LEARNING MODULE)

</details>


### Q-D1-0007 (intermediate, Choose ONE)

In Claude Code, a fintech team's main session invokes the `secure-coding` skill at the start of each task. The custom `pr-reviewer` subagent that the main session spawns keeps ignoring those standards.

**What explains this, and what is the fix?**

- **A.** Subagents only load skills from user scope; move the skill from the project to each developer's home directory.
- **B.** Set the subagent to the same model as the main session so it follows the same instructions.
- **C.** Fresh subagents don't inherit invoked skills; preload it via the subagent's `skills` field.
- **D.** Switch to the built-in Explore agent, which preloads the parent's skills automatically.

<details><summary>Answer: C</summary>

- ❌ **A**: Scope is not the issue. The subagent does not inherit what the parent invoked, wherever the skill lives.
- ❌ **B**: Model choice does not transfer invoked skills across the boundary.
- ✅ **C**: Fresh subagents start from their own prompt and the task description. Custom subagents can preload skills named in their `skills` field.
- ❌ **D**: Built-in agents such as Explore and Plan do not preload skills. Only custom subagents list skills to preload.

**Explanation.** Skills that the parent invoked are not visible to a fresh subagent. A custom subagent can preload skills listed in its `skills` field; built-in agents do not preload skills.

**Developer decision.** Deciding what context crosses a subagent boundary and how to pass it deliberately.

**Exam lesson.** Subagents do not inherit invoked skills. Preload with `skills` (custom subagents only).

**Sources.** SRC-T12-designing-effective-subagents (LEARNING MODULE); SRC-T12-sharing-skills (LEARNING MODULE); SRC-DOC-agent-sdk-subagents (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D1-0008 (advanced, Choose 2)

A bank's review subagent has the tools Read, Grep, Glob, Bash, Edit and Write. Its description is simply "Reviews code". The parent usually delegates with "review the changes", without saying which files. Last week the reviewer rewrote a function itself instead of reporting the problem.

**Which TWO changes best fix the boundary?**

- **A.** Remove Edit and Write, keeping Bash for `git diff`.
- **B.** Turn the reviewer into a fork so it sees the whole conversation and can work out which files changed.
- **C.** Add "You are a senior security engineer" to the reviewer's prompt.
- **D.** Remove Bash as well, so the reviewer can only read files.
- **E.** Add to the description: "You must tell the agent precisely which files to review."

<details><summary>Answer: A, E</summary>

- ✅ **A**: Least privilege: a reviewer reports and does not modify. It still needs Bash to inspect diffs.
- ❌ **B**: This trades a clear task description for a large copied context, raising cost, and still leaves write tools in place.
- ❌ **C**: An expert persona adds nothing the main thread lacks and does not change tools or inputs.
- ❌ **D**: That is over-restrictive: the reviewer needs Bash for `git diff` to see what changed.
- ✅ **E**: The parent uses the description both to choose the subagent and to write its task prompt, so this makes the parent pass a file list.

**Explanation.** Two of the four subagent design rules apply here: least-privilege tools, and a specific description. The description shapes both when the parent picks the subagent and what the parent tells it.

**Developer decision.** Setting tool access and the delegation prompt at an agent boundary.

**Exam lesson.** Reviewer = Read/Grep/Glob plus Bash for diffs, no Edit/Write. Sharpen the description to shape the parent's prompt.

**Sources.** SRC-T12-designing-effective-subagents (LEARNING MODULE); SRC-T12-using-subagents-effectively (LEARNING MODULE)

</details>


## D1-C03 Human-in-the-loop and approval flows in agent systems


### Q-D1-0009 (foundation, Choose ONE · time-sensitive)

A team runs a Claude Managed Agents session that uses a third-party MCP toolset for ticketing. The session regularly stops making progress and shows as idle, although the task is not finished. Developers assume it has crashed.

**What should they check first?**

- **A.** Whether `stop_reason.type` is `requires_action`, since MCP toolsets ask by default.
- **B.** Whether the MCP server timed out, because timeouts leave sessions permanently idle.
- **C.** Whether the network connection dropped, because a dropped stream ends the session.
- **D.** Whether the context window is full, because Managed Agents stop when they run out of context.

<details><summary>Answer: A</summary>

- ✅ **A**: MCP toolsets default to `always_ask`. The session pauses with `requires_action` and lists the blocking events in `stop_reason.event_ids`.
- ❌ **B**: A tool error comes back as a result the agent can react to. An idle session waiting on you is shown by `requires_action`.
- ❌ **C**: Event history is kept on the server. A dropped stream does not end the session; you reconnect and list past events.
- ❌ **D**: Compaction is always on in Managed Agents, so a full window is not the usual cause of an idle pause.

**Explanation.** Idle is not the same as done. In Managed Agents, `session.status_idle` with `stop_reason.type: requires_action` means the session is waiting for your approval or input, and MCP toolsets ask by default.

**Developer decision.** Reading session state correctly before treating a pause as a failure.

**Exam lesson.** MCP toolsets default to `always_ask`; idle + `requires_action` = waiting for you.

**Sources.** SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS); SRC-DOC-ma-events (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D1-0010 (intermediate, Choose ONE)

A wealth-management firm is building an agent that drafts client emails. Compliance requires that no email reaches a client without a named adviser approving it. All other agent tools, such as reading the CRM, should run without interruption.

**Which control best meets this requirement?**

- **A.** Add a prominent instruction to the system prompt: "Always obtain a named adviser's approval before sending any client email."
- **B.** Write a skill describing the firm's email-approval policy and enable it for the agent.
- **C.** Set the email tool's permission policy to `auto` so the server decides when approval is needed.
- **D.** Gate the send tool with `always_ask` (or your own approval-checked custom tool).

<details><summary>Answer: D</summary>

- ❌ **A**: A prompt instruction is advisory. A compliance requirement needs a control that cannot be skipped.
- ❌ **B**: Skills make good behaviour likely but do not enforce it.
- ❌ **C**: With `auto`, the server may run the call without asking, which does not guarantee approval for every email.
- ✅ **D**: Approval is enforced at the risky action itself, outside the model's discretion, while read-only tools stay at `always_allow`.

**Explanation.** Approvals belong in tool permission policy or your own application code, at the external, irreversible action. Prompts and skills are advisory, and `auto` does not guarantee a human sees every call.

**Developer decision.** Placing a human approval gate where it is enforced and least disruptive.

**Exam lesson.** Irreversible or external actions → `always_ask` (or your own gated tool), not a prompt rule.

**Sources.** SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS); SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE)

</details>


### Q-D1-0011 (advanced, Choose ONE · time-sensitive)

At 10:00 an operations lead changed an agent's MCP toolset permission policy from `always_allow` to `always_ask` after an incident. A session that started at 09:30 is still calling the MCP tools without asking, while sessions started after 10:00 pause correctly.

**What explains this, and what should the lead do?**

- **A.** Running sessions keep the configuration they started with; stop and restart the 09:30 session.
- **B.** Policy changes take up to 24 hours to propagate; wait for the change to reach the running session.
- **C.** The prompt cache still holds the old policy; clear the cache to apply the change.
- **D.** `always_ask` applies only to the built-in agent toolset; MCP toolsets need a different setting.

<details><summary>Answer: A</summary>

- ✅ **A**: Policy changes apply to new sessions. A session already running keeps its starting configuration.
- ❌ **B**: There is no propagation delay to wait out. New sessions already show the new behaviour; the old one keeps its starting configuration.
- ❌ **C**: Permission policy is not part of the prompt cache. The running session's configuration is a snapshot from when it started.
- ❌ **D**: MCP toolsets support the same permission policies and in fact default to `always_ask`.

**Explanation.** Managed Agents sessions snapshot their toolset configuration at start. After tightening a policy during an incident, running sessions must be stopped and restarted for the change to apply.

**Developer decision.** Rolling out a safety change to agents that are already running.

**Exam lesson.** Running sessions keep their starting configuration; policy changes affect new sessions.

**Sources.** SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS)

</details>


## D1-C04 Durable execution: sessions, checkpoints and resumability


### Q-D1-0012 (intermediate, Choose ONE)

A SaaS company runs a Claude Agent SDK agent on serverless workers. When a user returns to a conversation, the request often lands on a different worker, and resuming by session ID fails because the session cannot be found.

**What is the most robust fix?**

- **A.** Fork the session on every request so each worker has its own copy.
- **B.** Switch from resume to continue so the SDK finds the most recent session automatically.
- **C.** Increase the worker's memory so the session stays loaded between requests.
- **D.** Attach a shared session store, or seed a fresh session from the app's own state.

<details><summary>Answer: D</summary>

- ❌ **A**: A fork still needs the original session file on the host. It does not solve the missing-file problem.
- ❌ **B**: Continue also looks on the local host, and in a multi-user app it can pick up another user's session.
- ❌ **C**: Serverless workers are ephemeral and requests move between them; memory size does not make state shared.
- ✅ **D**: Session files are local to the host. A session store makes them available everywhere; seeding a fresh session from application state is often more robust.

**Explanation.** Agent SDK sessions are stored locally. On ephemeral or multiple hosts, attach a session store, move the session file, or start a fresh session seeded with the results you need.

**Developer decision.** Choosing a state strategy that matches the hosting model.

**Exam lesson.** Ephemeral hosts → session store or seed fresh sessions from app state.

**Sources.** SRC-DOC-agent-sdk-sessions (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D1-0013 (foundation, Choose ONE)

A multi-tenant HR assistant built on the Agent SDK uses the "continue" option to carry on conversations. Testers report that users sometimes see answers that refer to another employee's earlier questions.

**What should the developers change?**

- **A.** Fork the most recent session for each new request so every user works on an isolated copy of the conversation.
- **B.** Store each user's session ID and resume that specific session every time.
- **C.** Turn on compaction so older turns from other users are summarized away.
- **D.** Clear the prompt cache whenever the application switches from one user's request to another's.

<details><summary>Answer: B</summary>

- ❌ **A**: Forking the most recent session copies whichever user's conversation happens to be latest, so the leak continues.
- ✅ **B**: Continue picks up the most recent session in the directory, which in a shared app can belong to another user. Resume by ID is the multi-user pattern.
- ❌ **C**: Compaction shortens history; it does not separate users.
- ❌ **D**: Caching does not mix conversations. The wrong session is being loaded.

**Explanation.** Continue resumes the latest session in the directory. Multi-user applications must resume by a stored session ID.

**Developer decision.** Session identity in multi-user agent applications.

**Exam lesson.** Continue = latest session; resume = by ID. Use resume in multi-user apps.

**Sources.** SRC-DOC-agent-sdk-sessions (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D1-0014 (intermediate, Choose ONE)

During a Claude Code session, Claude edited two source files with its file tools and changed a YAML config file with a `sed` command. The developer used `/rewind` and restored both code and conversation to an earlier checkpoint. The source files were restored, but the YAML change is still there.

**Why, and what should the team rely on for such changes?**

- **A.** YAML files are excluded from checkpoints by default; add them to `.worktreeinclude`.
- **B.** Rewind restores only the files changed in the most recent prompt, so older edits need a second rewind.
- **C.** Checkpoints don't capture shell-command edits; use Git for those.
- **D.** The checkpoint was older than the 100-checkpoint retention limit.

<details><summary>Answer: C</summary>

- ❌ **A**: `.worktreeinclude` copies git-ignored files into new worktrees and has nothing to do with checkpoints.
- ❌ **B**: Rewind restores the state at the checkpoint you choose. The source files from the same point were restored; the difference is how the YAML file was changed.
- ✅ **C**: Bash-only file changes are not captured by checkpoints. Git covers everything, so commit before risky operations.
- ❌ **D**: The source files from the same checkpoint were restored, so retention is not the cause.

**Explanation.** Claude Code creates a checkpoint per prompt and restores edits made through its file tools. Changes made by Bash commands, and most subagent edits, are not captured, so Git remains the safety net.

**Developer decision.** Knowing what each recovery mechanism actually covers.

**Exam lesson.** Checkpoints miss Bash-only and most subagent edits; use Git.

**Sources.** SRC-DOC-checkpointing (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D1-0015 (advanced, Choose 2)

A team runs a weeks-long legacy-database migration agent. It must survive process restarts, and next month the team plans to move it to a newer model version without losing decisions already made (column mappings, skipped tables and why).

**Which TWO design choices best meet these needs?**

- **A.** Pin agent and model versions, and re-run evaluations before switching models.
- **B.** Keep one session open for the whole migration and rely on compaction to keep it within the context window.
- **C.** Persist decisions and progress to memory or a database, and seed new sessions from it.
- **D.** Rely on resuming the session, which restores both the conversation and the workspace files.
- **E.** Store the decisions only in the system prompt of the current session.

<details><summary>Answer: A, C</summary>

- ✅ **A**: Pinning keeps behaviour stable; evaluations show whether the new model handles the same work before it takes over.
- ❌ **B**: Compaction is lossy and keeps the gist, not every decision. It is not a durable store.
- ✅ **C**: Durable knowledge must live outside the conversation so it survives restarts, compaction and model changes.
- ❌ **D**: SDK sessions persist the conversation, not the file system. Workspace files need Git or snapshots.
- ❌ **E**: The current session's prompt does not reach new sessions or survive a restart unless it is stored elsewhere.

**Explanation.** Conversation, workspace and durable knowledge survive differently. Long-running agents that must survive restarts and model changes keep their decisions in memory or a database and pin versions while evaluating upgrades.

**Developer decision.** Separating conversation state from durable knowledge for long-running agents.

**Exam lesson.** Sessions persist conversation only; durable decisions belong in memory or app state; pin versions and evaluate before upgrading.

**Sources.** SRC-EG-p04 (EXAM GUIDE); SRC-DOC-agent-sdk-sessions (OFFICIAL ANTHROPIC DOCS); SRC-DOC-memory-tool (OFFICIAL ANTHROPIC DOCS); SRC-T12-building-your-first-managed-agent (LEARNING MODULE)

</details>


## D1-C05 Architecture selection at scale: workflow or agent, and which harness


### Q-D1-0016 (intermediate, Choose ONE)

An accounts-payable agent processes supplier invoices. Production data for the last quarter shows that 85% of invoices follow the same three steps (extract, validate against the purchase order, post to the ERP). On those invoices the agent sometimes loops and costs four times more than expected. The remaining 15% are messy exceptions that genuinely need judgment.

**What should the team do?**

- **A.** Split the agent into extraction, validation and posting agents that hand off to each other.
- **B.** Keep the agent for all invoices and upgrade it to a stronger model to stop the loops.
- **C.** Turn the standard three-step path into a workflow and route only the exceptions to the agent.
- **D.** Wrap every invoice in an evaluator-optimizer loop so a second model checks each result.

<details><summary>Answer: C</summary>

- ❌ **A**: That is a role-based multi-agent split of a predictable sequence, adding tokens and handoff losses.
- ❌ **B**: A stronger model may loop less but still pays agent overhead on work that has fixed steps.
- ✅ **C**: When steps can be written down, a workflow is cheaper and more reliable. Routing keeps agentic handling for the inputs that need it.
- ❌ **D**: This adds calls to every invoice without addressing why a predictable path is being handled agentically.

**Explanation.** Anthropic's guidance is to use the simplest pattern that works. Production data showing a predictable majority path is the signal to move that path to a workflow and keep the agent for the exceptions.

**Developer decision.** Evolving a running system between agentic and workflow patterns using production data.

**Exam lesson.** If you can write the steps down, use a workflow. Let cost, reliability and quality data drive the decision.

**Sources.** SRC-EG-p05 (EXAM GUIDE); SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D1-0017 (foundation, Choose ONE)

A utility company receives support tickets that fall into three categories: billing, outages and legal complaints. Each category needs a different prompt and set of tools. The categories are easy to tell apart from the ticket text.

**Which workflow pattern fits?**

- **A.** Routing: classify each ticket and send it to its category's prompt and tools.
- **B.** Orchestrator-workers: a central model breaks each ticket into subtasks it cannot predict in advance.
- **C.** Parallel voting: run each ticket through all three prompts and keep the majority result.
- **D.** Evaluator-optimizer: one call drafts a reply and another critiques it in a loop.

<details><summary>Answer: A</summary>

- ✅ **A**: Routing classifies input and directs it to a specialized follow-up, which is exactly this case.
- ❌ **B**: The categories are known and stable, so the subtasks are predictable; orchestrator-workers adds unnecessary complexity.
- ❌ **C**: Voting repeats one task for confidence. Running every ticket through every category wastes calls.
- ❌ **D**: This improves an output against criteria; it does not send different inputs to different handlers.

**Explanation.** Routing is the workflow pattern for classifying input and handing it to a specialized prompt or model.

**Developer decision.** Matching a predictable branching problem to the right workflow pattern.

**Exam lesson.** Distinct, recognizable input categories with different handling → routing.

**Sources.** SRC-DOC-building-effective-agents (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D1-0018 (intermediate, Choose ONE)

A software consultancy wants agents that perform hours-long, file-heavy code migrations for clients. Runs must survive dropped client connections, and the team does not want to build or operate sandbox infrastructure or host the agent loop.

**Which harness fits best?**

- **A.** The SDK tool runner in a serverless function that scales automatically with client demand.
- **B.** The Claude Agent SDK running in the team's own Kubernetes cluster.
- **C.** The Messages API with the team's own tool loop, giving full control over retries and state.
- **D.** Claude Managed Agents, with Anthropic hosting the loop and sandbox.

<details><summary>Answer: D</summary>

- ❌ **A**: The tool runner simplifies the tool loop for short calls; it does not provide hosted, hours-long, resumable sessions.
- ❌ **B**: The SDK provides the agent loop as a library, but the team would still host and sandbox it.
- ❌ **C**: This gives full control but leaves hosting, sandboxing and resumability to the team, which is what they want to avoid.
- ✅ **D**: Managed Agents fits long, file-heavy runs that must survive interruptions when the team does not want to host the loop or sandbox.

**Explanation.** Harness choice follows hosting and durability needs: own loop or tool runner for fine control, Agent SDK to embed Claude Code's loop, Managed Agents when Anthropic should host a long-running, resumable loop and sandbox.

**Developer decision.** Selecting an agent harness from operational requirements.

**Exam lesson.** Long, file-heavy, must survive hiccups, don't want to host it → Managed Agents.

**Sources.** SRC-EG-p05 (EXAM GUIDE); SRC-T12-building-your-first-managed-agent (LEARNING MODULE)

</details>


### Q-D1-0019 (advanced, Choose 2)

A company with 60 repositories wants two things. First, a rule that Claude Code must never commit files containing secrets must hold for every developer without exception. Second, the platform team's review subagents and coding-standard skills should be reusable across all repositories without copying them by hand.

**Which TWO approaches meet these goals?**

- **A.** Ask each developer to copy the skills into their personal skills folder.
- **B.** Write a skill describing the secrets policy and rely on Claude to apply it.
- **C.** Package the shared subagents and skills as a plugin for every repository.
- **D.** Add the secrets rule to each repository's CLAUDE.md.
- **E.** A hook delivered through managed settings, backed by a required CI check.

<details><summary>Answer: C, E</summary>

- ❌ **A**: Manual copies drift and are not governed, which is what a plugin avoids.
- ❌ **B**: Skills are advisory; a rule that must always hold needs a hook or required check.
- ✅ **C**: A plugin bundles skills, subagents, hooks and MCP configuration into one installable unit for cross-repository reuse.
- ❌ **D**: CLAUDE.md is advisory and can be edited per repository, so it cannot guarantee the rule holds.
- ✅ **E**: Managed settings have the highest priority, and a hook plus a required check enforce the rule deterministically, including for changes made by shell commands.

**Explanation.** Rules that must hold need deterministic enforcement (hooks, required checks) at the highest settings level. Reuse across repositories is what plugins are for.

**Developer decision.** Choosing standards and enforcement mechanisms for a team's agent setup.

**Exam lesson.** Skill = advisory; hook/CI = enforced; managed settings = mandatory org policy; plugin = cross-repo reuse.

**Sources.** SRC-EG-p05 (EXAM GUIDE); SRC-T12-skills-as-institutional-knowledge (LEARNING MODULE); SRC-T12-plugins (LEARNING MODULE); SRC-T12-sharing-skills (LEARNING MODULE)

</details>


## D1-C06 Context policy for long-running agents: compaction, context editing and memory


### Q-D1-0020 (intermediate, Choose ONE)

A market-research agent runs hundreds of web searches in one long session. Token usage shows that old search results make up most of each request. The team wants to keep the conversation text and the last few results exactly as they are, and drop older results.

**Which technique fits best?**

- **A.** Move to a model with a larger context window so the full search history fits comfortably.
- **B.** Context editing that clears old tool results but keeps the last few.
- **C.** The memory tool, so results are written to files.
- **D.** Compaction with default settings, so older turns are condensed automatically once the threshold is reached.

<details><summary>Answer: B</summary>

- ❌ **A**: More room delays the problem but keeps paying for stale results on every turn, and quality falls as context grows.
- ✅ **B**: Clearing tool uses removes specific old `tool_result` content by rule and can keep the last few, leaving the rest of the conversation verbatim.
- ❌ **C**: Memory is for knowledge that must survive across sessions; it does not remove old results from the current request.
- ❌ **D**: Compaction summarizes older turns, including the conversation text the team wants to keep exactly.

**Explanation.** Match the technique to what is filling the window. When old tool results dominate, context editing (`clear_tool_uses`) with a `keep` setting removes them without summarizing everything else.

**Developer decision.** Selecting a context-management technique from token-usage evidence.

**Exam lesson.** Old tool results bloating history → context editing, not compaction.

**Sources.** SRC-DOC-compaction (OFFICIAL ANTHROPIC DOCS); SRC-DOC-context-editing (OFFICIAL ANTHROPIC DOCS); SRC-T12-context-management (LEARNING MODULE)

</details>


### Q-D1-0021 (foundation, Choose ONE)

A travel-booking agent talks to each corporate customer roughly once a week. Customers are frustrated that it forgets their seat preferences, approved airlines and expense rules from one week to the next.

**What should the developers add?**

- **A.** Compaction, so the previous week's conversation is summarized into the new one.
- **B.** The memory tool, with preferences stored by the application between sessions.
- **C.** A fork of last week's session for every new conversation.
- **D.** Prompt caching on the system prompt, so each customer's earlier context is reused cheaply.

<details><summary>Answer: B</summary>

- ❌ **A**: Compaction works inside a single long conversation; it does not carry knowledge into a new session.
- ✅ **B**: Memory is for facts that must persist across sessions. The memory tool is client-side: Claude reads and writes files your application stores.
- ❌ **C**: Forking drags the whole old conversation into each new one, costing context and still losing anything not in that one session.
- ❌ **D**: Caching lowers the cost of repeated content; it does not store new facts.

**Explanation.** Persistent memory stores stable facts (preferences, decisions) across sessions. Volatile details such as prices should still be looked up fresh.

**Developer decision.** Choosing where durable knowledge lives.

**Exam lesson.** Remember across sessions → memory tool. Remember stable facts; look up volatile ones.

**Sources.** SRC-DOC-memory-tool (OFFICIAL ANTHROPIC DOCS); SRC-T12-context-management (LEARNING MODULE)

</details>


### Q-D1-0022 (advanced, Choose ONE)

A pharmaceutical document agent uses threshold-based compaction during long sessions. In turn 3 a user states a binding constraint: never include data from trial site 14. After compaction, the agent sometimes uses site 14 data.

**What is the best fix?**

- **A.** Turn off compaction and rely on the model's 1M-token context window.
- **B.** Lower the compaction trigger to 20,000 tokens so summaries are smaller and more accurate.
- **C.** Enable clearing of old thinking blocks so the agent focuses on recent turns.
- **D.** Store the constraint in the system prompt or memory, and add compaction instructions.

<details><summary>Answer: D</summary>

- ❌ **A**: Quality degrades as context grows and every turn re-sends the whole window, so this trades one problem for cost and quality issues.
- ❌ **B**: The threshold has a 50,000-token minimum, and compacting more often means more lossy summaries, not fewer.
- ❌ **C**: Clearing thinking removes reasoning, not the constraint loss caused by summarization.
- ✅ **D**: Compaction is lossy and keeps the gist. Durable constraints belong outside the summarized history, and custom compaction instructions reduce what is lost.

**Explanation.** Compaction replaces older turns with a summary and can drop details. Put must-keep constraints in the system prompt or memory, and use compaction instructions to say what to preserve.

**Developer decision.** Designing context policy so critical instructions survive context management.

**Exam lesson.** Compaction is a lossy reset: protect binding constraints outside the summarized history.

**Sources.** SRC-DOC-compaction (OFFICIAL ANTHROPIC DOCS); SRC-DOC-compaction-threshold (OFFICIAL ANTHROPIC DOCS); SRC-T12-how-context-affects-claude-s-performance-and-cos (LEARNING MODULE)

</details>


## D1-C07 Cache-safe instruction changes and keeping large tool catalogs out of context


### Q-D1-0023 (intermediate, Choose ONE)

An internal developer assistant connects to several MCP servers with 60 tools in total. Tool definitions take about 55,000 tokens before the user's first word, and the model sometimes picks the wrong tool. Most turns use only two or three tools.

**What should the team do?**

- **A.** Mark the tools `defer_loading: true` and add a tool search tool that stays loaded.
- **B.** Add `cache_control` to each deferred tool so its definition is cached.
- **C.** Switch to programmatic tool calling so Claude calls the tools from a script.
- **D.** Defer every tool, including the tool search tool, to save the most tokens.

<details><summary>Answer: A</summary>

- ✅ **A**: Tool search loads only the definitions a turn needs and is designed for large catalogs where few tools are used per turn. At least one tool must stay non-deferred.
- ❌ **B**: A deferred tool cannot carry `cache_control`; the request fails with a 400 error.
- ❌ **C**: Programmatic tool calling cuts result round trips; it does not reduce the definitions loaded up front.
- ❌ **D**: At least one tool must remain non-deferred, normally the search tool itself.

**Explanation.** Tool search targets the definitions loaded up front: tools are deferred and found on demand, typically cutting definition tokens by over 85% and reducing selection errors from oversized catalogs.

**Developer decision.** Picking the tool-context technique that matches the source of context pressure.

**Exam lesson.** Many tools, few used per turn → tool search with `defer_loading`; keep at least one tool loaded.

**Sources.** SRC-DOC-manage-tool-context (OFFICIAL ANTHROPIC DOCS); SRC-DOC-tool-search (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D1-0024 (advanced, Choose ONE · time-sensitive)

A legal-drafting agent uses prompt caching. To steer each phase of the task, the team started rewriting the top-level `system` prompt on every turn with the current phase ("research", "drafting", "review"). Costs jumped and cache-read tokens fell close to zero.

**What is the cache-safe way to give phase instructions?**

- **A.** Move the phase text into one of the tool descriptions.
- **B.** Disable prompt caching, because a system prompt that changes every turn can never produce cache hits.
- **C.** Append a mid-conversation `role: "system"` message at each phase change.
- **D.** Add `cache_control` to the system prompt so each rewritten version is cached.

<details><summary>Answer: C</summary>

- ❌ **A**: Tools come first in the prefix, so changing them invalidates the cache for everything after them.
- ❌ **B**: This gives up the savings on everything that does not change, instead of fixing how the change is made.
- ✅ **C**: The cached prefix (tools, then system, then earlier messages) stays intact, and the new instruction applies from that point on.
- ❌ **D**: Every rewrite changes the prefix, so each version is a new cache write and earlier content is never read from cache.

**Explanation.** The request prefix order is tools, then system, then messages, and a change early in the prefix invalidates everything after it. Mid-conversation system messages add instructions without touching the cached prefix (not available on every model; check the model before relying on it).

**Developer decision.** Making instruction changes without breaking prompt caching.

**Exam lesson.** Change early in the prefix = invalidate the rest. Use mid-conversation system messages for new instructions.

**Sources.** SRC-DOC-mid-conversation-system (OFFICIAL ANTHROPIC DOCS); SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D1-0025 (intermediate, Choose ONE)

A supply-chain agent checks stock levels for 41 SKUs one at a time with a `get_stock` tool. The lookups are independent, but each result is returned to Claude and then re-sent on every following turn, so input tokens grow with each call.

**Which technique best reduces this cost?**

- **A.** Tool search, so the `get_stock` definition is loaded only on the turns where it is actually needed.
- **B.** One subagent per SKU, run in parallel.
- **C.** Compaction triggered after every ten lookups to summarize earlier stock results.
- **D.** Programmatic tool calling, returning only the script's printed summary.

<details><summary>Answer: D</summary>

- ❌ **A**: Tool search reduces definition tokens. The cost here comes from results, not the one tool definition.
- ❌ **B**: 41 subagents add multi-agent overhead (often 3 to 10 times the tokens) for simple lookups.
- ❌ **C**: Compaction is lossy and adds summarization calls; it treats the symptom rather than keeping results out of context.
- ✅ **D**: Programmatic tool calling fits chains of independent lookups. Intermediate results stay in the code execution environment and only the printed output reaches Claude.

**Explanation.** Programmatic tool calling cuts `tool_result` round trips for chains of calls that can run as one script. It suits independent lookups, not steps that need reasoning over each result.

**Developer decision.** Choosing between tool search, programmatic tool calling, caching and context editing.

**Exam lesson.** Many independent lookups in a row → programmatic tool calling.

**Sources.** SRC-DOC-manage-tool-context (OFFICIAL ANTHROPIC DOCS); SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE)

</details>

