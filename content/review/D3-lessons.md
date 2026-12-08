# CCDV-P Phase 3 review copy: D3 Observability (12%)

Generated from `data/lessons/D3.json` on 2026-12-08. The JSON is the source of truth; this file is for reading and review. All chapters have status **draft** until approved.

## D3-C01 · Distributed tracing for agent loops and tool calls

### What you need to know

Exam Guide skill area **Telemetry and Instrumentation**: applying instrumentation practice to production Claude systems under debuggability and privacy requirements, including distributed traces for agent loops and tool calls, token and cost metrics, cache-performance diagnostics, grounding and reasoning traceability, structured log events, and content-capture configuration under privacy constraints such as zero-data-retention. [EXAM GUIDE]

Anthropic offers OpenTelemetry (OTel) tracing at three levels, all in beta [OFFICIAL ANTHROPIC DOCS]:

| Source | What it traces | How to enable |
| --- | --- | --- |
| **SDK tracing** (Anthropic client SDK) | Each request the SDK sends; client tools run by the tool runner; streams | Register a tracer provider in your app; spans go through your exporter |
| **API tracing** (server side) | Each model request inside a call, server tools, MCP connector tools, Managed Agents turns | Admin adds a **destination** (OTLP/HTTP endpoint) in the Console; any client |
| **Claude Code / Agent SDK** | `claude_code.interaction`, `claude_code.llm_request`, `claude_code.tool` (+ permission wait and execution), `claude_code.hook` | `CLAUDE_CODE_ENABLE_TELEMETRY=1`, exporters, and `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1` for traces |

