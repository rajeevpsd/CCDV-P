"""D4 Debugging and Incident Response: questions. Build: python3 -I tools/questions/run.py D4"""
from qlib import Q
EG6 = "SRC-EG-p06"
LOOP, ERR, OAPI, STOP, TTU = "SRC-DOC-agent-loop", "SRC-DOC-api-errors", "SRC-DOC-otel-api", "SRC-DOC-stop-reasons", "SRC-DOC-troubleshooting-tool-use"
COMP, DEM, MAR, OAG, PM3 = "SRC-DOC-compaction", "SRC-DOC-demystifying-evals", "SRC-DOC-multi-agent-research", "SRC-DOC-otel-agent-sdk", "SRC-DOC-postmortem-three-issues"
REF, SREF = "SRC-DOC-refusals-fallback", "SRC-DOC-streaming-refusals"
CIT, CR, RH, SR = "SRC-DOC-citations", "SRC-DOC-contextual-retrieval", "SRC-DOC-reduce-hallucinations", "SRC-DOC-search-results"
MODELS, T_SPM, T_ESC, T_ONC = "SRC-DOC-models-overview", "SRC-T56-support-incident-postmortem", "SRC-T56-triage-escalations-automatically-and-alert-a-per", "SRC-T56-triage-on-call-alerts-and-diagnose-incidents"
T_CEV, T_DPM = "SRC-T34-continuous-evals-in-ci", "SRC-T56-draft-the-incident-postmortem"
QS = []

# ---------------- C01 origin
QS.append(Q("Q-D4-0001","D4-C01","intermediate",
"""A claims-summary service occasionally returns summaries that end abruptly. An engineer proposes rewriting the prompt to "always finish your sentences". The logged response envelope for a bad case shows `stop_reason: "max_tokens"`.""",
"""Where does the failure originate?""",
[("In the harness: output hit `max_tokens` and was shown as a finished answer.", True,
  "The envelope shows truncation. Raising the budget, continuing, or flagging truncated output are harness fixes."),
 ("In the model output: the model chose to stop early, so the prompt needs firmer instructions.", False,
  "`max_tokens` means the output budget ran out, not that the model chose to stop."),
 ("In the data: the source claim documents are too long for the model to summarise fully.", False,
  "Long inputs do not cause this stop reason; the output budget does."),
 ("In the tools: a tool call timed out and cut the response short mid-generation.", False,
  "A tool timeout would appear as a tool error or a different stop reason, not `max_tokens`.")],
"""Read the envelope (errors, `stop_reason`, result subtype) before the text. A `max_tokens` stop is a harness problem, not a model-behaviour problem.""",
"""Locating the failing layer before choosing a fix.""","""Envelope first: `max_tokens` output shown as complete is a harness bug.""",[STOP, EG6]))

QS.append(Q("Q-D4-0002","D4-C01","foundation",
"""An agent calling a `create_ticket` tool keeps sending an extra `priority_level` field that the schema does not define, and sometimes uses the wrong type for `due_date`. The team plans to add a paragraph to the system prompt explaining the schema again.""",
"""What is the better fix?""",
[("Enable `strict: true` on the tool definition and add a few `input_examples` to it.", True,
  "Strict tool use makes inputs conform to the schema, and examples show the correct shape; both beat extra prose."),
 ("Lengthen the tool description with a full sentence-by-sentence explanation of each field.", False,
  "Descriptions help, but the documented fix for invalid or extra parameters is strict mode and examples."),
 ("Switch to a larger model, which follows tool schemas more reliably than smaller ones.", False,
  "Model size is not the targeted fix for schema conformance."),
 ("Catch the error in the tool and silently drop unknown fields before creating the ticket.", False,
  "This hides the problem and still lets wrong types through.")],
"""Malformed or extra tool parameters are a tool-definition problem. `strict: true` and `input_examples` address it directly.""",
"""Fixing tool-call errors at the tool layer.""","""Extra or invalid tool parameters → `strict: true` / `input_examples`.""",[TTU], ts="2026-12-08"))

