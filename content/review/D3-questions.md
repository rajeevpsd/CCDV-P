# CCDV-P Phase 4 review copy: D3 Observability and Production Monitoring questions

Generated from `data/questions.json`. The JSON is the source of truth. All questions are original and have status **draft** until approved; none is an Exam Guide sample item.

**18 questions.** Difficulty: {'intermediate': 8, 'advanced': 6, 'foundation': 4}. Type: {'single': 17, 'multiple': 1}. Correct-answer positions (single-answer): {'A': 4, 'B': 5, 'C': 4, 'D': 4}. Hinge on time-sensitive facts (kept out of scored mocks): 6.


## D3-C01 Distributed tracing for agent loops and tool calls


### Q-D3-0001 (intermediate, Choose ONE · time-sensitive)

A team's agent turns are slow, but their traces show only one long span per turn. They cannot tell whether the model call, a hook or one of their custom tools is taking the time.

**What should they look for in their telemetry setup?**

- **A.** The `console` exporter, which prints every span with full timing detail.
- **B.** Raw API bodies, which include per-tool timing in the response payload.
- **C.** Tool-level spans, such as `claude_code.tool` and custom tool spans.
- **D.** A higher sampling rate, since slow turns are dropped from sampled traces.

<details><summary>Answer: C</summary>

- ❌ **A**: Under the Agent SDK stdout is the message channel, so the console exporter is the wrong choice, and it adds no new spans.
- ❌ **B**: Response bodies hold content, not per-tool timing; span structure is what shows latency by step.
- ✅ **C**: Claude Code traces break an interaction into llm_request, tool and hook spans; API tracing adds spans for custom tool use. These show where time goes.
- ❌ **D**: Sampling decides whether a trace is kept, not how much detail it has. The missing piece is child spans.

**Explanation.** Agent latency needs per-step spans. Claude Code and Agent SDK telemetry emit interaction, llm_request, tool and hook spans; API tracing adds detail for server and custom tools.

**Developer decision.** Instrumenting an agent so latency can be attributed to a step.

**Exam lesson.** Can't tell which tool is slow → tool spans.

**Sources.** SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS); SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS); SRC-EG-p06 (EXAM GUIDE)

</details>


### Q-D3-0002 (intermediate, Choose ONE · time-sensitive)

A company enabled API tracing to its observability backend. The API spans arrive, but they show up as separate traces instead of nested under the application's own request spans.

**What is the fix?**

- **A.** Propagate the W3C `traceparent` header by calling the SDK inside the app's active span.
- **B.** Switch from API tracing to SDK tracing, which nests automatically in every case.
- **C.** Turn on full-content capture so the backend can match spans by prompt text.
- **D.** Send API spans and application spans to two different backends, then join them by timestamp.

<details><summary>Answer: A</summary>

- ✅ **A**: API spans join your trace when the request carries your trace context via `traceparent`.
- ❌ **B**: SDK tracing is client-side and complements API tracing; linking still depends on context propagation.
- ❌ **C**: Content capture does not link traces and adds privacy risk.
- ❌ **D**: Timestamp joins are unreliable; trace context propagation is how spans are linked.

**Explanation.** Trace context travels in the W3C `traceparent` header. Without it, the API cannot attach its spans to your application's trace.

**Developer decision.** Building one end-to-end trace across your app and the API.

**Exam lesson.** Separate traces → propagate `traceparent`.

**Sources.** SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS); SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D3-0003 (advanced, Choose ONE · time-sensitive)

A team traces requests end to end. A sampled subset of requests shows API spans, but many requests that clearly reached the API have none, even though the API tracing destination is healthy.

**What is the most likely cause?**

- **A.** Spans are delivered exactly once and in batches, so the rest are still queued.
- **B.** Their `traceparent` had the sampled flag off, so no API spans were made.
- **C.** API tracing only records requests that use server tools.
- **D.** The destination was disabled after a failure, so only some spans arrive.

