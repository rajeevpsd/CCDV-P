# CCDV-P Phase 4 review copy: D2 Production Integration, Reliability, and Knowledge Grounding questions

Generated from `data/questions.json`. The JSON is the source of truth. All questions are original and have status **draft** until approved; none is an Exam Guide sample item.

**30 questions.** Difficulty: {'intermediate': 14, 'advanced': 10, 'foundation': 6}. Type: {'single': 27, 'multiple': 3}. Correct-answer positions (single-answer): {'A': 7, 'B': 7, 'C': 7, 'D': 6}. Hinge on time-sensitive facts (kept out of scored mocks): 5.


## D2-C01 Reliability engineering: error classes, retries, backoff and circuit breakers


### Q-D2-0001 (intermediate, Choose ONE)

A document-summarization service calls the Messages API. Overnight, every request started failing with HTTP 429. The responses carry no `retry-after` header, and the error body includes `enforced_spend_limit_reached`. The service's retry loop keeps hammering the API.

**What should the team do?**

- **A.** Stop retrying; an admin must raise the spend limit, or wait until the cap resets.
- **B.** Switch the requests to a different `inference_geo` to get fresh rate-limit capacity.
- **C.** Lower `max_tokens` on every request so each call uses less of the output-token limit.
- **D.** Keep retrying with exponential backoff and jitter until the rate limit window clears.

<details><summary>Answer: A</summary>

- ✅ **A**: A spend cap returns 429 with `enforced_spend_limit_reached` and no `retry-after`. Retrying cannot succeed until the cap changes.
- ❌ **B**: A different inference region does not add capacity or lift a spend cap.
- ❌ **C**: The output-token limit counts actual output, not `max_tokens`, and the cause here is a spend cap, not throughput.
- ❌ **D**: Backoff suits ordinary rate limiting. This 429 is a spend cap, which does not clear with time inside a retry window.

**Explanation.** Not every 429 means "wait and retry". A spend cap is signalled by `enforced_spend_limit_reached` without `retry-after`; the fix is administrative, not a retry policy.

**Developer decision.** Classifying errors before deciding whether to retry.

**Exam lesson.** 429 without `retry-after` + spend-limit code → stop retrying; fix the limit.

**Sources.** SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS); SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0002 (advanced, Choose 2)

During a provider-side overload incident, a team's API calls return 529 errors. Their code wraps the Anthropic SDK (default `max_retries=2`) inside its own loop of 4 attempts with fixed one-second sleeps. Dashboards show their request volume roughly tripling during the incident.

**Which TWO changes most directly stop the retries from amplifying the incident?**

- **A.** Increase the outer loop to 8 attempts so more requests eventually succeed.
- **B.** Retry 400 errors too, in case they were caused by the overload.
- **C.** Keep one retry layer with jittered, capped backoff and a retry budget.
- **D.** Add a circuit breaker that stops calls and serves users a fallback.
- **E.** Parse the error message text to decide which 529s are worth retrying.

<details><summary>Answer: C, D</summary>

- ❌ **A**: More attempts multiply load further during an overload.
- ❌ **B**: 400s are request errors and fail identically on retry.
- ✅ **C**: Nesting SDK retries inside an outer loop can produce up to 12 calls per request. One layer, with jitter and a budget, keeps retries from multiplying load.
- ✅ **D**: A breaker stops sending traffic to a failing dependency and gives users a fallback instead of more retries.
- ❌ **E**: Code should branch on error type, status and codes, not human-readable messages.

**Explanation.** 529 means overloaded. Retries must be bounded per request and in total, with jitter, and a circuit breaker should stop traffic when a dependency keeps failing.

**Developer decision.** Designing retry behaviour that does not make an incident worse.

**Exam lesson.** SDK retries (2 by default) + your own loop multiply calls. Keep one bounded, jittered layer plus a breaker.

**Sources.** SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS); SRC-EG-p05 (EXAM GUIDE)

</details>


### Q-D2-0003 (intermediate, Choose ONE)

A streaming chat feature sometimes stops halfway through a response. The HTTP status was 200, and an error event arrived in the middle of the stream. The team expected the SDK's automatic retries to handle it, but nothing was retried.

**Why, and what should they do?**

- **A.** The SDK only retries streaming errors when `max_retries` is set above 2.
- **B.** The SDK doesn't retry errors mid-stream; handle them in code.
- **C.** The error was a refusal, which the SDK never retries.
- **D.** Streaming disables all SDK retries, so switch to non-streaming requests.

<details><summary>Answer: B</summary>

- ❌ **A**: Raising `max_retries` does not change which failures are retried; mid-stream errors are outside that mechanism.
- ✅ **B**: SDK retries apply to the initial request. Once a stream has started with 200, an error event must be handled by your code.
- ❌ **C**: A refusal ends with `stop_reason: "refusal"`, not an error event in the stream.
- ❌ **D**: Retries still apply to establishing the request, and long requests should stream to avoid timeouts.

**Explanation.** The SDK retries connection errors, timeouts, 408, 409, 429 and 5xx on the request. Errors delivered inside a stream after a 200 must be caught and handled explicitly.

**Developer decision.** Knowing which failures the SDK handles for you and which you must handle.