QS.append(Q("Q-D4-0003","D4-C01","advanced",
"""An HR assistant answers a policy question incorrectly. Investigation shows the retrieved document is the 2023 handbook, which states the old rule; the 2026 handbook was never indexed. Replaying the exact request with the 2026 text in context gives the right answer.""",
"""What is the most accurate diagnosis?""",
[("A data failure: the answer faithfully reflects a stale source, so fix indexing.", True,
  "The model answered correctly from what it was given; a faithful replay with correct data succeeds. The defect is in the source data."),
 ("A model failure: it should have known the policy had changed since 2023.", False,
  "Replay with correct context succeeds, which rules out the model as the origin."),
 ("A harness failure: compaction removed the newer handbook from the context window.", False,
  "The newer handbook was never indexed, so it was never in context to be removed."),
 ("A tool failure: the search tool returned an error that the agent ignored.", False,
  "The tool returned a result; it was the wrong document because the right one did not exist in the index.")],
"""Ask in order: did the request fail? was a needed fact missing or wrong? did a tool fail? does a faithful replay still fail? Here the data was wrong.""",
"""Separating model, harness, tool and data failures with a faithful replay.""","""Replay the exact request and change one thing at a time.""",[EG6, LOOP]))

# ---------------- C02 multi-turn, multi-agent, nondeterministic
QS.append(Q("Q-D4-0004","D4-C02","intermediate",
"""An intermittent failure in a coding agent appeared in about 1 in 8 runs. After a prompt tweak, the engineer reran the failing case once, it passed, and they closed the ticket. A week later it is back.""",
"""What should the engineer have done?""",
[("Measure the failure rate over many runs before and after, then segment failures.", True,
  "Identical prompts can produce different runs. A single green rerun says little about a 1-in-8 failure; measure rates."),
 ("Rerun the failing case three times and close the ticket if all three runs pass.", False,
  "Three passes are likely even if the failure rate is unchanged at 1 in 8."),
 ("Set temperature to zero so the run becomes fully deterministic and easy to verify.", False,
  "Agent runs are not made reliably deterministic this way, and some models reject sampling parameters."),
 ("Add more logging and wait for a user to report the failure again before retesting it.", False,
  "Waiting for users to find it again is not verification.")],
"""Non-deterministic failures need rates, not anecdotes. Measure pass rates (and pass^k for reliability), then segment by trace dimensions.""",
"""Verifying fixes for intermittent agent failures.""",""""Rerun works, so it's fixed" is wrong; measure a rate.""",[DEM, EG6]))

QS.append(Q("Q-D4-0005","D4-C02","advanced",
"""In a long Claude Code session, the agent followed the rule "never touch files under /legacy" for the first two hours, then edited a legacy file. The transcript shows a compaction just before the violation.""",
"""What is the most likely cause, and the fix?""",
[("Compaction dropped the early rule; put it in CLAUDE.md, which is re-injected.", True,
  "Compaction is lossy and can drop early instructions. CLAUDE.md is re-injected, so rules there persist."),
 ("The model forgot the rule because the session was too long; restart sessions every hour.", False,
  "Restarting treats the symptom; the cause is where the rule lived."),
 ("A hook allowed the edit; disable all hooks during long sessions to avoid conflicts.", False,
  "Nothing indicates a hook; disabling hooks removes enforcement."),
 ("The legacy file was renamed, so the path rule no longer matched it at that point.", False,
  "The transcript points to compaction, not a rename.")],
"""In multi-turn failures, find the first divergence and check what changed just before it. Compaction can drop early instructions; durable rules belong in CLAUDE.md (and must-hold rules in hooks).""",
"""Diagnosing failures that appear late in long sessions.""","""Instruction followed early, ignored later → compaction; move rules to CLAUDE.md.""",[COMP, EG6]))

