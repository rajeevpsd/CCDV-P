# CCDV-P Phase 4 review copy: D4 Advanced Debugging and Incident Response questions

Generated from `data/questions.json`. The JSON is the source of truth. All questions are original and have status **draft** until approved; none is an Exam Guide sample item.

**15 questions.** Difficulty: {'intermediate': 8, 'foundation': 2, 'advanced': 5}. Type: {'single': 14, 'multiple': 1}. Correct-answer positions (single-answer): {'A': 4, 'B': 3, 'C': 4, 'D': 3}. Hinge on time-sensitive facts (kept out of scored mocks): 2.


## D4-C01 Isolating the failure origin: model, harness, tools or data


### Q-D4-0001 (intermediate, Choose ONE)

A claims-summary service occasionally returns summaries that end abruptly. An engineer proposes rewriting the prompt to "always finish your sentences". The logged response envelope for a bad case shows `stop_reason: "max_tokens"`.

**Where does the failure originate?**

- **A.** In the data: the source claim documents are too long for the model to summarise fully.
- **B.** In the tools: a tool call timed out and cut the response short mid-generation.
- **C.** In the harness: output hit `max_tokens` and was shown as a finished answer.
- **D.** In the model output: the model chose to stop early, so the prompt needs firmer instructions.

<details><summary>Answer: C</summary>

- ❌ **A**: Long inputs do not cause this stop reason; the output budget does.
- ❌ **B**: A tool timeout would appear as a tool error or a different stop reason, not `max_tokens`.
- ✅ **C**: The envelope shows truncation. Raising the budget, continuing, or flagging truncated output are harness fixes.
- ❌ **D**: `max_tokens` means the output budget ran out, not that the model chose to stop.

**Explanation.** Read the envelope (errors, `stop_reason`, result subtype) before the text. A `max_tokens` stop is a harness problem, not a model-behaviour problem.

**Developer decision.** Locating the failing layer before choosing a fix.

**Exam lesson.** Envelope first: `max_tokens` output shown as complete is a harness bug.

**Sources.** SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS); SRC-EG-p06 (EXAM GUIDE)

</details>


### Q-D4-0002 (foundation, Choose ONE · time-sensitive)

An agent calling a `create_ticket` tool keeps sending an extra `priority_level` field that the schema does not define, and sometimes uses the wrong type for `due_date`. The team plans to add a paragraph to the system prompt explaining the schema again.

**What is the better fix?**

- **A.** Enable `strict: true` on the tool definition and add a few `input_examples` to it.
- **B.** Lengthen the tool description with a full sentence-by-sentence explanation of each field.
- **C.** Switch to a larger model, which follows tool schemas more reliably than smaller ones.
- **D.** Catch the error in the tool and silently drop unknown fields before creating the ticket.

<details><summary>Answer: A</summary>

- ✅ **A**: Strict tool use makes inputs conform to the schema, and examples show the correct shape; both beat extra prose.
- ❌ **B**: Descriptions help, but the documented fix for invalid or extra parameters is strict mode and examples.
- ❌ **C**: Model size is not the targeted fix for schema conformance.
- ❌ **D**: This hides the problem and still lets wrong types through.

**Explanation.** Malformed or extra tool parameters are a tool-definition problem. `strict: true` and `input_examples` address it directly.

**Developer decision.** Fixing tool-call errors at the tool layer.

**Exam lesson.** Extra or invalid tool parameters → `strict: true` / `input_examples`.

