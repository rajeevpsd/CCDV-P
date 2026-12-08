# CCDV-P Phase 4 review copy: D7 Runtime Guardrails and Production Security questions

Generated from `data/questions.json`. The JSON is the source of truth. All questions are original and have status **draft** until approved; none is an Exam Guide sample item.

**17 questions.** Difficulty: {'intermediate': 8, 'advanced': 6, 'foundation': 3}. Type: {'single': 15, 'multiple': 2}. Correct-answer positions (single-answer): {'A': 4, 'B': 3, 'C': 4, 'D': 4}. Hinge on time-sensitive facts (kept out of scored mocks): 4.


## D7-C01 Layered guardrail architecture: filtering, PII redaction, refusals and tuning


### Q-D7-0001 (intermediate, Choose ONE)

A public-facing insurance chatbot needs a fast, cheap first-line check on user input for harmful or manipulative requests before the main model sees it.

**Which design fits Anthropic's guidance?**

- **A.** A keyword blocklist only, since model-based screens are too slow for public traffic.
- **B.** A small, fast model screen (e.g. Haiku) with structured outputs to force a verdict.
- **C.** Sending every input to the largest model twice and comparing the two answers.
- **D.** A sentence in the main model's system prompt telling it to refuse manipulative requests.

<details><summary>Answer: B</summary>

- ❌ **A**: Keyword lists miss paraphrases; a small model screen generalises and is fast enough.
- ✅ **B**: A lightweight model constrained by structured outputs makes a cheap, parseable pre-screen.
- ❌ **C**: This is slow and costly and does not produce a clear screening verdict.
- ❌ **D**: A prompt instruction alone is not a separate layer; defense in depth needs more than one control.

**Explanation.** Harmlessness screens use a lightweight model with structured outputs. They are one layer among several (policy prompt, tool hygiene, action gates, output checks, monitoring).

**Developer decision.** Choosing an input-screening layer.

**Exam lesson.** Small fast model + structured outputs for screening.

