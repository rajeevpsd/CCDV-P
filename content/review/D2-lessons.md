# CCDV-P Phase 3 review copy: D2 Production Integration, Reliability, and Knowledge Grounding (20%)

Generated from `data/lessons/D2.json` on 2026-12-08. The JSON is the source of truth; this file is for reading and review. All chapters have status **draft** until approved.

## D2-C01 · Reliability engineering: error classes, retries, backoff and circuit breakers

### What you need to know

Exam Guide skill area **Reliability Engineering for Claude Services**: evaluating and applying resilience patterns for production Claude integrations, including retry and backoff design, circuit breakers, graceful degradation, and cross-model, cross-region, and cross-platform fallbacks that distinguish rate limits from safety refusals from context-window stops while respecting per-platform feature parity. [EXAM GUIDE] This chapter covers the HTTP error side; D2-C02 covers stop reasons and fallbacks.

The API's error classes [OFFICIAL ANTHROPIC DOCS]:

| Status | Type | Retry? |
| --- | --- | --- |
| 400 | `invalid_request_error` (also returned when you hit a spend limit **you** set) | No: fix the request |
| 401 / 403 | `authentication_error` / `permission_error` | No: fix credentials or access |
| 409 | `conflict_error` | Yes, after resolving the conflict |
| 413 | `request_too_large` (Messages API max 128 MB) | No: shrink the request |
| 429 | `rate_limit_error` (rate limit **or** tier spend cap) | Rate limit: yes, honour `retry-after`. Spend cap: no |
| 500 | `api_error` | Yes, unless `x-should-retry: false` |
| 504 | `timeout_error` | Yes; use streaming for long requests |
| 529 | `overloaded_error` | Yes, with backoff |

*Sources: SRC-EG-p05 (EXAM GUIDE), SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

Retrying the wrong error class is expensive and can make an outage worse. A tier spend-cap 429 has **no `retry-after` header and keeps failing until access resumes**, so a naive retry loop burns time and log volume for nothing. A 529 during high traffic across all users is exactly the moment when synchronized retries from thousands of workers create a thundering herd. [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE for the thundering-herd point]

*Sources: SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **SDK retry defaults:** up to 2 retries (3 attempts). The SDK follows `x-should-retry` when present; otherwise it retries connection errors, timeouts, and 408, 409, 429 and 5xx. Wait time follows `retry-after` if present, otherwise exponential backoff from 0.5 to 8 seconds. Set `max_retries` (`maxRetries` in TypeScript); `0` disables retries. [OFFICIAL ANTHROPIC DOCS]
- **Errors in a stream:** an error can arrive after a 200 response has started streaming; the SDK does **not** retry it. [OFFICIAL ANTHROPIC DOCS]
- **Error codes:** `error.details.error_code` distinguishes causes inside one type, e.g. `enforced_spend_limit_reached` on a 429. Unknown or missing code → handle by type or status. [OFFICIAL ANTHROPIC DOCS]
- **Request ID:** every error carries a `request_id` for support and tracing. [OFFICIAL ANTHROPIC DOCS]
- **Circuit breaker:** after N consecutive failures to a dependency, stop calling it for a cool-down period, then let a probe through. **Graceful degradation:** serve a reduced but safe experience (cached answer, smaller model, queue for later, human handoff) when the primary path is down. [EDUCATIONAL INFERENCE: standard resilience patterns; the Anthropic docs do not prescribe specific breaker settings]

*Sources: SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

A production call path usually has three layers:

1. **Per-request retry** (SDK or your code): bounded attempts, jittered exponential backoff, `retry-after` honoured, `x-should-retry: false` respected. [OFFICIAL ANTHROPIC DOCS]
2. **Per-dependency circuit breaker:** counts failures across requests to one model/region/platform. Open → stop sending, fail fast to the fallback. Half-open → one probe. [EDUCATIONAL INFERENCE]
3. **Fallback / degradation:** another model, region or platform (D2-C02), a cached or simplified response, or a queue. [EDUCATIONAL INFERENCE]

What to classify before retrying:
- Spend-cap 429 (`enforced_spend_limit_reached`, no `retry-after`) → stop and alert; it will not clear by itself until the month resets or the limit is raised. [OFFICIAL ANTHROPIC DOCS]
- Your own spend limit → **400**, message starts "You have reached your specified API usage limits". Not retryable. [OFFICIAL ANTHROPIC DOCS]
- Rate-limit 429 with `retry-after` → wait that long. [OFFICIAL ANTHROPIC DOCS]
- 529 → back off; consider a breaker and fallback.

*Sources: SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

### Practical example

A retry wrapper that classifies errors before retrying, plus a minimal circuit breaker. Python; exception classes per the Anthropic Python SDK docs as verified.

```python
import random, time
import anthropic

client = anthropic.Anthropic(max_retries=0)   # we own retry policy here

class Breaker:
    def __init__(self, threshold=5, cooldown=30.0):
        self.fails, self.threshold, self.cooldown, self.opened_at = 0, threshold, cooldown, None
    def allow(self):
        return self.opened_at is None or time.monotonic() - self.opened_at > self.cooldown
    def record(self, ok):
        self.fails = 0 if ok else self.fails + 1
        if ok: self.opened_at = None
        elif self.fails >= self.threshold: self.opened_at = time.monotonic()

breaker = Breaker()

def create_with_policy(max_attempts=4, **kw):
    for attempt in range(max_attempts):
        if not breaker.allow():
            raise RuntimeError("circuit open: use fallback")
        try:
            msg = client.messages.create(**kw)
            breaker.record(True)
            return msg
        except anthropic.EnforcedSpendLimitReachedError:
            raise                                # spend cap: never retry, alert a human
        except (anthropic.BadRequestError, anthropic.AuthenticationError,
                anthropic.PermissionDeniedError):
            raise                                # caller bug or config problem
        except anthropic.APIStatusError as e:
            if e.response.headers.get("x-should-retry") == "false":
                raise
            breaker.record(False)
            wait = e.response.headers.get("retry-after")
            delay = float(wait) if wait else min(8.0, 0.5 * 2 ** attempt) * random.uniform(0.5, 1.0)
            time.sleep(delay)
        except anthropic.APIConnectionError:
            breaker.record(False)
            time.sleep(min(8.0, 0.5 * 2 ** attempt) * random.uniform(0.5, 1.0))
    raise RuntimeError("retries exhausted: use fallback")
```

`EnforcedSpendLimitReachedError` is caught before the broader classes because a class also catches its subclasses. [OFFICIAL ANTHROPIC DOCS] The breaker thresholds are illustrative. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Decision framework

1. **Is it retryable at all?** 4xx other than 408/409/429 → no. `x-should-retry: false` → no. Spend cap → no.
2. **How long to wait?** `retry-after` if present; otherwise jittered exponential backoff with a cap.
3. **How many times?** Bound attempts per request **and** total retry budget per time window, so retries cannot multiply load.
4. **When to stop calling this dependency?** Circuit breaker on consecutive failures or error rate.
5. **What does the user get meanwhile?** Fallback model/region/platform, cached answer, queue, or honest "try again later".

Steps 1-2 follow the docs [OFFICIAL ANTHROPIC DOCS]; steps 3-5 are standard practice [EDUCATIONAL INFERENCE].

*Sources: SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **SDK retries vs your own:** SDK defaults are sensible and header-aware; your own layer adds breakers, budgets and metrics. Don't stack both without lowering one, or attempts multiply.
- **Aggressive vs conservative backoff:** faster recovery vs less load during incidents.
- **Fail fast vs wait:** breakers cut latency for users during outages but may route traffic away from a dependency that has already recovered until the probe succeeds.

[EDUCATIONAL INFERENCE grounded in the SDK retry behaviour documented by Anthropic]

*Sources: SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "429 with no `retry-after`, keeps failing" → spend cap; stop retrying, raise limit or wait for reset.
- "400 saying 'You have reached your specified API usage limits'" → your own org/workspace spend limit.
- "Retries amplify load during a 529 incident" → jitter, bounded retry budget, circuit breaker.
- "Errors appear mid-stream and are not retried" → SDK doesn't retry stream errors; handle explicitly.
- "Long requests time out" → streaming.

