# CCDV-P Phase 3 review copy: D6 Cost and Latency Optimization at Scale (8%)

Generated from `data/lessons/D6.json` on 2026-12-08. The JSON is the source of truth; this file is for reading and review. All chapters have status **draft** until approved.

## D6-C01 · Cost modeling and forecasting from usage data

### What you need to know

Exam Guide skill area **Cost Architecture at Scale**: evaluating fleet-level optimization strategies using usage and cost data, including **cost modeling and forecasting, model routing and cascades across the Claude model family, caching strategy and cache diagnostics, batch-versus-realtime economics, and per-tenant budget enforcement**. [EXAM GUIDE]

Current list prices per million tokens (input / output) [OFFICIAL ANTHROPIC DOCS]:
| Model | Input | Output | Cache hit |
| --- | --- | --- | --- |
| Claude Fable 5.2 | $8 | $40 | $0.20 (0.025×) |
| Claude Opus 5.5 | $4 | $20 | $0.20 (0.05×) |
| Claude Sonnet 5.5 | $2 | $10 | $0.10 (0.05×) |
| Claude Haiku 5.5 (prompt ≤100k tokens) | $0.10 | $0.50 | $0.01 (0.1×) |
| Claude Haiku 5.5 (prompt >100k tokens) | $0.50 | $2.50 | $0.05 |

Cache writes cost 1.25× input (5-minute) or 2× (1-hour). Batch is 50% off input and output. US-only inference (`inference_geo: "us"`) adds 1.1×. Multipliers stack. Prices change; always check the pricing page. [OFFICIAL ANTHROPIC DOCS]

Note: the tutorial lessons were recorded with earlier model IDs (e.g. `claude-haiku-4-5`, `claude-sonnet-5`, `claude-fable-5-1`); the principles hold, but use current IDs and prices. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p07 (EXAM GUIDE), SRC-DOC-pricing (OFFICIAL ANTHROPIC DOCS), SRC-T78-choosing-the-right-model (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### Why it matters

An agent resends everything on every request: tool definitions, system prompt, question and every prior tool result. The tutorial's Meridian agent needed 42 requests and 1,124,799 input tokens ($2.29) to answer one question; request 1 carried 606 input tokens and request 37 carried 47,905. [LEARNING MODULE] The docs put it as: a 40-turn task sends its first turn 40 times, so task cost grows roughly with the **square of turn count**. [OFFICIAL ANTHROPIC DOCS] Forecasts built on "tokens per request" miss this.

*Sources: SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Bill anatomy:** uncached input + cache writes + cache reads + output (+ server-tool fees such as web search, + code execution time). Tool use adds a hidden tool-use system prompt (e.g. 286 tokens on Opus 5.5 and Sonnet 5.5 with `tool_choice` auto). [OFFICIAL ANTHROPIC DOCS]
- **Reading usage:** with caching on, `input_tokens` excludes cached prefix; true input = `input_tokens` + `cache_read_input_tokens` + `cache_creation_input_tokens`. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]
- **Cost per completed task**, not per token: a stronger model can finish with less work, and failed tasks still bill their tokens, then the retry. Price the **tail** (hardest tenth of tasks), not the median. [OFFICIAL ANTHROPIC DOCS]
- **Output is 5× input** on current Haiku, Sonnet, Opus and Fable models, and in an agent loop each output token returns as input on every later turn; ask for the answer you'll read. [OFFICIAL ANTHROPIC DOCS]
- **Tokenizer change:** Claude 4.7 and later models produce about 30% more tokens for the same text; re-baseline forecasts on migration. [OFFICIAL ANTHROPIC DOCS]
- **Usage data:** the Admin API usage report groups tokens by API key, workspace, model, service tier and more, in `1m`/`1h`/`1d` buckets; the cost report gives USD by workspace or description. The newer Usage and Cost Analytics API is recommended for new integrations. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-pricing (OFFICIAL ANTHROPIC DOCS), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS), SRC-DOC-usage-cost-api (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

A simple forecast model [EDUCATIONAL INFERENCE] built on [OFFICIAL ANTHROPIC DOCS] prices:

`monthly_cost = Σ_workloads volume × cost_per_task`

`cost_per_task = Σ_turns (uncached_in × p_in + cache_write × p_write + cache_read × p_read + out × p_out) × (1 + retry_rate)` × modifiers (batch 0.5, residency 1.1)

Calibrate each term from production usage (per workload, model, prompt version): median and p90 turns, cache-read share, output tokens per turn, retry/failure rate. Forecast with volume growth and re-run when the model, prompt or tool set changes.

*Sources: SRC-DOC-pricing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-usage-cost-api (OFFICIAL ANTHROPIC DOCS)*

### Practical example

```python
# USD per million tokens; verify against the pricing page before use.
PRICES = {
    "claude-opus-5-5":   {"in": 4.00, "w5m": 5.00, "read": 0.20, "out": 20.0},
    "claude-sonnet-5-5": {"in": 2.00, "w5m": 2.50, "read": 0.10, "out": 10.0},
    "claude-haiku-5-5":  {"in": 0.10, "w5m": 0.125, "read": 0.01, "out": 0.50},  # prompts <= 100k tokens
}

def request_cost(model: str, usage) -> float:
    p = PRICES[model]
    return (usage.input_tokens * p["in"]
            + (usage.cache_creation_input_tokens or 0) * p["w5m"]
            + (usage.cache_read_input_tokens or 0) * p["read"]
            + usage.output_tokens * p["out"]) / 1_000_000

def task_cost(model, usages, batch=False, us_only=False) -> float:
    c = sum(request_cost(model, u) for u in usages)
    return c * (0.5 if batch else 1) * (1.1 if us_only else 1)
```

[OFFICIAL ANTHROPIC DOCS] for prices and multipliers; the code is [EDUCATIONAL INFERENCE]. It assumes 5-minute cache writes and ignores server-tool fees.

*Sources: SRC-DOC-pricing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Decision framework

- Forecasting a new feature → prototype, record usage per task on 20–50 real tasks, multiply by volume, add retry and growth.
- Comparing models → cost per *completed* task on your traffic, including the tail.
- Cost rising with no volume change → check turns per task, cache-read share, output length, tokenizer/model change.

[OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS), SRC-T78-choosing-the-right-model (LEARNING MODULE)*

### Alternatives and trade-offs

- **Per-token comparisons** are easy but mislead; **per-task** needs evals and outcome tracking. [OFFICIAL ANTHROPIC DOCS]
- **Shorter outputs** save money twice in agent loops but can drop information the next step needs; test quality. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Cheaper model costs more in practice" → failures, retries and more turns; compare cost per completed task. [OFFICIAL ANTHROPIC DOCS]
- "Agent cost grows faster than turns" → resending history; caching / programmatic tool calling. [LEARNING MODULE]
- "Input token count dropped after enabling caching" → `input_tokens` now excludes cached tokens. [LEARNING MODULE]

*Sources: SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE)*