**Exam lesson.** Stream errors after 200 are not retried by the SDK.

**Sources.** SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0004 (foundation, Choose ONE)

A payroll integration receives an HTTP 400 response whose body says the request contained an invalid parameter. The integration's generic retry wrapper retries it three times with backoff.

**What is the correct handling?**

- **A.** Retry once on a fallback model, since another model may accept the parameter.
- **B.** Treat it as a rate limit and slow down all traffic for a few minutes.
- **C.** Don't retry; log it and fix the request, since it will fail the same way.
- **D.** Retry with a longer backoff, since the API may accept the parameter once load drops.

<details><summary>Answer: C</summary>

- ❌ **A**: Some parameters do differ between models, but blind fallback hides the bug instead of fixing the request.
- ❌ **B**: Rate limiting is a 429, not a 400.
- ✅ **C**: 400 is a client error. Retrying an identical request produces the identical failure.
- ❌ **D**: Load has nothing to do with an invalid parameter.

**Explanation.** Retry only retryable classes: connection errors, timeouts, 408, 409, 429 and 5xx. Other 4xx errors mean the request must change.

**Developer decision.** Separating retryable errors from request bugs.

**Exam lesson.** Never retry 400s; fix the request.

**Sources.** SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS)

</details>


## D2-C02 Stop reasons and fallbacks: refusals, context-window stops, and platform parity


### Q-D2-0005 (foundation, Choose ONE)

A contract-review app sometimes shows users a summary that ends mid-sentence. The API returned HTTP 200 and no error was logged.

**What should the developers check first?**

- **A.** The prompt cache, because a stale cached response may have been returned.
- **B.** The SDK retry logs, because a retry may have returned an older partial response.
- **C.** The rate-limit headers, because throttled responses are cut short.
- **D.** The response's `stop_reason`, for example `max_tokens`, on every call.

<details><summary>Answer: D</summary>

- ❌ **A**: Prompt caching caches input prefixes, not responses.
- ❌ **B**: Retries do not splice partial responses together; nothing here indicates a retry.
- ❌ **C**: Rate limiting returns 429 rather than a shortened 200 response.
- ✅ **D**: A 200 response can still be truncated or refused. `stop_reason` tells you which, and must be checked on every response.

**Explanation.** HTTP 200 does not mean a complete answer. Check `stop_reason` on every response and never present truncated output as complete.

**Developer decision.** Making the integration detect incomplete answers.

**Exam lesson.** Check `stop_reason` on every 200.

**Sources.** SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0006 (intermediate, Choose ONE)

A security-tooling company's malware-analysis assistant sees a rising number of responses with `stop_reason: "refusal"` and `stop_details.category: "cyber"`. The work is legitimate defensive research. The current code simply retries the same request on the same model.

**What is the best response?**

- **A.** Treat refusals like 529 errors and send them through the circuit breaker.
- **B.** Parse `stop_details.explanation` and rewrite the prompt automatically based on its wording.
- **C.** Stop same-model retries; add a fallback model and apply to the Cyber Verification Program.
- **D.** Increase `max_tokens` so the model has room to complete the analysis.

<details><summary>Answer: C</summary>

- ❌ **A**: Refusals are HTTP 200 responses with a stop reason, not overload errors, and need different handling.
- ❌ **B**: The explanation text is not meant for parsing; branch on the category instead.
- ✅ **C**: Retrying a refusal on the same model rarely helps. A fallback model handles refusals in the moment, and the Cyber Verification Program exists for legitimate security work.
- ❌ **D**: Refusals are unrelated to the output budget.

**Explanation.** A refusal is a 200 with `stop_reason: "refusal"` and a category. Handle it by category: change the prompt for `reasoning_extraction`, otherwise use a fallback model; for legitimate security work, the Cyber Verification Program applies.

**Developer decision.** Handling refusals as a distinct outcome rather than an error.

**Exam lesson.** Don't retry refusals on the same model; branch on `stop_details.category`.

**Sources.** SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS); SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0007 (advanced, Choose ONE · time-sensitive)

A team enabled server-side fallback (`fallbacks` with two named models) on their production requests. During an Anthropic overload incident they still saw many 529 errors, and the fallback models were never used.

**What explains this?**

- **A.** The beta header was missing, so the API silently ignored the `fallbacks` parameter.
- **B.** Server-side fallback requires at least three named models before it activates.
- **C.** Fallback models are only tried after the SDK's two automatic retries are exhausted.
- **D.** Server-side fallback handles refusals only, not 529 or other overload errors.

<details><summary>Answer: D</summary>

- ❌ **A**: Nothing indicates a missing header, and the behaviour seen is exactly what the feature does when configured: no effect on overload errors.
- ❌ **B**: Up to three models can be named; there is no three-model minimum.
- ❌ **C**: Fallback is not chained after retries; it does not cover errors at all.
- ✅ **D**: The `fallbacks` feature switches models when a response is refused. It does not react to 429, 529 or 5xx errors.

**Explanation.** Server-side fallback (beta) handles refusals only. Availability problems (429, 529, 5xx) need retry policy, circuit breakers and routing.