**Sources.** SRC-DOC-troubleshooting-tool-use (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D4-0003 (advanced, Choose ONE)

An HR assistant answers a policy question incorrectly. Investigation shows the retrieved document is the 2023 handbook, which states the old rule; the 2026 handbook was never indexed. Replaying the exact request with the 2026 text in context gives the right answer.

**What is the most accurate diagnosis?**

- **A.** A tool failure: the search tool returned an error that the agent ignored.
- **B.** A model failure: it should have known the policy had changed since 2023.
- **C.** A harness failure: compaction removed the newer handbook from the context window.
- **D.** A data failure: the answer faithfully reflects a stale source, so fix indexing.

<details><summary>Answer: D</summary>

- ❌ **A**: The tool returned a result; it was the wrong document because the right one did not exist in the index.
- ❌ **B**: Replay with correct context succeeds, which rules out the model as the origin.
- ❌ **C**: The newer handbook was never indexed, so it was never in context to be removed.
- ✅ **D**: The model answered correctly from what it was given; a faithful replay with correct data succeeds. The defect is in the source data.

**Explanation.** Ask in order: did the request fail? was a needed fact missing or wrong? did a tool fail? does a faithful replay still fail? Here the data was wrong.

**Developer decision.** Separating model, harness, tool and data failures with a faithful replay.

**Exam lesson.** Replay the exact request and change one thing at a time.

**Sources.** SRC-EG-p06 (EXAM GUIDE); SRC-DOC-agent-loop (OFFICIAL ANTHROPIC DOCS)

</details>


## D4-C02 Diagnosing multi-turn, multi-agent and non-deterministic failures


### Q-D4-0004 (intermediate, Choose ONE)

An intermittent failure in a coding agent appeared in about 1 in 8 runs. After a prompt tweak, the engineer reran the failing case once, it passed, and they closed the ticket. A week later it is back.

**What should the engineer have done?**

- **A.** Rerun the failing case three times and close the ticket if all three runs pass.
- **B.** Measure the failure rate over many runs before and after, then segment failures.
- **C.** Add more logging and wait for a user to report the failure again before retesting it.
- **D.** Set temperature to zero so the run becomes fully deterministic and easy to verify.

<details><summary>Answer: B</summary>

- ❌ **A**: Three passes are likely even if the failure rate is unchanged at 1 in 8.
- ✅ **B**: Identical prompts can produce different runs. A single green rerun says little about a 1-in-8 failure; measure rates.
- ❌ **C**: Waiting for users to find it again is not verification.
- ❌ **D**: Agent runs are not made reliably deterministic this way, and some models reject sampling parameters.

**Explanation.** Non-deterministic failures need rates, not anecdotes. Measure pass rates (and pass^k for reliability), then segment by trace dimensions.

**Developer decision.** Verifying fixes for intermittent agent failures.

**Exam lesson.** "Rerun works, so it's fixed" is wrong; measure a rate.

**Sources.** SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS); SRC-EG-p06 (EXAM GUIDE)

</details>


### Q-D4-0005 (advanced, Choose ONE)

In a long Claude Code session, the agent followed the rule "never touch files under /legacy" for the first two hours, then edited a legacy file. The transcript shows a compaction just before the violation.

**What is the most likely cause, and the fix?**

- **A.** The model forgot the rule because the session was too long; restart sessions every hour.
- **B.** The legacy file was renamed, so the path rule no longer matched it at that point.
- **C.** A hook allowed the edit; disable all hooks during long sessions to avoid conflicts.
- **D.** Compaction dropped the early rule; put it in CLAUDE.md, which is re-injected.

<details><summary>Answer: D</summary>

- ❌ **A**: Restarting treats the symptom; the cause is where the rule lived.
- ❌ **B**: The transcript points to compaction, not a rename.
- ❌ **C**: Nothing indicates a hook; disabling hooks removes enforcement.
- ✅ **D**: Compaction is lossy and can drop early instructions. CLAUDE.md is re-injected, so rules there persist.

**Explanation.** In multi-turn failures, find the first divergence and check what changed just before it. Compaction can drop early instructions; durable rules belong in CLAUDE.md (and must-hold rules in hooks).

**Developer decision.** Diagnosing failures that appear late in long sessions.

**Exam lesson.** Instruction followed early, ignored later → compaction; move rules to CLAUDE.md.

**Sources.** SRC-DOC-compaction (OFFICIAL ANTHROPIC DOCS); SRC-EG-p06 (EXAM GUIDE)

</details>


### Q-D4-0006 (intermediate, Choose ONE)

A research system's lead agent delegates to five subagents. Two subagents often research the same topic while a third area is never covered.

**Where should the team look first?**

- **A.** At the number of subagents; always use fewer than three to avoid overlapping work.
- **B.** At the final synthesis step, which should remove duplicates after the research finishes.
- **C.** At the delegation briefs: each needs an objective, output format and boundaries.
- **D.** At the subagents' model choice, since a stronger model would coordinate with its peers.

<details><summary>Answer: C</summary>