### Common traps

- Forgetting the 1.1× residency multiplier or Haiku 5.5's long-prompt price step above 100k tokens. [OFFICIAL ANTHROPIC DOCS]
- Carrying forecasts across a tokenizer change. [OFFICIAL ANTHROPIC DOCS]
- Using tutorial model IDs that have been superseded. [LEARNING MODULE]

*Sources: SRC-DOC-pricing (OFFICIAL ANTHROPIC DOCS), SRC-T78-choosing-the-right-model (LEARNING MODULE)*

### Must-remember facts

- Writes 1.25× (5m) / 2× (1h); reads 0.1× most models, 0.05× Opus/Sonnet 5.5, 0.025× Fable 5.2; batch 0.5×; US-only 1.1×.
- Agent cost ≈ quadratic in turns.
- Compare on cost per completed task; price the tail.

*Sources: SRC-DOC-pricing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. True input with caching? *input_tokens + cache_read + cache_creation.*
2. Output vs input price ratio on current models? *5×.*

*Sources: SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** Finance asks why a Haiku-based agent costs more per resolved ticket than the Opus-based pilot. What do you measure?
*Answer:* Cost per resolved ticket including failed attempts, retries and escalations, plus turns per task; a cheaper model that fails more on hard tickets can cost more per completed task.

**Check 2.** A Haiku 5.5 chat feature's cost jumped 5× for some users. What price rule is likely?
*Answer:* Prompts over 100,000 tokens (including cache reads and writes) are billed at the higher Haiku 5.5 rate; compact before crossing it.

*Sources: SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS), SRC-DOC-pricing (OFFICIAL ANTHROPIC DOCS)*

## D6-C02 · Model routing, cascades and effort across the Claude family

### What you need to know

The Exam Guide asks about **model routing and cascades across the Claude model family**. [EXAM GUIDE]

The tutorial's rules: run a simple eval of 20–30 representative examples, **work up the tiers** from Haiku and stop at the cheapest model whose output you'd ship, and **route different tasks to different models** inside the same endpoint (classify with Haiku, draft with Sonnet, reserve Opus for RFP responses). [LEARNING MODULE]

The current docs add, for **agent workloads**: start with Claude Opus 5.5 at its default effort (`medium`), try Haiku 5.5 first for high-volume work with checkable outputs, and compare on cost per completed task. [OFFICIAL ANTHROPIC DOCS] These don't conflict: the tutorial's "start at Haiku" is about simple single-call tasks; the docs' "start at Opus 5.5" is about multi-turn agents where a capable model finishes with less work. [EDUCATIONAL INFERENCE]

*Sources: SRC-EG-p07 (EXAM GUIDE), SRC-T78-choosing-the-right-model (LEARNING MODULE), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

On Anthropic's SWE-bench Pro subset, Sonnet 5.5 at `high` solved 87.6% at $0.11 per solved task, Opus 5.5 at `low` 87.4% at $0.12, and Opus 5.5 at `medium` 92.8% at $0.22, while Fable 5.1 at default solved 92.3% at $1.19. Routing and effort choices move cost by 10× for similar quality. [OFFICIAL ANTHROPIC DOCS] These are Anthropic-internal, directional results; measure on your own workload.

*Sources: SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Developer concepts