**Developer decision.** Matching each failure class to the right resilience mechanism.

**Exam lesson.** Refusal → fallback model. Overload → retry, breaker, route.

**Sources.** SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0008 (advanced, Choose 2 · time-sensitive)

To survive regional outages, a team added a fallback path that sends the same requests to Claude on Google Cloud (Anthropic managed). After a failover, requests that reach an internal MCP server through an MCP tunnel broke, and the service's API keys were rejected.

**Which TWO lessons apply?**

- **A.** Before adding a fallback platform, check each feature the request uses is supported there.
- **B.** Expect platform-specific authentication; that platform uses OAuth, not Anthropic API keys.
- **C.** Re-running evals on the fallback path is unnecessary if it uses the same model ID.
- **D.** Fallback platforms always offer identical features, so the MCP server must have been down.
- **E.** Set a different `inference_geo` on the primary platform instead, to get separate capacity.

<details><summary>Answer: A, B</summary>

- ✅ **A**: Fallback targets differ in features. Google Cloud (Anthropic managed) does not support MCP tunnels, so the MCP step failed.
- ✅ **B**: Google Cloud (Anthropic managed) authenticates with OAuth; API keys do not work there.
- ❌ **C**: Fallback paths should be evaluated; platform and feature differences can change behaviour.
- ❌ **D**: Platforms do not guarantee feature parity, which is why parity has to be checked first.
- ❌ **E**: A different inference region does not provide extra rate-limit capacity or outage isolation of this kind.

**Explanation.** Cross-platform fallback needs a parity check (features, authentication, limits) and its own evaluation before it carries traffic.

**Developer decision.** Designing a platform fallback that actually works when used.

**Exam lesson.** List the features a request uses and confirm each on the fallback target before relying on it.

**Sources.** SRC-DOC-gcp-anthropic-managed (OFFICIAL ANTHROPIC DOCS); SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS)

</details>


## D2-C03 Scale and throughput: rate limits, backpressure and multi-tenant quotas


### Q-D2-0009 (intermediate, Choose ONE)

A support assistant keeps hitting its input-tokens-per-minute (ITPM) limit. About 85% of each request is the same long system prompt and policy documents; only the customer's question changes.

**What is the most effective first step?**

- **A.** Cache the shared prefix; cache reads don't count toward ITPM.
- **B.** Lower `max_tokens` on each request to reduce the tokens counted per minute.
- **C.** Move the system prompt into each user message so it is spread across turns.
- **D.** Request a higher usage tier before making any changes.

<details><summary>Answer: A</summary>

- ✅ **A**: Cache reads are excluded from ITPM, so a high cache hit rate frees most of the headroom.
- ❌ **B**: `max_tokens` affects output budgeting, not input tokens counted toward ITPM.
- ❌ **C**: This sends the same tokens anyway and breaks the stable prefix that makes caching work.
- ❌ **D**: A higher tier may help eventually, but the documented order is to fix repetitive input with caching first.

**Explanation.** Rate limits are measured in RPM, ITPM and OTPM. Cached reads do not count toward ITPM, so caching a repeated prefix is the cheapest way to gain input headroom.

**Developer decision.** Gaining throughput by changing the request shape before buying capacity.

**Exam lesson.** Repetitive prompts + ITPM pressure → prompt caching.

**Sources.** SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS); SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0010 (intermediate, Choose ONE)

A company launched a new AI feature at 09:00. Within minutes it saw 429 errors, although the Console shows usage well below the organization's published rate limits.

**What is the most likely cause and fix?**

- **A.** The published limits are guaranteed minimums, so this must be a platform fault to report.
- **B.** Ramp limits on sudden traffic spikes; increase traffic gradually and queue the excess.
- **C.** The workspace limits were set higher than the organization's, which causes rejections.
- **D.** Output tokens are counted against `max_tokens`, so reduce `max_tokens` to stay under OTPM.

<details><summary>Answer: B</summary>

- ❌ **A**: Rate limits are maximums, not guaranteed minimums.
- ✅ **B**: The API can return 429s on a sharp ramp even below your limits. Gradual ramp-up and queuing avoid them.
- ❌ **C**: Workspace limits cannot exceed the organization's; organization limits always apply.
- ❌ **D**: OTPM counts actual output tokens, not `max_tokens`.

**Explanation.** Sudden spikes can trigger ramp limits below the published rate limits. Ramp traffic gradually and absorb bursts with a queue.

**Developer decision.** Planning a launch against rate-limit behaviour.

**Exam lesson.** 429s soon after launch while under limits → ramp limits.

**Sources.** SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0011 (advanced, Choose ONE)

A B2B platform serves many tenants from one API organization. When Tenant A runs a large import, Tenant B's users see 429 errors. The platform wants to contain one tenant's burst without buying more capacity first.

**Which design best addresses this?**

- **A.** Retry Tenant B's requests more aggressively so they win the race for capacity.
- **B.** Per-tenant quotas or token buckets in the platform, plus workspace limits.
- **C.** Lower `max_tokens` for Tenant A so its requests count less against the output limit.
- **D.** Give each tenant its own workspace with a limit above the organization's limit.

<details><summary>Answer: B</summary>