Spans use the OpenTelemetry **GenAI semantic conventions**, so many observability platforms understand them. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-sdk (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

An agent run is a tree: a turn contains several model requests, tool calls, subagents and hooks. Without a trace you see one slow, expensive request and can't tell whether the model, a tool, a permission wait or a subagent caused it. Traces turn "the agent is slow" into "the `search_kb` tool took 9 s on 3 of 12 calls". [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Trace / span:** a trace is one request's full record; a span is one step (model request, tool use). [OFFICIAL ANTHROPIC DOCS]
- **Context propagation:** the API reads the W3C `traceparent` header. Call the SDK inside your own span and the SDK span nests under it, with the API span under that. If the sampled flag is off, the API emits **no** spans for that request. Non-W3C propagators (e.g. B3) need the W3C propagator added. [OFFICIAL ANTHROPIC DOCS]
- **MCP propagation:** with the MCP connector, the API passes trace context to your MCP server so the server's spans nest under the API's. [OFFICIAL ANTHROPIC DOCS]
- **Agent SDK nesting:** the SDK injects `TRACEPARENT` into the Claude Code subprocess; subagent spans nest under the parent's `claude_code.tool` span, so a delegation chain is one trace. `session.id` links several `query()` calls. Interactive CLI sessions ignore inbound `TRACEPARENT`; only Agent SDK and `claude -p` runs honour it. [OFFICIAL ANTHROPIC DOCS]
- **Delivery semantics (API destinations):** at-least-once (deduplicate by trace + span ID), best effort (spans can be lost), retries on timeouts/408/429/5xx; a destination is disabled after a 3xx redirect or 24 h of failures, and spans are dropped while disabled. [OFFICIAL ANTHROPIC DOCS]
- **Service naming:** Claude Code reports `service.name=claude-code` by default; override it and add resource attributes per agent; API spans use `service.name=claude-platform`. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

**End-to-end trace for a tool-runner request** (from Anthropic's example) [OFFICIAL ANTHROPIC DOCS]:
1. Your `answer_question` span starts and calls the tool runner (`anthropic.messages.tool_runner`).
2. First request: client span `anthropic.messages.create` (SDK) → server span (API) → model request spans, with a server tool (web search) span in between.
3. The model asks for a custom tool; the runner executes it (`anthropic.custom_tool_use get_weather`).
4. Second request with the tool result; the model answers.

**Agent SDK / Claude Code:** `claude_code.interaction` → `claude_code.llm_request` + `claude_code.tool` (→ `tool.blocked_on_user`, `tool.execution`) → nested subagent spans. Metrics export every 60 s and traces/logs every 5 s by default; short-lived processes should flush before exit, and export errors fail silently. [OFFICIAL ANTHROPIC DOCS]

**Streams:** the SDK span for a stream ends when you finish reading or close it; spans you start while reading are siblings, so wrap both the call and the read loop in your own span. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-sdk (OFFICIAL ANTHROPIC DOCS)*

### Practical example

Nest Claude calls under your own request span so one trace shows app → SDK → API. Python; requires the OpenTelemetry SDK and an OTLP exporter.

```python
import anthropic
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter

provider = TracerProvider()
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))   # endpoint from OTEL_* env vars
trace.set_tracer_provider(provider)            # register BEFORE the first traced call
tracer = trace.get_tracer("claims-assistant")

client = anthropic.Anthropic()                 # SDK picks up the registered provider

def answer(claim_id: str, question: str) -> str:
    with tracer.start_as_current_span("answer_question") as span:
        span.set_attribute("app.claim_id_hash", hash_id(claim_id))   # no raw PII in attributes
        msg = client.messages.create(
            model="claude-sonnet-5-5", max_tokens=1024,
            messages=[{"role": "user", "content": question}])
        span.set_attribute("app.stop_reason", msg.stop_reason)
        return "".join(b.text for b in msg.content if b.type == "text")
```

With an API destination configured too, the server-side spans join the same trace through the `traceparent` header the SDK sends. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-otel-sdk (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Decision framework

- Only need client-side latency and tokens, any platform the SDK supports → **SDK tracing**.
- Need per-model-request detail, server tools, MCP tools, Managed Agents turns → **API tracing** (Claude API or Claude Platform on AWS).
- Want one end-to-end view → **both**, sent to the same backend.
- Running Claude Code or the Agent SDK → its own telemetry env vars; tag `service.name` per agent; propagate `TRACEPARENT` from your app.
- Need a complete billing record → don't rely on spans (best effort); use usage/cost data.

[OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **SDK vs API tracing:** SDK needs code but no admin role; API needs an admin and a destination but covers any client and server-side detail.
- **Sampling:** lower cost and volume vs missing the rare failing trace; turning sampling off on a request also suppresses API spans.
- **Beta schema:** span names and attributes can change; pin SDK versions and version your dashboards.

[OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE for the sampling judgement]

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-sdk (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Can't tell which tool makes agent turns slow" → tool spans (`claude_code.tool`, `anthropic.custom_tool_use`).
- "API spans appear as separate traces from our app" → propagate W3C `traceparent` / call SDK inside your span.
- "Some requests have no API spans" → sampled flag off in `traceparent`.
- "Telemetry missing from short CI runs" → flush before exit / shorter export intervals.
- "Duplicate spans in backend" → at-least-once delivery; dedupe by trace and span ID.

*Sources: SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Using the `console` exporter under the Agent SDK; stdout is its message channel. [OFFICIAL ANTHROPIC DOCS]
- Expecting interactive Claude Code sessions to honour `TRACEPARENT`. [OFFICIAL ANTHROPIC DOCS]
- Treating traces as an audit-grade usage record. [OFFICIAL ANTHROPIC DOCS]
- Forgetting a disabled destination drops spans permanently. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Three sources: SDK tracing, API tracing (Console destination), Claude Code/Agent SDK telemetry.
- W3C `traceparent`; sampled flag off → no API spans.
- Claude Code spans: interaction → llm_request / tool / hook.
- API delivery: at-least-once, best effort; disabled after 3xx or 24 h of failures.
- All OTel export is beta.

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. Which env var turns on Claude Code telemetry? *`CLAUDE_CODE_ENABLE_TELEMETRY=1`.*
2. How do API spans join your app's trace? *Via the W3C `traceparent` header.*
3. Where do subagent spans appear in an Agent SDK trace? *Under the parent's `claude_code.tool` span.*

*Sources: SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** An MCP-based agent is slow. You see API spans but no visibility inside your MCP server. What do you add?
*Answer:* Instrument the MCP server and read the trace context the API passes, so its spans nest under the API's tool span.

**Check 2.** A platform team wants spans from any client, including partner tools they don't control. SDK or API tracing?
*Answer:* API tracing via a Console destination; it covers any client.

*Sources: SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS)*

## D3-C02 · Token, cost and cache-performance metrics

### What you need to know

Token and cost metrics and **cache-performance diagnostics** are named in the Telemetry skill area. [EXAM GUIDE]

The same request reports tokens in several places, and they don't all mean the same thing [OFFICIAL ANTHROPIC DOCS]:

| Field | Includes cache tokens? |
| --- | --- |
| Messages API `usage.input_tokens` | **No**: only tokens after the last cache breakpoint |
| `cache_read_input_tokens`, `cache_creation_input_tokens` | The cached parts |
| OTel `gen_ai.usage.input_tokens` (API/SDK spans) | **Yes**: already includes cache reads and writes |
| Claude Code metric/event `input_tokens` | **No**: cache in `cache_read_tokens` / `cache_creation_tokens` |
| Managed Agents session `usage` | `input_tokens` uncached; plus `cache_read_input_tokens`, `cache_creation` by TTL, `list_cost`, `active_seconds`, `server_tool_use` |

Total input on the Messages API = `input_tokens` + `cache_read_input_tokens` + `cache_creation_input_tokens`. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-claude-code (OFFICIAL ANTHROPIC DOCS), SRC-DOC-managed-agents-observability (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

Dashboards that mix these definitions double-count or under-count. A cache-hit-rate panel built on `input_tokens` alone will look wrong the moment caching works. And cost is driven by consumption, not headcount: in the tutorial's enterprise example, a team's spend spike turned out to be the most capable model running routine PR summaries, fixed by changing the default model rather than the cap. [OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-T34-managing-spend (LEARNING MODULE)*

### Developer concepts

- **Counting tokens from spans:** sum spans from only one source per request. If both SDK and API spans exist, sum the API spans (SDK span kind `CLIENT`, API span `SERVER`). For Messages API, sum either `anthropic.messages.create` or `anthropic.model_request` spans, not both; add compaction usage attributes where present. For Managed Agents, sum `anthropic.model_request` and `anthropic.session.outcome_evaluation`. [OFFICIAL ANTHROPIC DOCS]
- **Cache hit rate:** cache reads ÷ total input tokens. The Console's rate-limit chart shows the cache rate of input tokens. [OFFICIAL ANTHROPIC DOCS] Low hit rate → look for changing prefixes (tool or system edits, timestamps early in the prompt), prefixes under the minimum, or TTL expiry between calls. [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE for the checklist order]
- **Claude Code metrics:** `claude_code.token.usage` (by type, model, skill, plugin, agent), `claude_code.cost.usage` (USD), sessions, lines of code, commits, PRs, active time. [OFFICIAL ANTHROPIC DOCS]
- **Managed Agents:** the session viewer shows per-session and per-thread cost and context; `usage.list_cost` is list-price cents; runtime cost is based on `active_seconds`. [OFFICIAL ANTHROPIC DOCS]
- **Enterprise spend levers:** default model and effort, organization instructions, skills (load on demand), and agentic habits (tasks left running). Review spend before raising a cap. [LEARNING MODULE]

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-claude-code (OFFICIAL ANTHROPIC DOCS), SRC-DOC-managed-agents-observability (OFFICIAL ANTHROPIC DOCS), SRC-T34-managing-spend (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### How it works

**A cost dashboard that holds up:**
1. Ingest per-request usage (from responses or deduplicated spans) with dimensions: model, feature, tenant, prompt version, effort.
2. Compute: uncached input, cache reads, cache writes, output, server tool uses; cost per request; **cost per successful task**.
3. Derive: cache hit rate, output/input ratio, tokens per task, share of spend by model.
4. Alert on cost per task and cache hit rate, not only total spend (D3-C04).

Use exported spans for analysis, but reconcile against billing data, because span delivery is best effort and callers can suppress spans. [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE for the dashboard design]

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS)*

### Practical example

Compute true input, cache hit rate and cost from Messages API usage. TypeScript; prices are parameters, not hard-coded facts.

```typescript
type Usage = { input_tokens: number; output_tokens: number;
               cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null };
type Price = { input: number; output: number; cacheRead: number; cacheWrite5m: number };  // $ per MTok

export function analyse(u: Usage, p: Price) {
  const read = u.cache_read_input_tokens ?? 0;
  const write = u.cache_creation_input_tokens ?? 0;
  const totalInput = u.input_tokens + read + write;           // input_tokens excludes cache
  const cacheHitRate = totalInput ? read / totalInput : 0;
  const cost = (u.input_tokens * p.input + read * p.cacheRead + write * p.cacheWrite5m
               + u.output_tokens * p.output) / 1_000_000;
  return { totalInput, cacheHitRate, cost };
}

// Emit as metrics with dimensions you can slice by:
metrics.histogram("llm.cost_usd", analyse(msg.usage, PRICES[model]).cost,
                  { model, feature: "claims_summary", tenant, prompt_version: "3.5.0" });
```

[OFFICIAL ANTHROPIC DOCS] for the token fields; dimension names are illustrative [EDUCATIONAL INFERENCE].

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

- Cost up, traffic flat → which model/feature/tenant grew? Model mix or effort default changed? Cache hit rate fell?
- Cache hit rate down → did tools/system prompt change? Is the prefix below the minimum? Are calls spaced beyond the TTL?
- Output tokens up → effort/thinking changes after a model upgrade (re-baseline, D2-C06).
- Spend request from a team → review usage before raising the cap.

[OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS), SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS), SRC-T34-managing-spend (LEARNING MODULE)*

### Alternatives and trade-offs

- **Response-level usage** is exact per request but must be collected by your code; **spans** are easy to export but best effort; **Console / Analytics** views are authoritative for spend but coarser.
- **High-cardinality dimensions** (per-user) give precise attribution but raise metric costs; hash or aggregate.

[OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-T34-managing-spend (LEARNING MODULE)*

### Exam decision signals

- "Cache hit rate computed from `input_tokens` looks near zero although caching works" → `input_tokens` excludes cache.
- "Token totals from traces are double the bill" → summed SDK and API spans, or both span levels.
- "Spend doubled after upgrade with same traffic" → effort/thinking or model-mix change.
- "Team keeps hitting its cap" → review model default and usage first.

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS), SRC-T34-managing-spend (LEARNING MODULE)*

### Common traps

- Adding cache attributes to `gen_ai.usage.input_tokens` (it already includes them). [OFFICIAL ANTHROPIC DOCS]
- Treating Managed Agents `active_seconds` as the sum of threads' time; overlapping activity is counted once (the `stats` object sums per thread). [OFFICIAL ANTHROPIC DOCS]
- Reading cost per request instead of cost per **successful** task. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-managed-agents-observability (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- API `input_tokens` excludes cache; OTel `gen_ai.usage.input_tokens` includes it.
- Sum one span source per request; dedupe by trace+span ID.
- Claude Code: `claude_code.token.usage`, `claude_code.cost.usage`.
- Managed Agents: session `usage` with `list_cost`, `active_seconds`.

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-claude-code (OFFICIAL ANTHROPIC DOCS), SRC-DOC-managed-agents-observability (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. Formula for total input on the Messages API? *input + cache read + cache creation.*
2. Which Claude Code metric gives USD? *`claude_code.cost.usage`.*
3. One spend lever besides a cap? *Default model, effort, org instructions, skills.*

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-claude-code (OFFICIAL ANTHROPIC DOCS), SRC-T34-managing-spend (LEARNING MODULE)*

### Knowledge checks

**Check 1.** Your Grafana panel shows cache hit rate = cache_read / gen_ai.usage.input_tokens and reports 45%, but the bill implies ~80% of input is cached. What's wrong?
*Answer:* Possibly double-counting spans (SDK + API, or request + model_request levels), inflating the denominator; sum one source and dedupe.

**Check 2.** Name three dimensions every cost metric should carry.
*Answer:* Model, feature/endpoint, tenant (also prompt version and effort).

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS)*

## D3-C03 · Structured logs, traceability and privacy-safe content capture

### What you need to know

The Telemetry skill area includes **grounding and reasoning traceability, structured log events, and content-capture configuration under privacy constraints such as zero-data-retention**. [EXAM GUIDE]

**Content modes** for API destinations and SDK clients [OFFICIAL ANTHROPIC DOCS]:
- **Metadata only** (default; SDK `metadata_only`): IDs, timing, status, token counts, and names you choose (agents, tools, MCP servers).
- **Full content** (SDK `content`): adds prompts and responses. Each span holds up to **0.75 MB** of content by default; over the limit, content is shortened and `anthropic.content.truncated=true`.
- Organizations with a **HIPAA, FERPA or K-12** restriction export **metadata only** from destinations regardless of the setting (SDK spans aren't affected).
- With **zero data retention (ZDR)** you can still use Full content for Messages API requests: the API holds exported content only in memory until delivered. **Managed Agents isn't ZDR-eligible**, and OTel doesn't change its retention.
- Your observability platform stores exported content under **its own** retention and access controls.

**Claude Code / Agent SDK** telemetry is structural by default; content needs opt-in gates: `OTEL_LOG_USER_PROMPTS`, `OTEL_LOG_ASSISTANT_RESPONSES`, `OTEL_LOG_TOOL_DETAILS`, `OTEL_LOG_TOOL_CONTENT`, `OTEL_LOG_RAW_API_BODIES`. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-claude-code (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

Debugging and evals want full content; privacy and regulation want minimal content. You must be able to justify each content field you export and know where it ends up. The tutorial makes a related point for Claude apps: recording must be on **before** members get access, because gaps can't be filled later, and shortening retention deletes history permanently. [OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-T34-visibility-what-you-can-measure (LEARNING MODULE)*

### Developer concepts

- **Structured log events (Claude Code):** `claude_code.user_prompt`, `api_request`, `api_error`, `tool_decision`, `tool_result`, `mcp_server_connection`, `permission_mode_changed`, and more; they carry `trace_id`/`span_id` when trace context is set, so events join spans. [OFFICIAL ANTHROPIC DOCS]
- **End-user attribution:** identity attributes describe the credential, not the end user; inject end-user identity as resource attributes per `query()` (percent-encoded) to build a per-user audit trail for a SIEM. [OFFICIAL ANTHROPIC DOCS]
- **Conversation linking:** SDK `conversation_id` → `gen_ai.conversation.id`, exported in **both** content modes, so never put personal data in it. [OFFICIAL ANTHROPIC DOCS]
- **Grounding traceability:** keep citations and retrieved source IDs with each response (D2-C08). [OFFICIAL ANTHROPIC DOCS]
- **Reasoning traceability:** on current models thinking text is omitted by default; `thinking.display: "summarized"` returns summaries you can log for review. [OFFICIAL ANTHROPIC DOCS]
- **Claude apps (Enterprise):** Compliance API = content plus audit-log events; audit logs = metadata only; retention window = org-wide; OpenTelemetry = operational telemetry. [LEARNING MODULE]

*Sources: SRC-DOC-otel-claude-code (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-sdk (OFFICIAL ANTHROPIC DOCS), SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS), SRC-T34-visibility-what-you-can-measure (LEARNING MODULE)*

### How it works

**Design the capture policy per field:**

| Field | Default | Capture when | Controls |
| --- | --- | --- | --- |
| IDs, timings, tokens, status, tool names | Always | Always | None needed |
| Tool inputs (paths, commands) | Off | Security audit needs it | `OTEL_LOG_TOOL_DETAILS`; scrub secrets |
| Prompts / responses | Off | Debugging, eval building, approved backend | Full content mode or prompt gates; size limits; restricted backend access |
| Raw API bodies | Off | Short, targeted investigations | `OTEL_LOG_RAW_API_BODIES`, time-boxed |
| Citations / source IDs | On (in app logs) | Always for grounded apps | App logging |

The defaults come from the docs [OFFICIAL ANTHROPIC DOCS]; the "capture when" column is an [EDUCATIONAL INFERENCE] policy pattern.

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-claude-code (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS)*

### Practical example

Enable Agent SDK telemetry with tool details for audit but no prompt or tool content, and attribute events to the end user. Python.

```python
import urllib.parse
from claude_agent_sdk import query, ClaudeAgentOptions

def options_for(user_id_hash: str, tenant: str) -> ClaudeAgentOptions:
    attrs = ",".join(f"{k}={urllib.parse.quote(v, safe='')}" for k, v in {
        "service.name": "claims-agent",
        "enduser.id": user_id_hash,          # hashed, never an email
        "tenant.id": tenant,
    }.items())
    return ClaudeAgentOptions(env={
        "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
        "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",
        "OTEL_TRACES_EXPORTER": "otlp",
        "OTEL_LOGS_EXPORTER": "otlp",
        "OTEL_METRICS_EXPORTER": "otlp",
        "OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
        "OTEL_EXPORTER_OTLP_ENDPOINT": "https://otel-collector.internal:4318",
        "OTEL_LOG_TOOL_DETAILS": "1",        # tool names, paths, commands for the audit trail
        # OTEL_LOG_USER_PROMPTS / OTEL_LOG_TOOL_CONTENT left unset: no content leaves the agent
        "OTEL_RESOURCE_ATTRIBUTES": attrs,
    })
```

In Python the `env` option merges with the inherited environment; in TypeScript it replaces it. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-claude-code (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Decision framework

1. What question must the telemetry answer (debug, cost, audit, eval-building)?
2. What is the least content that answers it?
3. Is the organization under HIPAA/FERPA/K-12 restrictions (metadata only from destinations) or ZDR (Messages API full content still possible; Managed Agents not ZDR)?
4. Who can read the backend, and what is its retention?
5. How are end users identified without PII?

[OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Full content:** best debugging and eval material; highest privacy risk and storage cost.
- **Metadata only:** safe by default; you may need to reproduce issues elsewhere.
- **Sampling content:** full content on a small sampled share or only on failures balances both. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "HIPAA org set destination to Full content but sees no prompts" → restricted orgs export metadata only.
- "ZDR customer wants prompts in traces" → possible for Messages API; content held in memory until delivered; not for Managed Agents.
- "Security wants a per-user record of tool calls" → `tool_decision`/`tool_result` events + end-user resource attributes → SIEM.
- "Conversation ID contains email address" → exported in both modes; remove PII.

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Assuming metadata-only means nothing sensitive; names you choose (tools, agents) are exported. [OFFICIAL ANTHROPIC DOCS]
- Forgetting exported content inherits the backend's retention, not Anthropic's. [OFFICIAL ANTHROPIC DOCS]
- Treating audit logs as content records. [LEARNING MODULE]

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-T34-visibility-what-you-can-measure (LEARNING MODULE)*

### Must-remember facts

- Content modes: metadata only (default) / full content; 0.75 MB per span default.
- HIPAA/FERPA/K-12 → destinations export metadata only.
- ZDR: full content OK for Messages API (in-memory until delivery); Managed Agents not ZDR-eligible.
- Claude Code content gates: `OTEL_LOG_USER_PROMPTS`, `..._TOOL_DETAILS`, `..._TOOL_CONTENT`, `..._RAW_API_BODIES`.

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-claude-code (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. Default content mode? *Metadata only.*
2. Which attribute flags shortened content? *`anthropic.content.truncated`.*
3. Audit logs vs Compliance API? *Metadata-only events vs content plus audit events.*

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-T34-visibility-what-you-can-measure (LEARNING MODULE)*

### Knowledge checks

**Check 1.** A bank wants to build evals from real traffic while keeping prompts out of its general logging stack. Design?
*Answer:* Metadata-only to the general backend; a separate, access-restricted destination (or sampled SDK client) in Full content mode with short retention for eval building.

**Check 2.** Which Claude Code events form a per-user tool audit trail?
*Answer:* `tool_decision` and `tool_result` (plus `mcp_server_connection`, `permission_mode_changed`), with end-user identity added as resource attributes.

*Sources: SRC-DOC-otel-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS)*

## D3-C04 · SLIs, SLOs, alerting and dashboards for LLM-backed services

### What you need to know

Exam Guide skill area **Production Monitoring and Alerting**: analyzing production signals from LLM-backed services to define service level indicators (SLIs) and SLOs, design alerting and dashboards (including token and cost telemetry), and detect quality drift, behavioural regressions, and anomalous usage, including drift after model updates. [EXAM GUIDE]

Anthropic's docs give you the raw signals (stop reasons, error types, rate-limit headers, token usage, spans); defining SLIs and SLOs from them is engineering practice. This chapter is therefore mostly [EDUCATIONAL INFERENCE] built on those documented signals.

**LLM service SLIs worth defining:**
- **Availability:** share of requests that return a usable answer (HTTP success **and** `stop_reason` in an accepted set, e.g. `end_turn`). [OFFICIAL ANTHROPIC DOCS for stop reasons]
- **Latency:** time to first token and total time, per model and feature.
- **Quality:** online grader score, user feedback, citation coverage, task success rate.
- **Safety:** refusal rate by category; guardrail block rate.
- **Efficiency:** cost per successful task; cache hit rate; tokens per task.
- **Capacity:** 429 rate and remaining rate-limit headroom.

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

### Why it matters

Classic SLOs (HTTP 5xx, latency) miss LLM-specific failures: a 200 response with `stop_reason: "refusal"` or a truncated answer is a failure for the user, and a cheaper, faster answer can still be a worse one. Alerting only on errors leaves quality and cost regressions invisible. [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **SLI → SLO → error budget:** e.g. "99.5% of claim-summary requests return a complete, non-refused answer within 8 s over 28 days"; the budget is the remaining 0.5%.
- **Burn-rate alerts:** page when the budget burns fast (e.g. 14× over 1 h), ticket when it burns slowly; avoids paging on noise.
- **Symptom vs cause alerts:** page on user-facing symptoms (SLO burn); use cause signals (429s, cache hit rate, tool latency) for dashboards and diagnosis.
- **Cost guardrail alerts:** cost per successful task and daily spend vs forecast; Managed Agents budgets show spend against a session budget. [OFFICIAL ANTHROPIC DOCS for session budgets]
- **Rate-limit headroom:** `anthropic-ratelimit-*-remaining` headers trend toward zero before 429s appear. [OFFICIAL ANTHROPIC DOCS]

All bullets except the bracketed doc references are [EDUCATIONAL INFERENCE] (standard SRE practice).

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-managed-agents-observability (OFFICIAL ANTHROPIC DOCS)*

### How it works

**Dashboard layout (top to bottom):**
1. SLO status and error-budget burn per user-facing feature.
2. Golden signals: request rate, usable-answer rate, TTFT/total latency, 429/529 rates.
3. Quality: grader score, refusal rate by category, truncation rate, citation coverage.
4. Cost: cost per successful task, tokens per task, cache hit rate, spend by model/tenant.
5. Breakdowns by model, prompt version, effort, tenant: so a canary or a model change is visible as its own line.

**Alert routing:** page for SLO burn; ticket for cost-per-task drift and cache-hit drops; log-only for single-metric blips (see control bands in D3-C05). [LEARNING MODULE for tiered responses] [EDUCATIONAL INFERENCE]

*Sources: SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)*

### Practical example

Classify each request into SLI outcomes, then compute a burn rate. Python.

```python
USABLE = {"end_turn", "stop_sequence"}          # tool_use / pause_turn are intermediate steps

def outcome(http_ok: bool, stop_reason: str | None, latency_s: float, slo_s: float = 8.0) -> str:
    if not http_ok:                      return "error"
    if stop_reason == "refusal":         return "refused"
    if stop_reason in ("max_tokens", "model_context_window_exceeded"): return "truncated"
    if stop_reason not in USABLE:        return "other"
    return "good" if latency_s <= slo_s else "slow"

def burn_rate(outcomes: list[str], slo_target: float = 0.995) -> float:
    bad = sum(o != "good" for o in outcomes) / max(len(outcomes), 1)
    return bad / (1 - slo_target)       # 1.0 = burning exactly the budget; 14 over 1h = page

# window = outcomes from the last hour for feature="claims_summary", model="claude-sonnet-5-5"
if burn_rate(window) > 14: page("claims_summary SLO burn")
```

[OFFICIAL ANTHROPIC DOCS] for the stop-reason values; the SLO logic is [EDUCATIONAL INFERENCE].

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

1. List user journeys; pick 1-3 SLIs each that users would notice.
2. Define "good" to include stop reason and quality, not just HTTP status.
3. Set SLOs from a baseline period, not guesses.
4. Page only on SLO burn; ticket on cost and cache drift; log single blips.
5. Slice every panel by model and prompt version so changes are attributable.

[EDUCATIONAL INFERENCE] applied to the monitoring scope in [EXAM GUIDE] and the control-band tiers in [LEARNING MODULE].

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)*

### Alternatives and trade-offs

- **Tight SLOs** catch issues early but page often; **loose** ones are quiet but slow.
- **Quality SLIs from graders** are richer but cost money and need calibration (D5); **user-feedback SLIs** are cheap but sparse and biased.
- **Per-tenant SLOs** protect big customers but multiply alerts.

[EDUCATIONAL INFERENCE]

*Sources: SRC-EG-p06 (EXAM GUIDE)*

### Exam decision signals

- "Dashboards green, users complain answers are cut off" → SLI ignores `stop_reason`.
- "Paged at 3 a.m. for one slow request" → page on burn rate, not single events.
- "Spend doubled before anyone noticed" → cost-per-task alert.
- "Can't see whether the new model caused the regression" → slice by model / prompt version.

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Counting HTTP 200 as success. [OFFICIAL ANTHROPIC DOCS]
- Alerting on raw spend without normalising by traffic. [EDUCATIONAL INFERENCE]
- Treating `tool_use` stop reasons as final outcomes; they are steps in a loop. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- LLM SLIs: usable-answer rate (stop_reason aware), latency (TTFT and total), quality, refusal rate, cost per successful task, cache hit rate, 429 rate.
- Page on SLO burn; ticket on drift; log blips.
- Slice by model, prompt version, effort, tenant.

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. Why isn't HTTP 200 enough for availability? *Refusals and truncations are 200s.*
2. What's a burn-rate alert? *Alert on how fast the error budget is consumed.*

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** Write an availability SLI for a summarization API.
*Answer:* Share of requests with HTTP success and `stop_reason` = `end_turn` (no refusal or truncation), within the latency target.

**Check 2.** Which signal should page on-call: cache hit rate down 20%, or error budget burning 15× over the last hour?
*Answer:* The burn rate; cache hit rate is a cost/cause signal for a ticket.

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS)*

## D3-C05 · Detecting drift, regressions and anomalous usage

### What you need to know

The Monitoring skill area ends with **detecting quality drift, behavioural regressions, and anomalous usage, including drift after model updates**. [EXAM GUIDE]

The tutorials teach **control bands** for this [LEARNING MODULE]:
- Baseline = mean of the last 30 days of hourly readings; σ = standard deviation.
- For a steady, bell-shaped metric about 1 in 6 readings land above 1σ, 1 in 44 above 2σ, 1 in 740 above 3σ; at ~720 readings a month that is ~4 a day above 1σ, ~16 a month above 2σ and ~1 a month above 3σ by chance alone.
- **Western Electric rules** catch slow drift that never crosses 3σ: 4 of the last 5 readings above 1σ, or 8 in a row above the mean.
- Tiered response: **1σ → log**, **2σ (or a drift rule) → Claude diagnoses read-only**, **3σ → Claude may act only via a PR or a pre-approved runbook** (e.g. rollback).
- Detection is **deterministic** (no model involved); the script and the band config are version controlled and unit tested.

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)*

### Why it matters

LLM quality rarely fails like a server: it drifts. A model update, a prompt edit, a retrieval index change or a shift in user traffic can slowly lower quality or raise cost while every individual reading looks normal. Model updates also change cost and latency profiles (effort defaults, tokenization, thinking always on in newer models), so drift after upgrades is expected and must be measured. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE), SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Quality drift signals:** online grader scores, user feedback, refusal and truncation rates, citation coverage, answer length, tool-error rate. [EDUCATIONAL INFERENCE]
- **Behavioural regression:** a change in what the system does (e.g. stops using a tool, starts asking clarifying questions) found by comparing distributions before and after a change. [EDUCATIONAL INFERENCE]
- **Change annotations:** mark model, prompt, index and config deploys on every chart so drift can be tied to a change; slice by model and prompt version. [EDUCATIONAL INFERENCE]
- **Anomalous usage:** sudden token or request spikes per key/tenant, unusual tool mixes, off-hours activity; per-user audit events (D3-C03) support security review. [OFFICIAL ANTHROPIC DOCS for audit events] [EDUCATIONAL INFERENCE]
- **Closing the loop:** a breach writes an `intent.md` diagnosis into the triage queue; fixes add an eval for the incident so the regression is caught next time. [LEARNING MODULE]

*Sources: SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS), SRC-DOC-opus-5-5-migration (OFFICIAL ANTHROPIC DOCS)*

### How it works

**The tutorial's loop** [LEARNING MODULE]:
1. Pick a metric with a stable baseline (CI failure rate, post-deploy 5xx rate, PR cycle time; for LLM apps, grader score or cost per task works the same way).
2. A scheduled job runs the detection script hourly and prints the worst tier.
3. `bands.yaml` maps tier → action and tool allowlist.
4. Claude runs non-interactively (CI step or Agent SDK service) with that tier's permissions.
5. Diagnosis lands as `intent.md`; a human triages: fix, schedule or dismiss (dismissals tune the bands).
6. Shipped fixes add an eval.

**After a model update:** freeze a pre-upgrade baseline window, run the eval suite on both models, canary, and watch the drift rules on quality and cost per task during ramp-up (D2-C06). [EDUCATIONAL INFERENCE]

*Sources: SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)*

### Practical example

The tutorial's band config, applied to an LLM quality metric. YAML.

```yaml
metric: claims_summary_grader_score_low_rate   # share of answers scored below 3/5 each hour
baseline: rolling_30d
rules: western_electric
tiers:
  1sigma: { action: log }
  2sigma: { action: diagnose,
            tools: "Read,Grep,Bash(gh run view *)" }
  3sigma: { action: propose,
            routes: [pull_request, runbook:rollback-prompt-version] }
```

Only the metric name and the rollback runbook differ from the tutorial's `ci_test_failure_rate` example; the detection logic stays deterministic, and Claude's permissions are set by tier. [LEARNING MODULE] [EDUCATIONAL INFERENCE for the LLM-metric adaptation]

*Sources: SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)*

### Decision framework

- Spike in one reading → 1σ log; don't page.
- Sustained small shift → drift rules (2σ tier) → diagnose.
- Large breach with a recent deploy in the window → 3σ → pre-approved rollback runbook.
- New model or prompt → compare against a frozen baseline, not the rolling one (the rolling mean will absorb the change).
- Spend spike per tenant/key → anomaly review; check for abuse or runaway agents.

[LEARNING MODULE] [EDUCATIONAL INFERENCE for the frozen-baseline point]

*Sources: SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)*

### Alternatives and trade-offs

- **Rolling baselines** adapt to seasonality but slowly absorb real regressions; **frozen baselines** catch them but need manual refresh.
- **Tight bands** catch more but are noisy (3σ still trips about once a month by chance). [LEARNING MODULE]
- **Letting Claude act** shortens response time but must be limited to PRs and pre-approved runbooks. [LEARNING MODULE]

*Sources: SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)*

### Exam decision signals

- "Quality fell slowly over three weeks; no alert fired" → drift rules (Western Electric), not just thresholds.
- "Alert fires daily for noise" → 1σ should only log.
- "Agent auto-remediates production directly" → restrict to PR or pre-approved runbook.
- "Regression after model upgrade hidden by rolling average" → frozen pre-upgrade baseline.

*Sources: SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)*