- **Effort** controls how much work the model does (tokens, tool calls, thinking), not what it knows. Defaults: `medium` on Opus 5.5 and Haiku 5.5, `high` on other models; levels `low`, `medium`, `high`, `xhigh`, `max` (availability varies by model). Set via `output_config.effort`. [OFFICIAL ANTHROPIC DOCS]
- **Effort or model?** If the model knew enough but didn't try hard enough (or tried too hard), change effort; change model only if effort didn't fix it. When you change models, **start again at the default effort**. [LEARNING MODULE]
- **Cascade (re-run failures):** where outputs can be checked (tests, a verifier), run at `low` and re-run failures at `high`: about 40% lower cost than everything at `high` at the same pass rate in Anthropic's tests. [OFFICIAL ANTHROPIC DOCS]
- **Advisor strategy:** a cheaper executor consults a stronger advisor (beta advisor tool) on hard decisions; it helps only if the executor actually consults, and the tool definition costs about 1,000 prompt tokens per request. [OFFICIAL ANTHROPIC DOCS]
- **Orchestrator strategy:** delegate bulk work to cheaper subagents; it came out ahead only for routine work with a long cost tail or work larger than one context window. [OFFICIAL ANTHROPIC DOCS]
- **Cache is per model:** switching models mid-conversation misses the cache. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-effort (OFFICIAL ANTHROPIC DOCS), SRC-T78-choosing-the-right-effort-level-in-claude-code (LEARNING MODULE), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cache-diagnostics (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

1. Build an eval from real traffic (D5).
2. Sweep effort on your current model first; most workloads end there. [OFFICIAL ANTHROPIC DOCS]
3. Price candidate models at default effort, plus the stronger model at low effort.
4. Route by task class (classification → Haiku; drafting → Sonnet; hard reasoning → Opus/Fable), or cascade by verifier result.
5. Keep the routing decision per conversation, not per turn, to protect the cache.
6. Re-check at every model release. [OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS), SRC-T78-choosing-the-right-model (LEARNING MODULE), SRC-T78-choosing-the-right-effort-level-in-claude-code (LEARNING MODULE)*

### Practical example

A verifier-driven cascade: cheap first, escalate only failures.

```typescript
import Anthropic from "@anthropic-ai/sdk";
const client = new Anthropic();

type Step = { model: string; effort: "low" | "medium" | "high" };
const LADDER: Step[] = [
  { model: "claude-haiku-5-5", effort: "medium" },
  { model: "claude-opus-5-5", effort: "low" },
  { model: "claude-opus-5-5", effort: "high" },
];

export async function solve(task: string, verify: (out: string) => boolean) {
  for (const step of LADDER) {
    const r = await client.messages.create({
      model: step.model, max_tokens: 16000,
      output_config: { effort: step.effort },
      messages: [{ role: "user", content: task }],
    } as any);
    const text = r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    metrics.record({ ...step, stop: r.stop_reason, usage: r.usage });
    if (r.stop_reason === "end_turn" && verify(text)) return { text, step };
  }
  return { text: null, step: null }; // route to a person
}
```

[OFFICIAL ANTHROPIC DOCS] for effort and the re-run-failures pattern; the ladder is [EDUCATIONAL INFERENCE]. Each rung is a fresh request, so there's no cache sharing across models.

*Sources: SRC-DOC-effort (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

| Situation | Lever |
| --- | --- |
| Cost high, quality fine | Lower effort on the current model |
| Quality short, effort already lowered | Restore effort |
| Quality short at default effort | Next tier up, at its default effort |
| Outputs are checkable | Cascade: low effort first, re-run failures higher |
| Mixed task types in one endpoint | Route per task class |
| Not on the latest model | Upgrade, then re-sweep effort |

[OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS), SRC-T78-choosing-the-right-effort-level-in-claude-code (LEARNING MODULE), SRC-T78-choosing-the-right-model (LEARNING MODULE)*

### Alternatives and trade-offs

- **Cascades** save on easy cases but add latency on hard ones (two or three attempts). [EDUCATIONAL INFERENCE]
- **Routers** add a classification call and can misroute; measure end-to-end cost per completed task. [EDUCATIONAL INFERENCE]
- **Effort too low** stops early and can cost more after re-prompting; too high overthinks. [LEARNING MODULE]

*Sources: SRC-T78-choosing-the-right-effort-level-in-claude-code (LEARNING MODULE)*

### Exam decision signals

- "Model knew the answer but stopped early" → raise effort, not model. [LEARNING MODULE]
- "Moved to a bigger model and left effort at max" → reset to default. [LEARNING MODULE]
- "Omitting effort on Opus 5.5 runs lower than on Opus 5" → default is `medium` on Opus 5.5. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T78-choosing-the-right-effort-level-in-claude-code (LEARNING MODULE), SRC-DOC-effort (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Common traps

- Picking the smartest model for everything. [LEARNING MODULE]
- Switching models per turn in a cached conversation. [OFFICIAL ANTHROPIC DOCS]
- Assuming effort is a strict token budget; it's a behavioral signal. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T78-choosing-the-right-model (LEARNING MODULE), SRC-DOC-effort (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cache-diagnostics (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Effort = how hard; model = how capable.
- Defaults: `medium` (Opus 5.5, Haiku 5.5), `high` (others).
- Cascade low → high on verified failures (~40% cheaper in Anthropic's tests).
- Route per task class; keep model stable within a conversation.

*Sources: SRC-DOC-effort (OFFICIAL ANTHROPIC DOCS), SRC-T78-choosing-the-right-effort-level-in-claude-code (LEARNING MODULE), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. When should you change the model instead of effort? *When more effort didn't fix it: the model lacks the knowledge or capability.*
2. Where does effort go in the request? *`output_config.effort`.*

*Sources: SRC-T78-choosing-the-right-effort-level-in-claude-code (LEARNING MODULE), SRC-T78-what-is-thinking (LEARNING MODULE)*

### Knowledge checks

**Check 1.** A document-processing endpoint classifies 50k files/day, drafts 2k client updates and writes 20 RFP responses. One model?
*Answer:* No: route per task: classification on Haiku, drafts on Sonnet, RFPs on Opus (validated by evals).

**Check 2.** A coding agent has unit tests as a verifier and runs everything at `high`. Cheaper with same pass rate?
*Answer:* Run at `low` and re-run only failures at `high`.

*Sources: SRC-T78-choosing-the-right-model (LEARNING MODULE), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS)*

## D6-C03 · Caching strategy and cache diagnostics

### What you need to know

The Exam Guide names **caching strategy and cache diagnostics**. [EXAM GUIDE] In Anthropic's measurements prompt caching was usually the **largest** cost lever: turn it on before any other. [OFFICIAL ANTHROPIC DOCS]

Mechanics [OFFICIAL ANTHROPIC DOCS]:
- The cache covers the prefix `tools` → `system` → `messages`, up to the block marked `cache_control`; **automatic caching** places breakpoints for you with one top-level `cache_control`.
- Up to 4 explicit breakpoints; a **20-block lookback** per breakpoint.
- Minimum cacheable length: 512 tokens on current models (Fable 5.2, Opus 5.5, Sonnet 5.5 and others), 1,024 on Sonnet 5, 4,096 on Haiku 4.5. Below it nothing is cached and no error says so.
- Lifetimes: 5 minutes (default, refreshed on use) or 1 hour (`"ttl": "1h"`). Caches are per organization, per workspace (on the Claude API) and per model.

*Sources: SRC-EG-p07 (EXAM GUIDE), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

Without caching, SWE-bench Pro runs cost 3.3× (Opus 5.5) and 3.1× (Sonnet 5.5) as much. Over a day of real traffic, agent loops read a median 84% of input from cache; below about 80%, look for something breaking it. [OFFICIAL ANTHROPIC DOCS] The tutorial's 14-tool agent cut input cost from $0.0554 to $0.0154 across eight questions by caching tool definitions with one line. [LEARNING MODULE]

*Sources: SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### Developer concepts

- **What invalidates:** tool definition changes invalidate everything; system changes invalidate system and messages; `tool_choice`, images, thinking configuration, `output_config.effort` and speed changes can invalidate; non-deterministic JSON key order breaks caches. [OFFICIAL ANTHROPIC DOCS]
- **Break-even:** 5-minute writes pay back after one read; 1-hour writes after two. [OFFICIAL ANTHROPIC DOCS]
- **Choosing TTL:** use 1-hour when about 1 turn in 20 follows a 5–60 minute pause (a person between turns) and few gaps exceed an hour; choose at conversation start. [OFFICIAL ANTHROPIC DOCS]
- **Cache diagnostics (beta):** send `diagnostics.previous_message_id` and the API reports the earliest divergence: `model_changed`, `system_changed`, `tools_changed`, `messages_changed`, plus `previous_message_not_found` or `unavailable`, with an estimate of `cache_missed_input_tokens`. Fingerprints are hashes only. [OFFICIAL ANTHROPIC DOCS]
- **Pre-warming:** a `max_tokens: 0` request writes the cache without generating output, lowering first-turn TTFT. [OFFICIAL ANTHROPIC DOCS]
- **Adding tools mid-conversation** breaks the cache; declare with `defer_loading: true` from the start and let tool search load them. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cache-diagnostics (OFFICIAL ANTHROPIC DOCS), SRC-DOC-troubleshooting-tool-use (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

Cache diagnosis [OFFICIAL ANTHROPIC DOCS]:
| Diagnostics | Cache reads | Meaning |
| --- | --- | --- |
| `null` | high | Hit |
| `null` | low/zero | Requests match but no entry: expired, or prefix below minimum |
| `*_changed` | low/zero | Request changed; fix that type first |
| `*_changed` | high | Late change; an earlier breakpoint still hit |

Common fixes: move timestamps and per-request IDs out of the system prompt into the user message; send tools in a fixed order with sorted-key schemas; keep model, thinking and effort constant within a conversation; append to history, never rewrite it.

*Sources: SRC-DOC-cache-diagnostics (OFFICIAL ANTHROPIC DOCS), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)*

### Practical example

```python
import anthropic, datetime
client = anthropic.Anthropic()
SYSTEM = [{"type": "text", "text": LONG_POLICY_TEXT}]   # byte-stable: no timestamps here
TOOLS = sorted(TOOL_DEFS, key=lambda t: t["name"])      # fixed order
TOOLS[-1] = {**TOOLS[-1], "cache_control": {"type": "ephemeral"}}

prev_id = None
def turn(messages):
    global prev_id
    stamp = datetime.datetime.utcnow().isoformat()
    messages[-1]["content"] = f"[now: {stamp}]\n" + messages[-1]["content"]  # variable data goes last
    r = client.beta.messages.create(
        model="claude-sonnet-5-5", max_tokens=4096, system=SYSTEM, tools=TOOLS,
        messages=messages, diagnostics={"previous_message_id": prev_id},
        betas=[CACHE_DIAGNOSTICS_BETA])   # take the exact beta header from the docs
    u = r.usage
    total_in = u.input_tokens + (u.cache_read_input_tokens or 0) + (u.cache_creation_input_tokens or 0)
    metrics.gauge("cache.read_share", (u.cache_read_input_tokens or 0) / max(1, total_in))
    if r.diagnostics and r.diagnostics.cache_miss_reason:
        log.warning("cache miss: %s", r.diagnostics.cache_miss_reason.type)
    prev_id = r.id
    return r
```

[OFFICIAL ANTHROPIC DOCS] for breakpoint placement, usage fields and diagnostics; check the cache-diagnostics page for the current beta header and SDK shape before use.

*Sources: SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cache-diagnostics (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Decision framework

- Read share < ~80% in an agent loop → run diagnostics; fix the earliest divergence.
- Read share 0 with matching requests → prefix below minimum or TTL expired.
- Users pause minutes between turns → 1-hour TTL.
- First request slow (TTFT) → pre-warm.

[OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cache-diagnostics (OFFICIAL ANTHROPIC DOCS), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **1-hour TTL** costs 2× to write; a miss bills the whole prefix at the write price. [OFFICIAL ANTHROPIC DOCS]
- **Per-customer workspaces** isolate caches (no cross-tenant sharing), which may lower hit rates. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Every request is a cache miss; system prompt has a timestamp" → `system_changed`; move it. [OFFICIAL ANTHROPIC DOCS]
- "Router sends some turns to another model" → `model_changed`; caches are per model. [OFFICIAL ANTHROPIC DOCS]
- "Short prompt, no cache hits, no errors" → below minimum cacheable length. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-cache-diagnostics (OFFICIAL ANTHROPIC DOCS), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Putting `cache_control` on the changing user message instead of the last stable block. [OFFICIAL ANTHROPIC DOCS]
- Changing effort or thinking mid-conversation. [OFFICIAL ANTHROPIC DOCS]
- Expecting caching to stop resending; it makes resends cheaper. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Cache first. Order: tools → system → messages.
- Min 512 tokens on current models; 5m default, 1h option.
- Diagnostics: `model_changed`, `system_changed`, `tools_changed`, `messages_changed`.
- Target ≥80% read share in agent loops.

*Sources: SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cache-diagnostics (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. Break-even reads for 1-hour cache? *Two.*
2. What does `max_tokens: 0` do? *Pre-warms the cache with no output.*

*Sources: SRC-DOC-pricing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A Go service sees random cache misses although tool definitions never change. Cause?
*Answer:* Non-deterministic JSON key ordering when serializing; serialize schemas deterministically (diagnostics would report `tools_changed`).

**Check 2.** An assistant's users often pause 10–20 minutes between messages; cache read share is 35%. Fix?
*Answer:* Use the 1-hour TTL from the start of the conversation.

*Sources: SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cache-diagnostics (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS)*

## D6-C04 · Batch vs real-time economics and per-tenant budget enforcement

### What you need to know

The Exam Guide lists **batch-versus-realtime economics** and **per-tenant budget enforcement**. [EXAM GUIDE]

Message Batches [OFFICIAL ANTHROPIC DOCS]: 50% off input and output; most batches finish in under an hour; results are available when all requests complete or after 24 hours; unfinished requests expire at 24 hours; up to 100,000 requests or 256 MB per batch; results retained 29 days. Batch discounts stack with caching; fast mode isn't available with batch.

Budget controls [OFFICIAL ANTHROPIC DOCS]:
- **Workspace spend and rate limits:** custom monthly spend and per-minute rate limits per workspace; reaching a spend limit returns HTTP 400 `invalid_request_error` ("You have reached your specified workspace API usage limits").
- **Managed Agents session budgets:** a dollar cap per session; at the cap the session pauses with `stop_reason: budget_reached`.
- **Agent SDK:** `max_budget_usd` / `maxBudgetUsd` ends the loop with `error_max_budget_usd`; subagent spend counts toward it.

*Sources: SRC-EG-p07 (EXAM GUIDE), SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-pricing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-loop (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

Half-price is the largest discount available for work that can wait, and per-tenant limits stop one customer's runaway agent from exhausting the organization's budget or rate limits for everyone else. [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Batch fit:** evaluations, backfills, nightly classification, bulk summarization, anything with no user waiting. Not for interactive work or tight SLAs. [OFFICIAL ANTHROPIC DOCS]
- **Refusals in batches** come back as succeeded results with `stop_reason: "refusal"`; check per row. [OFFICIAL ANTHROPIC DOCS]
- **Per-tenant isolation options** [OFFICIAL ANTHROPIC DOCS + EDUCATIONAL INFERENCE]:
  - A workspace per customer (docs note IAM policies can limit each principal to one customer's workspace); spend and rate limits per workspace; usage and cost reports group by workspace.
  - Or app-level metering: attribute every request's usage to a tenant ID and enforce budgets in your gateway before calling the API.
- **Claude Code workspace** is rate-limited separately and is the only workspace with per-user monthly spend limits. [OFFICIAL ANTHROPIC DOCS]
- **Spend management for Claude Code / Enterprise** is covered in the T34 *Managing spend* lesson (D3). [LEARNING MODULE]

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-streaming-refusals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-workspaces (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-usage-cost-api (OFFICIAL ANTHROPIC DOCS), SRC-T34-managing-spend (LEARNING MODULE)*

### How it works

**Batch-vs-realtime decision** [EDUCATIONAL INFERENCE] using [OFFICIAL ANTHROPIC DOCS] terms: if results can wait hours, and volume is high, batch at 50%; keep a real-time path for urgent items. Compute savings = 0.5 × real-time cost minus any operational cost of handling delay and expiry.

**Per-tenant budget enforcement**, layered:
1. **Gateway check (soft):** before each request, compare the tenant's month-to-date spend (from your own metering) with its plan; degrade (cheaper model, lower effort, queue to batch) at 80%, block at 100%.
2. **Workspace limit (hard):** the API enforces the cap even if your gateway has a bug.
3. **Per-run caps:** `max_budget_usd` for Agent SDK runs; session budgets for Managed Agents.
4. **Reconcile** gateway metering with the cost report daily.

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-loop (OFFICIAL ANTHROPIC DOCS), SRC-DOC-usage-cost-api (OFFICIAL ANTHROPIC DOCS)*

### Practical example

```python
class TenantBudget:
    def __init__(self, store, plans):
        self.store, self.plans = store, plans    # store: month-to-date spend per tenant

    def preflight(self, tenant: str, est_cost: float) -> str:
        spent, cap = self.store.mtd(tenant), self.plans[tenant].monthly_usd
        if spent + est_cost > cap:
            return "block"                        # tell the user; offer upgrade
        if spent > 0.8 * cap:
            return "degrade"                      # e.g. smaller model or lower effort, or defer to batch
        return "allow"

    def record(self, tenant: str, model: str, usage) -> None:
        self.store.add(tenant, request_cost(model, usage))   # from C01

# Hard backstop: each tenant's traffic uses an API key in that tenant's workspace,
# and the workspace has its own spend limit configured in the Console.
```

[EDUCATIONAL INFERENCE]; workspace spend limits as a backstop are [OFFICIAL ANTHROPIC DOCS].

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-workspaces (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

| Workload | Choice |
| --- | --- |
| User waiting | Real-time (stream) |
| Nightly / bulk / evals | Batch (50%) + caching |
| Mixed urgency | Real-time for urgent, batch for the rest |
| Many customers, contractual budgets | Workspace per tenant or gateway metering + workspace cap |
| Runaway agent risk | `max_budget_usd` or session budget + workspace spend limit |

[OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Batch** halves price but gives up latency guarantees (up to 24 h). [OFFICIAL ANTHROPIC DOCS]
- **Workspace per tenant** gives hard isolation and reports, but separates caches and adds key management; **gateway metering** is flexible but only as reliable as your code. [EDUCATIONAL INFERENCE] built on [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Nightly job, cost matters, latency doesn't" → Batch API. [OFFICIAL ANTHROPIC DOCS]
- "One tenant's agent loop exhausted org rate limits" → per-workspace rate/spend limits. [OFFICIAL ANTHROPIC DOCS]
- "Requests failing with 400 'workspace API usage limits'" → spend limit reached, not a bug. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Treating a spend-limit 400 as retryable. [OFFICIAL ANTHROPIC DOCS]
- Assuming batch results arrive in order or within minutes. [OFFICIAL ANTHROPIC DOCS]
- Relying only on app-level metering with no API-side cap. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Batch: 50% off; most < 1 h; expires 24 h; 100k requests / 256 MB; results 29 days.
- Workspace spend + rate limits per tenant; 400 at spend limit.
- `max_budget_usd` (Agent SDK), session budgets (Managed Agents).

*Sources: SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-loop (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. Does batch stack with caching? *Yes.*
2. Which workspace supports per-user monthly spend limits? *The Claude Code workspace.*

*Sources: SRC-DOC-pricing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-workspaces (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A SaaS offers "AI summaries" with a monthly quota per customer. One customer's integration loops and burns $4,000 in a night. Design the controls.
*Answer:* Gateway metering per tenant with degrade/block thresholds, plus a workspace (or key) per tenant with a hard spend and rate limit as backstop; alert on anomalous per-tenant spend (D3).

**Check 2.** 300k support tickets need re-tagging this week. Approach?
*Answer:* Message Batches (three batches of ≤100k), with a cached shared system prompt; check each result's `stop_reason`.

*Sources: SRC-DOC-rate-limits (OFFICIAL ANTHROPIC DOCS), SRC-DOC-batch-processing (OFFICIAL ANTHROPIC DOCS)*

## D6-C05 · Latency engineering: TTFT vs total latency, streaming and output length

### What you need to know

Exam Guide skill area **Latency Engineering**: analyzing the latency profile of a Claude application against a latency target, **distinguishing time-to-first-token from total latency**, and applying **streaming, parallel tool execution, cache checkpointing and effort-level tuning**. [EXAM GUIDE]

The docs define **baseline latency** (time to process the prompt and generate the response) and **time to first token (TTFT)** (time from sending to the first token, the metric that matters for responsiveness with streaming). Levers: choose the right model, optimize prompt and output length, and stream. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p07 (EXAM GUIDE), SRC-DOC-reduce-latency (OFFICIAL ANTHROPIC DOCS)*

### Why it matters

Users experience waiting, not tokens per second. A chat UI with an 8-second spinner feels broken even if total time is acceptable; the tutorial's Meridian app streams tool calls so the screen can say "Looking up project…" as soon as Claude picks a tool. [LEARNING MODULE] Optimize after quality: the docs advise engineering a prompt that works well first, then reducing latency. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T78-streaming-tool-calls-no-more-frozen-spinners (LEARNING MODULE), SRC-DOC-reduce-latency (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **TTFT drivers** [EDUCATIONAL INFERENCE + OFFICIAL ANTHROPIC DOCS]: input length (uncached prefix processing), model, queueing; caching and pre-warming lower TTFT for long prefixes. Server-side refusal fallback adds the declined attempt to TTFT.
- **Total latency drivers:** output tokens (including thinking), number of turns and tool calls, tool execution time.
- **Streaming:** `client.messages.stream(...)` returns server-sent events; a tool call arrives as `content_block_start` (with the tool name) then `input_json_delta` pieces then `content_block_stop`; `stream.get_final_message()` returns the finished message so the rest of the loop is unchanged. [LEARNING MODULE] Fine-grained tool streaming can be enabled per tool with `eager_input_streaming`. [OFFICIAL ANTHROPIC DOCS]
- **Output length:** ask for concise answers (sentence/paragraph limits work better than word counts); `max_tokens` is a blunt cut-off. [OFFICIAL ANTHROPIC DOCS]
- **Fast mode** (`speed: "fast"`): up to 2.5× output tokens per second on Fable 5.2 and Opus 5.5 at premium prices; switching speed mid-conversation misses the cache. [OFFICIAL ANTHROPIC DOCS]
- **Elapsed-time awareness:** telling an agent time matters and showing elapsed time cut a single Opus 5.5 agent's time by 47% on the median task in Anthropic's test. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-reduce-latency (OFFICIAL ANTHROPIC DOCS), SRC-T78-streaming-tool-calls-no-more-frozen-spinners (LEARNING MODULE), SRC-DOC-streaming (OFFICIAL ANTHROPIC DOCS), SRC-DOC-pricing (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

Latency profiling [EDUCATIONAL INFERENCE] using D3 traces:
1. Set the target in user terms (e.g. first visible feedback < 1 s, answer < 6 s p90).
2. Break each request into TTFT, generation time, tool time, and number of turns.
3. Map the gap to a lever:
   - TTFT too high → caching / pre-warm, shorter uncached prefix, smaller model, avoid fallback hops.
   - Generation too long → shorter output, lower effort, fast mode, smaller model.
   - Many sequential tool calls → parallel tools / programmatic tool calling (C06).
   - Perceived wait → stream text and tool status.

*Sources: SRC-DOC-reduce-latency (OFFICIAL ANTHROPIC DOCS), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)*

### Practical example

Streaming a tool-using turn with a status line (TypeScript):

```typescript
const STATUS: Record<string, string> = {
  lookup_project_status: "Looking up project…",
  get_permit_state: "Checking permit…",
};

const stream = client.messages.stream({
  model: "claude-sonnet-5-5", max_tokens: 4096, tools, messages,
});
stream.on("streamEvent", (ev) => {
  if (ev.type === "content_block_start" && ev.content_block.type === "tool_use") {
    onStatus(STATUS[ev.content_block.name] ?? "Working…");   // show intent at once
  }
  if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
    appendToAnswer(ev.delta.text);                              // render text as it arrives
  }
});
const final = await stream.finalMessage();  // same shape as messages.create() returns
```

[LEARNING MODULE] for the event sequence and status-line pattern (the lesson uses Python's `stream.get_final_message()`); event handler names follow the TypeScript SDK and are [EDUCATIONAL INFERENCE], so check the SDK reference.

*Sources: SRC-T78-streaming-tool-calls-no-more-frozen-spinners (LEARNING MODULE), SRC-DOC-streaming (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

- Users stare at a spinner → stream (text and tool status).
- Long shared prefix, slow first token → cache + pre-warm.
- Fast first token, slow completion → reduce output/effort, or fast mode if budget allows.
- Agent takes many turns → parallel tools, programmatic tool calling, elapsed-time prompt.

[OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]

*Sources: SRC-DOC-reduce-latency (OFFICIAL ANTHROPIC DOCS), SRC-T78-streaming-tool-calls-no-more-frozen-spinners (LEARNING MODULE), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Streaming** improves perceived latency, not total latency; it adds client complexity (partial JSON, mid-stream refusals). [OFFICIAL ANTHROPIC DOCS]
- **Fast mode** buys speed at about twice the token price. [OFFICIAL ANTHROPIC DOCS]
- **Smaller models** are faster but may need more turns or fail more. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-reduce-latency (OFFICIAL ANTHROPIC DOCS), SRC-DOC-cost-and-intelligence (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "p50 total latency fine, users complain it feels frozen" → TTFT/perceived latency; stream. [LEARNING MODULE]
- "First request of a session slow, later fast" → cold cache; pre-warm. [OFFICIAL ANTHROPIC DOCS]
- "Ask for 'under 50 words'" → prefer sentence/paragraph limits. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T78-streaming-tool-calls-no-more-frozen-spinners (LEARNING MODULE), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-latency (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Optimizing latency before quality is established. [OFFICIAL ANTHROPIC DOCS]
- Using `max_tokens` to shorten answers (it truncates mid-sentence). [OFFICIAL ANTHROPIC DOCS]
- Assuming streaming reduces cost or total time. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-reduce-latency (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- TTFT ≠ total latency.
- Levers: model, prompt/output length, streaming; caching and pre-warm for TTFT.
- Tool call stream: start (name) → input_json_delta → stop.
- Fast mode: up to 2.5× output speed, premium price.

*Sources: SRC-DOC-reduce-latency (OFFICIAL ANTHROPIC DOCS), SRC-T78-streaming-tool-calls-no-more-frozen-spinners (LEARNING MODULE), SRC-DOC-pricing (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Quick recall

1. Which event carries the tool name? *`content_block_start`.*
2. Which metric matters most for perceived responsiveness? *TTFT.*

*Sources: SRC-T78-streaming-tool-calls-no-more-frozen-spinners (LEARNING MODULE), SRC-DOC-reduce-latency (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A legal Q&A tool with a 60k-token cached policy prefix has 4 s TTFT on the first question of each session and 0.8 s after. Fix?
*Answer:* Pre-warm the cache at session start (`max_tokens: 0`), and consider the 1-hour TTL if sessions pause.

**Check 2.** An internal agent's answers take 25 s; traces show 8 sequential read-only lookups. Biggest lever?
*Answer:* Parallel tool execution (or programmatic tool calling); see C06.

*Sources: SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS)*

## D6-C06 · Parallel tools, programmatic tool calling, effort and thinking for latency and cost

### What you need to know

The Exam Guide's latency levers include **parallel tool execution, cache checkpointing and effort-level tuning**. [EXAM GUIDE]

- **Parallel tool use:** Claude can put several `tool_use` blocks in one response, by default. The tutorial's site check took 19.9 s one call at a time and 10.8 s with parallel calls. [LEARNING MODULE]
- **Programmatic tool calling (PTC):** Claude writes a script that calls your tools inside the code execution tool's container, and only what the script prints reaches Claude. Meridian's question went from 42 requests / 1,124,799 input tokens / $2.29 to 3 requests / 28,486 tokens / $0.0667. [LEARNING MODULE]
- **Thinking:** on current models thinking is adaptive; control depth with effort in `output_config`; use `display: "summarized"` to see a summary. Use it for multi-step logic and trade-offs; skip it for simple classification or extraction. [LEARNING MODULE]

*Sources: SRC-EG-p07 (EXAM GUIDE), SRC-T78-parallel-tool-calling-cut-the-latency (LEARNING MODULE), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-T78-what-is-thinking (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### Why it matters

Tool-heavy agents spend most of their time waiting on tools and most of their money re-reading tool results. Parallelism attacks wall-clock time; PTC attacks tokens; effort attacks both. [LEARNING MODULE]

*Sources: SRC-T78-parallel-tool-calling-cut-the-latency (LEARNING MODULE), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE)*

### Developer concepts

- **Handle every `tool_use` block** and return **all results in one user message**; one result per message teaches Claude to call tools one at a time, and missing results cause API errors. [LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]
- **Run independent, read-only calls concurrently**; run state-changing or ordered calls sequentially. Return failures as `tool_result` with `is_error: true` so one failure doesn't kill the loop. [LEARNING MODULE]
- `disable_parallel_tool_use` limits Claude to one call per response; set it on the request that returns `tool_use`. [OFFICIAL ANTHROPIC DOCS]
- **PTC setup:** add the code execution tool, mark callable tools with `allowed_callers` naming `code_execution_20260120` or later, send the `container` ID back each turn, and describe each tool's result shape. As of October 2026 PTC doesn't support `strict: true` tools or `disable_parallel_tool_use`. Best for independent lookups; little help when Claude must reason over each result before the next call. [LEARNING MODULE]
- **Cache checkpointing:** a breakpoint on the last stable block (often the last tool) keeps every turn's prefix cheap and fast; in long loops add a second breakpoint so the 20-block lookback still finds earlier writes. [OFFICIAL ANTHROPIC DOCS]
- **Effort for latency:** lower effort means fewer and terser tool calls and less thinking; on Sonnet 5.5 the docs suggest `medium` or `low` for chat and latency-sensitive work. Set `max_tokens` with room for thinking. [OFFICIAL ANTHROPIC DOCS]
- **Claude Code:** `/effort`, `--effort`, `effortLevel` setting, `CLAUDE_CODE_EFFORT_LEVEL`, and per-skill/subagent `effort` frontmatter; admins can cap maximum effort per model on Enterprise. [LEARNING MODULE]

*Sources: SRC-T78-parallel-tool-calling-cut-the-latency (LEARNING MODULE), SRC-DOC-parallel-tool-use (OFFICIAL ANTHROPIC DOCS), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-DOC-prompt-caching (OFFICIAL ANTHROPIC DOCS), SRC-DOC-effort (OFFICIAL ANTHROPIC DOCS), SRC-T78-choosing-the-right-effort-level-in-claude-code (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### How it works

Order of application [LEARNING MODULE] + [EDUCATIONAL INFERENCE]:
1. **Caching first** (one line on the last tool).
2. **Parallel tools** for independent lookups (fix the loop to return all results together).
3. **PTC** when many independent calls return bulky data the model doesn't need to read.
4. **Effort sweep** for the latency/quality point you need.
5. **Thinking** only where the task involves multi-step reasoning or trade-offs.

*Sources: SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-T78-parallel-tool-calling-cut-the-latency (LEARNING MODULE), SRC-DOC-effort (OFFICIAL ANTHROPIC DOCS), SRC-T78-what-is-thinking (LEARNING MODULE)*

### Practical example

The tutorial's parallel loop pattern (Python):

```python
from concurrent.futures import ThreadPoolExecutor

def run_tool(call):
    result = {"type": "tool_result", "tool_use_id": call.id}
    try:
        result["content"] = HANDLERS[call.name](**call.input)
    except Exception as exc:
        result["content"] = f"{call.name} failed: {exc}. Try a different input or tool."
        result["is_error"] = True
    return result

while True:
    resp = client.messages.create(model="claude-sonnet-5-5", max_tokens=4096,
                                  tools=TOOLS, messages=messages)
    if resp.stop_reason != "tool_use":
        break
    calls = [b for b in resp.content if b.type == "tool_use"]   # every call, not just the first
    with ThreadPoolExecutor() as pool:
        results = list(pool.map(run_tool, calls))               # independent, read-only lookups
    messages.append({"role": "assistant", "content": resp.content})
    messages.append({"role": "user", "content": results})        # all results in ONE message
```

[LEARNING MODULE]; model ID updated to a current model.

*Sources: SRC-T78-parallel-tool-calling-cut-the-latency (LEARNING MODULE)*

### Decision framework

| Pattern in traces | Lever |
| --- | --- |
| Several independent lookups, sequential | Parallel tool calls |
| Dozens of lookups, bulky results, simple aggregation | Programmatic tool calling |
| Each result changes the next decision | Keep classic loop; cache; tune effort |
| Overthinking / extra steps | Lower effort |
| Stops early / unfinished | Raise effort |
| Simple classification with thinking on | Lower effort (thinking is adaptive) |

[LEARNING MODULE] [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T78-parallel-tool-calling-cut-the-latency (LEARNING MODULE), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-T78-choosing-the-right-effort-level-in-claude-code (LEARNING MODULE), SRC-DOC-effort (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Parallel execution** is unsafe for state-changing or ordered tools. [LEARNING MODULE]
- **PTC** adds code-execution charges and feature incompatibilities (no `strict` tools). [LEARNING MODULE]
- **Lower effort** speeds up and saves money but can stop early; re-check quality with evals. [LEARNING MODULE]

*Sources: SRC-T78-parallel-tool-calling-cut-the-latency (LEARNING MODULE), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-T78-choosing-the-right-effort-level-in-claude-code (LEARNING MODULE)*

### Exam decision signals

- "Claude makes fewer parallel calls than expected" → results sent in separate messages. [LEARNING MODULE]
- "One failed tool crashes the loop" → return `is_error: true` results. [LEARNING MODULE]
- "41 tool calls, 1.1M input tokens for one answer" → programmatic tool calling. [LEARNING MODULE]
- "Effort parameter placed next to `thinking`" → it goes in `output_config`. [LEARNING MODULE]

*Sources: SRC-T78-parallel-tool-calling-cut-the-latency (LEARNING MODULE), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-T78-what-is-thinking (LEARNING MODULE)*

### Common traps

- Reading only the first `tool_use` block. [LEARNING MODULE]
- Running write tools concurrently. [LEARNING MODULE]
- Turning on PTC for strict tools. [LEARNING MODULE]
- Leaving effort at max after switching models. [LEARNING MODULE]

*Sources: SRC-T78-parallel-tool-calling-cut-the-latency (LEARNING MODULE), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-T78-choosing-the-right-effort-level-in-claude-code (LEARNING MODULE)*

### Must-remember facts

- All results in one user message; `is_error: true` on failures.
- PTC: code execution tool + `allowed_callers` + container ID; only printed output reaches Claude.
- Effort goes in `output_config`; thinking is adaptive on current models.

*Sources: SRC-T78-parallel-tool-calling-cut-the-latency (LEARNING MODULE), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-T78-what-is-thinking (LEARNING MODULE)*

### Quick recall

1. Meridian site check, sequential vs parallel? *19.9 s vs 10.8 s.*
2. What reaches Claude under PTC? *Only what the script prints.*

*Sources: SRC-T78-parallel-tool-calling-cut-the-latency (LEARNING MODULE), SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE)*

### Knowledge checks

**Check 1.** A utilization report agent calls `get_employee_hours` 40 times and reasons only over the totals. Which lever cuts cost most, and what must change?
*Answer:* Programmatic tool calling: add the code execution tool, set `allowed_callers` on the tools, describe result shapes, and pass the container ID back; the 40 timesheets stay in the script.

**Check 2.** After switching from Haiku to Opus 5.5 at `max`, a simple tagging task is slower and pricier with no quality gain. Fix?
*Answer:* Reset to Opus 5.5's default effort (`medium`) or lower; better still, re-check whether Haiku at a higher effort meets the bar.

*Sources: SRC-T78-cut-the-cost-of-tool-heavy-workflows (LEARNING MODULE), SRC-T78-choosing-the-right-effort-level-in-claude-code (LEARNING MODULE), SRC-DOC-effort (OFFICIAL ANTHROPIC DOCS)*