QS.append(Q("Q-D4-0006","D4-C02","intermediate",
"""A research system's lead agent delegates to five subagents. Two subagents often research the same topic while a third area is never covered.""",
"""Where should the team look first?""",
[("At the delegation briefs: each needs an objective, output format and boundaries.", True,
  "Anthropic's multi-agent research write-up found vague briefs caused duplicated work and gaps; clear objectives, formats and boundaries fix it."),
 ("At the subagents' model choice, since a stronger model would coordinate with its peers.", False,
  "Subagents work from their briefs; a stronger model does not coordinate with siblings it cannot see."),
 ("At the number of subagents; always use fewer than three to avoid overlapping work.", False,
  "There is no such rule; the overlap comes from unclear briefs."),
 ("At the final synthesis step, which should remove duplicates after the research finishes.", False,
  "Deduplicating later wastes the duplicated work and does not fill the gap.")],
"""Multi-agent failures often live in hand-offs. Audit each brief in and summary out.""",
"""Debugging coordination failures in multi-agent systems.""","""Subagents duplicate work or miss areas → fix delegation briefs.""",[MAR]))

# ---------------- C03 refusals
QS.append(Q("Q-D4-0007","D4-C03","intermediate",
"""A tax-assistant team's error dashboard is flat, but users report more "I can't help with that" style blocks. The team counts only HTTP errors.""",
"""What should they change in monitoring?""",
[("Track refusals as their own metric: they arrive as 200s with `stop_reason: \"refusal\"`.", True,
  "Refusals are successful HTTP responses, so error dashboards miss them. They need their own metric, alongside text refusals detected by graders."),
 ("Lower the HTTP error alert threshold so smaller increases in errors trigger alerts.", False,
  "Refusals are not HTTP errors, so a lower threshold still misses them."),
 ("Parse each response's refusal `explanation` text into a dashboard of causes.", False,
  "The explanation text is not stable and is for display only."),
 ("Count every response that has an empty text block as a refusal in the error metric.", False,
  "Empty text has several causes; use the stop reason and category.")],
"""Refusals come in three shapes: `stop_reason: "refusal"` on a 200, 400 validation errors, and refusals written as text. Monitor them explicitly.""",
"""Making refusals visible in monitoring.""","""Error rate flat, users report blocks → refusals are 200s; add a refusal metric.""",[REF, SREF]))

QS.append(Q("Q-D4-0008","D4-C03","advanced",
"""Refusals began right after a developer added a `reasoning` string field to the structured-output schema, asking Claude to explain its full chain of thought there. The refusals carry `stop_details.category: "reasoning_extraction"`.""",
"""What is the correct fix?""",
[("Drop the visible-reasoning request; rely on thinking blocks instead.", True,
  "`reasoning_extraction` means the prompt or schema asks for visible reasoning. Fix the prompt; don't switch models."),
 ("Add a fallback model so refused requests are retried on a different model.", False,
  "For this category the documented fix is the prompt; a fallback leaves the cause in place."),
 ("Retry the same request on the same model, since refusals are often transient.", False,
  "Retrying a refusal on the same model in the same context rarely helps."),
 ("Raise `max_tokens` so the model has room to write its full reasoning out.", False,
  "Budget is unrelated to why the request is refused.")],
"""Refusal handling depends on the category. `reasoning_extraction` is fixed in the prompt or schema; other categories in legitimate workflows can use a fallback model.""",
"""Choosing the refusal remedy by category.""","""`reasoning_extraction` → fix the prompt, not the model.""",[REF], ts="2026-12-08"))