- ❌ **A**: Aggressive retries add load and make the contention worse for everyone.
- ✅ **B**: Per-tenant buckets stop one tenant consuming the shared limit; workspace limits add a ceiling per product or tenant group.
- ❌ **C**: OTPM counts actual output, and the problem is shared capacity, not one parameter.
- ❌ **D**: Workspace limits cannot exceed the organization's; the org limit still applies to everyone.

**Explanation.** Multi-tenant fairness needs admission control in your platform (per-tenant buckets, queues). Workspace limits help but always sit under the organization's limits.

**Developer decision.** Isolating tenants that share one rate-limit pool.

**Exam lesson.** One tenant's burst hurts others → per-tenant quotas; workspace limits ≤ org limits.

**Sources.** SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS); SRC-EG-p05 (EXAM GUIDE)

</details>


### Q-D2-0012 (foundation, Choose ONE)

An analytics team must score 2 million customer records overnight with Claude. Results are needed by 08:00 the next morning; nobody is waiting on any single answer.

**Which approach fits best?**

- **A.** A multi-agent orchestrator that assigns record ranges to subagents.
- **B.** Streaming requests so each record's score returns faster.
- **C.** Real-time requests with as much concurrency as the rate limits allow.
- **D.** The Message Batches API, sharded to stay within per-batch limits.

<details><summary>Answer: D</summary>

- ❌ **A**: Agents add token overhead for independent single-shot scoring with no tool use.
- ❌ **B**: Streaming lowers time to first token for interactive use; it does not help bulk throughput or cost.
- ❌ **C**: This competes with interactive traffic for the same limits and costs twice as much.
- ✅ **D**: Latency-tolerant, independent, high-volume work is what batches are for: 50% cheaper and with separate limits from real-time traffic.

**Explanation.** Batch suits large, independent, latency-tolerant workloads. It has its own rate limits and costs 50% less.

**Developer decision.** Separating offline workloads from real-time capacity.

**Exam lesson.** "Overnight", "backlog", "by morning" → batch.

**Sources.** SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS); SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)

</details>


## D2-C04 Batch pipeline design and batch economics


### Q-D2-0013 (intermediate, Choose ONE)

A team submitted 80,000 support transcripts as one batch for classification. When they wrote the results back to their database, many classifications ended up attached to the wrong transcripts.

**What went wrong?**

- **A.** Prompt caching mixed up responses between requests that shared a prefix.
- **B.** Some requests expired and the remaining results shifted up to fill the gaps.
- **C.** Results come back unordered; they should have joined on `custom_id`.
- **D.** The batch exceeded the 50,000-request limit, so items were silently reordered.

<details><summary>Answer: C</summary>

- ❌ **A**: Caching affects input processing, not which result belongs to which request.
- ❌ **B**: Expired items have their own result type; nothing shifts. Matching by position is the error.
- ✅ **C**: Batch results can come back in any order. Each request's `custom_id` is the key for matching results to inputs.
- ❌ **D**: The per-batch limit is 100,000 requests or 256 MB; 80,000 is within it, and oversize batches are rejected rather than reordered.

**Explanation.** Batch results are unordered. Always use `custom_id` as the join key.

**Developer decision.** Designing a batch pipeline's result handling.

**Exam lesson.** Batch results are unordered; match on `custom_id`.

**Sources.** SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0014 (advanced, Choose ONE)

A nightly batch evaluates 50,000 documents against the same 20,000-token rubric. Costs are higher than the team expected, even though they enabled prompt caching with the default 5-minute TTL.

**What change is most likely to reduce cost?**

- **A.** Switch the cached rubric to the 1-hour TTL so it survives the run.
- **B.** Split the batch into 50,000 real-time requests to keep the cache warm.
- **C.** Move the rubric to the end of each request so it is cached last.
- **D.** Disable caching, because caching and the batch discount cannot be combined.

<details><summary>Answer: A</summary>

- ✅ **A**: Batch requests can be processed over a long window, so the 5-minute TTL often expires between them. The docs recommend the 1-hour TTL for batches.
- ❌ **B**: This loses the 50% batch discount, which is a larger saving.
- ❌ **C**: Cached content must be a stable prefix; putting it after the varying document prevents reuse.
- ❌ **D**: Caching discounts stack with the batch discount.

**Explanation.** Caching and batches stack. Because batch items may run far apart in time, use the 1-hour TTL for shared context.

**Developer decision.** Combining batch and caching economics.

**Exam lesson.** Batch + shared prompt → cache with 1-hour TTL.

**Sources.** SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS); SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0015 (foundation, Choose ONE)

A data team runs a weekly batch. A week after submission, someone notices that 300 items have no successful result. The logs show these items were still unprocessed 24 hours after the batch was submitted.

**What happened, and what should the pipeline do?**

- **A.** The batch must be cancelled and fully re-run, since partial batches cannot be retried.
- **B.** Their results are still being processed and will appear within 29 days.
- **C.** They were billed and failed; request a refund and then resubmit them.
- **D.** They expired at 24 hours; resubmit them in a new batch (not billed).

<details><summary>Answer: D</summary>