<details><summary>Answer: B</summary>

- ❌ **A**: Delivery is at-least-once and best effort; it does not hold spans back like this.
- ✅ **B**: The API respects the sampling decision in `traceparent`. If the sampled flag is off, it does not emit API spans.
- ❌ **C**: API tracing covers model requests generally, not only server tools.
- ❌ **D**: A disabled destination stops delivery entirely, and the destination here is healthy.

**Explanation.** Your application's sampling decision flows to the API through `traceparent`. Requests marked not-sampled produce no API spans.

**Developer decision.** Interpreting gaps in traces.

**Exam lesson.** Some requests have no API spans → sampled flag off.

**Sources.** SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D3-0004 (foundation, Choose ONE)

A finance team wants to reconcile monthly Claude spend per department. An engineer proposes summing token counts from the trace spans in the observability backend.

**What is the problem with this plan?**

- **A.** Spans never include the model name, so costs cannot be priced.
- **B.** Spans are retained for only 24 hours, which is too short for a monthly view.
- **C.** Spans only include output tokens, so input costs would be missing.
- **D.** Span delivery is best effort and at least once; use usage data.

<details><summary>Answer: D</summary>

- ❌ **A**: Spans do include model information; reliability of delivery is the real concern.
- ❌ **B**: Retention depends on your backend; 24 hours relates to failed-delivery handling, not storage.
- ❌ **C**: Spans carry input and output token attributes; the issue is delivery guarantees.
- ✅ **D**: Trace delivery can duplicate or drop spans, so traces are not an audit-grade usage record. Usage and cost APIs are.

**Explanation.** Telemetry is for operations, not billing. API span delivery is at-least-once and best effort, so use usage and cost data for financial reconciliation.

**Developer decision.** Choosing the right data source for each question.

**Exam lesson.** Need a complete billing record → use usage/cost data, not spans.

**Sources.** SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS); SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS)

</details>


## D3-C02 Token, cost and cache-performance metrics


### Q-D3-0005 (intermediate, Choose ONE)

A dashboard computes cache hit rate as `cache_read_input_tokens / input_tokens` from API responses. It shows values above 100% on busy days, which nobody believes.

**What is wrong with the formula?**

- **A.** The formula should use OTel's `gen_ai.usage.input_tokens` plus the cache fields.
- **B.** API `input_tokens` excludes cache; divide by the sum of all input fields.
- **C.** Cache hit rate cannot be computed from API responses; only the Console shows it.
- **D.** Cache reads are reported in output tokens, so the formula mixes input and output.

<details><summary>Answer: B</summary>

- ❌ **A**: OTel's input-token attribute already includes cache tokens, so adding them again double counts.
- ✅ **B**: On the API, total input = `input_tokens` + `cache_read_input_tokens` + `cache_creation_input_tokens`. Using `input_tokens` alone as the denominator inflates the rate.
- ❌ **C**: The response usage fields are exactly what you need for the calculation.
- ❌ **D**: Cache reads are input tokens with their own field.

**Explanation.** API `input_tokens` excludes cached tokens, while OTel's `gen_ai.usage.input_tokens` includes them. Know which one a dashboard uses before computing rates.

**Developer decision.** Computing cache metrics from the right fields.

**Exam lesson.** `input_tokens` excludes cache on the API; the OTel attribute includes it.

**Sources.** SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS); SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D3-0006 (advanced, Choose ONE)

After an engineer enabled both SDK tracing and API tracing to the same backend, the token totals in the dashboard doubled, although the invoice did not change.

**What should the dashboard do?**

- **A.** Count one span source per request and dedupe by trace and span ID.
- **B.** Treat the higher total as correct and ask Anthropic to correct the invoice.
- **C.** Divide all token totals by two now that both tracing sources are enabled.
- **D.** Disable API tracing, because SDK tracing is the authoritative usage source.

<details><summary>Answer: A</summary>