- ❌ **A**: There is no such rule; the overlap comes from unclear briefs.
- ❌ **B**: Deduplicating later wastes the duplicated work and does not fill the gap.
- ✅ **C**: Anthropic's multi-agent research write-up found vague briefs caused duplicated work and gaps; clear objectives, formats and boundaries fix it.
- ❌ **D**: Subagents work from their briefs; a stronger model does not coordinate with siblings it cannot see.

**Explanation.** Multi-agent failures often live in hand-offs. Audit each brief in and summary out.

**Developer decision.** Debugging coordination failures in multi-agent systems.

**Exam lesson.** Subagents duplicate work or miss areas → fix delegation briefs.

**Sources.** SRC-DOC-multi-agent-research (OFFICIAL ANTHROPIC DOCS)

</details>


## D4-C03 Model refusals as a failure class


### Q-D4-0007 (intermediate, Choose ONE)

A tax-assistant team's error dashboard is flat, but users report more "I can't help with that" style blocks. The team counts only HTTP errors.

**What should they change in monitoring?**

- **A.** Track refusals as their own metric: they arrive as 200s with `stop_reason: "refusal"`.
- **B.** Parse each response's refusal `explanation` text into a dashboard of causes.
- **C.** Lower the HTTP error alert threshold so smaller increases in errors trigger alerts.
- **D.** Count every response that has an empty text block as a refusal in the error metric.

<details><summary>Answer: A</summary>

- ✅ **A**: Refusals are successful HTTP responses, so error dashboards miss them. They need their own metric, alongside text refusals detected by graders.
- ❌ **B**: The explanation text is not stable and is for display only.
- ❌ **C**: Refusals are not HTTP errors, so a lower threshold still misses them.
- ❌ **D**: Empty text has several causes; use the stop reason and category.

**Explanation.** Refusals come in three shapes: `stop_reason: "refusal"` on a 200, 400 validation errors, and refusals written as text. Monitor them explicitly.

**Developer decision.** Making refusals visible in monitoring.

**Exam lesson.** Error rate flat, users report blocks → refusals are 200s; add a refusal metric.

**Sources.** SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS); SRC-DOC-streaming-refusals (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D4-0008 (advanced, Choose ONE · time-sensitive)

Refusals began right after a developer added a `reasoning` string field to the structured-output schema, asking Claude to explain its full chain of thought there. The refusals carry `stop_details.category: "reasoning_extraction"`.

**What is the correct fix?**

- **A.** Add a fallback model so refused requests are retried on a different model.
- **B.** Drop the visible-reasoning request; rely on thinking blocks instead.
- **C.** Retry the same request on the same model, since refusals are often transient.
- **D.** Raise `max_tokens` so the model has room to write its full reasoning out.

<details><summary>Answer: B</summary>

- ❌ **A**: For this category the documented fix is the prompt; a fallback leaves the cause in place.
- ✅ **B**: `reasoning_extraction` means the prompt or schema asks for visible reasoning. Fix the prompt; don't switch models.
- ❌ **C**: Retrying a refusal on the same model in the same context rarely helps.
- ❌ **D**: Budget is unrelated to why the request is refused.

**Explanation.** Refusal handling depends on the category. `reasoning_extraction` is fixed in the prompt or schema; other categories in legitimate workflows can use a fallback model.

**Developer decision.** Choosing the refusal remedy by category.

**Exam lesson.** `reasoning_extraction` → fix the prompt, not the model.

**Sources.** SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS)

</details>


## D4-C04 Retrieval-grounding failures


### Q-D4-0009 (intermediate, Choose ONE)

A support bot gave a wrong answer about a warranty policy. The correct document exists in the knowledge base. Retrieval logs show it was not among the passages returned for the query.

**What should the team fix first?**

- **A.** Citations: enable citations so the wrong answer is at least traceable to its source.
- **B.** The prompt: tell the model to rely only on retrieved passages and say "I don't know".
- **C.** Retrieval: try contextual retrieval, hybrid BM25 search, or a reranker.
- **D.** The model: switch to a larger model that knows more about warranty policies.

<details><summary>Answer: C</summary>

- ❌ **A**: Traceability helps audits but does not retrieve the missing document.
- ❌ **B**: That helps with answers that go beyond sources, but the right passage was never retrieved.
- ✅ **C**: The gold passage never reached the model, so this is a retrieval miss. Improving retrieval is the fix.
- ❌ **D**: A larger model does not fix passages that are never retrieved.