# ---------------- C04 grounding failures
QS.append(Q("Q-D4-0009","D4-C04","intermediate",
"""A support bot gave a wrong answer about a warranty policy. The correct document exists in the knowledge base. Retrieval logs show it was not among the passages returned for the query.""",
"""What should the team fix first?""",
[("Retrieval: try contextual retrieval, hybrid BM25 search, or a reranker.", True,
  "The gold passage never reached the model, so this is a retrieval miss. Improving retrieval is the fix."),
 ("The prompt: tell the model to rely only on retrieved passages and say \"I don't know\".", False,
  "That helps with answers that go beyond sources, but the right passage was never retrieved."),
 ("The model: switch to a larger model that knows more about warranty policies.", False,
  "A larger model does not fix passages that are never retrieved."),
 ("Citations: enable citations so the wrong answer is at least traceable to its source.", False,
  "Traceability helps audits but does not retrieve the missing document.")],
"""Grounding failures have distinct points: retrieval miss, use failure, attribution failure, and bad source data. Retrieval logs tell you which.""",
"""Locating a grounding failure in the pipeline.""","""Correct document exists but wasn't retrieved → fix retrieval.""",[CR, EG6]))

QS.append(Q("Q-D4-0010","D4-C04","intermediate",
"""In a contract-analysis tool, the right clause was retrieved and placed in context, yet the answer states a notice period that contradicts that clause.""",
"""Which mitigation targets this failure?""",
[("Ask for relevant quotes first and answer only from them, allowing \"I don't know\".", True,
  "This is a use failure: the passage was present but not used correctly. Quote-first and answer-from-sources reduce it."),
 ("Add a reranker so the right clause is ranked higher among the retrieved passages.", False,
  "The clause was already retrieved and in context, so ranking is not the failing stage."),
 ("Rebuild the index with contextual retrieval so chunks carry their own context.", False,
  "Retrieval worked; the failure happened in how the answer used it."),
 ("Expand the candidate pool from 20 to 100 passages to give the model more evidence.", False,
  "More passages add noise to a use failure rather than fixing it.")],
"""When the passage is retrieved but the answer goes beyond or against it, constrain the answer policy: quotes first, answer from sources, allow uncertainty.""",
"""Matching the grounding fix to the failing stage.""","""Answer contradicts the retrieved passage → use failure; quote-first.""",[RH]))

QS.append(Q("Q-D4-0011","D4-C04","foundation",
"""Leadership asks whether adding hallucination-reduction techniques (quote-first, citations, allowing "I don't know") will eliminate wrong answers from the policy assistant.""",
"""What is the accurate answer?""",
[("No; they reduce hallucinations but don't remove them, so keep evals and review.", True,
  "Anthropic's guidance says these techniques reduce, not eliminate, hallucinations."),
 ("Yes; with citations enabled the model can only state text that appears in sources.", False,
  "Citations make claims checkable; they do not make wrong claims impossible."),
 ("Yes, as long as the model is told to say \"I don't know\" whenever it is unsure.", False,
  "Permission to express uncertainty helps but does not guarantee correctness."),
 ("No; these techniques only work for web search, not for internal documents.", False,
  "The techniques apply to internal documents too; the limit is that none is complete.")],
"""Hallucination-reduction techniques lower the rate of errors. Monitoring, evals and human review remain necessary.""",
"""Setting accurate expectations for grounding controls.""","""Techniques reduce hallucinations; they don't remove them.""",[RH]))

# ---------------- C05 incident response
QS.append(Q("Q-D4-0012","D4-C05","advanced",
"""Quality of a customer-facing assistant dropped sharply an hour after the team moved from one model ID to a newer one. The cause is unclear and customers are affected now.""",
"""What is the best first move?""",
[("Mitigate first: pin the last qualified model ID, then diagnose with users protected.", True,
  "Triage, mitigate, verify, communicate, learn. Pinned model IDs make a fast rollback possible."),
 ("Diagnose fully before changing anything, so the root cause is not hidden by a rollback.", False,
  "Long diagnosis while users are harmed is a known trap; mitigate first."),
 ("Enable refusal fallback, which automatically routes bad answers to another model.", False,
  "Fallback handles refusals only, not lower quality answers."),
 ("Let the monitoring agent roll back production on its own to save on-call time.", False,
  "Production actions need human approval or a pre-approved runbook.")],
"""In LLM incidents, mitigate before full diagnosis when users are harmed. If the regression began with a model change, pin the previous model ID.""",
"""Ordering incident-response steps.""","""Began with a model change → pin the last qualified model ID.""",[MODELS, T_ONC]))