- ✅ **A**: SDK and API spans both report usage for the same request. Summing both double counts; at-least-once delivery can also duplicate spans.
- ❌ **B**: The invoice is right; the dashboard is double counting.
- ❌ **C**: A fixed correction breaks whenever sampling or coverage differs between sources.
- ❌ **D**: API tracing adds detail SDK tracing lacks; the fix is to count once, not to lose detail.

**Explanation.** When several telemetry sources describe the same request, choose one for usage totals and deduplicate by trace and span ID.

**Developer decision.** Avoiding double counting in usage dashboards.

**Exam lesson.** Token totals double the bill → summed two span sources; dedupe.

**Sources.** SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS); SRC-DOC-otel-sdk (OFFICIAL ANTHROPIC DOCS); SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D3-0007 (intermediate, Choose ONE)

A team upgraded to a newer model. Traffic is flat, yet daily spend has nearly doubled. No code or prompts changed apart from the model ID.

**What should they investigate first?**

- **A.** Whether prompt caching stopped working because model IDs are part of the cache key.
- **B.** Whether the batch discount was removed for the new model.
- **C.** Whether the rate limits dropped, forcing more retries per request.
- **D.** Whether the default effort or thinking changed, raising output tokens.

<details><summary>Answer: D</summary>

- ❌ **A**: A model change does start a new cache, but that is a one-time effect, not a sustained doubling.
- ❌ **B**: Nothing suggests these are batch workloads, and spend doubled across normal traffic.
- ❌ **C**: Retries on 429s are not billed as successful output, and nothing points to rate limiting.
- ✅ **D**: Migrations can change effort defaults and thinking behaviour, raising output tokens without code changes. Re-baseline after any upgrade.

**Explanation.** Cost up with flat traffic usually means a change in model mix, effort or thinking, or cache hit rate. After an upgrade, check output tokens per request first.

**Developer decision.** Diagnosing cost changes from token metrics.

**Exam lesson.** Spend doubled after upgrade with same traffic → effort/thinking change.

**Sources.** SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS); SRC-T34-managing-spend (LEARNING MODULE)

</details>


### Q-D3-0008 (foundation, Choose ONE)

A platform team must decide whether to raise a product team's monthly Claude spend cap. The product team says it keeps running out.

**What should happen before the cap is raised?**

- **A.** Raise the cap immediately, because blocked engineers cost more than tokens.
- **B.** Move the team to a separate organization with its own limits.
- **C.** Review its usage by model and feature, and its default model.
- **D.** Disable prompt caching to make the team's cost easier to read.

<details><summary>Answer: C</summary>

- ❌ **A**: Raising caps without reviewing usage hides waste and makes later control harder.
- ❌ **B**: This removes central visibility rather than explaining the spend.
- ✅ **C**: Managing spend starts with understanding usage: which model, which feature, and whether a cheaper default would do.
- ❌ **D**: Caching lowers cost; turning it off would make spend worse.

**Explanation.** Spend requests are a prompt to review usage first: model choice, feature mix and efficiency, before raising caps.

**Developer decision.** Governing spend with data.

**Exam lesson.** Team keeps hitting its cap → review model default and usage first.

**Sources.** SRC-T34-managing-spend (LEARNING MODULE)

</details>


## D3-C03 Structured logs, traceability and privacy-safe content capture


### Q-D3-0009 (intermediate, Choose ONE · time-sensitive)

A healthcare company under HIPAA configured its API tracing destination with full content capture. The backend receives spans, but none contain prompts or responses.

**What explains this?**

- **A.** HIPAA-restricted organizations can export metadata only.
- **B.** Content capture must also be enabled in the application's system prompt.
- **C.** The per-span content limit is 0.75 MB, so large prompts are dropped entirely.
- **D.** Full content capture only works when sampling is set to 100%.

<details><summary>Answer: A</summary>