**Explanation.** Grounding failures have distinct points: retrieval miss, use failure, attribution failure, and bad source data. Retrieval logs tell you which.

**Developer decision.** Locating a grounding failure in the pipeline.

**Exam lesson.** Correct document exists but wasn't retrieved → fix retrieval.

**Sources.** SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS); SRC-EG-p06 (EXAM GUIDE)

</details>


### Q-D4-0010 (intermediate, Choose ONE)

In a contract-analysis tool, the right clause was retrieved and placed in context, yet the answer states a notice period that contradicts that clause.

**Which mitigation targets this failure?**

- **A.** Add a reranker so the right clause is ranked higher among the retrieved passages.
- **B.** Expand the candidate pool from 20 to 100 passages to give the model more evidence.
- **C.** Rebuild the index with contextual retrieval so chunks carry their own context.
- **D.** Ask for relevant quotes first and answer only from them, allowing "I don't know".

<details><summary>Answer: D</summary>

- ❌ **A**: The clause was already retrieved and in context, so ranking is not the failing stage.
- ❌ **B**: More passages add noise to a use failure rather than fixing it.
- ❌ **C**: Retrieval worked; the failure happened in how the answer used it.
- ✅ **D**: This is a use failure: the passage was present but not used correctly. Quote-first and answer-from-sources reduce it.

**Explanation.** When the passage is retrieved but the answer goes beyond or against it, constrain the answer policy: quotes first, answer from sources, allow uncertainty.

**Developer decision.** Matching the grounding fix to the failing stage.

**Exam lesson.** Answer contradicts the retrieved passage → use failure; quote-first.

**Sources.** SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D4-0011 (foundation, Choose ONE)

Leadership asks whether adding hallucination-reduction techniques (quote-first, citations, allowing "I don't know") will eliminate wrong answers from the policy assistant.

**What is the accurate answer?**

- **A.** Yes; with citations enabled the model can only state text that appears in sources.
- **B.** No; they reduce hallucinations but don't remove them, so keep evals and review.
- **C.** No; these techniques only work for web search, not for internal documents.
- **D.** Yes, as long as the model is told to say "I don't know" whenever it is unsure.

<details><summary>Answer: B</summary>

- ❌ **A**: Citations make claims checkable; they do not make wrong claims impossible.
- ✅ **B**: Anthropic's guidance says these techniques reduce, not eliminate, hallucinations.
- ❌ **C**: The techniques apply to internal documents too; the limit is that none is complete.
- ❌ **D**: Permission to express uncertainty helps but does not guarantee correctness.

**Explanation.** Hallucination-reduction techniques lower the rate of errors. Monitoring, evals and human review remain necessary.

**Developer decision.** Setting accurate expectations for grounding controls.

**Exam lesson.** Techniques reduce hallucinations; they don't remove them.

**Sources.** SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)

</details>


## D4-C05 Incident response: triage, mitigation, rollback and communication


### Q-D4-0012 (advanced, Choose ONE)

Quality of a customer-facing assistant dropped sharply an hour after the team moved from one model ID to a newer one. The cause is unclear and customers are affected now.

**What is the best first move?**

- **A.** Mitigate first: pin the last qualified model ID, then diagnose with users protected.
- **B.** Let the monitoring agent roll back production on its own to save on-call time.
- **C.** Diagnose fully before changing anything, so the root cause is not hidden by a rollback.
- **D.** Enable refusal fallback, which automatically routes bad answers to another model.

<details><summary>Answer: A</summary>

- ✅ **A**: Triage, mitigate, verify, communicate, learn. Pinned model IDs make a fast rollback possible.
- ❌ **B**: Production actions need human approval or a pre-approved runbook.
- ❌ **C**: Long diagnosis while users are harmed is a known trap; mitigate first.
- ❌ **D**: Fallback handles refusals only, not lower quality answers.

**Explanation.** In LLM incidents, mitigate before full diagnosis when users are harmed. If the regression began with a model change, pin the previous model ID.

**Developer decision.** Ordering incident-response steps.

**Exam lesson.** Began with a model change → pin the last qualified model ID.

**Sources.** SRC-DOC-models-overview (OFFICIAL ANTHROPIC DOCS); SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE)

</details>