- ❌ **A**: Only the expired items need resubmitting.
- ❌ **B**: 29 days is how long results are retained, not a processing window.
- ❌ **C**: Expired, errored and cancelled requests are not billed.
- ✅ **D**: Batches expire after 24 hours. Expired requests are not billed and must be resubmitted.

**Explanation.** Most batches finish within an hour, but anything still unprocessed at 24 hours expires. Pipelines should detect expired results and resubmit them.

**Developer decision.** Making a batch pipeline complete despite expirations.

**Exam lesson.** 24 h expiry; resubmit expired items; not billed.

**Sources.** SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS)

</details>


## D2-C05 Production MCP: remote servers, authentication, tool scoping and versioning


### Q-D2-0016 (foundation, Choose ONE · time-sensitive)

A developer wants an application that calls the Messages API to use an internal MCP server. The server currently runs only as a local STDIO process on an engineer's laptop.

**What must change for the API's MCP connector to use it?**

- **A.** Nothing; the connector can launch STDIO servers given the command to run.
- **B.** Expose the server remotely over HTTPS, using Streamable HTTP or SSE.
- **C.** Register the server's MCP resources and prompts so the API can discover its tools.
- **D.** Use the `mcp-client-2025-04-04` beta header, which enables STDIO transport.

<details><summary>Answer: B</summary>

- ❌ **A**: The connector does not run local STDIO servers.
- ✅ **B**: The MCP connector reaches remote servers over HTTPS only. A STDIO server must be exposed remotely or used client-side.
- ❌ **C**: The connector supports tool calls only, not resources or prompts.
- ❌ **D**: That header is deprecated, and no header enables STDIO over the API.

**Explanation.** The Messages API MCP connector connects to remote MCP servers over HTTPS (Streamable HTTP or SSE) and supports tool calls only.

**Developer decision.** Choosing how to expose an MCP server to an API integration.

**Exam lesson.** API MCP connector: HTTPS only, tools only, no STDIO.