- ✅ **A**: For organizations under HIPAA, FERPA or K-12 restrictions, destinations export metadata only.
- ❌ **B**: Capture is configured on the destination, not in prompts.
- ❌ **C**: The size limit truncates large content; it would not remove every prompt.
- ❌ **D**: Sampling decides which requests produce spans, not whether content is included.

**Explanation.** Content export is restricted for HIPAA, FERPA and K-12 organizations: destinations send metadata only.

**Developer decision.** Knowing how compliance settings constrain telemetry.

**Exam lesson.** HIPAA org + Full content → still metadata only.

**Sources.** SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS); SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D3-0010 (advanced, Choose ONE · time-sensitive)

An organization with Zero Data Retention (ZDR) wants full prompt and response content in its own observability backend, for Messages API traffic and for Managed Agents sessions.

**What is accurate?**

- **A.** Only Managed Agents supports content export, because its sessions are stored server-side.
- **B.** Both are possible because content goes to the customer's backend, not Anthropic's.
- **C.** Possible for the Messages API; Managed Agents isn't ZDR-eligible.
- **D.** ZDR forbids any content export, so neither is possible.

<details><summary>Answer: C</summary>

- ❌ **A**: This reverses the documented position.
- ❌ **B**: Managed Agents is not ZDR-eligible, so the premise fails for that half.
- ✅ **C**: With ZDR, full content can still be exported for Messages API traffic (held in memory until delivered). Managed Agents is not ZDR-eligible.
- ❌ **D**: ZDR concerns Anthropic's retention; content can still be delivered to your own backend for the Messages API.

**Explanation.** ZDR and telemetry: Messages API content can be exported to your backend; Managed Agents is not ZDR-eligible. Exported content then follows your backend's retention.

**Developer decision.** Matching telemetry design to data-retention commitments.

**Exam lesson.** ZDR: full content OK for Messages API; not Managed Agents.

**Sources.** SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS); SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D3-0011 (intermediate, Choose ONE · time-sensitive)

A security team wants a per-user record of which tools Claude Code ran and whether each was approved, streamed into their SIEM.

**Which telemetry should they use?**

- **A.** Full raw API bodies for every request, searched later for tool names.
- **B.** The `claude_code.cost.usage` metric, broken down by model.
- **C.** Prompt caching metrics, which record every tool definition that was loaded.
- **D.** Claude Code `tool_decision` and `tool_result` events with user attributes.

<details><summary>Answer: D</summary>

- ❌ **A**: This captures far more sensitive content than needed and is harder to query than structured events.
- ❌ **B**: Cost metrics show spend, not individual tool decisions.
- ❌ **C**: Cache metrics measure token reuse, not who ran which tool.
- ✅ **D**: These events record each permission decision and tool result; resource attributes identify the user.

**Explanation.** Structured events answer audit questions with the least content. Capture only what the question needs.

**Developer decision.** Choosing the least-content telemetry that answers an audit question.

**Exam lesson.** Per-user record of tool calls → `tool_decision`/`tool_result` events.

**Sources.** SRC-DOC-otel-claude-code (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D3-0012 (foundation, Choose ONE)

A team uses metadata-only trace export and assumes nothing sensitive leaves their system. Their conversation IDs are built from the customer's email address.

**What is the risk?**

- **A.** The emails are exported only if the per-span size limit is exceeded.
- **B.** Identifiers you set, like conversation IDs, are exported in both modes.
- **C.** Emails are exported only to Anthropic, not to the customer's backend.
- **D.** None; metadata-only mode hashes every identifier before export.

<details><summary>Answer: B</summary>

- ❌ **A**: Size limits apply to content, not to identifiers.
- ✅ **B**: Metadata-only mode still exports names and IDs you set. Remove PII from identifiers.
- ❌ **C**: Trace destinations send data to your own backend; the concern is what you put in identifiers.
- ❌ **D**: Identifiers are not hashed; they are exported as you set them.

**Explanation.** Metadata-only does not mean anonymous. Names and identifiers you choose are exported, so keep PII out of them.

**Developer decision.** Designing identifiers that keep telemetry privacy-safe.

**Exam lesson.** Conversation ID contains an email → exported in both modes; remove PII.

**Sources.** SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS)