### Q-D4-0013 (intermediate, Choose ONE)

An on-call workflow uses Claude in the team's channel. Claude has diagnosed a bad deploy as the likely cause of an outage, drafted a rollback, and drafted a message to affected customers.

**What should happen next?**

- **A.** Claude executes the rollback and sends the message, since its diagnosis was confident.
- **B.** Claude pages every engineer so the whole team can review the proposed actions together.
- **C.** A person approves the rollback in the thread and reviews and sends the customer message.
- **D.** Claude executes the rollback but holds the customer message for human review only.

<details><summary>Answer: C</summary>

- ❌ **A**: Confidence does not replace human approval for production actions and customer communication.
- ❌ **B**: Paging everyone is noisy; P1 escalations mention a person, others go to the queue.
- ✅ **C**: Claude proposes; a person approves rollbacks and sends customer replies.
- ❌ **D**: Rollbacks also require human approval or a pre-approved runbook.

**Explanation.** Human approval is required for production changes and customer communications, even when Claude does the investigation and drafting.

**Developer decision.** Designing human oversight into incident response.

**Exam lesson.** Claude proposes; a person approves and sends.

**Sources.** SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE); SRC-T56-triage-escalations-automatically-and-alert-a-per (LEARNING MODULE)

</details>


## D4-C06 Learning loops: postmortems, regression evals and monitoring coverage


### Q-D4-0014 (intermediate, Choose ONE)

A retrieval bug was fixed in March. In May, after a refactor, the same bug returned and reached customers before anyone noticed.

**What was missing from the March incident close-out?**

- **A.** A regression eval reproducing the failure, run in CI to gate future changes.
- **B.** A note in the postmortem naming the engineer who introduced the original bug.
- **C.** A longer postmortem document describing the March fix in more detail for future readers.
- **D.** A rule that refactors must be reviewed by the engineer who fixed the original bug.

<details><summary>Answer: A</summary>

- ✅ **A**: Every incident should leave a postmortem, a regression eval and a monitoring change. The eval would have caught the reintroduced bug.
- ❌ **B**: Postmortems are blameless; naming people does not prevent recurrence.
- ❌ **C**: Documentation alone does not stop the regression from returning.
- ❌ **D**: Depending on one person is fragile; an automated eval is the durable control.

**Explanation.** Close incidents with three outputs: a blameless postmortem, a regression eval that gates changes, and a monitoring change.

**Developer decision.** Turning incidents into durable protections.

**Exam lesson.** Same issue recurred → no regression eval was added.

**Sources.** SRC-T34-continuous-evals-in-ci (LEARNING MODULE); SRC-T56-support-incident-postmortem (LEARNING MODULE)

</details>


### Q-D4-0015 (advanced, Choose 2)

After an incident, a team's draft postmortem lists a single root cause ("engineer deployed untested prompt") and names that engineer. Evals had passed, yet users still saw degraded answers for two days.

**Which TWO improvements should the postmortem lead to?**

- **A.** Remove the evals, since they passed and therefore gave false confidence.
- **B.** Rewrite it blamelessly, with contributing factors, not one person.
- **C.** Treat the passing evals as proof the agent was fine and close the incident.
- **D.** Require that the named engineer approve all future prompt changes.
- **E.** Add continuous evals on production traffic plus user-feedback signals.

<details><summary>Answer: B, E</summary>

- ❌ **A**: The fix is better coverage, not fewer evals.
- ✅ **B**: Blameless postmortems examine system behaviour and contributing factors; single-cause, person-focused write-ups miss them.
- ❌ **C**: Users saw degradation, so the evals were incomplete; read transcripts before trusting scores.
- ❌ **D**: This is person-focused and adds a bottleneck without fixing the gap in evaluation.
- ✅ **E**: Passing offline evals while users saw degradation shows the evals were not sensitive to it or not run on production.

**Explanation.** Good learning loops are blameless, consider several contributing factors, and close detection gaps, including evals that run on production.

**Developer decision.** Writing postmortems that change the system.

**Exam lesson.** Blameless, multi-factor postmortems; continuous production evals when offline evals miss issues.

**Sources.** SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS); SRC-T56-draft-the-incident-postmortem (LEARNING MODULE); SRC-DOC-postmortem-three-issues (OFFICIAL ANTHROPIC DOCS)

</details>