QS.append(Q("Q-D4-0013","D4-C05","intermediate",
"""An on-call workflow uses Claude in the team's channel. Claude has diagnosed a bad deploy as the likely cause of an outage, drafted a rollback, and drafted a message to affected customers.""",
"""What should happen next?""",
[("A person approves the rollback in the thread and reviews and sends the customer message.", True,
  "Claude proposes; a person approves rollbacks and sends customer replies."),
 ("Claude executes the rollback and sends the message, since its diagnosis was confident.", False,
  "Confidence does not replace human approval for production actions and customer communication."),
 ("Claude executes the rollback but holds the customer message for human review only.", False,
  "Rollbacks also require human approval or a pre-approved runbook."),
 ("Claude pages every engineer so the whole team can review the proposed actions together.", False,
  "Paging everyone is noisy; P1 escalations mention a person, others go to the queue.")],
"""Human approval is required for production changes and customer communications, even when Claude does the investigation and drafting.""",
"""Designing human oversight into incident response.""","""Claude proposes; a person approves and sends.""",[T_ONC, T_ESC]))

# ---------------- C06 learning loops
QS.append(Q("Q-D4-0014","D4-C06","intermediate",
"""A retrieval bug was fixed in March. In May, after a refactor, the same bug returned and reached customers before anyone noticed.""",
"""What was missing from the March incident close-out?""",
[("A regression eval reproducing the failure, run in CI to gate future changes.", True,
  "Every incident should leave a postmortem, a regression eval and a monitoring change. The eval would have caught the reintroduced bug."),
 ("A longer postmortem document describing the March fix in more detail for future readers.", False,
  "Documentation alone does not stop the regression from returning."),
 ("A note in the postmortem naming the engineer who introduced the original bug.", False,
  "Postmortems are blameless; naming people does not prevent recurrence."),
 ("A rule that refactors must be reviewed by the engineer who fixed the original bug.", False,
  "Depending on one person is fragile; an automated eval is the durable control.")],
"""Close incidents with three outputs: a blameless postmortem, a regression eval that gates changes, and a monitoring change.""",
"""Turning incidents into durable protections.""","""Same issue recurred → no regression eval was added.""",[T_CEV, T_SPM]))

QS.append(Q("Q-D4-0015","D4-C06","advanced",
"""After an incident, a team's draft postmortem lists a single root cause ("engineer deployed untested prompt") and names that engineer. Evals had passed, yet users still saw degraded answers for two days.""",
"""Which TWO improvements should the postmortem lead to?""",
[("Rewrite it blamelessly, with contributing factors, not one person.", True,
  "Blameless postmortems examine system behaviour and contributing factors; single-cause, person-focused write-ups miss them."),
 ("Add continuous evals on production traffic plus user-feedback signals.", True,
  "Passing offline evals while users saw degradation shows the evals were not sensitive to it or not run on production."),
 ("Require that the named engineer approve all future prompt changes.", False,
  "This is person-focused and adds a bottleneck without fixing the gap in evaluation."),
 ("Remove the evals, since they passed and therefore gave false confidence.", False,
  "The fix is better coverage, not fewer evals."),
 ("Treat the passing evals as proof the agent was fine and close the incident.", False,
  "Users saw degradation, so the evals were incomplete; read transcripts before trusting scores.")],
"""Good learning loops are blameless, consider several contributing factors, and close detection gaps, including evals that run on production.""",
"""Writing postmortems that change the system.""","""Blameless, multi-factor postmortems; continuous production evals when offline evals miss issues.""",[DEM, T_DPM, PM3], multi=2))
