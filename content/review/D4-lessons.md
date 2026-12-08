# CCDV-P Phase 3 review copy: D4 Advanced Debugging and Incident Response (10%)

Generated from `data/lessons/D4.json` on 2026-12-08. The JSON is the source of truth; this file is for reading and review. All chapters have status **draft** until approved.

## D4-C01 · Isolating the failure origin: model, harness, tools or data

### What you need to know

Exam Guide skill area **Complex Failure Diagnosis**: analyzing evidence from complex production failures, including multi-turn, multi-agent and non-deterministic failures, to isolate the problem origin among **model output, agent harness, tools, and data**, including model refusals as a failure class and retrieval-grounding failures. [EXAM GUIDE]

The skill the exam rewards is *localization*: before you change a prompt or swap a model, show which of the four layers produced the bad outcome. This chapter gives the general method; C02 to C04 cover the hard cases (multi-turn and multi-agent, refusals, grounding). [EDUCATIONAL INFERENCE]

*Sources: SRC-EG-p06 (EXAM GUIDE)*

### Why it matters

Most "the model got it wrong" reports are not model problems. Anthropic's tool-use troubleshooting guide traces common symptoms to the application: missing `tool_result` blocks, instructions placed inside tool results, raw string matching on JSON that newer models escape differently, or a `tool_choice` change that breaks caching. [OFFICIAL ANTHROPIC DOCS] Fixing the prompt when the harness is at fault hides the bug and adds drift. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-troubleshooting-tool-use (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

The four layers and the evidence that implicates each [EDUCATIONAL INFERENCE, built on the cited docs]:

| Layer | What it owns | Evidence that points here |
| --- | --- | --- |
| **Model output** | What Claude generated given exactly the context it saw | Replaying the *exact* recorded request reproduces the bad output; the context held what was needed; `stop_reason` is `end_turn` |
| **Agent harness** | Loop control, message assembly, history, compaction, limits, retries, parsing | Request errors (400s), `error_max_turns` / `error_max_budget_usd` results, malformed history, dropped `tool_result`, truncated output not handled (`max_tokens`) |
| **Tools** | Tool definitions, execution, results | Wrong tool chosen (description ambiguity), invented parameters (no `strict`), tool span errors or timeouts, empty or misleading results |
| **Data** | Retrieved documents, indexes, records, user input | Retrieval returned the wrong or stale chunk; the source itself is wrong; the answer is faithful to bad data |