**Sources.** SRC-DOC-mitigate-jailbreaks (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D7-0002 (advanced, Choose ONE)

An agent screens every tool output with a small model before acting on it. Occasionally the screening call itself returns `stop_reason: "refusal"` and no verdict. The current code treats a missing verdict as "clean".

**How should the code treat this case?**

- **A.** Skip screening for that tool from now on, since it confuses the screening model.
- **B.** As clean, since a refusal means the screen saw nothing worth classifying at all.
- **C.** As no verdict and therefore suspicious: block, strip or escalate the tool output.
- **D.** Retry the same screen request until it returns a verdict, however many tries it takes.

<details><summary>Answer: C</summary>

- ❌ **A**: Removing the layer for the content most likely to be problematic is the wrong direction.
- ❌ **B**: A refusal is not a clean verdict; it is the absence of one.
- ✅ **C**: A refused screen leaves no verdict. Failing open lets the riskiest content through; treat it as suspicious.
- ❌ **D**: Unbounded retries of a refusal rarely help and stall the agent.

**Explanation.** Guardrail layers must fail closed. A refusal from a screen means no verdict, so the content should be treated as suspicious.

**Developer decision.** Making guardrails fail safely.

**Exam lesson.** Refusal from the safety screen → treat as no verdict / suspicious.

**Sources.** SRC-DOC-mitigate-jailbreaks (OFFICIAL ANTHROPIC DOCS); SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D7-0003 (intermediate, Choose ONE)

After launching an input screen, a bank's assistant blocks about 4% of legitimate customer questions. Leadership proposes removing the screen.

**What is the better response?**

- **A.** Keep the screen as is, since blocking some legitimate users is the cost of safety.
- **B.** Replace the screen with a system-prompt rule that is easier for the team to edit.
- **C.** Remove the screen, since the main model already refuses harmful requests on its own.
- **D.** Measure false positive and false negative rates on labelled data; retune per risk tier.

<details><summary>Answer: D</summary>

- ❌ **A**: False positives erode trust and drive workarounds; they must be tuned.
- ❌ **B**: A prompt rule is not an independent layer and cannot be measured the same way.
- ❌ **C**: This drops a defense-in-depth layer because of a tuning problem.
- ✅ **D**: Tune both error rates rather than removing a layer; a low-risk tier can be looser while high-risk actions keep stronger gates.

**Explanation.** Guardrails have false positives and false negatives. Measure both on labelled sets and tune per risk tier.

**Developer decision.** Tuning guardrails instead of removing them.

**Exam lesson.** Users complain legitimate requests are blocked → tune FP, don't remove the layer.

**Sources.** SRC-DOC-mitigate-jailbreaks (OFFICIAL ANTHROPIC DOCS)

</details>


## D7-C02 Hook-based policy enforcement, approval gates and destructive-action prevention


### Q-D7-0004 (foundation, Choose ONE)

A team wrote a `PreToolUse` hook that should block `git push --force`. The script prints a warning and exits with code 1, but force pushes still happen.

**What is wrong?**

- **A.** Only exit code 2 blocks the call; exit code 1 is treated as a non-blocking error.
- **B.** `PreToolUse` cannot block Bash commands; use a `PostToolUse` hook for it instead.
- **C.** The warning must be printed to stdout for Claude Code to read it and stop the call.
- **D.** Hooks only run in interactive sessions, so force pushes from scripts are never seen.

<details><summary>Answer: A</summary>

- ✅ **A**: Exit 2 blocks and sends stderr back to Claude. Any other non-zero code is a non-blocking error.
- ❌ **B**: `PreToolUse` is the event that can block a call; `PostToolUse` runs after it already happened.
- ❌ **C**: The exit code decides blocking; stderr carries the reason on exit 2.
- ❌ **D**: Hooks run in headless sessions too (unless bare mode skips them).

**Explanation.** Hooks block with exit code 2 (or a JSON `deny` decision). Exit 1 does not block.

**Developer decision.** Implementing deterministic enforcement correctly.

**Exam lesson.** Exit 2 blocks; exit 1 doesn't.

**Sources.** SRC-T56-hooks (LEARNING MODULE); SRC-T56-hooks-claude-code-101 (LEARNING MODULE)

</details>


### Q-D7-0005 (intermediate, Choose ONE)

A platform team must guarantee that coding agents never run production database migrations without approval, for every engineer. Some engineers have been disabling the team's project-level hook.

**Where should the control live?**

- **A.** In each engineer's user settings, configured during their onboarding session.
- **B.** In managed settings, with `allowManagedHooksOnly` enabled for the whole org.
- **C.** In each repository's CLAUDE.md, with a strongly worded rule against migrations.
- **D.** In a skill that explains the migration approval process in step-by-step detail.

<details><summary>Answer: B</summary>

- ❌ **A**: User settings are under the engineer's control, which is the current problem.
- ✅ **B**: Non-negotiable hooks belong in managed settings owned by platform or IT, which engineers cannot override.
- ❌ **C**: CLAUDE.md is a request, not a guarantee.
- ❌ **D**: Skills are advisory and cannot block an action.

**Explanation.** For must-hold rules, use hooks; for rules engineers must not disable, deliver the hooks through managed settings.

**Developer decision.** Placing enforcement where it cannot be bypassed.

**Exam lesson.** Engineers disable the team's hook → managed settings.

**Sources.** SRC-T56-hooks (LEARNING MODULE); SRC-T56-hooks-as-approval-gates (LEARNING MODULE)

</details>


### Q-D7-0006 (advanced, Choose ONE)

A deploy gate hook returns `permissionDecision: "ask"` for staging deploys. In a headless CI run, staging deploys are always denied, which blocks the pipeline.

**What explains this, and what is the right design?**

- **A.** Headless runs deny `ask`; allow on a verifiable pipeline condition the agent can't set.
- **B.** Let the agent write an approval record that the hook reads before allowing deploys.
- **C.** The hook should exit with code 1 so the pipeline continues past the gate after a warning.
- **D.** Switch the CI run to Bypass permissions so no permission prompts can block it.

<details><summary>Answer: A</summary>

- ✅ **A**: Non-interactive runs deny `ask`. Allow from a verifiable trusted pipeline condition the agent cannot write to.
- ❌ **B**: A gate must not trust records the agent itself can write.
- ❌ **C**: Exit 1 is a non-blocking error; it turns the gate off rather than fixing it.
- ❌ **D**: Bypass removes all checks, not just this one, and is meant only for disposable environments.

**Explanation.** `ask` becomes deny in non-interactive runs. Gates in pipelines should allow on trusted, verifiable conditions that the agent cannot forge.

**Developer decision.** Designing approval gates for unattended runs.

**Exam lesson.** Approval gate in a headless run → `ask` becomes deny; allow from a trusted condition.

**Sources.** SRC-T56-hooks-as-approval-gates (LEARNING MODULE); SRC-DOC-cc-hooks (OFFICIAL ANTHROPIC DOCS)

</details>


## D7-C03 Sandboxing and permission modes: tool and web access without exposing production


### Q-D7-0007 (intermediate, Choose ONE)

A team blocked the WebFetch tool to prevent data exfiltration, but a red-team test showed the agent sending data out with `curl` from Bash.

**What control closes this gap?**

- **A.** Also block the Bash tool entirely, so no commands can run in the session at all.
- **B.** Add a CLAUDE.md instruction that forbids using curl to contact external hosts.
- **C.** An OS-level sandbox with filesystem isolation and a network egress allowlist.
- **D.** Allowlist github.com only, which guarantees no data can leave the network.

<details><summary>Answer: C</summary>

- ❌ **A**: This removes most of the agent's usefulness and still leaves other paths unaddressed.
- ❌ **B**: An instruction is not enforcement.
- ✅ **C**: Tool-level blocks do not cover every path. A sandbox enforces network and filesystem limits for all processes.
- ❌ **D**: Even allowlisted domains can be used for exfiltration; the docs warn about this.

**Explanation.** Effective sandboxing needs both filesystem and network isolation at the OS level, because tool-level blocks leave other routes open.

**Developer decision.** Choosing isolation that covers every egress path.

**Exam lesson.** Blocked WebFetch but data left via curl → OS-level sandbox and network allowlist.

**Sources.** SRC-DOC-cc-sandboxing (OFFICIAL ANTHROPIC DOCS); SRC-T56-permission-modes (LEARNING MODULE)

</details>


### Q-D7-0008 (foundation, Choose ONE · time-sensitive)

A team wants Claude Code to run overnight in CI, with no one watching, on a defined set of tasks.

**Which permission setup fits?**

- **A.** Manual mode, with an engineer on call to approve prompts as they appear overnight.
- **B.** Auto mode, since its classifier checks that the code changes are correct before running.
- **C.** Bypass permissions on the CI runner so no prompt ever blocks the overnight run.
- **D.** "Don't ask" mode with an explicit pre-approved tool list, run inside a sandbox.

<details><summary>Answer: D</summary>

- ❌ **A**: This defeats the purpose of an unattended run.
- ❌ **B**: Auto mode's classifier judges intent, not correctness, and is designed for attended use.
- ❌ **C**: Bypass removes all checks and is meant only for disposable, isolated environments.
- ✅ **D**: Don't ask auto-denies anything not pre-approved, which suits unattended runs; the sandbox limits the blast radius.

**Explanation.** For unattended runs, use Don't ask with pre-approved tools plus sandboxing. Keep Bypass for disposable environments.

**Developer decision.** Choosing a permission mode for unattended work.

**Exam lesson.** Unattended CI run → Don't ask, not Bypass.

**Sources.** SRC-T56-permission-modes (LEARNING MODULE)

</details>


### Q-D7-0009 (advanced, Choose 2)

A multi-tenant platform runs agents that process customer-uploaded files. The current design mounts the developer's home directory into the agent container so the agent can use the cloud CLI credentials stored there.

**Which TWO changes follow Anthropic's secure-deployment guidance?**

- **A.** Keep credentials outside the agent boundary; a proxy injects scoped ones.
- **B.** Rely on the system prompt to tell the agent not to read credential files.
- **C.** Keep the home mount but make it read-only so the agent cannot modify credentials.
- **D.** Run each tenant's agent in an isolated container, gVisor or VM, with no home mounts.
- **E.** Use Bypass permissions inside the container, since the container itself is isolated.

<details><summary>Answer: A, D</summary>

- ✅ **A**: The agent runs inside the boundary and secrets stay outside, injected per request with least privilege.
- ❌ **B**: Prompt instructions are not a security boundary.
- ❌ **C**: Read-only access still lets the agent read and exfiltrate the credentials.
- ✅ **D**: Untrusted content and multiple tenants call for strong isolation and nothing sensitive mounted inside.
- ❌ **E**: A container with mounted credentials is not a disposable, isolated environment.

**Explanation.** Isolation plus credentials outside the boundary: containers, gVisor or VMs for untrusted, multi-tenant work, with a proxy or tool server holding secrets.

**Developer decision.** Isolating agents that handle untrusted content.

**Exam lesson.** Agent runs inside the boundary; credentials stay outside.

**Sources.** SRC-DOC-secure-deployment (OFFICIAL ANTHROPIC DOCS); SRC-DOC-cc-security (OFFICIAL ANTHROPIC DOCS)

</details>


## D7-C04 Threat model for tool-using agents: injection, poisoning, exfiltration and unsafe autonomy


### Q-D7-0010 (intermediate, Choose ONE)

An assistant reads inbound customer emails, can look up and edit records in the CRM, and can send emails on the company's behalf.

**Why is this combination especially risky?**

- **A.** Sending emails requires an MCP server, and MCP servers are inherently insecure.
- **B.** CRM edits cannot be undone, so every lookup should require a human's approval.
- **C.** Email processing uses more tokens than other tasks, which raises cost-based abuse risk.
- **D.** It combines untrusted input, private data and outbound communication channels.

<details><summary>Answer: D</summary>

- ❌ **A**: MCP is not inherently insecure; the risk comes from the capability combination.
- ❌ **B**: Lookups are not the main risk; the combination with untrusted input and outbound email is.
- ❌ **C**: Token use is not the security concern here.
- ✅ **D**: A malicious email can inject instructions to read private CRM data and send it out. The combination is the highest-risk pattern.

**Explanation.** Private data plus untrusted input plus external communication is the riskiest combination. Remove one leg or put deterministic gates on it.

**Developer decision.** Threat-modelling agent capabilities.

**Exam lesson.** Untrusted input + private data + external comms = highest risk.

**Sources.** SRC-EG-p07 (EXAM GUIDE); SRC-DOC-secure-deployment (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D7-0011 (advanced, Choose ONE)

A developer put the instruction "Always summarise results in French" inside the text of a tool result. Claude sometimes ignores it or asks the user whether to follow it.

**What explains this, and what should the developer do?**

- **A.** The tool result needs `is_error: true` for Claude to treat its text as an instruction.
- **B.** Claude distrusts instructions inside tool results; move it to the system prompt.
- **C.** Wrap the instruction in XML tags inside the tool result so Claude trusts it more.
- **D.** Claude cannot read tool results longer than one paragraph, so the instruction got lost.

<details><summary>Answer: B</summary>

- ❌ **A**: `is_error` marks failures; it does not make content authoritative.
- ✅ **B**: Claude treats instructions inside tool results with suspicion, since that is where injections arrive. Put genuine instructions in trusted positions.
- ❌ **C**: Formatting does not make untrusted positions trusted.
- ❌ **D**: Length is not the issue; the position of the instruction is.

**Explanation.** Instructions in tool results look like indirect prompt injection. Keep real instructions in the system prompt or user turns, and keep untrusted content in tool results.

**Developer decision.** Respecting trust boundaries in prompt design.

**Exam lesson.** Instructions in tool results get ignored or flagged → move them to a user turn.

**Sources.** SRC-DOC-troubleshooting-tool-use (OFFICIAL ANTHROPIC DOCS); SRC-DOC-mitigate-jailbreaks (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D7-0012 (intermediate, Choose ONE · time-sensitive)

A team granted its support agent broad admin permissions across several systems "just in case" it needs them later. A security reviewer cites the OWASP Top 10 for LLM Applications (2025).

**Which OWASP risk applies most directly?**

- **A.** Misinformation (LLM09): the agent may produce false statements for customers.
- **B.** System Prompt Leakage (LLM07): users may extract the agent's instructions.
- **C.** Excessive Agency (LLM06): more permissions or autonomy than the task needs.
- **D.** Unbounded Consumption (LLM10): the agent may use too many resources overall.

<details><summary>Answer: C</summary>

- ❌ **A**: Misinformation concerns content accuracy, not permission scope.
- ❌ **B**: This concerns instructions leaking, not the scope of access.
- ✅ **C**: Excessive Agency covers excessive functionality, permissions or autonomy.
- ❌ **D**: This concerns resource use and cost, not permissions.

**Explanation.** OWASP LLM06:2025 Excessive Agency: grant only the functionality, permissions and autonomy a task needs.

**Developer decision.** Mapping design choices to standard risk categories.

**Exam lesson.** Broad permissions "just in case" → Excessive Agency.

**Sources.** SRC-STD-owasp-llm-2025 (EXTERNAL STANDARD)

</details>


## D7-C05 Defense in depth, red-team exercises and secure MCP and connector configuration


### Q-D7-0013 (foundation, Choose ONE)

A team connects an agent to a third-party MCP server for a chat platform. The agent only needs to search and list channels, but the server also has tools to post, delete and invite users.

**How should they configure the toolset?**

- **A.** Set `default_config.enabled` to false and enable only the search and list tools.
- **B.** Enable all tools, and review a sample of the agent's actions in a weekly audit.
- **C.** Enable all tools, but add an instruction telling the agent to use only search tools.
- **D.** Enable all tools and rely on the connector inheriting the member's permissions.

<details><summary>Answer: A</summary>

- ✅ **A**: Default-off with per-tool enablement gives least privilege from the start.
- ❌ **B**: Audit after the fact does not prevent unwanted actions.
- ❌ **C**: Instructions do not remove capabilities.
- ❌ **D**: Inherited permissions usually include posting, so this does not limit the agent.

**Explanation.** Configure MCP toolsets default-off and enable only the tools needed, starting with read-only.

**Developer decision.** Least-privilege MCP configuration.

**Exam lesson.** Only need to read → `default_config.enabled: false`, enable search/list.

**Sources.** SRC-DOC-mcp-connector (OFFICIAL ANTHROPIC DOCS); SRC-T56-mcp (LEARNING MODULE)

</details>


### Q-D7-0014 (advanced, Choose ONE · time-sensitive)

A platform team runs `claude -p` in CI across many repositories. A red-team exercise shows that a repository's `.mcp.json` can connect a new MCP server during the run, with no approval prompt.

**What is the right control?**

- **A.** Delete `.mcp.json` from every repository before each CI run as a cleanup step.
- **B.** Rely on the interactive approval prompt, which also appears in headless runs.
- **C.** Control servers centrally via managed settings (MCP allowlists) or run with `--bare`.
- **D.** Add a CLAUDE.md rule telling Claude to ignore any MCP servers defined by repositories.

<details><summary>Answer: C</summary>

- ❌ **A**: Fragile and easy to miss; central policy is more reliable.
- ❌ **B**: There is no approval prompt in `-p` runs.
- ✅ **C**: Headless runs show no approval prompts and load project MCP configuration unless bare mode is used; managed allowlists control it centrally.
- ❌ **D**: Instructions do not stop the client from connecting configured servers.

**Explanation.** Headless runs don't prompt for project MCP servers. Use managed MCP allowlists or bare mode to control what can connect.

**Developer decision.** Securing MCP in unattended runs.

**Exam lesson.** Headless run picks up a repo's `.mcp.json` → control via managed settings.

**Sources.** SRC-DOC-cc-security (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D7-0015 (intermediate, Choose ONE)

A team red-teamed its document agent once before launch, injecting malicious instructions into test documents. Since then it has added web browsing and email tools.

**What should the team do?**

- **A.** Nothing; the original red-team exercise already showed the agent resists injection.
- **B.** Remove the system prompt's security section, since the red-team already passed.
- **C.** Wait for a real incident to show whether the new tools introduce new risks.
- **D.** Red-team the new web and email channels, and keep the attacks as regression cases.

<details><summary>Answer: D</summary>

- ❌ **A**: Results for documents do not cover new channels like web and email.
- ❌ **B**: Passing a past test is no reason to remove a layer.
- ❌ **C**: Waiting for incidents is the costliest way to find vulnerabilities.
- ✅ **D**: Each new capability creates new attack paths. Red-team before launch and keep the attacks as regression tests.

**Explanation.** Red-teaming is continuous: repeat it for new capabilities and keep the attacks in regression suites.

**Developer decision.** Keeping adversarial testing current.

**Exam lesson.** New capability → red-team before launch, regression after.

**Sources.** SRC-DOC-mitigate-jailbreaks (OFFICIAL ANTHROPIC DOCS); SRC-DOC-secure-deployment (OFFICIAL ANTHROPIC DOCS)

</details>


## D7-C06 Identity, secrets and audit at scale


### Q-D7-0016 (intermediate, Choose ONE · time-sensitive)

A company's CI pipeline stores a long-lived Anthropic API key as a CI secret, rotated once a year. Its CI platform has an identity provider that issues OIDC tokens.

**What should replace the static key?**

- **A.** Workload identity federation, exchanging CI OIDC tokens for short-lived ones.
- **B.** An engineer's personal API key, so actions can be traced to a named person.
- **C.** The API key embedded in the repository's configuration so every run can find it.
- **D.** A new API key each month, stored in the same CI secret store with stricter access.

<details><summary>Answer: A</summary>

- ✅ **A**: WIF replaces static keys with short-lived, workspace-scoped tokens tied to a service account and rule.
- ❌ **B**: Agents and pipelines should act under their own identities, not personal credentials.
- ❌ **C**: Committing keys exposes them to anyone with repository access.
- ❌ **D**: More rotation helps, but static keys remain long-lived compared with federated tokens.

**Explanation.** Where an identity provider exists, workload identity federation issues short-lived, scoped tokens instead of static keys. WIF is one control, not a complete security solution.

**Developer decision.** Choosing credentials for automated workloads.

**Exam lesson.** API key as CI secret, rotated yearly → WIF.

**Sources.** SRC-DOC-wif (OFFICIAL ANTHROPIC DOCS); SRC-DOC-authentication (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D7-0017 (advanced, Choose 2)

An auditor asks a team whether a production change was made by an engineer or by a coding agent. Today all agents run with the engineers' personal tokens, so the logs cannot tell the difference.

**Which TWO changes address this?**

- **A.** Let agents keep using personal tokens but tag requests with the word "agent".
- **B.** Disable agents in production so all changes are made by named engineers.
- **C.** Give agents their own service identities with least-privilege credentials.
- **D.** Ask engineers to note in commit messages when an agent made the change.
- **E.** Log every security-relevant agent action with the acting identity.

<details><summary>Answer: C, E</summary>

- ❌ **A**: Tags on shared credentials can be forged or forgotten and still give agents personal privileges.
- ❌ **B**: This avoids the problem by removing the capability rather than making it auditable.
- ✅ **C**: Dedicated agent identities make every action attributable and limit what the agent can do.
- ❌ **D**: Self-reporting is unreliable and not auditable.
- ✅ **E**: Audit logs with identities answer who did what across people and agents.

**Explanation.** Agents should act under their own identities with least privilege, and security-relevant actions should be logged for audit.

**Developer decision.** Making agent actions attributable.

**Exam lesson.** Bot or engineer? → dedicated agent identities + audit logs.

**Sources.** SRC-T56-claude-tag-admin-guide (LEARNING MODULE); SRC-T56-hooks-as-approval-gates (LEARNING MODULE); SRC-DOC-otel-claude-code (OFFICIAL ANTHROPIC DOCS); SRC-EG-p08 (EXAM GUIDE)

</details>