**Sources.** SRC-DOC-mcp-connector (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0017 (intermediate, Choose ONE)

An agent connected to a workspace-chat MCP server was only meant to search past conversations. During testing it posted a message to a public channel.

**What is the best control?**

- **A.** Add "never post messages" to the system prompt.
- **B.** Fork the MCP server and delete the posting tools from its code.
- **C.** Allowlist only the search tools; disable the rest by default.
- **D.** Rely on the chat platform's permissions, because connectors cannot exceed the user's access.

<details><summary>Answer: C</summary>

- ❌ **A**: A prompt instruction is advisory and does not remove the capability.
- ❌ **B**: This works but creates a maintenance fork; the toolset allowlist achieves it without changing the server.
- ✅ **C**: With `default_config.enabled=false` and explicit `configs`, only listed tools are available. Start read-only and grant write per tool.
- ❌ **D**: Connectors inherit the user's own permissions, which include posting, so that alone does not limit the agent to search.

**Explanation.** Scope MCP tools with an allowlist: disable by default and enable only the tools the agent needs, starting with read-only.

**Developer decision.** Least-privilege tool exposure for third-party MCP servers.

**Exam lesson.** Allowlist: `default_config.enabled=false` + `configs`; start read-only.

**Sources.** SRC-DOC-mcp-connector (OFFICIAL ANTHROPIC DOCS); SRC-T56-mcp (LEARNING MODULE)

</details>


### Q-D2-0018 (advanced, Choose ONE)

A release agent uses one MCP server for deployments. Its `deploy` tool takes an `environment` parameter, so the tool allowlist cannot tell staging deploys from production deploys. The risk owner wants the agent to deploy freely to staging but never to production without approval.

**What is the best design?**

- **A.** Use one MCP server or credential set per environment; gate the production one with approval.
- **B.** Keep one server and add a system-prompt rule to ask before deploying to production.
- **C.** Remove the `deploy` tool entirely and have engineers deploy staging by hand.
- **D.** Allowlist the `deploy` tool and rely on the agent's description of the environment in its reply.

<details><summary>Answer: A</summary>

- ✅ **A**: Allowlists work per tool, not per argument value. Separate servers or credentials per environment let you scope and gate production independently.
- ❌ **B**: Prompt rules are advisory and cannot guarantee the approval.
- ❌ **C**: This overcorrects and loses the staging automation the team wants.
- ❌ **D**: This gives the agent full production access and relies on its own report.

**Explanation.** When one tool spans risk levels through a parameter, split by environment (server or credentials) so each can have its own scope and approval policy.

**Developer decision.** Scoping and gating MCP access by environment.

**Exam lesson.** Allowlist can't distinguish staging from prod → one server or credential per environment.

**Sources.** SRC-T56-mcp (LEARNING MODULE); SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0019 (intermediate, Choose ONE)

A third-party provider renamed two tools on its MCP server. The team's agent, which referenced the old names in its prompts and allowlist, started failing overnight.

**Which practice would have prevented this?**

- **A.** Store the API key for the server in the agent definition so it reconnects faster.
- **B.** Allowlist every tool on the server so renamed tools remain available.
- **C.** Pin and diff tool schemas; roll out server changes like dependency upgrades.
- **D.** Switch the agent to the MCP server's resources instead of its tools.

<details><summary>Answer: C</summary>

- ❌ **A**: Credentials belong in vaults, and reconnecting does not fix a renamed tool.
- ❌ **B**: This widens access and still breaks prompts that use the old names.
- ✅ **C**: Treating an MCP server change like a dependency upgrade (pin, diff, test, roll out) catches renames before they reach production.
- ❌ **D**: The MCP connector supports tool calls only.

**Explanation.** Third-party MCP servers change. Pin and diff their tool schemas, test changes, and roll them out deliberately.

**Developer decision.** Versioning external tool dependencies.

**Exam lesson.** Provider renamed a tool → schema snapshot and diff before rollout.

**Sources.** SRC-T56-mcp (LEARNING MODULE); SRC-DOC-mcp-connector (OFFICIAL ANTHROPIC DOCS)

</details>


## D2-C06 Change management: model migrations, prompt versioning and progressive rollout


### Q-D2-0020 (intermediate, Choose ONE · time-sensitive)

After upgrading a reporting service to Claude Opus 5.5, code that reads `response.content[0].text` now crashes intermittently.

**What is the correct fix?**

- **A.** Use prefill to force the answer to start with a text block.
- **B.** Select content blocks by `type`; a thinking block may come first.
- **C.** Turn off thinking with `thinking: {type: "disabled"}` to restore the old block order.
- **D.** Pin the SDK to an older version that strips thinking blocks from responses.

<details><summary>Answer: B</summary>

- ❌ **A**: Prefill is not supported on this model and returns an error.
- ✅ **B**: With adaptive thinking always on, the first block may be a thinking block. Code must select blocks by type.
- ❌ **C**: Adaptive thinking is always on for this model, so the fix belongs in the parsing code.
- ❌ **D**: Older SDKs do not strip thinking blocks; the response format comes from the API.

**Explanation.** Model migrations can change response structure. Read blocks by `type`, and pass thinking blocks back unmodified in multi-turn calls.

**Developer decision.** Making client code robust to model changes.

**Exam lesson.** After an upgrade, never assume `content[0]` is text.

**Sources.** SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0021 (advanced, Choose 2)

A fintech team is migrating a credit-memo generator to a new model. The new model passes their quality evals. Finance wants to know whether anything else must be checked before switching all traffic.

**Which TWO steps are most important?**

- **A.** Re-baseline cost, latency and refusals; run a fresh effort sweep.
- **B.** Use a staged rollout: shadow or canary traffic first, with a rehearsed rollback.
- **C.** Point production at a floating model alias so future versions arrive automatically.
- **D.** Keep the effort setting tuned for the old model, since it was already validated.
- **E.** Skip the canary because quality evals already passed.

<details><summary>Answer: A, B</summary>

- ✅ **A**: Effort defaults and tokenization can differ, so cost and latency change even with no code change. Quality evals alone miss this.
- ✅ **B**: High-risk domains warrant shadowing or a canary, human review of differences, and a rollback that has actually been exercised.
- ❌ **C**: A floating alias changes behaviour without review; pin the version in production.
- ❌ **D**: Effort tuned for an older model does not transfer; run a fresh sweep.
- ❌ **E**: Evals do not cover every production input; a canary limits the blast radius.

**Explanation.** Migrations need more than quality evals: cost, latency and refusal baselines, a fresh effort sweep, and a progressive rollout with a tested rollback.

**Developer decision.** Planning a production model migration.

**Exam lesson.** Test cost, latency and refusals, not only quality; canary and rehearse rollback.

**Sources.** SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS); SRC-T12-ci-cd-integration-and-deployment (LEARNING MODULE)

</details>


### Q-D2-0022 (foundation, Choose ONE)

A product manager wants to change the customer-facing assistant's prompt to be more concise. The change should reach 10% of users first and be reversible within minutes.

**Which approach fits?**

- **A.** Ask users to opt in to the new prompt through a settings page.
- **B.** Edit the live prompt directly and watch user feedback for a day.
- **C.** Change the prompt and the model at the same time so only one rollout is needed.
- **D.** Version and eval the prompt, canary to 10%, keep a tested rollback.

<details><summary>Answer: D</summary>

- ❌ **A**: Opt-in samples are self-selected and do not give a controlled canary.
- ❌ **B**: This exposes everyone at once with no comparison and no quick rollback.
- ❌ **C**: Changing two things at once makes it impossible to tell which caused a regression.
- ✅ **D**: Prompts are production changes: version, evaluate, roll out progressively, and be able to roll back.

**Explanation.** Prompt changes go through the same pipeline as code: version, eval, canary and rollback.

**Developer decision.** Applying release engineering to prompts.

**Exam lesson.** Prompt change → versioned prompt + canary + rollback.

**Sources.** SRC-T12-ci-cd-integration-and-deployment (LEARNING MODULE)

</details>


### Q-D2-0023 (intermediate, Choose ONE · time-sensitive)

After moving to a new model, an integration started returning 400 errors only on requests that set `temperature`, use an assistant prefill, or force a specific tool with `tool_choice`.

**What is happening?**