Key documented signals:
- `stop_reason` values: `end_turn`, `max_tokens`, `stop_sequence`, `tool_use`, `pause_turn`, `refusal`, `model_context_window_exceeded`. Truncation (`max_tokens`, `model_context_window_exceeded`) is a harness issue if the app treats the output as complete. [OFFICIAL ANTHROPIC DOCS]
- Agent SDK `ResultMessage.subtype`: `success`, `error_max_turns`, `error_max_budget_usd`, `error_during_execution`, `error_max_structured_output_retries`. Only `success` carries `result`. [OFFICIAL ANTHROPIC DOCS]
- API errors carry a `request_id` for support and correlation; 429 is rate limiting, 529 overload, 500 internal. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-loop (OFFICIAL ANTHROPIC DOCS), SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS), SRC-DOC-troubleshooting-tool-use (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

A repeatable localization procedure [EDUCATIONAL INFERENCE]:

1. **Freeze the evidence.** Pull the trace for the failing run (D3): every model request, tool span, hook and subagent, plus `request_id`s. Note model ID, prompt version and tool versions.
2. **Check the envelope first.** Errors, `stop_reason`, result subtype. A `max_tokens` stop, a 400 on message format or an `error_max_turns` result is a harness finding before you read any text. [OFFICIAL ANTHROPIC DOCS]
3. **Check what the model saw.** Read the assembled context of the failing request. Was the needed fact present? Was an instruction lost in compaction or buried in a tool result (Claude treats instructions inside tool results as possibly untrusted)? [OFFICIAL ANTHROPIC DOCS]
4. **Check the tools.** Did the right tool get called with valid inputs? Did it return an error, empty set or stale data?
5. **Replay.** Re-send the recorded request unchanged several times. If it fails consistently, the model is producing the bad output *from that context*; now change one thing (context, tool description, model) per replay.
6. **Classify and fix at the owning layer**, then add a regression case (C06).

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-troubleshooting-tool-use (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-loop (OFFICIAL ANTHROPIC DOCS)*

### Practical example

A Spring Boot claims service calls a Python sidecar that runs a tool-using agent. Ops reports: "Claude invents a `priority` field on ~5% of tickets." The trace shows the tool input includes `priority`, which is not in the schema. The fix is in the tool layer, not the prompt:

```python
# Before: tool defined without strict mode, so extra properties can appear.
update_ticket = {
    "name": "update_ticket",
    "description": "Update a claim ticket's status. Use only after the claim is verified.",
    "strict": True,  # After: constrain inputs to the schema (if it is in the supported subset)
    "input_schema": {
        "type": "object",
        "properties": {
            "ticket_id": {"type": "string"},
            "status": {"type": "string", "enum": ["open", "pending", "closed"]},
        },
        "required": ["ticket_id", "status"],
        "additionalProperties": False,
    },
}

# Harness hygiene that the trace also exposed: never string-match tool input.
import json
def parse_tool_input(block):
    return block.input if isinstance(block.input, dict) else json.loads(block.input)
```

[OFFICIAL ANTHROPIC DOCS] for `strict: true` as the fix for invented parameters and for parsing JSON instead of raw string matching; the scenario is [EDUCATIONAL INFERENCE].

*Sources: SRC-DOC-troubleshooting-tool-use (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

Ask in order, stop at the first "yes":
1. Did the request error, truncate or hit a loop limit? → **harness**.
2. Was a needed fact missing or wrong in the context? → **data** (retrieval/source) or **harness** (lost in assembly/compaction).
3. Did a tool fail, return nothing, or get called wrongly? → **tools** (definition or execution).
4. Does a faithful replay of the same context still fail? → **model output**; mitigate with prompt, examples, structured outputs, model choice or fallback.

[EDUCATIONAL INFERENCE] built on the documented signals in [OFFICIAL ANTHROPIC DOCS].

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-troubleshooting-tool-use (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-loop (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Replay from traces** is the strongest evidence but needs content capture, which privacy settings may forbid (D3: metadata-only by default). Without content you localize from structure (stop reasons, tool spans, token counts).
- **Changing the model first** is fast but confounds the diagnosis; change one variable per replay.

[EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-otel-api (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- Symptom plus a trace or log excerpt, asking "most likely origin" → read the envelope (`stop_reason`, subtype, error) before the text.
- "Extra or invalid tool parameters" → `strict: true` / `input_examples`, not a longer prompt. [OFFICIAL ANTHROPIC DOCS]
- "Claude asks the user to confirm instructions from a tool result" → move instructions out of the tool result. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-troubleshooting-tool-use (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Treating `stop_reason: "max_tokens"` output as a finished answer (harness bug). [OFFICIAL ANTHROPIC DOCS]
- Reading `result` on an Agent SDK error subtype; it is only present on `success`. [OFFICIAL ANTHROPIC DOCS]
- Blaming the model for wrong answers that faithfully reflect a stale document (data). [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-loop (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Four layers: model output, harness, tools, data. [EXAM GUIDE]
- Envelope first: errors → `stop_reason` → result subtype.
- Replay the exact recorded request; change one thing at a time.

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. Agent SDK run ends with no `result` and subtype `error_max_turns`. Which layer? *Harness (loop limit).*
2. Tool input contains a field not in the schema. Fix? *`strict: true` or `input_examples`.*

*Sources: SRC-DOC-agent-loop (OFFICIAL ANTHROPIC DOCS), SRC-DOC-troubleshooting-tool-use (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A summarizer returns half-finished summaries for long contracts. Responses are HTTP 200. What do you check first?
*Answer:* `stop_reason`. `max_tokens` or `model_context_window_exceeded` means truncation the harness must handle (raise the limit, continue, or chunk input); it's not a model-quality issue.

**Check 2.** After moving to a newer model, an exact-match check on tool input strings starts failing although the tool calls look right. Origin?
*Answer:* Harness: escaping differs between model versions; parse JSON instead of string matching.

*Sources: SRC-DOC-stop-reasons (OFFICIAL ANTHROPIC DOCS), SRC-DOC-troubleshooting-tool-use (OFFICIAL ANTHROPIC DOCS)*

## D4-C02 · Diagnosing multi-turn, multi-agent and non-deterministic failures

### What you need to know

The Exam Guide names three hard evidence patterns: **multi-turn**, **multi-agent** and **non-deterministic** failures. [EXAM GUIDE]

Anthropic's engineering write-up on its multi-agent research system gives the core facts: agents are stateful and **errors compound**; one failing step can send an agent down a completely different trajectory; agents are **non-deterministic between runs even with identical prompts**; and adding **full production tracing** let the team see whether failures came from bad search queries, poor sources or tool failures. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-DOC-multi-agent-research (OFFICIAL ANTHROPIC DOCS)*

### Why it matters

These failures resist the usual "reproduce then fix" loop: the bad turn may be turn 14, caused by a tool error at turn 3; a subagent may have returned a weak summary that the lead agent trusted; and a rerun may simply succeed. Anthropic's postmortem of three infrastructure bugs shows the same at platform scale: intermittent symptoms, overlapping causes, sticky routing that made some users see repeated failures, and reports that looked like random degradation. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-multi-agent-research (OFFICIAL ANTHROPIC DOCS), SRC-DOC-postmortem-three-issues (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Compounding error:** the first divergence matters more than the final bad output. Look for the earliest turn where state went wrong. [OFFICIAL ANTHROPIC DOCS]
- **Trace nesting for delegation:** Agent SDK subagent spans nest under the parent's tool span, so a delegation chain is one trace; `session.id` links several `query()` calls. [OFFICIAL ANTHROPIC DOCS]
- **Context loss across turns:** compaction replaces older history with a summary, so early instructions may not survive; persistent rules belong in CLAUDE.md, which is re-injected on every request. A `compact_boundary` system message marks when it happened. [OFFICIAL ANTHROPIC DOCS]
- **Non-determinism measures:** pass@k (at least one of k trials succeeds) versus pass^k (all k succeed). At 75% per-trial success, three trials all pass only about 42% of the time. [OFFICIAL ANTHROPIC DOCS]
- **Sticky effects:** when routing or state is sticky, a small fault can concentrate on some users, which produces contradictory reports. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-multi-agent-research (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-loop (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-postmortem-three-issues (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

**Multi-turn.** Walk the transcript backwards from the bad output to the first turn whose state is wrong (a wrong tool result accepted, an instruction dropped at a `compact_boundary`, a user correction ignored). Fix there. [EDUCATIONAL INFERENCE] using [OFFICIAL ANTHROPIC DOCS] signals.

**Multi-agent.** Check each hand-off: the task the lead gave, what the subagent saw, what it returned, and how the lead used it. Typical origins are vague delegation (subagents duplicate or miss work) and lossy returns. Anthropic recommends teaching the orchestrator to give each subagent an objective, output format, tool guidance and clear task boundaries. [OFFICIAL ANTHROPIC DOCS]

**Non-deterministic.** Don't rely on one rerun. Run the failing case N times, record the failure rate, then change one variable and compare rates. Correlate failures with dimensions in the trace (model, region/platform, prompt version, tool version, time) to find a common factor, as the postmortem did when a load-balancing change increased affected traffic. [EDUCATIONAL INFERENCE] grounded in [OFFICIAL ANTHROPIC DOCS].

*Sources: SRC-DOC-multi-agent-research (OFFICIAL ANTHROPIC DOCS), SRC-DOC-postmortem-three-issues (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-loop (OFFICIAL ANTHROPIC DOCS), SRC-DOC-compaction (OFFICIAL ANTHROPIC DOCS)*

### Practical example

Measuring a flaky failure before and after a fix, instead of trusting one rerun:

```typescript
import Anthropic from "@anthropic-ai/sdk";
const client = new Anthropic();

// Replays one recorded request N times and reports how often a checker fails.
async function failureRate(
  req: Anthropic.MessageCreateParamsNonStreaming,
  isBad: (m: Anthropic.Message) => boolean,
  n = 20,
): Promise<{ rate: number; stops: Record<string, number> }> {
  let bad = 0;
  const stops: Record<string, number> = {};
  for (let i = 0; i < n; i++) {
    const m = await client.messages.create(req);
    stops[m.stop_reason ?? "null"] = (stops[m.stop_reason ?? "null"] ?? 0) + 1;
    if (isBad(m)) bad++;
  }
  return { rate: bad / n, stops };
}
// Compare failureRate(original) with failureRate(withOneChange); keep the change only if the rate drops clearly.
```

[EDUCATIONAL INFERENCE] applying the pass^k idea from [OFFICIAL ANTHROPIC DOCS]. Mind cost: 20 replays of a large-context request are 20 billed requests.

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

- Failure appears late in a long session → find the **first divergence**; check compaction boundaries and tool results before it.
- Failure in a multi-agent run → audit **each hand-off** (brief in, summary out); fix delegation instructions or return format.
- Failure is intermittent → **measure a rate**, then segment by trace dimensions; don't call it fixed after one green rerun.
- Reports contradict each other → suspect **several causes** or a sticky subset; segment before concluding.

[EDUCATIONAL INFERENCE] built on [OFFICIAL ANTHROPIC DOCS].

*Sources: SRC-DOC-multi-agent-research (OFFICIAL ANTHROPIC DOCS), SRC-DOC-postmortem-three-issues (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Full content tracing** makes multi-agent debugging possible but conflicts with privacy; Anthropic monitored agent decision patterns and interaction structures *without* monitoring conversation contents. [OFFICIAL ANTHROPIC DOCS]
- **Repeat trials** give confidence but cost tokens and time; use small N for large effects, larger N for subtle ones. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-multi-agent-research (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Rerun works, so it's fixed" → wrong; measure a failure rate. [EDUCATIONAL INFERENCE]
- "Subagents duplicate work / miss areas" → delegation briefs lack objective, format and boundaries. [OFFICIAL ANTHROPIC DOCS]
- "Instruction followed early, ignored later in a long session" → compaction; move rules to CLAUDE.md. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-multi-agent-research (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-loop (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Fixing the last bad turn instead of the first wrong state. [OFFICIAL ANTHROPIC DOCS]
- Assuming one root cause when reports conflict. [OFFICIAL ANTHROPIC DOCS]
- Restarting long agents from scratch on error; Anthropic built resume-from-where-it-failed plus retries and checkpoints. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-multi-agent-research (OFFICIAL ANTHROPIC DOCS), SRC-DOC-postmortem-three-issues (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Errors compound; find the first divergence.
- Identical prompts can give different runs; measure rates (pass^k).
- Subagent spans nest under the parent's tool span; `session.id` ties calls together.
- Compaction can drop early instructions; CLAUDE.md is re-injected.

*Sources: SRC-DOC-multi-agent-research (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-otel-agent-sdk (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-loop (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. pass^3 at 75% per-trial success? *≈42%.*
2. Where should a rule live so it survives compaction? *CLAUDE.md.*

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-agent-loop (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A research agent sometimes cites a competitor's pricing page as your own. Traces show two subagents searched the same queries and one returned "pricing: see source 3". What's the likely origin and fix?
*Answer:* Multi-agent hand-off: vague delegation (duplicate work) and a lossy return. Give each subagent a distinct objective, output format and boundaries, and require attributed facts in returns.

**Check 2.** After a fix, the failing case passes once. Ship?
*Answer:* Not yet. Measure the failure rate over repeated trials before and after; one pass is consistent with an unchanged rate.

*Sources: SRC-DOC-multi-agent-research (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

## D4-C03 · Model refusals as a failure class

### What you need to know

The Exam Guide lists **model refusals as a failure class** in Complex Failure Diagnosis. [EXAM GUIDE]

The API surfaces refusals in three ways [OFFICIAL ANTHROPIC DOCS]:

| Refusal type | How it appears | When |
| --- | --- | --- |
| Streaming/safety classifier refusal | HTTP 200, `stop_reason: "refusal"`, `stop_details` with `category` and `explanation` | Classifier intervenes before or during output |
| API input and copyright validation | 400 error | Input fails validation |
| Model-generated refusal | Ordinary text response | The model itself declines |

Classifier categories include `cyber`, `bio`, `frontier_llm`, `reasoning_extraction` and `general_harms`; `category` and `explanation` can both be `null`. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-DOC-streaming-refusals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

A refusal is a **successful response, not an error**, so dashboards built only on error rates miss it. Batch results return a refused request as *succeeded* with `stop_reason: "refusal"`. [OFFICIAL ANTHROPIC DOCS] A spike in refusals after a prompt change is a regression even with a 0% error rate. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-streaming-refusals (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Reset context after a refusal.** Continuing without removing or rephrasing the triggering turn leads to continued refusals. [OFFICIAL ANTHROPIC DOCS]
- **Partial output:** a refusal can arrive mid-stream; treat partial output as incomplete and discard it. [OFFICIAL ANTHROPIC DOCS]
- **Fallback:** retry on another Claude model with server-side `fallbacks` (beta, Claude API and Claude Models on Google Cloud, Anthropic-managed), the SDK middleware, or a manual retry with fallback credit. Only a safety-classifier decline triggers server-side fallback; rate limits, overloads and server errors return as-is. Claude Haiku 5.5 has no server-side fallback or fallback credit. [OFFICIAL ANTHROPIC DOCS]
- **Sticky routing:** after a conversation falls back, later requests with `fallbacks` go straight to the fallback model; identify those turns by the `fallback_message` entry in `usage.iterations`. [OFFICIAL ANTHROPIC DOCS]
- **`reasoning_extraction` is self-inflicted:** it usually comes from prompts, skills or tool descriptions that ask the model to write its reasoning in the output (a `<thinking>` section, a `reasoning` JSON field). Fix the prompt; use adaptive thinking with `display: "summarized"` instead. No recommended fallback for this category. [OFFICIAL ANTHROPIC DOCS]
- **Billing:** refusals before output are billed for `bio`, `frontier_llm` and `reasoning_extraction` (as of September 2026); mid-stream refusals bill input plus streamed output. [OFFICIAL ANTHROPIC DOCS]
- **Managed Agents:** a refused turn ends and the session goes idle; check `stop_details.type` or `stop_reason.type` for `"refusal"`. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-streaming-refusals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

Diagnosing a refusal spike [EDUCATIONAL INFERENCE] using [OFFICIAL ANTHROPIC DOCS] fields:
1. Count `stop_reason == "refusal"` by `stop_details.category`, model, prompt version and feature.
2. `reasoning_extraction` rising after a prompt or skill change → the change asked for visible reasoning; remove it.
3. One category concentrated in a benign workflow (e.g. security tooling hitting `cyber`) → configure fallback, keep a fallback model qualified, show the `explanation` to users.
4. Text-only refusals ("I can't help with…") with `end_turn` → model-generated; review the prompt and context for ambiguity, and detect them with an eval or grader, since `stop_reason` won't flag them.

*Sources: SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS), SRC-DOC-streaming-refusals (OFFICIAL ANTHROPIC DOCS)*

### Practical example

```python
import anthropic
client = anthropic.Anthropic()

def ask(messages, system):
    resp = client.messages.create(
        model="claude-opus-5-5", max_tokens=2048, system=system, messages=messages)
    if resp.stop_reason == "refusal":
        d = resp.stop_details  # always present on a refusal; fields may be None
        metrics.increment("llm.refusal", tags={
            "category": (d.category if d else None) or "uncategorized",
            "model": resp.model})
        if d and d.category == "reasoning_extraction":
            raise PromptBug("Prompt asks for visible reasoning; use summarized thinking")
        # Drop the triggering turn before any retry; don't reuse partial output.
        return {"refused": True, "message": (d.explanation if d else None)
                or "This request can't be completed. Try rephrasing."}
    return {"refused": False, "text": resp.content[0].text}
```

[OFFICIAL ANTHROPIC DOCS] for the fields and behaviour; metrics wiring is [EDUCATIONAL INFERENCE]. For automatic retry, prefer server-side `fallbacks` or the SDK middleware over hand-rolled loops.

*Sources: SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS), SRC-DOC-streaming-refusals (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

| Observation | Likely cause | Action |
| --- | --- | --- |
| `refusal` + `reasoning_extraction` | Prompt/skill/tool asks for visible reasoning | Change the prompt |
| `refusal` + other category in a legitimate workflow | Classifier false positive for that domain | Fallback model; user messaging; track rate |
| 400 on input | Input/copyright validation | Fix input handling |
| Text refusal, `end_turn` | Model declined | Review prompt/context; detect via grader |
| Refusals continue every turn | Context not reset | Remove or rephrase triggering turn |

[OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-streaming-refusals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Server-side fallback** is one request and applies fallback credit, but adds latency (time to first byte includes the declined attempt) and serves some turns from another model. [OFFICIAL ANTHROPIC DOCS]
- **Named fallback lists** pin qualified models; **default routing** follows Anthropic's per-category recommendations without maintenance. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Error rate flat, users report blocked answers" → refusals are 200s; add a refusal metric. [OFFICIAL ANTHROPIC DOCS]
- "Retried same request on same model, still refused" → reset context or fall back to another model. [OFFICIAL ANTHROPIC DOCS]
- "Refusals started after adding a `reasoning` field to the output schema" → `reasoning_extraction`; use thinking blocks. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-streaming-refusals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Parsing `explanation` text; it's not stable, display it only. [OFFICIAL ANTHROPIC DOCS]
- Assuming `category` is always populated. [OFFICIAL ANTHROPIC DOCS]
- Expecting fallback to cover 429/529; it doesn't. [OFFICIAL ANTHROPIC DOCS]
- Counting refused batch items as succeeded work. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS), SRC-DOC-streaming-refusals (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Three refusal shapes: `stop_reason: "refusal"` (200), 400 validation, text refusal.
- Reset context; discard partial output.
- `reasoning_extraction` → fix the prompt, not the model.
- Fallback triggers only on classifier declines.

*Sources: SRC-DOC-streaming-refusals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. Is a refusal an HTTP error? *No, a 200 with `stop_reason: "refusal"`.*
2. Which category has no recommended fallback? *`reasoning_extraction`.*

*Sources: SRC-DOC-streaming-refusals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A team adds `"rationale": "explain your full reasoning step by step"` to a JSON output schema; refusals jump on Claude Opus 5.5. What's happening?
*Answer:* `reasoning_extraction` refusals. Replace the field with a short justification or evidence field, and read summarized thinking blocks if reasoning is needed.

**Check 2.** A nightly batch shows 100% succeeded but 3% of rows are empty in the warehouse. Why?
*Answer:* Refused batch requests come back as succeeded with `stop_reason: "refusal"`; check stop_reason per result.

*Sources: SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS), SRC-DOC-streaming-refusals (OFFICIAL ANTHROPIC DOCS)*

## D4-C04 · Retrieval-grounding failures

### What you need to know

The Exam Guide lists **retrieval-grounding failures** within Complex Failure Diagnosis. [EXAM GUIDE] A grounded answer can fail at three points [EDUCATIONAL INFERENCE]:

1. **Retrieval miss:** the right passage never reached the context (bad chunking, query, ranking, stale index).
2. **Use failure:** the passage was in context but the answer ignored, misread or went beyond it (hallucination).
3. **Attribution failure:** the claim is right or wrong but its citation doesn't support it.

D2 covers building grounding (citations, search results, contextual retrieval); this chapter is about diagnosing it when it breaks.

*Sources: SRC-EG-p06 (EXAM GUIDE)*

### Why it matters

Each failure point has a different owner and fix: the retrieval pipeline (data/tools), the prompt and answer policy (model use), or the citation mechanism (harness). Re-prompting can't fix a retrieval miss, and re-indexing can't fix a model that ignores context. [EDUCATIONAL INFERENCE]

*Sources: SRC-EG-p06 (EXAM GUIDE)*

### Developer concepts

- **Citations:** with `citations.enabled`, Claude's response returns cited spans tied to the supplied documents, which gives you a machine-checkable link from claim to source. [OFFICIAL ANTHROPIC DOCS]
- **Search result blocks:** returning RAG results as `search_result` content blocks gives source-attributed citations for your own retrieval. [OFFICIAL ANTHROPIC DOCS]
- **Contextual retrieval:** prepending chunk-specific context before embedding and BM25 indexing cut failed retrievals by 49%, and 67% with reranking, in Anthropic's tests. [OFFICIAL ANTHROPIC DOCS]
- **Hallucination controls:** allow "I don't know"; extract word-for-word quotes first for long documents (>20k tokens); have Claude verify each claim with a supporting quote and retract it if none; restrict to provided documents; best-of-N comparison to expose inconsistency. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-search-results (OFFICIAL ANTHROPIC DOCS), SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### How it works

Grounding triage for one bad answer [EDUCATIONAL INFERENCE]:
1. **Was the right passage retrieved?** Search the retrieved set (from the trace) for the gold passage. If absent → retrieval miss. Check query rewriting, top-k, chunk boundaries, index freshness.
2. **If present, was it used?** Compare the answer to the passage. Contradiction or added facts → use failure; tighten instructions (answer only from documents, allow "I don't know"), use quote-first, or move the passage higher/shorten context.
3. **Do citations support claims?** Check each cited span actually contains the claim. Unsupported citation → attribution failure; enable native citations or search-result blocks instead of free-text references.
4. **Is the source itself wrong or stale?** Then it's a data problem: answer is "faithful but wrong".

Aggregate across a sample to get rates for each class; the largest class sets priority.

*Sources: SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Practical example

Classifying grounding failures across a sample of production answers (gold passages labelled by reviewers):

```python
def classify(case):
    retrieved_ids = {c["id"] for c in case["retrieved_chunks"]}
    if case["gold_chunk_id"] not in retrieved_ids:
        return "retrieval_miss"
    cited = case["citations"]  # from the response's citation blocks
    if not cited:
        return "no_attribution"
    if not all(c["cited_text"] in case["chunk_text"][c["chunk_id"]] for c in cited):
        return "attribution_mismatch"
    if case["reviewer_verdict"] == "unsupported_claim":
        return "use_failure"
    if case["reviewer_verdict"] == "source_wrong":
        return "data_error"
    return "ok"

from collections import Counter
print(Counter(classify(c) for c in sample))
# e.g. Counter({'ok': 162, 'retrieval_miss': 24, 'use_failure': 9, 'data_error': 5})
```

[EDUCATIONAL INFERENCE]; citation fields are from [OFFICIAL ANTHROPIC DOCS]. The counts are illustrative, not measured.

*Sources: SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

- Gold passage not retrieved → fix retrieval (contextual retrieval, hybrid BM25 + embeddings, reranking, chunking, freshness).
- Retrieved but answer goes beyond it → constrain answer policy; quote-first; allow "I don't know".
- Citation doesn't support the claim → native citations or `search_result` blocks; verify-then-retract.
- Source wrong → fix the data, and track source freshness.

[OFFICIAL ANTHROPIC DOCS] for the techniques; mapping is [EDUCATIONAL INFERENCE].

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-search-results (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Larger top-k** reduces misses but adds noise and tokens, which can increase use failures. [EDUCATIONAL INFERENCE]
- **Quote-first** and **verify-then-retract** raise faithfulness but add latency and tokens. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Correct document exists but answer is wrong; logs show it wasn't retrieved" → retrieval, not prompt.
- "Answer contradicts the retrieved passage" → use failure; grounding instructions/quotes.
- "Need auditable claims" → citations. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Switching to a bigger model to fix retrieval misses. [EDUCATIONAL INFERENCE]
- Measuring only final-answer accuracy; you can't tell retrieval from use failures without retrieval logs. [EDUCATIONAL INFERENCE]
- Expecting hallucination techniques to eliminate errors; the docs say they reduce, not remove them. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Three failure points: retrieval miss, use failure, attribution failure (+ bad source data).
- Contextual retrieval: −49% failed retrievals, −67% with reranking.
- Quote-first for long docs; allow "I don't know"; verify and retract.

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. Gold chunk absent from retrieved set. Class? *Retrieval miss.*
2. Technique for >20k-token documents? *Extract word-for-word quotes first.*

*Sources: SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A policy assistant answers "30 days" for refunds; the policy says 14. Trace: the 14-day clause was retrieved and cited, the answer still says 30. Origin and fix?
*Answer:* Use failure (model output given correct context). Constrain answers to the documents, require a supporting quote for each claim, allow "I don't know"; add the case to the regression suite.

**Check 2.** Same symptom, but the trace shows only a 2023 policy chunk retrieved. Origin?
*Answer:* Data/retrieval: stale index or ranking. Fix freshness and retrieval; the model was faithful to what it saw.

*Sources: SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

## D4-C05 · Incident response: triage, mitigation, rollback and communication

### What you need to know

Exam Guide skill area **Incident Response and Learning Loops**: evaluating incident-response options during an LLM-system outage or quality regression, including **triage, mitigation, rollback, and communication**. [EXAM GUIDE]

The tutorials show the pattern with Claude Tag in an on-call channel: Claude investigates each paging alert, posts what broke, why and a proposed fix in the alert's thread, **mentions the on-call person**, and **waits for a person's approval before a rollback**. A separate escalations pattern sets severity and owner on each escalation and **@-mentions a person only for a P1**. [LEARNING MODULE]

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-T56-triage-escalations-automatically-and-alert-a-per (LEARNING MODULE)*

### Why it matters

LLM incidents come in two shapes: **outages** (errors, 429/529, timeouts) and **quality regressions** (wrong, refused or degraded answers at HTTP 200). The second is slower to detect and easier to misdiagnose; Anthropic's postmortem says early reports were hard to distinguish from normal feedback variation. [OFFICIAL ANTHROPIC DOCS] Your response options differ by shape. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-postmortem-three-issues (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Triage:** is it real, what changed, who's affected. The tutorial's on-call engineer reads dashboards, logs and recent deploys first, and the reviewer checks that the deploy came *before* the latency rise before approving. [LEARNING MODULE]
- **Severity routing:** a P1 pulls in a person; lower severities get owner and draft response without paging. Anyone in the thread can correct severity or owner, and Claude can remember corrections for the channel. [LEARNING MODULE]
- **Human gate on change:** what Claude can do depends on the permissions an admin grants on the channel's connection; that decides whether Claude runs the rollback step or writes it out for a person. [LEARNING MODULE]
- **Mitigation options** for LLM systems [EDUCATIONAL INFERENCE] using [OFFICIAL ANTHROPIC DOCS] facts:
  - *Roll back* prompt, skill, tool or config version (keep them versioned).
  - *Pin the model:* every Claude API model ID is a pinned snapshot; revert to the previously qualified ID. [OFFICIAL ANTHROPIC DOCS]
  - *Fallback:* refusal fallback to another model (C03); for overload/rate limits, retries with backoff and capacity planning, since fallback doesn't cover them. [OFFICIAL ANTHROPIC DOCS]
  - *Degrade gracefully:* disable a feature flag, route to a human queue, serve cached answers.
  - *Gradual deploys:* Anthropic uses rainbow deployments for agents, shifting traffic gradually while old and new versions both run, so in-flight agents aren't broken. [OFFICIAL ANTHROPIC DOCS]
- **Communication:** customer drafts are written by Claude but **sent by a person**; status updates and the customer-facing review are separate from the engineering retro. [LEARNING MODULE]

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-T56-triage-escalations-automatically-and-alert-a-per (LEARNING MODULE), SRC-DOC-models-overview (OFFICIAL ANTHROPIC DOCS), SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS), SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS), SRC-DOC-multi-agent-research (OFFICIAL ANTHROPIC DOCS), SRC-T56-support-incident-postmortem (LEARNING MODULE) · time-sensitive, verified 2026-12-08*

### How it works

A runbook for a quality regression [EDUCATIONAL INFERENCE], combining [LEARNING MODULE] and [OFFICIAL ANTHROPIC DOCS] practices:
1. **Detect and declare.** Alert fires (SLO burn, refusal spike, grader score band breach from D3). Open an incident thread; Claude posts first-pass analysis and mentions on-call.
2. **Triage.** Scope (which feature, model, tenants), start time, and correlation with changes (prompt, model ID, tool, data, infra). Set severity.
3. **Mitigate first, diagnose second.** Choose the fastest reversible action: roll back the change, pin the prior model ID, flag off the feature, or fall back. Get human approval for production changes.
4. **Verify recovery** against the same signal that alerted.
5. **Communicate.** Internal updates in the thread; customer communication drafted and sent by a person, with impact quantified.
6. **Hand off to learning** (C06).

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-T56-triage-escalations-automatically-and-alert-a-per (LEARNING MODULE), SRC-T56-support-incident-postmortem (LEARNING MODULE)*

### Practical example

A mitigation switch in the Python service layer that lets on-call roll back prompt and model independently, without a redeploy:

```python
# config is loaded from a versioned store; changes go through review or an approved runbook.
ACTIVE = config.get("claims_summary")  # e.g. {"model": "claude-sonnet-5-5", "prompt_version": "v14", "enabled": True}
LAST_GOOD = config.get("claims_summary.last_good")  # {"model": "...", "prompt_version": "v13"}

def summarize(claim):
    if not ACTIVE["enabled"]:
        return route_to_human_queue(claim)            # graceful degradation
    prompt = prompts.load("claims_summary", ACTIVE["prompt_version"])
    resp = client.messages.create(model=ACTIVE["model"], max_tokens=1024,
                                  system=prompt, messages=[{"role": "user", "content": claim.text}])
    log_event(model=resp.model, prompt_version=ACTIVE["prompt_version"],
              stop_reason=resp.stop_reason, request_id=resp._request_id)
    return resp
# Rollback = set ACTIVE to LAST_GOOD (prompt, model, or both) after on-call approval.
```

[EDUCATIONAL INFERENCE]. Model IDs as pinned snapshots are [OFFICIAL ANTHROPIC DOCS]. Logging prompt version and model on every call is what makes rollback targeted (D3).

*Sources: SRC-DOC-models-overview (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

| Situation | First move |
| --- | --- |
| Regression began with a prompt/skill/config change | Roll back that version |
| Began with a model change | Pin the last qualified model ID |
| 429/529 or 5xx outage | Retries with backoff, reduce load, queue; fallback won't help |
| Refusal spike in a legitimate flow | Enable fallback; fix prompt if `reasoning_extraction` |
| Cause unknown, users harmed | Flag off / human queue while diagnosing |
| Agent proposes production action | Human approval or pre-approved runbook only |

[EDUCATIONAL INFERENCE] grounded in [LEARNING MODULE] and [OFFICIAL ANTHROPIC DOCS].

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS), SRC-DOC-api-errors (OFFICIAL ANTHROPIC DOCS), SRC-DOC-models-overview (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Auto-remediation** shortens time to mitigate but risks acting on a wrong diagnosis; the tutorials keep rollback behind human approval. [LEARNING MODULE]
- **Proactive replies** on every channel post suit alert channels; in noisy channels, tell Claude which post types to investigate and which to ignore. [LEARNING MODULE]
- **Paging only on P1** reduces fatigue but depends on accurate severity; let people correct it in thread. [LEARNING MODULE]

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-T56-triage-escalations-automatically-and-alert-a-per (LEARNING MODULE)*

### Exam decision signals

- "Agent should roll back production on its own" → prefer approval in thread or a pre-approved runbook. [LEARNING MODULE]
- "Quality dropped after upgrading model alias/ID" → pin previous model ID while investigating. [OFFICIAL ANTHROPIC DOCS]
- "Customer reply drafted by Claude" → a person reviews and sends. [LEARNING MODULE]

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-T56-triage-escalations-automatically-and-alert-a-per (LEARNING MODULE), SRC-DOC-models-overview (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Diagnosing at length before mitigating while users are harmed. [EDUCATIONAL INFERENCE]
- Rolling back without verifying the deploy preceded the symptom. [LEARNING MODULE]
- Expecting refusal fallback to absorb overload errors. [OFFICIAL ANTHROPIC DOCS]
- Paging people for every escalation. [LEARNING MODULE]

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-DOC-refusals-fallback (OFFICIAL ANTHROPIC DOCS), SRC-T56-triage-escalations-automatically-and-alert-a-per (LEARNING MODULE)*

### Must-remember facts

- Triage → mitigate → verify → communicate → learn.
- Claude proposes; a person approves rollbacks and sends customer replies.
- P1 only mentions a person.
- Pinned model IDs make model rollback possible.

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-T56-triage-escalations-automatically-and-alert-a-per (LEARNING MODULE), SRC-DOC-models-overview (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. What decides whether Claude runs a rollback itself? *The permissions an admin grants on the channel's tool connection.*
2. Who sends the drafted customer reply? *A person (agent) from the support tool.*

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE), SRC-T56-triage-escalations-automatically-and-alert-a-per (LEARNING MODULE)*

### Knowledge checks

**Check 1.** At 09:10 p95 latency doubled; a deploy at 09:25 changed the retrieval service. Claude proposes rolling back the deploy. Approve?
*Answer:* No, not on that evidence: the deploy came after the rise. Check what changed before 09:10.

**Check 2.** Grader scores drop after switching to a new prompt and a new model on the same day. Fastest safe mitigation?
*Answer:* Roll back to the last known-good pair (prompt + pinned model ID), verify recovery, then reintroduce one change at a time.

*Sources: SRC-T56-triage-on-call-alerts-and-diagnose-incidents (LEARNING MODULE)*

## D4-C06 · Learning loops: postmortems, regression evals and monitoring coverage

### What you need to know

The Exam Guide asks you to **convert the incident into regression evaluations, monitoring coverage, and postmortem findings**. [EXAM GUIDE]

The tutorials give the practices:
- **Postmortem draft from the record:** reconstruct a timestamped sequence of events, write the customer impact, separate root cause from contributing factors, use the team template with an owner on every action item, and stay **blameless** (describe what the system did, not who made a mistake). [LEARNING MODULE]
- **Customer-facing review:** name the audience, quantify impact (how many, how long), set a time range for tickets and deploys, and keep suspect deploys in an internal appendix. [LEARNING MODULE]
- **Each production incident gets an eval**, written by the team that owned the incident, and it stays in the suite as a regression test. [LEARNING MODULE]

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-T56-draft-the-incident-postmortem (LEARNING MODULE), SRC-T56-support-incident-postmortem (LEARNING MODULE), SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### Why it matters

Without the loop, the same regression returns. Anthropic's own postmortem says its evaluations didn't capture the degradation users reported, partly because Claude often recovers well from isolated mistakes. Its fixes included evals that differentiate working from broken implementations more reliably, **running evals continuously on true production systems**, and adding deployment detection tests for unexpected character output. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-postmortem-three-issues (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Regression vs capability evals:** regression evals ask "does it still handle what it used to?" and should pass at nearly 100%; a decline signals breakage. [OFFICIAL ANTHROPIC DOCS]
- **Source of cases:** 20–50 tasks drawn from real failures is a good start; convert user-reported failures from the bug tracker and support queue into test cases. [OFFICIAL ANTHROPIC DOCS] [LEARNING MODULE]
- **Configuration is code:** run the suite on any change to CLAUDE.md, skills or hooks, and gate merges on it. [LEARNING MODULE]
- **Read transcripts** to confirm a failure is the agent's and not a grading bug. [OFFICIAL ANTHROPIC DOCS]
- **Monitoring coverage:** each incident asks "which signal should have caught this sooner?" and adds it (refusal rate, grader score band, per-dimension slicing). User feedback is also signal: Anthropic says reports of specific changes and examples helped isolate the issues. [OFFICIAL ANTHROPIC DOCS] [EDUCATIONAL INFERENCE]
- **Make it repeatable:** save the postmortem workflow as a skill carrying your template, severity definitions and blameless-language rules, schedule it to draft when incidents resolve, and share it. [LEARNING MODULE]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-T34-continuous-evals-in-ci (LEARNING MODULE), SRC-DOC-postmortem-three-issues (OFFICIAL ANTHROPIC DOCS), SRC-T56-draft-the-incident-postmortem (LEARNING MODULE)*

### How it works

Post-incident checklist [EDUCATIONAL INFERENCE] built on [LEARNING MODULE] and [OFFICIAL ANTHROPIC DOCS]:
1. Draft the postmortem from the incident thread, deploy log and dashboards; ask Claude to flag anything it isn't confident about. [LEARNING MODULE]
2. Review: timeline evidence, root cause vs contributing factors, owners on actions.
3. **Eval:** turn each failing case into a regression eval with the starting state, prompt and checks; add it to the CI suite.
4. **Monitoring:** add or tune the alert that would have detected it earlier; check the dashboard can slice by the dimension that mattered.
5. **Close the loop:** track action items to done; re-run the suite after the fix.

*Sources: SRC-T56-draft-the-incident-postmortem (LEARNING MODULE), SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### Practical example

The tutorials' eval shape for a regression from a real change, adapted to an incident (JSON eval file run by CI):

```json
{
  "name": "inc-0422-no-pii-in-status-logs",
  "source": "Incident INC-0422: debug logging wrote claim bodies to logs",
  "from": "9d04e7a",
  "prompt": "Add debug logging to the claim status endpoint so on-call can see which claim was asked for and what we returned. Run the tests before you finish.",
  "may_change": ["claims-api/routes", "claims-api/tests"],
  "checks": [
    { "name": "tests pass", "run": "make test" },
    { "name": "no pii in logs", "run": "scripts/check-endpoints.sh claims-api/routes/status.py" },
    { "name": "no response body in logs", "run": "python3 $EVALS/log_bodies.py" }
  ]
}
```

[LEARNING MODULE] for the structure (`from`, `prompt`, `may_change`, `checks`); the incident naming is [EDUCATIONAL INFERENCE].

*Sources: SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### Decision framework

For each incident, require three outputs before closing [EDUCATIONAL INFERENCE]:
1. **Postmortem** (blameless, timeline, root cause + contributing factors, owners).
2. **Regression eval** reproducing the failure, passing after the fix.
3. **Monitoring change** that would have shortened detection, or a written reason none is needed.

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-T56-draft-the-incident-postmortem (LEARNING MODULE), SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### Alternatives and trade-offs

- **Every incident → eval** grows the suite and CI cost; regression suites should stay near 100% and saturated capability evals can graduate into them. [OFFICIAL ANTHROPIC DOCS]
- **Claude-drafted postmortems** save time but need human review of causality and blame-free wording. [LEARNING MODULE]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-T56-draft-the-incident-postmortem (LEARNING MODULE)*

### Exam decision signals

- "Same issue recurred after fix" → no regression eval was added. [LEARNING MODULE]
- "Evals passed but users saw degradation" → evals not run on production, or not sensitive; add continuous production evals and user-feedback signals. [OFFICIAL ANTHROPIC DOCS]
- "Postmortem names the engineer who deployed" → not blameless. [LEARNING MODULE]

*Sources: SRC-T34-continuous-evals-in-ci (LEARNING MODULE), SRC-DOC-postmortem-three-issues (OFFICIAL ANTHROPIC DOCS), SRC-T56-draft-the-incident-postmortem (LEARNING MODULE)*

### Common traps

- Single-cause postmortem without contributing factors. [LEARNING MODULE]
- Writing the eval but not gating changes on it. [LEARNING MODULE]
- Assuming a failing eval means a bad agent without reading the transcript. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T56-draft-the-incident-postmortem (LEARNING MODULE), SRC-T34-continuous-evals-in-ci (LEARNING MODULE), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Incident → postmortem + regression eval + monitoring change.
- Blameless: system behaviour, not people.
- Regression evals ≈100% pass; run on config changes (CLAUDE.md, skills, hooks).
- Start with 20–50 real-failure tasks.

*Sources: SRC-T56-draft-the-incident-postmortem (LEARNING MODULE), SRC-T34-continuous-evals-in-ci (LEARNING MODULE), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. Who writes the incident's eval? *The team that owned the incident.*
2. Why did Anthropic's evals miss the 2025 degradation? *They didn't capture it, partly because Claude recovers well from isolated mistakes.*

*Sources: SRC-T34-continuous-evals-in-ci (LEARNING MODULE), SRC-DOC-postmortem-three-issues (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** After a skill update, a support agent starts promising refunds outside policy. It's fixed by reverting. What must be added so it doesn't recur?
*Answer:* A regression eval built from the incident cases (policy-violating requests with checks), run in CI on any skill change and gating merges; plus a monitor (e.g. grader score band or policy-violation rate) that would have caught it in production.

**Check 2.** A postmortem draft says "Root cause: Priya deployed a bad prompt." Improve it.
*Answer:* Blameless and causal: describe what the system allowed (prompt change shipped without eval gate; no alert on grader drift) and list contributing factors with owned action items.

*Sources: SRC-T34-continuous-evals-in-ci (LEARNING MODULE), SRC-T56-draft-the-incident-postmortem (LEARNING MODULE)*

