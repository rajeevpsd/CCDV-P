# CCDV-P Phase 4 review copy: D6 Cost and Latency Optimization at Scale questions

Generated from `data/questions.json`. The JSON is the source of truth. All questions are original and have status **draft** until approved; none is an Exam Guide sample item.

**12 questions.** Difficulty: {'intermediate': 6, 'advanced': 4, 'foundation': 2}. Type: {'single': 11, 'multiple': 1}. Correct-answer positions (single-answer): {'A': 3, 'B': 2, 'C': 3, 'D': 3}. Hinge on time-sensitive facts (kept out of scored mocks): 3.


## D6-C01 Cost modeling and forecasting from usage data


### Q-D6-0001 (intermediate, Choose ONE)

A team moved a document-triage agent to a cheaper model to save money. Per-request cost fell, but monthly spend rose. Traces show more retries, more turns per task and more tasks escalated to humans.

**Which comparison should have guided the decision?**

- **A.** Benchmark accuracy from public leaderboards for the two candidate models.
- **B.** Average cost per request over a week of traffic, excluding retried requests.
- **C.** Price per million input and output tokens for each model, from the pricing page.
- **D.** Cost per completed task on real traffic, including retries and the tail.

<details><summary>Answer: D</summary>

- ❌ **A**: Public benchmarks do not reflect cost or success on this team's tasks.
- ❌ **B**: Excluding retries hides exactly the overhead that made the cheaper model expensive.
- ❌ **C**: List price ignores how many tokens and attempts each model needs to finish a task.
- ✅ **D**: A cheaper model can cost more per finished task if it fails or loops more. Compare on cost per completed task.

**Explanation.** Compare models on cost per completed task, on your own traffic, including failures, retries and the expensive tail.

**Developer decision.** Choosing a model on total cost to finish work.

**Exam lesson.** Cheaper model costs more in practice → compare cost per completed task.

**Sources.** SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS); SRC-T78-choosing-the-right-model (LEARNING MODULE)

</details>


### Q-D6-0002 (advanced, Choose ONE)

An agent's cost per task rises much faster than the number of turns it takes. Long tasks with 40 turns cost far more than twice as much as 20-turn tasks.

**What explains this, and which levers help most?**

- **A.** Output tokens are billed at a higher rate after 20 turns; cap tasks at 20 turns.
- **B.** Each turn resends the growing history; use caching and programmatic tool calling.
- **C.** The model's effort setting increases automatically as the conversation gets longer.
- **D.** Rate limits throttle long tasks, causing retries that are billed twice over time.

<details><summary>Answer: B</summary>

- ❌ **A**: There is no per-turn price step; the growth comes from resent input.
- ✅ **B**: Agent cost grows roughly quadratically with turns because history is resent. Caching makes resends cheaper; programmatic tool calling keeps bulky results out.
- ❌ **C**: Effort does not rise automatically with length.
- ❌ **D**: Throttled requests are not billed as completed output; nothing indicates rate limiting.

**Explanation.** In agent loops, every turn resends the full history, so cost grows roughly with the square of turns. Caching and keeping large tool results out of context are the main levers.

**Developer decision.** Modelling agent cost growth.

**Exam lesson.** Agent cost ≈ quadratic in turns; cache and use programmatic tool calling.

**Sources.** SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE); SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)

</details>


## D6-C02 Model routing, cascades and effort across the Claude family


### Q-D6-0003 (intermediate, Choose ONE)

On an analysis task, the model often stops before finishing, although when prompted to continue it clearly knows the answer. The team plans to move to the most capable model tier.

**What should they try first?**

- **A.** Raise the effort level on the current model; it controls how hard the model works.
- **B.** Increase `max_tokens` so the model has more room to complete the analysis task.
- **C.** Move to the most capable model and set its effort to the maximum level available.
- **D.** Add a cascade that sends every request to two models and keeps the longer answer.

<details><summary>Answer: A</summary>

- ✅ **A**: Stopping early while knowing the answer is an effort signal. Effort sets how hard a model works; the model tier sets how capable it is.
- ❌ **B**: If output were truncated, `stop_reason` would show `max_tokens`; this is about stopping early.
- ❌ **C**: This changes the costly lever first, and max effort on a bigger model is rarely needed.
- ❌ **D**: Doubling every request adds cost and does not address the effort setting.