- **A.** The new model removed these parameters; update and test the requests.
- **B.** These requests exceeded the 413 size limit because the parameters add tokens.
- **C.** The new model enforces lower rate limits for requests with custom parameters.
- **D.** The SDK version is too old; upgrading it will translate the parameters automatically.

<details><summary>Answer: A</summary>

- ✅ **A**: The migration guide lists removed parameters (prefill, sampling parameters, forced `tool_choice`). Breaking API changes need code changes and tests first.
- ❌ **B**: Size errors are 413, and these parameters add almost nothing to request size.
- ❌ **C**: Rate limiting is a 429, not a 400 tied to specific parameters.
- ❌ **D**: The API rejects the parameters for this model; the SDK does not translate them away.

**Explanation.** Some model migrations remove parameters. Treat them as breaking API changes: fix and test the code before routing traffic.

**Developer decision.** Separating breaking API changes from behaviour changes in a migration.

**Exam lesson.** 400s after upgrade on prefill/temperature/forced tool → removed parameters.

**Sources.** SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS)

</details>


## D2-C07 Retrieval architecture: agentic search vs RAG, chunking, hybrid search and reranking


### Q-D2-0024 (intermediate, Choose ONE)

A manufacturer's RAG assistant answers questions about maintenance manuals. It works for descriptive questions but often misses passages when users search for part numbers like "HX-4471-B" or error codes like "E-223".

**What is the most effective improvement?**

- **A.** Increase the chunk size so each chunk contains more part numbers.
- **B.** Switch to a larger embedding model, which handles identifiers exactly.
- **C.** Add BM25 keyword search alongside embeddings (hybrid search).
- **D.** Rewrite the system prompt to tell Claude to pay attention to part numbers.

<details><summary>Answer: C</summary>

- ❌ **A**: Larger chunks dilute embeddings further and do not make exact matching work.
- ❌ **B**: Dense embeddings in general match meaning, not exact strings; adding lexical search is the documented fix.
- ✅ **C**: Embeddings are weak on exact identifiers. Lexical search such as BM25 finds exact codes, and hybrid search combines both.
- ❌ **D**: The passages are not being retrieved, so the prompt cannot help; this is a retrieval problem.

**Explanation.** Identifier-heavy content needs lexical matching. Hybrid search combines embeddings with BM25.

**Developer decision.** Diagnosing a retrieval failure by query type.

**Exam lesson.** Part numbers or error codes missed → add BM25 (hybrid).

**Sources.** SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0025 (advanced, Choose ONE)

A financial-research RAG system retrieves chunks such as "Revenue grew 3% over the previous quarter." Analysts complain that answers mix up companies and periods, because chunks don't say which company or quarter they refer to.

**Which change addresses this most directly?**

- **A.** Contextual retrieval: prepend chunk-specific context before indexing.
- **B.** Retrieve the top 100 chunks instead of the top 20.
- **C.** Replace RAG with agentic search over the same documents.
- **D.** Ask Claude to infer the company and quarter from each chunk at answer time.

<details><summary>Answer: A</summary>

- ✅ **A**: Contextual Retrieval adds 50 to 100 tokens of context per chunk (company, period) before embedding and BM25 indexing, cutting retrieval failures substantially.
- ❌ **B**: More chunks without context still leave the company and period ambiguous.
- ❌ **C**: Agentic search suits fast-changing data or deep exploration; the problem here is chunks that have lost their context.
- ❌ **D**: The information is not in the chunk, so the model would be guessing.

**Explanation.** Chunks often lose context. Contextual Retrieval reported 35% fewer top-20 retrieval failures with contextual embeddings, 49% with contextual BM25 added, and 67% with reranking.

**Developer decision.** Fixing retrieval at the ingestion and chunking stage.

**Exam lesson.** Chunks lack who/when → contextual retrieval.

**Sources.** SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0026 (intermediate, Choose ONE)

An engineering assistant answers questions about a monorepo that changes hundreds of times a day. Its vector index is rebuilt weekly, and answers often describe code that no longer exists.

**What retrieval approach fits better?**

- **A.** Rebuild the vector index daily instead of weekly.
- **B.** Add a reranker so the most relevant chunks rank higher.
- **C.** Load the entire repository into the 1M-token context on every request.
- **D.** Agentic search over the live code with grep and file reads.

<details><summary>Answer: D</summary>

- ❌ **A**: Fresher, but still stale for code that changes hundreds of times a day.
- ❌ **B**: Reranking stale chunks still returns stale code.
- ❌ **C**: This is costly per request, and large repositories may not fit; quality also falls as context grows.
- ✅ **D**: For fast-changing data such as code, just-in-time agentic search reads the current state instead of a stale index.

**Explanation.** Choose retrieval by how the data changes: static corpora suit RAG; code and fast-changing data suit agentic search. Claude Code uses a hybrid.

**Developer decision.** Choosing between RAG and agentic search.

**Exam lesson.** Index stale for fast-changing code → agentic search.

**Sources.** SRC-DOC-effective-context-engineering (OFFICIAL ANTHROPIC DOCS); SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0027 (advanced, Choose ONE)

A legal RAG system's evaluation shows that, for failing questions, the correct passage usually appears around rank 60 of the candidate list, but only the top 20 are passed to Claude. When the passage does reach Claude, answers are correct.