### Common traps

- Using a model to decide whether a breach happened; detection should be deterministic. [LEARNING MODULE]
- No eval added after the incident, so the same regression returns. [LEARNING MODULE]
- Ignoring cost drift because quality is stable. [EDUCATIONAL INFERENCE]

*Sources: SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)*

### Must-remember facts

- Bands from 30-day hourly mean and σ.
- Chance exceedances: 1σ ~1 in 6; 2σ ~1 in 44; 3σ ~1 in 740.
- Western Electric: 4 of 5 > 1σ; 8 in a row > mean.
- Tiers: log / diagnose read-only / propose via PR or runbook.
- Every fix adds an eval.

*Sources: SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)*

### Quick recall

1. Which tier lets Claude act, and how? *3σ; only via PR or pre-approved runbook.*
2. What catches slow drift under 3σ? *Western Electric rules.*

*Sources: SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)*

### Knowledge checks

**Check 1.** After a prompt change, the "low grader score" rate reads 1.2σ, 1.4σ, 0.9σ, 1.3σ, 1.1σ over five hours. Does anything fire, and what happens?
*Answer:* Yes: 4 of the last 5 above 1σ is a drift rule, treated as 2σ → Claude diagnoses read-only and writes an intent.md for triage.

**Check 2.** Why compare a model upgrade against a frozen baseline?
*Answer:* A rolling 30-day mean gradually absorbs the new behaviour, hiding the regression.

*Sources: SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)*