**Explanation.** Effort controls how hard a model works; the model controls how capable it is. Raise effort before changing tiers when the model stops early.

**Developer decision.** Choosing between effort and model tier.

**Exam lesson.** Model knew the answer but stopped early → raise effort, not model.

**Sources.** SRC-DOC-effort (OFFICIAL ANTHROPIC DOCS); SRC-T78-choosing-the-right-effort-level-in-claude-code (LEARNING MODULE)

</details>


### Q-D6-0004 (advanced, Choose ONE)

A team's classification outputs can be checked automatically. Today every request runs on a high tier at high effort. They want to cut cost without reducing the share of correct classifications.

**Which design fits best?**

- **A.** Route every request to the smallest model and accept the lower accuracy it gives.
- **B.** Keep the current setup but stream the responses to reduce the processing cost.
- **C.** A cascade: cheap first, re-running only items that fail the check higher.
- **D.** Switch models on each turn depending on load, inside the same cached conversation.

<details><summary>Answer: C</summary>

- ❌ **A**: This cuts cost by giving up correctness, which the team does not want.
- ❌ **B**: Streaming improves perceived latency, not cost.
- ✅ **C**: When outputs are checkable, a cascade spends more only on items that fail verification; Anthropic reports large savings from this pattern.
- ❌ **D**: Caches are per model; switching mid-conversation loses the cache.

**Explanation.** Cascades work when outputs are verifiable: start cheap, escalate only on verified failures.

**Developer decision.** Designing a cost-aware routing strategy.

**Exam lesson.** Checkable outputs → cascade low to high on verified failures.

**Sources.** SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS); SRC-DOC-effort (OFFICIAL ANTHROPIC DOCS)

</details>


## D6-C03 Caching strategy and cache diagnostics


### Q-D6-0005 (intermediate, Choose ONE · time-sensitive)

Cache diagnostics for a chatbot show every request as a cache miss with reason `system_changed`. The system prompt begins with "Current time: <timestamp>".

**What is the fix?**

- **A.** Pre-warm the cache with a dummy request before each real request to the API.
- **B.** Put `cache_control` on the user message instead of on the system prompt.
- **C.** Move the timestamp out of the cached prefix, e.g. into the latest user message.
- **D.** Switch to the 1-hour cache TTL so the cached prompt survives between requests.

<details><summary>Answer: C</summary>

- ❌ **A**: Pre-warming caches a prefix that is different on the next request anyway.
- ❌ **B**: The changing timestamp still sits earlier in the prefix, so nothing before it can be reused.
- ✅ **C**: Any change early in the prefix invalidates the cache. Volatile values belong after the cached content.
- ❌ **D**: TTL does not help when the prefix itself changes on every request.

**Explanation.** Request prefix order is tools, then system, then messages. Keep volatile content out of the cached prefix; diagnostics name the earliest divergence.

**Developer decision.** Making prompts cache-friendly.

**Exam lesson.** Every request misses with `system_changed` → move the timestamp.

**Sources.** SRC-DOC-cache-diagnostics (OFFICIAL ANTHROPIC DOCS); SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D6-0006 (foundation, Choose ONE · time-sensitive)

A team added `cache_control` to a short 300-token system prompt. There are no errors, but cache reads stay at zero.

**What is the most likely reason?**

- **A.** System prompts cannot be cached; only tool definitions and messages can be.
- **B.** The prefix is below the minimum cacheable length, so nothing gets cached.
- **C.** Cache reads only appear after the 5-minute TTL has elapsed for the first time.
- **D.** Caching needs a beta header that was not sent, so the API ignored the request.

<details><summary>Answer: B</summary>

- ❌ **A**: System prompts can be cached; the prefix length is the issue.
- ✅ **B**: Content below the model's minimum cacheable length is processed normally without caching and without an error.
- ❌ **C**: Reads appear on the next matching request within the TTL, not after it.
- ❌ **D**: Prompt caching does not need a beta header on current models.

**Explanation.** Prompts shorter than the minimum cacheable length (512 tokens on current models, per the docs at time of writing) are not cached and do not raise an error.

**Developer decision.** Diagnosing silent cache misses.

**Exam lesson.** Short prompt, no cache hits, no errors → below minimum length.

**Sources.** SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)

</details>