</details>


## D3-C04 SLIs, SLOs, alerting and dashboards for LLM-backed services


### Q-D3-0013 (intermediate, Choose ONE)

A document assistant's availability dashboard shows 99.9% success, counting HTTP 200 responses. Users keep reporting answers that stop mid-sentence.

**How should the success SLI change?**

- **A.** Add `tool_use` stop reasons to the failures, since they are incomplete answers.
- **B.** Keep counting HTTP 200 but add a separate panel for average response length.
- **C.** Count a request as good only if its stop reason shows a usable answer.
- **D.** Count only responses under a latency threshold as good.

<details><summary>Answer: C</summary>

- ❌ **A**: `tool_use` is a normal step in an agent loop, not a failed outcome.
- ❌ **B**: Length does not reliably show truncation, and the headline SLI stays misleading.
- ✅ **C**: A usable-answer SLI must look at `stop_reason`; HTTP 200 includes truncated and refused responses.
- ❌ **D**: Latency matters, but it does not catch truncated answers.

**Explanation.** For LLM services, define "good" with stop reasons and quality, not only HTTP status.

**Developer decision.** Defining SLIs users would actually notice.

**Exam lesson.** Dashboards green, answers cut off → SLI ignores `stop_reason`.

**Sources.** SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS); SRC-EG-p06 (EXAM GUIDE)

</details>


### Q-D3-0014 (advanced, Choose 2)

An on-call engineer was paged three times last week at night for single slow requests. Meanwhile, spend doubled over two weeks without any alert.

**Which TWO alerting changes fit best?**

- **A.** Alert on cost per successful task, not raw spend.
- **B.** Remove latency alerts and rely on user complaints.
- **C.** Page on every request above the p99 latency.
- **D.** Alert when raw daily spend exceeds last month's average.
- **E.** Page only on SLO burn rate, not on single slow requests.

<details><summary>Answer: A, E</summary>

- ✅ **A**: A normalised cost alert catches spend drift that raw thresholds miss or that hides inside traffic growth.
- ❌ **B**: This abandons monitoring rather than tuning it.
- ❌ **C**: This produces exactly the noisy night-time pages the team wants to stop.
- ❌ **D**: Raw spend ignores traffic, so it fires on healthy growth and misses efficiency regressions.
- ✅ **E**: Paging on burn rate ties alerts to user impact; single slow requests belong in logs.

**Explanation.** Page on SLO burn, raise tickets on cost and cache drift, and log blips. Normalise cost by successful tasks.

**Developer decision.** Designing alerting tiers for LLM services.

**Exam lesson.** Page on burn rate; cost-per-task alerts catch spend drift.

**Sources.** SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE); SRC-EG-p06 (EXAM GUIDE)

</details>


### Q-D3-0015 (foundation, Choose ONE)

Quality scores for a support bot dropped last Tuesday, the same day the team changed both the prompt and, for some tenants, the model. The dashboard shows only overall averages.

**What dashboard change would have made the cause clear?**

- **A.** Slice every panel by model and prompt version.
- **B.** Add a panel for total tokens per day.
- **C.** Show a 30-day rolling average so the drop is smoothed.
- **D.** Replace quality scores with HTTP success rate, which is less noisy.

<details><summary>Answer: A</summary>

- ✅ **A**: Slicing by model, prompt version, effort and tenant lets you see which change moved the metric.
- ❌ **B**: Token totals do not separate the two changes.
- ❌ **C**: Smoothing hides the drop rather than explaining it.
- ❌ **D**: HTTP success does not measure quality at all.

**Explanation.** Attribute changes by slicing metrics on model, prompt version, effort and tenant.