**Where is the problem, and what should the team do?**

- **A.** In generation: improve the prompt so Claude reasons better over the top 20.
- **B.** In ranking: add a reranker that works over a larger candidate pool.
- **C.** In ingestion: re-embed the whole corpus with a new model before anything else.
- **D.** In chunking: halve the chunk size so more chunks fit in the top 20.

<details><summary>Answer: B</summary>

- ❌ **A**: Answers are correct when the passage is present, so generation is not the failing stage.
- ✅ **B**: The passage is retrieved but ranked too low. Reranking narrows a large candidate set to the most relevant items.
- ❌ **C**: Recall into the candidate pool already works; the issue is ordering within it.
- ❌ **D**: This changes what is indexed but does not fix the ranking of the correct passage.

**Explanation.** Diagnose RAG failures by stage: ingestion, chunking, retrieval, ranking, generation. Retrieved but ranked too low points to reranking.

**Developer decision.** Locating the failing stage of a RAG pipeline from evaluation evidence.

**Exam lesson.** Right chunk at rank 60, keeping top 20 → reranker or larger pool.

**Sources.** SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS); SRC-EG-p05 (EXAM GUIDE)

</details>


## D2-C08 Grounding answers: citations, search results, trusted web sources and uncertainty


### Q-D2-0028 (intermediate, Choose ONE)

A compliance assistant must give answers that auditors can trace to exact passages in the company's own policy documents. The documents are retrieved by the company's own search system.

**How should the developers pass the documents to Claude?**

- **A.** As `search_result` blocks, or as documents with citations enabled.
- **B.** Through the web search tool restricted to the company's intranet domain.
- **C.** As images of each page, so formatting is preserved for auditors.
- **D.** Pasted into the system prompt, with an instruction to quote sources in brackets.

<details><summary>Answer: A</summary>

- ✅ **A**: Search result blocks and documents with citations enabled let Claude return citations pointing to the exact text used.
- ❌ **B**: Web search fetches public web content; the company already retrieves its own documents.
- ❌ **C**: Claude cannot cite images, so this removes the traceability required.
- ❌ **D**: Free-text quoting cannot be verified the way structured citations can.

**Explanation.** For your own corpus, `search_result` blocks or citation-enabled documents provide verifiable citations. `cited_text` does not count as output tokens.

**Developer decision.** Choosing a grounding mechanism that supports audit.

**Exam lesson.** Auditable passages from your own corpus → citations / `search_result` blocks.

**Sources.** SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS); SRC-DOC-search-results (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0029 (advanced, Choose ONE)

A team switched its policy-question endpoint to structured outputs so downstream systems receive strict JSON. The citations that previously accompanied every answer disappeared.

**What is the best design?**

- **A.** Drop structured outputs and parse JSON from free text with a regex.
- **B.** Enable citations on only some of the documents in the request.
- **C.** Two steps: answer with citations, then extract into the JSON schema.
- **D.** Add a `citations` field to the JSON schema and ask Claude to fill it in.

<details><summary>Answer: C</summary>

- ❌ **A**: This trades away the schema guarantee the downstream systems need.
- ❌ **B**: Citation settings must be consistent across the documents in one request.
- ✅ **C**: Citations and structured outputs are incompatible in one request. Splitting into a cited answer and an extraction step keeps both.
- ❌ **D**: Model-written citation text is not the same as API citations tied to exact source passages.

**Explanation.** Citations cannot be combined with structured outputs in one request. When you need both, cite first, then extract.

**Developer decision.** Reconciling two features that cannot be combined in one request.

**Exam lesson.** Citations ✗ structured outputs → two steps.

**Sources.** SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D2-0030 (intermediate, Choose ONE)

A public-health information bot uses the web search tool. Leadership wants answers drawn only from government and standards-body websites. A developer configured both `allowed_domains` and `blocked_domains`, written as `https://who.int` and similar, and requests now fail.

**What should be fixed?**

- **A.** Replace web search with citations on uploaded PDFs of each website.
- **B.** Use only `allowed_domains`, listing bare domain names such as who.int.
- **C.** Use only `blocked_domains` listing every non-government site.
- **D.** Keep both lists but set `max_uses` to 1 so only one search runs.

<details><summary>Answer: B</summary>

- ❌ **A**: This loses currency and breadth; the issue is a configuration error.
- ✅ **B**: The tool accepts allowed or blocked domains, not both (sending both returns a 400), and domains are written without a scheme.
- ❌ **C**: A blocklist cannot enumerate the open web; an allowlist fits a trusted-sources requirement.
- ❌ **D**: `max_uses` limits searches; it does not resolve the conflicting parameters.

**Explanation.** Web search restricts sources with `allowed_domains` or `blocked_domains`, one or the other, with bare domain names.

**Developer decision.** Restricting a grounding source to trusted sites.

**Exam lesson.** Trusted sources only → `allowed_domains`; never both lists; no `https://`.

**Sources.** SRC-DOC-web-search-tool (OFFICIAL ANTHROPIC DOCS); SRC-T12-web-search-answers-from-the-sites-you-trust (LEARNING MODULE)

</details>