## D6-C04 Batch vs real-time economics and per-tenant budget enforcement


### Q-D6-0007 (foundation, Choose ONE)

A marketing team runs a nightly job that rewrites 200,000 product descriptions. Nobody needs results before morning, and cost matters.

**Which approach fits?**

- **A.** The Message Batches API, with shared instructions cached, to get the 50% discount.
- **B.** A single long agent session that works through all descriptions one by one.
- **C.** Fast mode on the real-time API, so the whole job finishes well before morning.
- **D.** Real-time streaming requests, so each description appears as soon as it is ready.

<details><summary>Answer: A</summary>

- ✅ **A**: Latency-tolerant bulk work belongs in batches; caching shared instructions stacks with the discount.
- ❌ **B**: A single session accumulates history and cost; independent items suit batches.
- ❌ **C**: Fast mode costs a premium to reduce latency, which this job does not need.
- ❌ **D**: Streaming suits users waiting on output; nobody is waiting here, and it costs more.

**Explanation.** Batch work gets 50% off. Combine it with caching for shared context, and shard within per-batch limits.

**Developer decision.** Matching workloads to batch or real-time.

**Exam lesson.** Nightly, cost matters, latency doesn't → Batch API.

**Sources.** SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS); SRC-DOC-pricing (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D6-0008 (advanced, Choose 2)

A SaaS platform offers Claude-powered features to many customers with contractual monthly budgets. Last month one customer's runaway agent loop consumed a large share of the organization's rate limits and spend.

**Which TWO controls best enforce per-customer budgets?**

- **A.** Per-run budgets such as `max_budget_usd` in the Agent SDK for each agent run.
- **B.** Retrying 400 spend-limit errors with backoff so customers are not interrupted.
- **C.** A single shared workspace with a higher organization-wide rate limit.
- **D.** Metering in the application only, with an invoice adjustment at month end.
- **E.** A workspace per tenant, each with its own spend and rate limits.

<details><summary>Answer: A, E</summary>

- ✅ **A**: Run-level budgets stop a runaway loop before it consumes the tenant's monthly budget.
- ❌ **B**: A spend-limit 400 is not retryable; it means the budget is reached.
- ❌ **C**: More shared capacity does not isolate tenants from each other.
- ❌ **D**: App-only metering without an API-side cap lets a runaway loop continue.
- ✅ **E**: Workspace limits cap a tenant's spend and throughput at the API, beneath organization limits.

**Explanation.** Per-tenant budgets combine API-side caps (workspace spend and rate limits) with run-level budgets for agents.

**Developer decision.** Enforcing tenant budgets in a multi-tenant product.

**Exam lesson.** One tenant's loop exhausted org limits → per-workspace limits plus run budgets.

**Sources.** SRC-DOC-workspaces (OFFICIAL ANTHROPIC DOCS); SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS); SRC-T34-managing-spend (LEARNING MODULE)

</details>


## D6-C05 Latency engineering: TTFT vs total latency, streaming and output length


### Q-D6-0009 (intermediate, Choose ONE)

A coding assistant's median total latency is acceptable, but users say it "feels frozen" because nothing appears for several seconds while it works, including while it prepares tool calls.

**What is the best improvement?**

- **A.** Switch to the Batch API so requests are processed more efficiently overall.
- **B.** Lower `max_tokens` so responses finish sooner on average across all requests.
- **C.** Move to the most capable model so it decides faster which tools to call.
- **D.** Stream responses, including tool call progress, to cut perceived latency.

<details><summary>Answer: D</summary>

- ❌ **A**: Batch processing adds delay and suits offline work only.
- ❌ **B**: `max_tokens` truncates answers mid-sentence and does not fix the frozen feeling.
- ❌ **C**: A larger model is usually slower, not faster.
- ✅ **D**: Streaming shows output and tool activity as it happens. It improves perceived latency, not total time.

**Explanation.** Time to first token and total latency are different. Streaming text and tool status addresses perceived latency.

**Developer decision.** Reducing perceived latency in interactive tools.

**Exam lesson.** Users say it feels frozen → stream.