**Developer decision.** Making dashboards answer "what changed?".

**Exam lesson.** Can't see which change caused the regression → slice by model / prompt version.

**Sources.** SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)

</details>


## D3-C05 Detecting drift, regressions and anomalous usage


### Q-D3-0016 (intermediate, Choose ONE)

A grounding-accuracy metric slipped a little each day for three weeks. It never crossed the alert threshold, so no alert fired, and users noticed first.

**What should the team add?**

- **A.** An LLM that reviews the metric daily and decides whether it looks worse.
- **B.** A lower alert threshold, so any single reading below average pages on-call.
- **C.** A weekly manual review of the dashboard by the product manager.
- **D.** Western Electric drift rules that flag small sustained shifts.

<details><summary>Answer: D</summary>

- ❌ **A**: Detection should be deterministic; a model is not a reliable breach detector.
- ❌ **B**: A 1σ threshold fires by chance about once in six readings, which floods on-call.
- ❌ **C**: Manual review is slow and inconsistent compared with a rule.
- ✅ **D**: Drift rules catch small, sustained shifts that a single threshold misses.

**Explanation.** Control bands from a baseline mean and σ, plus drift rules such as 4 of 5 beyond 1σ or 8 in a row above the mean, detect gradual drift deterministically.

**Developer decision.** Choosing detection rules for slow regressions.

**Exam lesson.** Slow decline, no alert → drift rules, not just thresholds.

**Sources.** SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)

</details>


### Q-D3-0017 (advanced, Choose ONE)

A team compares quality after a model upgrade against a 30-day rolling baseline. Three weeks after the upgrade the dashboard shows no regression, yet blind reviews say answers are worse.

**What is the flaw?**

- **A.** Blind reviews are unreliable, so trust the dashboard.
- **B.** The rolling baseline absorbed the change; freeze it before upgrades.
- **C.** The rolling window was too short; extend it to 90 days.
- **D.** The model's quality varies randomly, so no baseline can detect regressions.

<details><summary>Answer: B</summary>

- ❌ **A**: The disagreement is a signal to check the method, and the method has a known flaw.
- ✅ **B**: A rolling mean gradually includes post-upgrade data, hiding the shift. Freeze the baseline at the change.
- ❌ **C**: A longer rolling window still absorbs the change, only more slowly.
- ❌ **D**: Variation is exactly what control bands account for.

**Explanation.** After a model or prompt change, compare against a baseline frozen before the change.

**Developer decision.** Detecting regressions caused by planned changes.

**Exam lesson.** Regression hidden by rolling average → frozen pre-upgrade baseline.

**Sources.** SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE); SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D3-0018 (advanced, Choose ONE)

A team wants its monitoring agent to respond to metric breaches. The proposal: when quality falls below 3σ, the agent edits production configuration directly to roll back.

**What does the recommended tiering say instead?**

- **A.** Let the agent decide the tier from the metric, since it understands context best.
- **B.** At 3σ, propose a fix via PR or a pre-approved rollback runbook only.
- **C.** Page a human at 1σ so nothing is missed.
- **D.** Let the agent act directly at 3σ, since three-sigma breaches are almost never chance.

<details><summary>Answer: B</summary>

- ❌ **A**: Breach detection and tiers should be deterministic, not model judgment.
- ✅ **B**: The tutorial's tiers limit what the agent may do at each level; even at 3σ it acts through a PR or a pre-approved rollback runbook.
- ❌ **C**: 1σ exceedances happen by chance about once in six readings.
- ❌ **D**: Low chance of noise does not make direct production edits safe.

**Explanation.** Tiered responses: log, diagnose read-only, and propose via PR or a pre-approved runbook. Every fix also adds an eval.

**Developer decision.** Bounding automated responses to monitoring signals.

**Exam lesson.** Agent auto-remediates production → restrict to PR or approved runbook.

**Sources.** SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)

</details>