*Sources: SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Treating every 429 as "wait and retry". [OFFICIAL ANTHROPIC DOCS]
- Retrying 400s. They will fail identically.
- Parsing human-readable error messages in code; use type, status and `error_code`. [OFFICIAL ANTHROPIC DOCS]
- Doubling retries: SDK `max_retries=2` inside your own 4-attempt loop gives up to 12 calls. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- SDK: 2 retries by default, backoff 0.5-8 s, honours `retry-after` and `x-should-retry`.
- Retries by default: connection errors, timeouts, 408, 409, 429, 5xx.
- Spend cap → 429 + `enforced_spend_limit_reached`, no `retry-after`. Own spend limit → 400.
- 529 = overloaded; 504 = timeout; 413 = too large (128 MB Messages API).
- Stream errors after 200 are not retried by the SDK.

*Sources: SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. Which header tells the SDK not to retry? *`x-should-retry: false`.*
2. What distinguishes a spend-cap 429 from a rate-limit 429? *`error.details.error_code` = `enforced_spend_limit_reached`, and no `retry-after`.*
3. Default SDK backoff range? *0.5 to 8 seconds.*

*Sources: SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** On the 28th of the month every request returns 429 without a `retry-after` header. Your retry loop runs all night. Diagnosis and fix?
*Answer:* The tier's monthly spend cap was reached. Stop retrying on `enforced_spend_limit_reached`, alert, and request a higher limit; access otherwise resumes at 00:00 UTC on the 1st.

**Check 2.** During a 529 spike, p99 latency triples because every worker retries immediately. Two changes?
*Answer:* Add jittered exponential backoff with a retry budget, and a circuit breaker that fails fast to a fallback or degraded response.

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS)*

## D2-C02 · Stop reasons and fallbacks: refusals, context-window stops, and platform parity

### What you need to know

The Exam Guide asks you to build fallbacks that **distinguish rate limits from safety refusals from context-window stops**. [EXAM GUIDE] These arrive differently:

| Situation | How it arrives | Right response |
| --- | --- | --- |
| Rate limit / overload | HTTP 429 / 529 error | Back off, retry, or route elsewhere (D2-C01) |
| Safety refusal | **HTTP 200**, `stop_reason: "refusal"`, `stop_details.category` | Retry on a fallback model (or change the prompt for `reasoning_extraction`) |
| Context window full | HTTP 200, `stop_reason: "model_context_window_exceeded"` | Treat as truncated; reduce context |
| Output budget hit | HTTP 200, `stop_reason: "max_tokens"` | Raise `max_tokens` or continue |
| Server-tool loop limit | HTTP 200, `stop_reason: "pause_turn"` | Send content back unchanged to continue (default limit 10 iterations) |

[OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p05 (EXAM GUIDE), SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

A system that checks only HTTP status will treat a refusal or a truncated answer as success, because both are 200 responses. A system that sends refusals through its rate-limit retry path will retry the same request on the same model and get the same refusal. And a fallback to another platform can silently lose a feature the request depends on. [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Refusal categories** (`stop_details.category`): `cyber`, `bio`, `frontier_llm`, `reasoning_extraction`, `general_harms`, or `null`. `explanation` is display text, not stable for parsing. A refusal can come before output or mid-stream; discard any partial output. [OFFICIAL ANTHROPIC DOCS]
- **`reasoning_extraction`:** caused by prompts that ask the model to write its internal reasoning into the output (scratchpad tags, a `reasoning` JSON field). Fix the prompt rather than switching models; use summarized thinking instead. [OFFICIAL ANTHROPIC DOCS]
- **Three fallback approaches** [OFFICIAL ANTHROPIC DOCS]:
  - *Server-side fallback* (beta, Claude API and Google Cloud Anthropic-managed): `fallbacks: "default"` or a list of up to three models, with beta header `server-side-fallback-2026-07-01`.
  - *Client-side SDK middleware:* any platform.
  - *Manual retry* with fallback credit, for raw HTTP or custom logic.
- **Only refusals trigger server-side fallback.** Rate limits, overloads and server errors on the requested model are returned as-is. [OFFICIAL ANTHROPIC DOCS]
- **Billing:** refusals before output are billed for `bio`, `frontier_llm`, `reasoning_extraction` (as of the docs' Sept 2026 note); mid-stream refusals bill what was streamed. Fallback credit offsets the fallback's cache miss. [OFFICIAL ANTHROPIC DOCS]
- **Thinking blocks are tied to the model that produced them.** On some model switches (router or fallback), the API drops them without an error. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS), SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

**Server-side fallback response:** the top-level `model` field reports which model served the turn; a `fallback` content block marks the hand-off (`from`, `to`, `trigger`); `usage.iterations` records each attempt (`message` for decliners, `fallback_message` for the server). If a fallback model is rate-limited or overloaded, the API returns the preceding refusal and `stop_details.recommended_model` names a model to try directly. [OFFICIAL ANTHROPIC DOCS]

**Cross-region and cross-platform fallback** must respect feature parity [OFFICIAL ANTHROPIC DOCS]:
- Claude Models on Google Cloud (Anthropic managed) uses Google OAuth tokens, **not API keys**; MCP tunnels are not available there.
- Claude Models on Google Cloud (Google managed) puts the model in the endpoint URL and `anthropic_version` in the body; the `ant` CLI doesn't support it.
- Web search is not offered on every cloud platform. Server-side refusal fallback is beta only on the Claude API and Google Cloud (Anthropic managed).
- Rate limits are shared across `inference_geo` values (`us` and `global` draw from one pool), so switching geo does not buy extra rate-limit capacity on the first-party API.

A fallback target must be qualified for every feature the request uses; otherwise the fallback fails, or quietly behaves differently. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS), SRC-DOC-gcp-anthropic-managed (OFFICIAL ANTHROPIC DOCS), SRC-DOC-gcp-google-managed (OFFICIAL ANTHROPIC DOCS), SRC-DOC-web-search-tool (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-T12-web-search-answers-from-the-sites-you-trust (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### Practical example

Route by stop reason first, then by HTTP error. TypeScript, server-side fallback in default mode.

```typescript
import Anthropic from "@anthropic-ai/sdk";
const client = new Anthropic();

export async function answer(messages: Anthropic.Beta.BetaMessageParam[]) {
  const res = await client.beta.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 8000,
    messages,
    fallbacks: "default",                          // retry refusals on Anthropic's recommended model
    betas: ["server-side-fallback-2026-07-01"],
  });

  switch (res.stop_reason) {
    case "end_turn":
      return { text: textOf(res), servedBy: res.model };
    case "refusal": {
      const cat = res.stop_details?.category;
      if (cat === "reasoning_extraction") return fixPrompt(messages);   // don't switch models
      return { refused: true, category: cat, retryOn: res.stop_details?.recommended_model };
    }
    case "max_tokens":
    case "model_context_window_exceeded":
      return { text: textOf(res), truncated: true };                    // never present as complete
    case "pause_turn":
      return answer([...messages, { role: "assistant", content: res.content }]);
    default:
      return { text: textOf(res) };
  }
}
const textOf = (m: Anthropic.Beta.BetaMessage) =>
  m.content.filter(b => b.type === "text").map(b => (b as any).text).join("");
```

Blocks are read by `type`, never by position, because responses can start with thinking blocks. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS), SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Decision framework

1. Check `stop_reason` on **every** 200 response.
2. `refusal` → category? `reasoning_extraction` → fix prompt. Otherwise → fallback model (server-side where available, SDK middleware elsewhere).
3. `max_tokens` / `model_context_window_exceeded` → mark truncated; raise budget, continue, or cut context (D1-C06).
4. HTTP 429/529/5xx → retry/breaker/route (D2-C01). These **don't** trigger refusal fallback.
5. Before adding any cross-model or cross-platform target: list the features the request uses and confirm each is supported there; re-run evals on the fallback model.

[OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE for step 5]

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

| Approach | For | Against |
| --- | --- | --- |
| Server-side fallback (`"default"`) | One call; Anthropic picks per-category targets; fallback credit applied | Beta; limited platforms; you don't choose the model |
| Server-side named list | You control qualified models | You maintain the list; up to three |
| SDK middleware | Works on any platform | Extra round trip from client |
| Manual retry | Full control | You must apply fallback credit and handle thinking-block compatibility |

[OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Response is 200 but empty or partial; logs show no error" → check `stop_reason`.
- "Refusals on a security-research workload" → category `cyber`; fallback model, or the Cyber Verification Program for legitimate security work.
- "Refusals after adding a `<thinking>` scratchpad to the prompt" → `reasoning_extraction`; change the prompt.
- "Fallback to another cloud broke the MCP step" → feature parity.
- "Server-side fallback didn't help with 529s" → it only handles refusals.

*Sources: SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS), SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS), SRC-DOC-gcp-anthropic-managed (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Retrying a refusal on the same model. [OFFICIAL ANTHROPIC DOCS]
- Presenting `max_tokens` or `model_context_window_exceeded` output as a complete answer. [OFFICIAL ANTHROPIC DOCS]
- Parsing `stop_details.explanation`. [OFFICIAL ANTHROPIC DOCS]
- Assuming a different `inference_geo` gives more rate-limit capacity. [OFFICIAL ANTHROPIC DOCS]
- Assuming API keys work on Google Cloud (Anthropic managed). [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS), SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-gcp-anthropic-managed (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Refusal = HTTP 200 + `stop_reason: "refusal"` + `stop_details.category`.
- Categories: cyber, bio, frontier_llm, reasoning_extraction, general_harms (or null).
- Server-side fallback: `fallbacks`, beta `server-side-fallback-2026-07-01`, up to 3 named models; refusals only.
- `pause_turn` default server-tool limit: 10 iterations.
- Google Cloud (Anthropic managed): OAuth, no API keys, no MCP tunnels.

*Sources: SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS), SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-gcp-anthropic-managed (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. What HTTP status does a refusal use? *200.*
2. Which refusal category should not be fixed by switching models? *`reasoning_extraction`.*
3. Where do you see which model served a fallback turn? *Top-level `model` and `usage.iterations`.*

*Sources: SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A support bot built on Claude Opus 5.5 returns blank answers for ~0.5% of chats. HTTP logs are all 200. What do you check, and what's the likely fix?
*Answer:* `stop_reason`. If it is `refusal`, add fallback (server-side `fallbacks` or SDK middleware) and handle the category; if `max_tokens`, raise the budget.

**Check 2.** Your DR plan fails over from the Claude API to Google Cloud (Anthropic managed). Name two things that must change in the client.
*Answer:* Authenticate with Google OAuth instead of API keys, and avoid features not supported there (e.g. MCP tunnels); also verify any beta features you rely on.

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS), SRC-DOC-gcp-anthropic-managed (OFFICIAL ANTHROPIC DOCS)*

## D2-C03 · Scale and throughput: rate limits, backpressure and multi-tenant quotas

### What you need to know

Exam Guide skill area **Scale and Throughput Management**: analyzing rate-limit strategy, queueing and backpressure, batch pipeline design, multi-tenant quota and isolation, and capacity planning for high-volume Claude workloads, and identifying whether rate limits, token throughput, or batch economics is the binding constraint. [EXAM GUIDE] Batch design is in D2-C04.

Key rate-limit facts [OFFICIAL ANTHROPIC DOCS]:
- Limits are per **organization**, per model class, measured as **RPM**, **ITPM** (input tokens/min) and **OTPM** (output tokens/min). Exceeding any one returns 429.
- Enforcement uses a **token bucket**: capacity refills continuously, and limits can apply over shorter intervals (60 RPM may be enforced as 1 per second).
- **Cache-aware ITPM:** `cache_read_input_tokens` do **not** count toward ITPM; `input_tokens` and `cache_creation_input_tokens` do. With an 80% cache hit rate, a 2M ITPM limit can process ~10M total input tokens per minute.
- **OTPM** counts actual tokens generated; `max_tokens` doesn't factor in.
- **Ramp limits** cap how fast usage can grow; a sudden surge can return 429 even under your ITPM/OTPM.
- **Workspaces** can have lower limits than the org, to protect other workspaces; org-wide limits always apply.

*Sources: SRC-EG-p05 (EXAM GUIDE), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

The binding constraint decides the fix. Raising a tier doesn't help if a single workspace's cap is the bottleneck; caching doesn't help if you're RPM-bound with tiny prompts; batch doesn't help a chat UI. Diagnosing which constraint binds is explicitly tested. [EXAM GUIDE]

*Sources: SRC-EG-p05 (EXAM GUIDE)*

### Developer concepts

- **Response headers:** `anthropic-ratelimit-requests-*`, `-input-tokens-*`, `-output-tokens-*`, each with `limit`, `remaining`, `reset` (RFC 3339). The `tokens-*` headers show the most restrictive limit in effect (e.g. a workspace limit). [OFFICIAL ANTHROPIC DOCS]
- **Queueing and backpressure:** put requests on a queue, admit them at a rate under the limit, and push back (reject, defer, or degrade) when the queue grows, instead of letting callers hammer the API. [EDUCATIONAL INFERENCE]
- **Per-tenant fairness:** per-tenant token buckets or weighted fair queues stop one tenant starving others; map large tenants or products to their own **workspace** with its own limits and spend limit for hard isolation. [OFFICIAL ANTHROPIC DOCS for workspaces] [EDUCATIONAL INFERENCE for fair queuing]
- **Separate pools:** Message Batches, Managed Agents, Files API and fast mode each have their own limits, separate from Messages API limits. [OFFICIAL ANTHROPIC DOCS]
- **Monitoring:** the Console Usage page charts hourly max uncached ITPM vs limit, cache rate, and OTPM vs limit. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

**Identify the binding constraint:**

| Evidence | Binding constraint | Lever |
| --- | --- | --- |
| 429s, `requests-remaining` hits 0, small prompts | RPM | Fewer, larger requests; batch; request higher tier |
| 429s, `input-tokens-remaining` hits 0, low cache rate | ITPM | Prompt caching (cache reads don't count); trim context |
| 429s, output tokens at limit | OTPM | Shorter outputs, lower effort, split work over time |
| 429s right after a traffic jump, under limits | Ramp limit | Ramp traffic gradually |
| One product's 429s, others fine | Workspace limit | Rebalance workspace limits |
| Throughput fine, cost too high, latency tolerant | Batch economics | Message Batches (50% off) |

[OFFICIAL ANTHROPIC DOCS] for the mechanics; the table layout is an [EDUCATIONAL INFERENCE].

**Capacity planning:** estimate peak RPM, ITPM (uncached portion only) and OTPM per model, add headroom, compare with tier limits, plan ramp-up, and reserve workspace limits for critical tenants. [EDUCATIONAL INFERENCE built on the documented limit types]

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

### Practical example

A per-tenant admission controller that reads rate-limit headers and applies backpressure. TypeScript, simplified.

```typescript
type Bucket = { tokens: number; capacity: number; refillPerSec: number; last: number };
const buckets = new Map<string, Bucket>();      // one per tenant, sized from its share of ITPM

function take(tenant: string, cost: number): boolean {
  const b = buckets.get(tenant)!;
  const now = Date.now() / 1000;
  b.tokens = Math.min(b.capacity, b.tokens + (now - b.last) * b.refillPerSec);
  b.last = now;
  if (b.tokens < cost) return false;
  b.tokens -= cost;
  return true;
}

export async function submit(tenant: string, req: Req, estUncachedInput: number) {
  if (!take(tenant, estUncachedInput)) {
    return { status: 429, retryAfterSec: 2, reason: "tenant quota" };  // push back to the caller
  }
  const { data, response } = await client.messages.create(req).withResponse();
  const remaining = Number(response.headers.get("anthropic-ratelimit-input-tokens-remaining"));
  if (remaining < 50_000) globalAdmission.slowDown();               // org-wide pressure signal
  return { status: 200, data };
}
```

Admission costs use the **uncached** input estimate, because cache reads don't count toward ITPM. [OFFICIAL ANTHROPIC DOCS] The bucket logic is illustrative. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

1. Read the headers and Console charts: which limit hits zero first?
2. Is the workload latency-tolerant? → batch (D2-C04).
3. Is the prompt repetitive? → cache it; ITPM headroom grows with cache hit rate.
4. Is one tenant or product dominating? → per-tenant buckets; separate workspace limits.
5. Is the spike sudden? → ramp gradually; queue.
6. Still short? → request a higher tier, after the above.

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Queue and wait** vs **reject fast:** queues smooth spikes but add latency and memory; rejection keeps latency predictable but needs caller retries.
- **Workspace isolation** gives hard guarantees but can strand unused capacity; shared pools are efficient but noisy.
- **Bigger requests** cut RPM but raise per-request latency and blast radius.

[EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Hit ITPM limit; 85% of each prompt is the same system prompt and docs" → prompt caching.
- "429s minutes after launch, usage below limits" → ramp limits.
- "Tenant A's burst causes Tenant B's errors" → per-tenant quotas / separate workspaces.
- "Nightly scoring of 2M records, results needed by morning" → batch.
- "Raised `max_tokens`; worried about OTPM" → OTPM counts actual output, not `max_tokens`.

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Counting cached reads toward ITPM in capacity plans. [OFFICIAL ANTHROPIC DOCS]
- Assuming workspace limits can add up to more than the org's. Org limits always apply. [OFFICIAL ANTHROPIC DOCS]
- Treating a limit as a guaranteed minimum. Limits are maxima. [OFFICIAL ANTHROPIC DOCS]
- Using `input_tokens` alone as total input when caching is on. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- RPM, ITPM, OTPM; per org, per model class; token bucket.
- Cache reads don't count toward ITPM.
- OTPM ignores `max_tokens`.
- Ramp limits can 429 below your limits.
- Workspace limits ≤ org; org limits always apply.
- Batches, Managed Agents, Files and fast mode have separate limits.

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. Which input-token field doesn't count toward ITPM? *`cache_read_input_tokens`.*
2. Algorithm used for rate limiting? *Token bucket.*
3. How do you isolate a noisy product's usage? *Its own workspace with lower limits (plus per-tenant queues).*

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A document-Q&A service hits its ITPM limit. Each request has a 60k-token shared corpus and a 200-token question. What single change most raises throughput?
*Answer:* Cache the shared corpus. Cache reads don't count toward ITPM, so effective throughput rises with the hit rate.

**Check 2.** After a marketing launch, 429s appear although dashboards show usage at 40% of ITPM. Cause?
*Answer:* Ramp limits on a sharp increase; ramp traffic gradually and queue.

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

## D2-C04 · Batch pipeline design and batch economics

### What you need to know

Part of **Scale and Throughput Management** is batch pipeline design and recognising when **batch economics** is the binding constraint. [EXAM GUIDE]

Message Batches API facts [OFFICIAL ANTHROPIC DOCS]:
- **50% discount** on all usage (input, output, special tokens) vs standard prices.
- Up to **100,000 requests or 256 MB** per batch, whichever comes first.
- Most batches finish **within 1 hour**; results are available when all requests finish or after **24 hours**; batches that don't finish in 24 hours **expire**.
- Results are downloadable for **29 days**.
- Results come back as `.jsonl` **in any order**; match them by `custom_id` (1-64 chars, `^[a-zA-Z0-9_-]{1,64}$`).
- Each result is `succeeded`, `errored`, `canceled` or `expired`; you aren't billed for errored, canceled or expired requests.
- Prompt caching works with batches and the discounts stack; because batches can take longer than 5 minutes, consider the **1-hour cache**.
- Batches have their own rate limits (e.g. a cap on batch requests in the processing queue) and are scoped to a workspace.

*Sources: SRC-EG-p05 (EXAM GUIDE), SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

For latency-tolerant bulk work (evaluations, classification of backlogs, nightly enrichment, content moderation queues) batch halves the bill and keeps that traffic out of your interactive rate limits. Misusing it, for user-facing requests, or ignoring expiry and partial failures, creates silent gaps in data. [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Idempotent `custom_id`:** derive it from the business key (e.g. `invoice-2026-11-00042`) so reruns and dedup are trivial. [EDUCATIONAL INFERENCE]
- **Partial failure handling:** collect `errored` and `expired` results and resubmit them in a follow-up batch. [EDUCATIONAL INFERENCE built on documented result types]
- **Not supported in a batch:** `stream: true` (results are one file) and `max_tokens: 0` cache pre-warming. [OFFICIAL ANTHROPIC DOCS]
- **Spend overshoot:** due to high throughput, batches may go slightly over a workspace spend limit. [OFFICIAL ANTHROPIC DOCS]
- **API version:** batch results use the API version of the request that created the batch. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS)*

### How it works

1. Build requests, each with a unique `custom_id` and normal Messages params.
2. Create the batch (respect the 100k / 256 MB limits; shard larger jobs).
3. Poll status (or schedule a check) until processing ends.
4. Stream results from `results_url`; route by `custom_id` and result type.
5. Resubmit `errored`/`expired`; alert on persistent errors.
6. Record cost and turnaround per batch for capacity and cost planning.

[OFFICIAL ANTHROPIC DOCS] for steps 1-4; steps 5-6 [EDUCATIONAL INFERENCE].

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS)*

### Practical example

Submit, wait, and reconcile a batch with retries for failed items. Python.

```python
import time, anthropic
client = anthropic.Anthropic()

def run_batch(items: dict[str, str]) -> dict[str, str]:
    reqs = [{"custom_id": cid,
             "params": {"model": "claude-haiku-5-5", "max_tokens": 300,
                        "system": [{"type": "text", "text": RUBRIC,
                                    "cache_control": {"type": "ephemeral", "ttl": "1h"}}],
                        "messages": [{"role": "user", "content": text}]}}
            for cid, text in items.items()]
    batch = client.messages.batches.create(requests=reqs)
    while client.messages.batches.retrieve(batch.id).processing_status != "ended":
        time.sleep(60)

    done, retry = {}, {}
    for r in client.messages.batches.results(batch.id):          # any order: key by custom_id
        if r.result.type == "succeeded":
            done[r.custom_id] = "".join(b.text for b in r.result.message.content if b.type == "text")
        elif r.result.type in ("errored", "expired"):
            retry[r.custom_id] = items[r.custom_id]
    if retry:
        done |= run_batch(retry)                                   # bounded in real code
    return done
```

The shared rubric uses a 1-hour cache because batch processing can exceed 5 minutes. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Decision framework

Use batch when **all** hold: results can wait (up to 24 h); requests are independent; volume is large enough that 50% savings matter. Keep real-time for user-facing, interactive or multi-turn tool loops that need each answer before the next step. Prefer caching + batch for shared context. Shard beyond 100k requests or 256 MB.

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

| Option | Cost | Latency | Notes |
| --- | --- | --- | --- |
| Real-time Messages API | Full price | Seconds | Uses interactive rate limits |
| Message Batches | 50% off | Usually < 1 h, up to 24 h | Own limits; results unordered; expiry risk |
| Batch + 1-hour cache | Stacked savings | Same as batch | Best for shared prompts |

[OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Nightly", "backlog", "evaluate 50k transcripts", "results by morning" → batch.
- "Results don't line up with inputs" → match on `custom_id`.
- "Some items missing after 24 h" → expired; resubmit.
- "Batch costs higher than expected with shared prompt" → add caching with 1-hour TTL.

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Assuming results return in input order. [OFFICIAL ANTHROPIC DOCS]
- Using batch for chat or tool loops. [EDUCATIONAL INFERENCE]
- Forgetting the 29-day result retention. [OFFICIAL ANTHROPIC DOCS]
- Relying on the 5-minute cache TTL for batches. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- 50% discount; 100k requests or 256 MB per batch.
- Most < 1 h; expire at 24 h; results kept 29 days.
- Unordered results; `custom_id` is the join key.
- Not billed for errored/canceled/expired.
- Caching stacks; prefer 1-hour TTL.

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. Batch discount? *50%.*
2. Max requests per batch? *100,000 (or 256 MB).*
3. What happens at 24 hours? *Unfinished requests expire.*

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** You classify 400k support tickets weekly with the same 6k-token rubric. Design?
*Answer:* Shard into ≥4 batches of ≤100k, cache the rubric with a 1-hour TTL, key by ticket ID as `custom_id`, and resubmit errored/expired items.

**Check 2.** Why might your workspace spend limit be exceeded slightly during a large batch?
*Answer:* High-throughput concurrent processing can overshoot the workspace limit; the docs warn about this.

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS)*

## D2-C05 · Production MCP: remote servers, authentication, tool scoping and versioning

### What you need to know

Exam Guide skill area **Production MCP and Change Management** (first half): applying production MCP operation to MCP server deployments, including remote MCP deployment and authentication, tool and schema versioning, platform-specific configuration parity and gateway/routing architectures. [EXAM GUIDE]

Why MCP: tools are for **your** systems (you own the code); skills are for **your processes**; MCP is for **other people's services**, where the provider maintains the integration and updates its server when its API changes. [LEARNING MODULE]

**MCP connector (Messages API)** [OFFICIAL ANTHROPIC DOCS]:
- Declare servers in `mcp_servers` (`type: "url"`, `url` must be `https://`, unique `name`, optional `authorization_token`) and enable them with an `mcp_toolset` entry in `tools` (`mcp_server_name`, `default_config`, per-tool `configs`, `cache_control`).
- Current beta header `mcp-client-2025-11-20`; the older `mcp-client-2025-04-04` is deprecated.
- Only **tool calls** from the MCP spec are supported. The server must be publicly reachable over HTTP (Streamable HTTP or SSE); **local STDIO servers can't be connected directly**.
- **Managed Agents:** MCP servers are declared on the agent; each session supplies credentials by referencing a **vault**, so secrets stay out of the agent definition. MCP toolsets default to `always_ask`.

*Sources: SRC-EG-p05 (EXAM GUIDE), SRC-T56-mcp (LEARNING MODULE), SRC-DOC-mcp-connector (OFFICIAL ANTHROPIC DOCS), SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

MCP moves integration maintenance to the provider, but it also moves **change** to the provider: a server can add, rename or change tools without your release process. In production you need to control which tools are exposed, how credentials flow, and how a server change is detected before it breaks an agent. [LEARNING MODULE] [EDUCATIONAL INFERENCE]

*Sources: SRC-T56-mcp (LEARNING MODULE)*

### Developer concepts

- **Allowlist pattern:** `default_config: {"enabled": false}` plus `configs` enabling only named tools, e.g. Slack `search_messages` and `list_channels` (read-only). [LEARNING MODULE]
- **Per-environment servers:** an allow rule in Claude Code names the server and tool, not arguments, so one MCP server **per environment** (dev/staging/prod) is what lets an allowlist tell environments apart. Each CI job holds only its environment's token. [LEARNING MODULE]
- **Least-privilege credentials:** short-lived, scoped tokens; no standing production credentials in agent jobs. [LEARNING MODULE]
- **Connectors (Claude apps):** three gates must all be open: organization, role, member. Write and delete tools can be set to Always allow / Needs approval / Blocked; Claude inherits the member's own permissions in the source system. Enterprise-managed authorization (EMA) provisions access via the IdP. [LEARNING MODULE]
- **Tool and schema versioning:** pin server URLs/versions where the provider offers them, snapshot the tool list and schemas you approved, and diff them on a schedule or at startup. [EDUCATIONAL INFERENCE: the sources don't define an MCP versioning scheme]
- **Gateway / routing:** a central MCP gateway or proxy can enforce auth, allowlists, logging and rate limits across servers and route per tenant or environment. [EDUCATIONAL INFERENCE]

*Sources: SRC-T56-mcp (LEARNING MODULE), SRC-T12-ci-cd-integration-and-deployment (LEARNING MODULE), SRC-T56-connectors (LEARNING MODULE)*

### How it works

**Request flow with the MCP connector:** Claude introspects the server's tool list, picks a tool when the user's request maps to a tool's described capability, and the API calls the server; it does not call an MCP tool for general-knowledge questions about the service. You never write the tool schemas. [OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

**Platform parity:** check MCP support per platform. Claude Models on Google Cloud (Anthropic managed) supports the MCP connector (beta) but not MCP tunnels; capabilities differ across Bedrock, Foundry and Google-managed endpoints, so a cross-platform fallback must be tested with the same MCP configuration. [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]

**Change detection loop (recommended practice):** fetch tools/list → hash names + schemas → compare with approved snapshot → on drift, block new tools by default, alert the owner, run the agent's eval suite against the new schema, then approve. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-mcp-connector (OFFICIAL ANTHROPIC DOCS), SRC-T56-mcp (LEARNING MODULE), SRC-DOC-gcp-anthropic-managed (OFFICIAL ANTHROPIC DOCS)*

### Practical example

A read-only Linear + Slack configuration with explicit allowlists. Python, MCP connector beta as verified.

```python
import os, anthropic
client = anthropic.Anthropic()

resp = client.beta.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=2048,
    betas=["mcp-client-2025-11-20"],
    mcp_servers=[
        {"type": "url", "url": "https://mcp.linear.app/mcp", "name": "linear",
         "authorization_token": os.environ["LINEAR_MCP_TOKEN"]},
        {"type": "url", "url": os.environ["SLACK_MCP_URL"], "name": "slack",
         "authorization_token": os.environ["SLACK_MCP_TOKEN"]},
    ],
    tools=[
        {"type": "mcp_toolset", "mcp_server_name": "linear",
         "default_config": {"enabled": False},
         "configs": {"search_issues": {"enabled": True}, "get_issue": {"enabled": True}}},
        {"type": "mcp_toolset", "mcp_server_name": "slack",
         "default_config": {"enabled": False},
         "configs": {"search_messages": {"enabled": True}, "list_channels": {"enabled": True}}},
    ],
    messages=[{"role": "user", "content": "What's blocking the 4.2 release?"}],
)
```

The Linear tool names here are illustrative; take real names from the server's tool list. Tokens come from the environment, never source code. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T56-mcp (LEARNING MODULE), SRC-DOC-mcp-connector (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Decision framework

- Your internal system → custom tool (you own it). Third-party service with a maintained server → MCP. A procedure → skill. [LEARNING MODULE]
- Local STDIO server needed from the API → expose it over HTTPS first (or use a client-side MCP helper). [OFFICIAL ANTHROPIC DOCS]
- Start every server **read-only**; grant write per tool with the risk owner's sign-off. [LEARNING MODULE]
- Separate servers or credentials per environment; production writes behind a gate. [LEARNING MODULE]
- Pin and diff tool schemas; treat a server change like a dependency upgrade. [EDUCATIONAL INFERENCE]

*Sources: SRC-T56-mcp (LEARNING MODULE), SRC-DOC-mcp-connector (OFFICIAL ANTHROPIC DOCS), SRC-T56-connectors (LEARNING MODULE), SRC-T12-ci-cd-integration-and-deployment (LEARNING MODULE)*

### Alternatives and trade-offs

| Choice | For | Against |
| --- | --- | --- |
| Provider-hosted MCP server | No wrapper to maintain | Provider controls changes and uptime |
| Your own wrapper tool | Full control, stable schema | You maintain it forever |
| All tools enabled | Maximum capability | More context, more write risk |
| Allowlisted tools | Least privilege, smaller context | Must update list when needs change |
| Central MCP gateway | One place for auth, logs, policy | Extra hop and component to operate |

[LEARNING MODULE] [EDUCATIONAL INFERENCE]

*Sources: SRC-T56-mcp (LEARNING MODULE)*

### Exam decision signals

- "Connect the API directly to a local STDIO MCP server" → not supported; expose over HTTPS.
- "Agent posted to Slack although it only needed to search" → allowlist read-only tools.
- "Allowlist can't distinguish staging from prod deploys" → one MCP server per environment.
- "Secrets in the agent definition" → Managed Agents vaults.
- "Provider renamed a tool; agent broke overnight" → schema snapshot and diff before rollout.

*Sources: SRC-DOC-mcp-connector (OFFICIAL ANTHROPIC DOCS), SRC-T56-mcp (LEARNING MODULE), SRC-T12-ci-cd-integration-and-deployment (LEARNING MODULE)*

### Common traps

- Expecting MCP resources and prompts via the connector. Only tool calls are supported. [OFFICIAL ANTHROPIC DOCS]
- Using the deprecated `mcp-client-2025-04-04` header from old examples. [OFFICIAL ANTHROPIC DOCS]
- Forgetting connectors inherit the member's own source-system permissions. [LEARNING MODULE]
- Granting write to every group by default. [LEARNING MODULE]

*Sources: SRC-DOC-mcp-connector (OFFICIAL ANTHROPIC DOCS), SRC-T56-connectors (LEARNING MODULE)*

### Must-remember facts

- `mcp_servers` + `mcp_toolset`; beta `mcp-client-2025-11-20`.
- HTTPS only; Streamable HTTP or SSE; no direct STDIO.
- Tool calls only.
- Allowlist: `default_config.enabled=false` + `configs`.
- Managed Agents: credentials via vaults; MCP toolsets default `always_ask`.

*Sources: SRC-DOC-mcp-connector (OFFICIAL ANTHROPIC DOCS), SRC-T56-mcp (LEARNING MODULE), SRC-DOC-ma-permission-policies (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. Tools vs skills vs MCP? *Your systems / your processes / other people's services.*
2. Which MCP spec feature does the connector support? *Tool calls.*
3. Three connector gates? *Organization, role, member.*

*Sources: SRC-T56-mcp (LEARNING MODULE), SRC-DOC-mcp-connector (OFFICIAL ANTHROPIC DOCS), SRC-T56-connectors (LEARNING MODULE)*

### Knowledge checks

**Check 1.** A team wants the agent to read Jira but never create or edit issues. How?
*Answer:* Disable all tools by default in the `mcp_toolset` and enable only the read tools in `configs`.

**Check 2.** After a provider update, an agent starts calling a new `bulk_close_issues` tool. What process would have prevented it?
*Answer:* Default-deny allowlisting plus a schema snapshot/diff gate, so new tools stay disabled until reviewed and tested.

*Sources: SRC-T56-mcp (LEARNING MODULE)*

## D2-C06 · Change management: model migrations, prompt versioning and progressive rollout

### What you need to know

The rest of **Production MCP and Change Management**: model version migrations and prompt updates, including migration testing against breaking behaviour changes, prompt versioning, and progressive rollout with rollback. [EXAM GUIDE]

Model migrations can contain **breaking API changes**, not only behaviour changes. The Claude Opus 5.5 migration guide is a good example [OFFICIAL ANTHROPIC DOCS]:
- Model ID `claude-opus-5-5`, no date suffix (cloud platforms use their own IDs).
- **Adaptive thinking is always on**; `thinking: {"type": "disabled"}` and manual budgets are rejected. Depth is controlled with `effort`, default **`medium`** (Opus 5's default was `high`).
- `tool_choice` `any` / named tool is **rejected**; use `auto` plus strict tool use or structured outputs.
- `temperature`, `top_p`, `top_k` must be omitted; assistant **prefill is rejected**.
- Responses can **start with thinking blocks**, so code reading `content[0].text` breaks; `max_tokens` covers thinking plus text.
- Handle `stop_reason: "refusal"`; re-baseline cost and latency at the chosen effort.

*Sources: SRC-EG-p05 (EXAM GUIDE), SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

A model upgrade can break parsing (thinking blocks first), reject requests (prefill, sampling params, forced tool choice), change cost and latency (effort defaults, tokenization), and change behaviour. Prompt edits can do the same. Without versioning, evals and staged rollout, these surface as production incidents. [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Pinned model IDs:** use explicit IDs (e.g. `claude-sonnet-5-5`) in production, not a moving alias, so upgrades are deliberate. [OFFICIAL ANTHROPIC DOCS for IDs] [EDUCATIONAL INFERENCE for the policy]
- **Prompt versioning:** treat system prompts, tool descriptions and skills as versioned artifacts (Git, semantic version, changelog, owner sign-off). [LEARNING MODULE: skills are version-controlled with owner sign-off] [EDUCATIONAL INFERENCE]
- **Migration test suite:** golden inputs + automated graders run against old and new model/prompt; compare quality, refusal rate, cost and latency (D5). [EDUCATIONAL INFERENCE]
- **Progressive rollout:** shadow traffic → small canary percentage → staged increases, with automatic rollback on SLO breach. [EDUCATIONAL INFERENCE]
- **Rollback must be rehearsed:** in the tutorials, rollback is "the most rehearsed path in the pipeline", a single command exercised regularly in staging. [LEARNING MODULE]
- **Instruction updates mid-conversation:** rebuilding history to change instructions can cause 400s and cache misses on newer models; use mid-conversation system messages. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-models-overview (OFFICIAL ANTHROPIC DOCS), SRC-T12-ci-cd-integration-and-deployment (LEARNING MODULE), SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS), SRC-DOC-mid-conversation-system (OFFICIAL ANTHROPIC DOCS)*

### How it works

**A migration runbook:**
1. Read the migration guide; list breaking request changes and new response shapes.
2. Update code: model ID, remove rejected params, read blocks by `type`, pass thinking blocks back unmodified in tool loops, handle refusals.
3. Run the eval suite on old vs new at several effort levels; compare quality, cost, latency, refusal rate.
4. Shadow or canary a small share of traffic; watch SLOs and cost per task.
5. Ramp up in stages; keep the old configuration deployable for instant rollback.
6. Remove the old path only after a stable period.

Steps 1-2 follow the Anthropic migration guide [OFFICIAL ANTHROPIC DOCS]; steps 3-6 are [EDUCATIONAL INFERENCE] aligned with the tutorial's rehearsed-rollback guidance [LEARNING MODULE].

For **Managed Agents**, migration is usually only the agent's `model` field, and agent versions can be pinned. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS), SRC-T12-ci-cd-integration-and-deployment (LEARNING MODULE)*

### Practical example

A config-driven router that canaries a new model + prompt version and rolls back automatically. TypeScript.

```typescript
type Variant = { model: string; promptVersion: string; effort: "low" | "medium" | "high" };

const STABLE: Variant = { model: "claude-sonnet-5-5", promptVersion: "support@3.4.0", effort: "high" };
const CANARY: Variant = { model: "claude-opus-5-5",   promptVersion: "support@3.5.0", effort: "medium" };
let canaryShare = Number(process.env.CANARY_SHARE ?? "0.05");     // 5%

export function pick(userId: string): Variant {
  return hash(userId) % 1000 < canaryShare * 1000 ? CANARY : STABLE;   // sticky per user
}

export function onMetrics(m: { variant: "canary" | "stable"; errorRate: number; p95Ms: number; graderScore: number }) {
  if (m.variant === "canary" && (m.errorRate > 0.02 || m.graderScore < 0.85)) {
    canaryShare = 0;                                                   // instant rollback
    alert(`Canary rolled back: ${JSON.stringify(m)}`);
  }
}
```

Each response is tagged with variant, model and prompt version so evals, cost and incidents can be attributed. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

- **Breaking API change in the new model?** → code changes and tests before any traffic.
- **Behaviour change only?** → evals plus canary.
- **High-risk domain (finance, health)?** → shadow first, human review of diffs, slower ramp.
- **Prompt change?** → same pipeline as code: version, eval, canary, rollback.
- **Rollback path untested?** → don't ship.

*Sources: SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS), SRC-T12-ci-cd-integration-and-deployment (LEARNING MODULE)*

### Alternatives and trade-offs

- **Shadow traffic** finds regressions with zero user impact but doubles cost during the test.
- **Canary** is cheaper but exposes some users.
- **Big-bang switch** is simple but every regression hits everyone.
- **Pinning** gives stability but you must schedule upgrades before deprecations.

[EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "After upgrading, code crashes reading `content[0].text`" → thinking blocks first; read by type.
- "400 errors after upgrade on requests with prefill / temperature / forced tool" → removed parameters.
- "Costs changed after upgrade with no code change" → effort default and tokenization; re-baseline.
- "Need to change the prompt for 10% of users safely" → versioned prompt + canary + rollback.

*Sources: SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Testing only quality, not cost, latency and refusal rate. [OFFICIAL ANTHROPIC DOCS]
- Carrying an effort setting tuned for an older model; run a fresh effort sweep. [OFFICIAL ANTHROPIC DOCS]
- Using a floating alias in production. [EDUCATIONAL INFERENCE]
- Rollback that has never been exercised. [LEARNING MODULE]

*Sources: SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS), SRC-T12-ci-cd-integration-and-deployment (LEARNING MODULE)*

### Must-remember facts

- Opus 5.5: adaptive thinking always on; effort default `medium`; no prefill, no sampling params, no forced `tool_choice`.
- Read content blocks by `type`; pass thinking blocks back unmodified.
- Re-baseline cost/latency; fresh effort sweep.
- Version prompts like code; canary; rehearsed rollback.

*Sources: SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS), SRC-T12-ci-cd-integration-and-deployment (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### Quick recall

1. Default effort on Opus 5.5? *`medium`.*
2. What replaces `tool_choice: any` on Opus 5.5? *`auto` plus strict tool use or structured outputs.*
3. Most rehearsed path in an AI-native pipeline? *Rollback.*

*Sources: SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS), SRC-T12-ci-cd-integration-and-deployment (LEARNING MODULE)*

### Knowledge checks

**Check 1.** A team upgrades from Opus 4.6 to Opus 5.5 by changing only the model ID. Name three things likely to break.
*Answer:* Requests with `temperature`/`top_p`, prefill, or `thinking` budgets are rejected; code reading `content[0]` as text breaks on thinking blocks; cost/latency shift with effort and tokenization.

**Check 2.** Describe a safe rollout for a new system-prompt version.
*Answer:* Version it, run the eval suite against the current version, canary a small sticky share, monitor quality/cost/errors, ramp in stages, and keep instant rollback.

*Sources: SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS)*

## D2-C07 · Retrieval architecture: agentic search vs RAG, chunking, hybrid search and reranking

### What you need to know

Exam Guide skill area **Retrieval and Knowledge Grounding at Scale**: evaluating retrieval architecture for knowledge-grounded production applications, including agentic search versus RAG trade-offs, chunking and embedding strategy, hybrid search and reranking, and diagnosing retrieval-quality failures by stage. [EXAM GUIDE] Grounding practices are in D2-C08.

- **RAG** pre-processes a knowledge base into chunks, embeds them, and retrieves the most similar chunks at query time. [OFFICIAL ANTHROPIC DOCS]
- **Agentic ("just-in-time") search** keeps lightweight references (paths, queries, links) and lets the agent load data with tools at runtime. Claude Code uses a **hybrid**: CLAUDE.md files go in up front, while glob and grep retrieve files just in time, avoiding stale indexes. [OFFICIAL ANTHROPIC DOCS]
- **Contextual Retrieval** prepends a short, Claude-generated context (usually 50-100 tokens) to each chunk before embedding and BM25 indexing. In Anthropic's tests it cut top-20 retrieval failures by **35%** (contextual embeddings), **49%** (plus contextual BM25), and **67%** with reranking. [OFFICIAL ANTHROPIC DOCS]
- **Small corpus:** if the knowledge base fits comfortably in context, include it all (with prompt caching) instead of building RAG. The 2024 article put the line at ~200k tokens; current flagship models have 1M-token windows, but cost and long-context quality still argue for retrieval at scale. [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE for the updated threshold]

*Sources: SRC-EG-p05 (EXAM GUIDE), SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-effective-context-engineering (OFFICIAL ANTHROPIC DOCS), SRC-DOC-context-windows (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

Most wrong answers in knowledge-grounded systems are retrieval failures: the right passage never reached the model. Fixing generation (prompts, models) when retrieval is broken wastes time. You must be able to say which stage failed. [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Chunking:** chunk size, boundaries and overlap all affect retrieval. Chunks that lose their document context ("revenue grew 3%" without company or quarter) retrieve poorly; that is the problem Contextual Retrieval fixes. [OFFICIAL ANTHROPIC DOCS]
- **Embeddings:** semantic similarity; choice of embedding model matters (the article found some models benefit more). [OFFICIAL ANTHROPIC DOCS]
- **BM25 / lexical search:** exact terms, IDs, error codes, product names that embeddings can miss. [OFFICIAL ANTHROPIC DOCS]
- **Hybrid search:** combine embedding and BM25 results (e.g. rank fusion), then deduplicate. [OFFICIAL ANTHROPIC DOCS]
- **Reranking:** score a larger candidate set (e.g. top 150) and keep the best few (e.g. top 20) for the prompt; adds latency and cost per query. [OFFICIAL ANTHROPIC DOCS]
- **Cost control for contextualization:** prompt caching makes generating per-chunk context cheap because the whole document is cached once per document. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS)*

### How it works

**Diagnose by stage** (each has a distinct symptom and metric) [EDUCATIONAL INFERENCE built on the Contextual Retrieval pipeline]:

| Stage | Failure symptom | Check | Fix |
| --- | --- | --- | --- |
| Ingestion | Document missing or stale | Is it in the index? Freshness lag | Re-index; incremental updates |
| Chunking | Answer split across chunks; chunk lacks context | Inspect chunks containing the answer | Adjust size/overlap; contextual chunks |
| Retrieval | Right chunk not in top-k | Recall@k on a labelled set | Hybrid (BM25 + embeddings); better embeddings; contextual retrieval |
| Ranking | Right chunk retrieved but ranked low/cut | Position of gold chunk | Reranker; larger candidate pool |
| Generation | Right chunk in prompt, answer still wrong | Read the prompt | Grounding instructions, quotes, citations (D2-C08) |

Anthropic measured retrieval quality as **1 − recall@20** (share of relevant documents not in the top 20). [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS)*

### Practical example

Contextualize chunks at ingest with a cached document, then hybrid-search at query time. Python (index calls are placeholders for your vector and BM25 stores).

```python
import anthropic
client = anthropic.Anthropic()

CTX_PROMPT = ("Here is the chunk we want to situate within the whole document\n<chunk>{chunk}</chunk>\n"
              "Please give a short succinct context to situate this chunk within the overall document "
              "for the purposes of improving search retrieval of the chunk. Answer only with the succinct "
              "context and nothing else.")

def contextualize(doc: str, chunks: list[str]) -> list[str]:
    out = []
    for ch in chunks:
        r = client.messages.create(
            model="claude-haiku-5-5", max_tokens=150,
            system=[{"type": "text", "text": f"<document>{doc}</document>",
                     "cache_control": {"type": "ephemeral"}}],      # whole doc cached once
            messages=[{"role": "user", "content": CTX_PROMPT.format(chunk=ch)}])
        ctx = "".join(b.text for b in r.content if b.type == "text")
        out.append(f"{ctx}\n\n{ch}")                                # index this text, both ways
    return out

def search(query: str, k: int = 20) -> list[str]:
    dense = vector_index.search(embed(query), top=150)
    sparse = bm25_index.search(query, top=150)
    fused = reciprocal_rank_fusion(dense, sparse)
    return rerank(query, fused)[:k]                                  # optional reranker
```

The context prompt follows the one published in Anthropic's Contextual Retrieval article. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

- Corpus fits in context and changes rarely → put it in the prompt, cache it.
- Large, static-ish corpus, fast answers needed → RAG with contextual hybrid search (+ reranker if quality matters more than latency).
- Fast-changing data, code, databases, or deep multi-step exploration → agentic search with tools.
- Mixed → hybrid: preload a small stable core, let the agent search the rest.

[OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-effective-context-engineering (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

| Approach | For | Against |
| --- | --- | --- |
| Whole corpus in context | Simple, no retrieval misses | Cost per request; long-context quality |
| Classic RAG | Fast, cheap per query | Misses on lost context and exact terms |
| Contextual hybrid RAG | Far fewer retrieval failures | Ingestion cost (reduced by caching) |
| + Reranker | Best precision | Extra latency and cost per query |
| Agentic search | Always fresh; follows leads | Slower; more tokens; needs good tools |

[OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-effective-context-engineering (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Queries with part numbers / error codes miss" → add BM25 (hybrid).
- "Chunks retrieved but lack which customer/quarter they refer to" → contextual retrieval.
- "Right chunk appears at rank 60; we keep top 20" → reranker or larger candidate pool.
- "Index is a week stale for a fast-changing codebase" → agentic search.
- "Answer wrong although the right passage is in the prompt" → generation stage; grounding.

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-effective-context-engineering (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Tuning the prompt when recall@k is the problem. [EDUCATIONAL INFERENCE]
- Embeddings-only search for identifier-heavy content. [OFFICIAL ANTHROPIC DOCS]
- Building RAG for a corpus that fits in context. [OFFICIAL ANTHROPIC DOCS]
- Quoting the 2024 "200k tokens" threshold as current without noting today's 1M-token windows. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-context-windows (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Contextual Retrieval: 50-100 token context per chunk; −35% / −49% / −67% (with reranking) top-20 failures.
- Hybrid = embeddings + BM25; reranking narrows a large candidate set.
- Metric: 1 − recall@20.
- Agentic search = just-in-time references; Claude Code uses a hybrid.
- Diagnose by stage: ingestion, chunking, retrieval, ranking, generation.

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-effective-context-engineering (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. What does contextual BM25 add over contextual embeddings? *Lexical matching on the contextualized chunk; failures drop from −35% to −49%.*
2. How does caching help contextual retrieval? *The full document is cached once while each chunk's context is generated.*
3. What does Claude Code load up front? *CLAUDE.md files; everything else just in time.*

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-effective-context-engineering (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A policy-search assistant answers "What's the deductible for plan HX-220?" wrongly. Logs show the HX-220 chunk never appears in the top 20. Two fixes, in order?
*Answer:* Add BM25 for exact identifiers (hybrid), and contextualize chunks; then consider a reranker.

**Check 2.** When is agentic search a better fit than RAG?
*Answer:* When data changes quickly or needs multi-step exploration (codebases, live databases), and freshness matters more than latency.

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-effective-context-engineering (OFFICIAL ANTHROPIC DOCS)*

## D2-C08 · Grounding answers: citations, search results, trusted web sources and uncertainty

### What you need to know

The second half of **Retrieval and Knowledge Grounding at Scale**: designing grounding practices such as **source citation, uncertainty declaration, and confidence signals**. [EXAM GUIDE]

Platform features for grounding [OFFICIAL ANTHROPIC DOCS]:
- **Citations:** set `citations.enabled=true` on document blocks (PDF, plain text, custom content). Responses contain text blocks with citations pointing to exact locations; `cited_text` doesn't count toward output tokens. Citations are guaranteed to be valid pointers into the provided documents. A request can't mix citation-enabled and disabled documents. **Citations are incompatible with structured outputs.**
- **Search result blocks:** `search_result` blocks (`source`, `title`, `content`, `citations`) let Claude cite your RAG results the same way it cites web results, either inside a tool result or directly in a user message. In Managed Agents they're accepted only in tool results.
- **Web search tool:** server tool (no handler, no `tool_result`), with `allowed_domains` **or** `blocked_domains` (not both; 400 if both), `max_uses`, `user_location`. Results include citations. Priced per search ($10 per 1,000 on the Claude API) plus tokens. Dynamic filtering on `web_search_20260209`+ runs through code execution.

*Sources: SRC-EG-p05 (EXAM GUIDE), SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-search-results (OFFICIAL ANTHROPIC DOCS), SRC-DOC-web-search-tool (OFFICIAL ANTHROPIC DOCS), SRC-T12-web-search-answers-from-the-sites-you-trust (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### Why it matters

In regulated settings (the tutorial's consultancy carries professional liability on every cited standard) an answer is only useful if a reviewer can check it. Citations make answers auditable, and explicit uncertainty prevents confident fabrication when retrieval came back thin. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T12-web-search-answers-from-the-sites-you-trust (LEARNING MODULE), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Chunk granularity for citations:** plain text and PDFs are chunked into sentences; custom content documents use your blocks as-is (good for bullets or transcripts). To cite individual sentences of RAG chunks, put each chunk in a plain-text document; to keep your own chunking, use custom content. [OFFICIAL ANTHROPIC DOCS]
- **Citation locations:** character ranges (text, 0-indexed), page ranges (PDF, 1-indexed), content-block ranges (custom). `title` and `context` fields are passed to the model but not citable. [OFFICIAL ANTHROPIC DOCS]
- **Uncertainty declaration:** explicitly allow "I don't know"; restrict to provided documents; ask for direct quotes first on long documents (>20k tokens); have Claude retract any claim it can't support with a quote. [OFFICIAL ANTHROPIC DOCS]
- **Confidence signals:** best-of-N consistency checks, retrieval scores, citation coverage (share of sentences with a citation), and explicit "insufficient evidence" states. [OFFICIAL ANTHROPIC DOCS for best-of-N] [EDUCATIONAL INFERENCE for the others]
- **Trusted sources for web search:** `allowed_domains` with bare domains (subdomains included). [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS), SRC-T12-web-search-answers-from-the-sites-you-trust (LEARNING MODULE), SRC-DOC-web-search-tool (OFFICIAL ANTHROPIC DOCS)*

### How it works

1. Retrieval returns chunks with stable IDs/URLs.
2. Pass them as `search_result` blocks (or citation-enabled documents) with `citations.enabled: true`.
3. System prompt: answer only from provided sources; say what is missing; never guess.
4. Post-process: every claim sentence should carry a citation; if coverage is low or no sources were retrieved, show an "insufficient evidence" state or route to a human.
5. Log cited sources for audit.

If you need JSON output, note that asking for JSON only can reduce citations, and structured outputs can't be combined with citations; extract structure in a second step. [OFFICIAL ANTHROPIC DOCS] Steps 4-5 are [EDUCATIONAL INFERENCE].

*Sources: SRC-DOC-search-results (OFFICIAL ANTHROPIC DOCS), SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Practical example

Return RAG results as citable `search_result` blocks from a custom tool and compute citation coverage. TypeScript.

```typescript
function toSearchResults(hits: { id: string; title: string; text: string }[]) {
  return hits.map(h => ({
    type: "search_result" as const,
    source: `kb://policy/${h.id}`,           // any stable identifier
    title: h.title,
    content: [{ type: "text" as const, text: h.text }],
    citations: { enabled: true },             // same setting for every result in the request
  }));
}

// inside the tool loop, for a `search_kb` tool_use block:
const toolResult = {
  type: "tool_result",
  tool_use_id: block.id,
  content: toSearchResults(await kb.search(block.input.query)),
};

// after the final answer:
const textBlocks = final.content.filter((b: any) => b.type === "text");
const cited = textBlocks.filter((b: any) => b.citations?.length).length;
const coverage = textBlocks.length ? cited / textBlocks.length : 0;
if (coverage < 0.6) showInsufficientEvidenceBanner();   // threshold is a product decision
```

[OFFICIAL ANTHROPIC DOCS] for the block shape; the coverage check is [EDUCATIONAL INFERENCE].

*Sources: SRC-DOC-search-results (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

- Your own corpus → `search_result` blocks or citation-enabled documents.
- Public, current information → web search with `allowed_domains` for trusted sources (or `blocked_domains` to exclude).
- Need strict JSON and citations → two steps (cite, then extract).
- High stakes → quotes-first, claim-by-claim verification, best-of-N, human review.

*Sources: SRC-DOC-search-results (OFFICIAL ANTHROPIC DOCS), SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-web-search-tool (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Native citations vs prompt-based quoting:** native is cheaper on output and guaranteed to point into the documents; prompt-based is flexible but can fabricate references. [OFFICIAL ANTHROPIC DOCS]
- **Allowed domains:** trustworthy but may miss valid sources; blocked domains are broader but riskier. [EDUCATIONAL INFERENCE]
- **Strict "only from sources":** fewer hallucinations, more "I don't know" answers. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Answers must be auditable with exact passages" → citations / search_result blocks.
- "Citations disappeared after switching to structured outputs" → incompatible; two-step.
- "Search should only use government and standards-body sites" → `allowed_domains`.
- "Bot answers confidently when nothing relevant was retrieved" → allow uncertainty; insufficient-evidence state.

*Sources: SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-web-search-tool (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Sending both `allowed_domains` and `blocked_domains` (400). [OFFICIAL ANTHROPIC DOCS]
- Writing domains with `https://`. [LEARNING MODULE]
- Expecting citations to images in PDFs. Claude can't cite images. [OFFICIAL ANTHROPIC DOCS]
- Mixing citation settings across documents in one request. [OFFICIAL ANTHROPIC DOCS]
- Joining only the first text block; answers can span several text blocks between searches. [LEARNING MODULE]

*Sources: SRC-DOC-web-search-tool (OFFICIAL ANTHROPIC DOCS), SRC-T12-web-search-answers-from-the-sites-you-trust (LEARNING MODULE), SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- `citations.enabled=true`; `cited_text` is free on output.
- Citations ✗ structured outputs.
- `search_result`: source, title, content, citations.
- Web search: server tool; allowed **or** blocked domains; `max_uses`; $10 / 1,000 searches.
- Reduce hallucinations: allow "I don't know", quotes first, verify with citations, restrict to sources.

*Sources: SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-search-results (OFFICIAL ANTHROPIC DOCS), SRC-DOC-web-search-tool (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. Which document type keeps your chunking for citations? *Custom content.*
2. Where can Managed Agents accept search_result blocks? *Only in tool results.*
3. Name one confidence signal. *Citation coverage, best-of-N agreement, retrieval scores.*

*Sources: SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-search-results (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A compliance assistant must check engineering-standard references only against official publishers. Configure web search how?
*Answer:* `allowed_domains` with the publishers' bare domains, `max_uses` to bound searches, and read every text block plus the `web_search_tool_result` sources.

**Check 2.** A team needs JSON output and passage-level citations from the same call. What do you advise?
*Answer:* Citations and structured outputs are incompatible; generate the cited answer first, then extract JSON in a second call.

*Sources: SRC-DOC-web-search-tool (OFFICIAL ANTHROPIC DOCS), SRC-T12-web-search-answers-from-the-sites-you-trust (LEARNING MODULE), SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS)*