**Sources.** SRC-DOC-streaming (OFFICIAL ANTHROPIC DOCS); SRC-T78-streaming-tool-calls-no-more-frozen-spinners (LEARNING MODULE); SRC-DOC-reduce-latency (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D6-0010 (intermediate, Choose ONE)

Product wants shorter answers from a help bot to cut latency. An engineer proposes setting `max_tokens` to 80.

**What is the better approach?**

- **A.** Set `max_tokens` to 80 and append "..." to any response that is cut off early.
- **B.** Ask for "under 50 words" exactly, since models count words precisely in output.
- **C.** Ask for two sentences in the prompt; keep `max_tokens` only as a guard.
- **D.** Enable fast mode, which produces shorter answers at the same price as before.

<details><summary>Answer: C</summary>

- ❌ **A**: This still truncates answers and hides the problem from users.
- ❌ **B**: Sentence or paragraph limits work better than exact word counts.
- ✅ **C**: Prompting for length shortens answers naturally; `max_tokens` cuts them off mid-sentence.
- ❌ **D**: Fast mode speeds up output generation at a premium price; it does not shorten answers.

**Explanation.** Shorter output is a prompt-design choice. Use sentence or paragraph limits rather than truncating with `max_tokens`.

**Developer decision.** Controlling output length for latency.

**Exam lesson.** Use prompt length limits; `max_tokens` truncates.

**Sources.** SRC-DOC-reduce-latency (OFFICIAL ANTHROPIC DOCS)

</details>


## D6-C06 Parallel tools, programmatic tool calling, effort and thinking for latency and cost


### Q-D6-0011 (intermediate, Choose ONE)

Claude returns three `tool_use` blocks in one response for independent lookups. The team's loop executes them, but sends each result back in its own user message. Over time Claude makes fewer parallel calls.

**What should the loop do instead?**

- **A.** Return all tool results in one user message, with `is_error` set on failures.
- **B.** Run all tools sequentially and send a combined summary as plain assistant text.
- **C.** Execute only the first `tool_use` block and ask Claude to request the others again.
- **D.** Disable parallel tool use and run each tool in its own conversation turn instead.

<details><summary>Answer: A</summary>

- ✅ **A**: Sending results in separate messages discourages parallel calls. One message with all results keeps parallelism working.
- ❌ **B**: Results must be returned as `tool_result` blocks for each call.
- ❌ **C**: Reading only the first block loses work and adds turns.
- ❌ **D**: This gives up the latency benefit of parallel calls.

**Explanation.** Parallel tool use depends on correct result formatting: all results in one user message, with `is_error: true` for any that failed.

**Developer decision.** Implementing the tool loop so parallel calls stay effective.

**Exam lesson.** Fewer parallel calls than expected → results sent in separate messages.

**Sources.** SRC-DOC-parallel-tool-use (OFFICIAL ANTHROPIC DOCS); SRC-T78-parallel-tool-calling-cut-the-latency (LEARNING MODULE)

</details>


### Q-D6-0012 (advanced, Choose ONE · time-sensitive)

A developer adds `effort: "low"` to a request next to the `thinking` parameter and sees no change. They also want to know whether to keep thinking on for a simple classification endpoint.

**What should they change?**

- **A.** Keep effort beside `thinking` but raise `budget_tokens` to make the setting take effect.
- **B.** Switch to the largest model, which ignores effort settings on simple tasks anyway.
- **C.** Remove effort and set `max_tokens` very low so the model has no room to think.
- **D.** Put effort inside `output_config`, and lower effort since thinking adapts on its own.

<details><summary>Answer: D</summary>

- ❌ **A**: Effort does not belong beside `thinking`, and a bigger thinking budget does the opposite of what is wanted.
- ❌ **B**: Larger models do not ignore effort, and the change raises cost.
- ❌ **C**: This truncates output instead of reducing reasoning in a controlled way.
- ✅ **D**: Effort is set in `output_config`. On current models thinking is adaptive, so lowering effort is the lever for simple tasks.

**Explanation.** Effort is a behavioural signal set in `output_config`, not a strict token budget. Lower it for simple tasks; raise it when the model stops early.

**Developer decision.** Tuning effort and thinking for latency and cost.

**Exam lesson.** Effort goes in `output_config`; thinking is adaptive on current models.

**Sources.** SRC-DOC-effort (OFFICIAL ANTHROPIC DOCS); SRC-T78-what-is-thinking (LEARNING MODULE); SRC-T78-choosing-the-right-effort-level-in-claude-code (LEARNING MODULE)

</details>

