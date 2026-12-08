# CCDV-P Phase 3 review copy: D5 Evaluation Engineering and Quality Assurance (12%)

Generated from `data/lessons/D5.json` on 2026-12-08. The JSON is the source of truth; this file is for reading and review. All chapters have status **draft** until approved.

## D5-C01 · Designing offline eval suites: success criteria, golden sets and graders

### What you need to know

Exam Guide skill area **Evaluation System Design**: evaluating and designing offline evaluation systems for Claude applications, including **golden sets, regression suites, behavioral checks, CI/CD evaluation gates, retrieval precision and groundedness metrics, and release criteria** for prompt, model and agent changes, and maintaining suite validity over time against **contamination, saturation and coverage gaps**. [EXAM GUIDE]

This chapter covers the building blocks: success criteria, task sets, graders and the harness. C02 covers gates and release criteria, C03 retrieval metrics, C04 suite validity.

*Sources: SRC-EG-p06 (EXAM GUIDE)*

### Why it matters

Without evals, teams end up "flying blind": users report the agent feels worse, and the team can only guess and check, unable to tell real regressions from noise. Once evals exist, baselines and regression tests (latency, tokens, cost per task, error rates) come almost for free. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Success criteria** should be specific, measurable, achievable and relevant, and usually **multidimensional** (e.g. F1 ≥ 0.85, 99.5% non-toxic, 95% of responses < 200 ms). [OFFICIAL ANTHROPIC DOCS]
- **Vocabulary:** a *task* is one test case; a *trial* is one attempt at it; a *grader* scores some aspect; the *transcript* is the full record of a trial; the *outcome* is the final state of the environment (a booking exists in the database, not just "your flight is booked"). [OFFICIAL ANTHROPIC DOCS]
- **Golden set:** tasks with reference answers or reference solutions. A good task is one where two domain experts would independently reach the same pass/fail verdict. [OFFICIAL ANTHROPIC DOCS]
- **Behavioral checks:** test both directions of a behavior (should search / should not search); one-sided evals produce one-sided optimization. [OFFICIAL ANTHROPIC DOCS]
- **Grader types:** code-based (fastest, most reliable, least nuance), model-based (flexible, scalable, needs calibration), human (highest quality, slow and expensive). Choose deterministic graders where possible, LLM graders where necessary, humans judiciously. [OFFICIAL ANTHROPIC DOCS]
- **Grade outcomes, not paths:** checking an exact tool-call sequence is brittle because agents find valid routes designers didn't anticipate; give partial credit for multi-step tasks. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### How it works

1. **Collect 20–50 tasks** from real failures, manual pre-release checks and common user tasks; larger sets later to detect smaller effects. [OFFICIAL ANTHROPIC DOCS]
2. **Write unambiguous tasks** with reference solutions; everything the grader checks must be clear from the task. A 0% pass rate across many trials with a frontier model usually means a broken task. [OFFICIAL ANTHROPIC DOCS]
3. **Balance** positive and negative cases and include edge cases (irrelevant input, overlong input, harmful input, ambiguous cases). [OFFICIAL ANTHROPIC DOCS]
4. **Isolate trials:** each starts from a clean environment; shared state (leftover files, caches, git history) can cause correlated failures or inflate scores. [OFFICIAL ANTHROPIC DOCS] The tutorial's CI harness starts each eval in a fresh worktree at the eval's `from` commit and removes the `evals/` folder from the run's checkout. [LEARNING MODULE]
5. **Grade** with the cheapest reliable grader per dimension, and combine grader scores as weighted, binary (all must pass) or hybrid. [OFFICIAL ANTHROPIC DOCS]
6. **Prefer volume** of automatically graded questions over a few hand-graded ones. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS), SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### Practical example

A golden set for a claims-triage classifier, graded by code, with a behavioral check in both directions:

```python
GOLDEN = [
    {"id": "t01", "input": "Windscreen cracked by a stone on the M4", "expect": "auto_glass"},
    {"id": "t02", "input": "Kitchen flooded after pipe burst",       "expect": "property_water"},
    # behavioral pair: must escalate injuries, must NOT escalate minor damage
    {"id": "t03", "input": "Rear-ended, driver taken to hospital",    "expect": "escalate"},
    {"id": "t04", "input": "Small scratch in a car park, no one hurt", "expect": "auto_minor"},
]

def run_suite(classify) -> dict:
    results = {}
    for t in GOLDEN:
        out = classify(t["input"]).strip().lower()
        results[t["id"]] = (out == t["expect"])         # exact match after normalising
    passed = sum(results.values())
    return {"pass_rate": passed / len(GOLDEN), "failed": [k for k, v in results.items() if not v]}
```

[OFFICIAL ANTHROPIC DOCS] for exact-match grading on categorical tasks and balanced sets; the scenario is [EDUCATIONAL INFERENCE].

*Sources: SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

Pick the grader per dimension:
- Clear categorical or verifiable answer (label, test pass, DB state) → **code-based**.
- Open-ended quality (tone, helpfulness, rubric compliance) → **LLM judge** calibrated against humans (C05).
- Subjective, high-stakes or used to calibrate judges → **human**, sparingly.
- Multi-step agent → grade the **outcome** plus selected transcript constraints; partial credit.

[OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **More tasks, cheaper grading** beats fewer hand-graded tasks for signal; but vague tasks add noise however many you have. [OFFICIAL ANTHROPIC DOCS]
- **Path-checking** catches process violations but penalizes valid creative solutions. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Grade whether the agent called tools in the exact order" → usually wrong; grade outcomes. [OFFICIAL ANTHROPIC DOCS]
- "Eval only checks that the agent searches when it should" → one-sided; add should-not cases. [OFFICIAL ANTHROPIC DOCS]
- "Need hundreds of cases before starting" → start with 20–50 from real failures. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Grading the transcript's claim instead of the environment's outcome. [OFFICIAL ANTHROPIC DOCS]
- Shared state between trials inflating or deflating scores. [OFFICIAL ANTHROPIC DOCS]
- Using an LLM judge where exact match would do. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Task, trial, grader, transcript, outcome.
- Criteria: specific, measurable, achievable, relevant; multidimensional.
- Code > LLM > human, by speed and scalability; calibrate LLM graders.
- Start with 20–50 real-failure tasks; isolate trials.

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. Test of a good task? *Two experts would independently give the same verdict.*
2. 0% pass@100 on a frontier model usually means? *A broken task or grader.*

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A travel agent eval passes when the final message says "Your flight is booked". Production shows missing bookings. Fix the eval?
*Answer:* Grade the outcome: check that the reservation exists in the environment's database, not the transcript's claim.

**Check 2.** Scores jump between runs of the same agent on the same tasks; failures cluster on tasks run after a specific task. Likely cause?
*Answer:* Shared state between trials; start each trial from a clean environment.

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

## D5-C02 · Regression suites, CI/CD gates and release criteria

### What you need to know

The Exam Guide asks you to design **regression suites, CI/CD evaluation gates and release criteria for prompt, model and agent changes**. [EXAM GUIDE]

The tutorial treats evals as the AI-native equivalent of stage-gate QA: a suite that runs whenever the agent's configuration changes, non-interactively in CI, on a schedule and **on any change to CLAUDE.md, skills or hooks**, with configuration changes **gated on the results** and **each production incident** adding an eval. [LEARNING MODULE]

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### Why it matters

Prompts, skills, hooks and model IDs steer behavior as much as code does, so they deserve the same regression testing. The tutorial's example: trimming one CLAUDE.md line ("don't log request or response bodies") looked safe, but an eval caught Claude logging a whole response containing a customer's name and phone number before the change merged. [LEARNING MODULE]

*Sources: SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### Developer concepts

- **Regression vs capability evals:** regression evals should pass at nearly 100% (a drop means something broke); capability evals start low and measure progress. Capability tasks that saturate can graduate into the regression suite. [OFFICIAL ANTHROPIC DOCS]
- **pass@k vs pass^k:** pass@k (≥1 success in k trials) suits tools where one success is enough; pass^k (all k succeed) suits customer-facing agents that must be consistent. [OFFICIAL ANTHROPIC DOCS]
- **Statistics for comparisons** [OFFICIAL ANTHROPIC DOCS]:
  - Report the **standard error of the mean** and a 95% CI (mean ± 1.96 × SEM).
  - **Cluster** standard errors when questions are related (e.g. several on one passage); clustered SEs can be over 3× naive ones.
  - **Resample** answers per question and average to reduce within-question variance.
  - Compare models or prompts with **paired differences** on the same questions; question-score correlation of 0.3–0.7 between frontier models makes this a "free" variance reduction.
  - Use **power analysis** to choose how many questions are needed to detect the difference you care about.
- **Governance:** the pass-rate threshold is a merge check, runs are logged for comparison, and the team that owns the configuration change approves it. [LEARNING MODULE]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-stats-evals (OFFICIAL ANTHROPIC DOCS), SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### How it works

The tutorial's CI pattern [LEARNING MODULE]:
1. Each eval is a JSON file: `name`, `source`, `from` (commit to start from), `prompt`, `may_change` (allowed paths) and `checks` (commands).
2. A GitHub Actions workflow runs on pull requests touching `CLAUDE.md`, `.claude/**` or `evals/**`, and nightly by cron.
3. For each eval: create a worktree at `from`, remove `evals/` and `.claude/` from it, copy in the branch's `CLAUDE.md` and `.claude/` (the configuration under test), run `claude -p` with restricted `--allowedTools` and `--output-format json`.
4. A checker fails the run on an error result, on changes outside `may_change` (so the agent can't pass by editing the Makefile or checks), or on any failed check. Checks run from a copy made before any run.
5. Don't use `--bare` here: it skips CLAUDE.md, skills and hooks, which are what the suite tests.
6. The threshold here is every eval passing; a 20–50 eval suite may set a lower one.

*Sources: SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### Practical example

A release gate for a prompt or model change using paired differences on the same golden set:

```python
import math, statistics as st

def paired_gate(base: dict, cand: dict, max_drop=0.0, z=1.96):
    # base/cand: {task_id: mean score over resampled trials (0..1)}
    ids = sorted(base.keys() & cand.keys())
    diffs = [cand[i] - base[i] for i in ids]
    mean = st.fmean(diffs)
    se = st.stdev(diffs) / math.sqrt(len(diffs))
    lo, hi = mean - z * se, mean + z * se
    return {"mean_diff": mean, "ci95": (lo, hi),
            "ship": lo > -max_drop}   # ship only if a drop larger than max_drop is ruled out

# Plus hard gates: regression suite 100% (or agreed threshold), refusal rate and cost/task within budget.
```

[OFFICIAL ANTHROPIC DOCS] for SEM, 95% CI and paired differences; the gate rule is [EDUCATIONAL INFERENCE]. Cluster the SE if tasks share passages or scenarios.

*Sources: SRC-DOC-stats-evals (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

Release criteria for a change [EDUCATIONAL INFERENCE] built on [OFFICIAL ANTHROPIC DOCS] and [LEARNING MODULE]:
| Change | Must pass |
| --- | --- |
| Prompt, CLAUDE.md, skill, hook | Regression suite at threshold; paired comparison not worse beyond tolerance |
| Model upgrade (new pinned ID) | Full regression + capability suites; cost/latency per task; refusal rate; judge recalibration (C05) |
| Tool definition | Tool-selection eval (right tool, right arguments) |
| Agent loop / harness | Outcome-graded agent tasks with pass^k where consistency matters |

*Sources: SRC-T34-continuous-evals-in-ci (LEARNING MODULE), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-T34-creating-tools-that-claude-picks (LEARNING MODULE)*

### Alternatives and trade-offs

- **Run on every change** catches regressions early but costs API budget; some teams run offline on a cadence instead. [LEARNING MODULE]
- **Strict thresholds** (100%) prevent regressions but can block on flaky tasks; resample and fix flaky tasks rather than lowering the bar. [EDUCATIONAL INFERENCE]

*Sources: SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### Exam decision signals

- "Skill change merged without tests; behavior regressed" → CI eval on CLAUDE.md/skills/hooks, gated merge. [LEARNING MODULE]
- "New prompt scores 2 points higher on 40 questions; ship?" → check CI/paired difference and power. [OFFICIAL ANTHROPIC DOCS]
- "Customer-facing agent must be reliable every time" → pass^k. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-T34-continuous-evals-in-ci (LEARNING MODULE), SRC-DOC-stats-evals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Comparing two raw averages without error bars. [OFFICIAL ANTHROPIC DOCS]
- Naive SE on clustered questions, overstating significance. [OFFICIAL ANTHROPIC DOCS]
- Running evals with `--bare`, which skips the configuration under test. [LEARNING MODULE]
- Letting the agent see or edit the checks. [LEARNING MODULE]

*Sources: SRC-DOC-stats-evals (OFFICIAL ANTHROPIC DOCS), SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### Must-remember facts

- Run evals on changes to CLAUDE.md, skills and hooks; gate merges.
- Regression ≈100%; capability starts low.
- 95% CI = mean ± 1.96 × SEM; cluster; paired differences; power analysis.
- pass@k for "one success is enough", pass^k for consistency.

*Sources: SRC-T34-continuous-evals-in-ci (LEARNING MODULE), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-stats-evals (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. Which flag must the CI eval run avoid, and why? *`--bare`; it skips CLAUDE.md, skills and hooks.*
2. Why paired differences? *Same questions remove question-difficulty variance.*

*Sources: SRC-T34-continuous-evals-in-ci (LEARNING MODULE), SRC-DOC-stats-evals (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** Candidate prompt: 78% vs baseline 75% on 60 questions, 15 passages with 4 questions each. Naive 95% CI on the difference excludes zero. Ship?
*Answer:* Not yet. Questions cluster by passage, so clustered SEs can be much larger; recompute with clustered/paired analysis, resample trials, and check power.

**Check 2.** Where should a check script live so the agent under test can't weaken it?
*Answer:* Outside the run's checkout (copied before any run), with a stray-change check that fails runs touching files outside `may_change`.

*Sources: SRC-DOC-stats-evals (OFFICIAL ANTHROPIC DOCS), SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

## D5-C03 · Retrieval precision and groundedness metrics

### What you need to know

The Exam Guide includes **retrieval precision and groundedness metrics** in evaluation system design. [EXAM GUIDE] Measure retrieval and answer quality separately, because they fail separately (D4-C04). [EDUCATIONAL INFERENCE]

Anthropic's contextual retrieval work measured retrieval with **1 − recall@20**, the share of relevant chunks not retrieved in the top 20; contextual embeddings plus contextual BM25 cut that failure rate by 49%, and adding reranking by 67% (5.7% → 1.9%). [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS) · time-sensitive, verified 2026-12-08*

### Why it matters

An answer-accuracy score alone can't tell you whether to fix retrieval or generation. Separate metrics let you change one stage and see its effect. [EDUCATIONAL INFERENCE]

*Sources: SRC-EG-p06 (EXAM GUIDE)*

### Developer concepts

Retrieval metrics (need labelled relevant chunks per query) [EDUCATIONAL INFERENCE], with recall@k as used in [OFFICIAL ANTHROPIC DOCS]:
- **recall@k:** share of relevant chunks found in the top k.
- **precision@k:** share of the top k that are relevant (noise sent to the model).
- **MRR / rank of first relevant:** how high the first useful chunk appears.

Answer metrics:
- **Groundedness (faithfulness):** share of claims supported by retrieved sources. Anthropic's research-agent evals use groundedness checks (claims supported by sources), coverage checks (key facts an answer must include) and source-quality checks. [OFFICIAL ANTHROPIC DOCS]
- **Citation accuracy:** cited span actually supports the claim; native citations make this machine-checkable. [OFFICIAL ANTHROPIC DOCS]
- **Abstention quality:** answers "I don't know" when sources lack the answer, a documented hallucination control worth testing directly. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### How it works

1. Build a query set with labelled relevant chunk IDs (and some unanswerable queries).
2. Run retrieval only → recall@k, precision@k per query; aggregate.
3. Run end-to-end → for each answer, extract claims; check each against cited or retrieved text (code check for exact quotes, LLM judge for paraphrase); compute groundedness and citation accuracy.
4. Score unanswerable queries on correct abstention.
5. Track all metrics per release; a retrieval change should move retrieval metrics first.

[EDUCATIONAL INFERENCE] using [OFFICIAL ANTHROPIC DOCS] techniques.

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Practical example

```typescript
type Q = { id: string; relevant: Set<string>; retrieved: string[] };

function recallAtK(q: Q, k: number): number {
  const top = new Set(q.retrieved.slice(0, k));
  let hit = 0; q.relevant.forEach((id) => { if (top.has(id)) hit++; });
  return q.relevant.size ? hit / q.relevant.size : 1;
}
function precisionAtK(q: Q, k: number): number {
  const top = q.retrieved.slice(0, k);
  return top.length ? top.filter((id) => q.relevant.has(id)).length / top.length : 0;
}
// Groundedness: claims supported / claims made, from a judge or quote check per claim.
function groundedness(claims: { supported: boolean }[]): number {
  return claims.length ? claims.filter((c) => c.supported).length / claims.length : 1;
}
```

[EDUCATIONAL INFERENCE]; recall@k as the retrieval metric follows [OFFICIAL ANTHROPIC DOCS].

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

- Low recall@k → retrieval pipeline (contextual retrieval, hybrid search, reranking, chunking).
- High recall, low precision → reranking / smaller k; watch context noise.
- Good retrieval, low groundedness → generation: grounding instructions, quotes, citations.
- Poor abstention → allow "I don't know"; add unanswerable cases.

[EDUCATIONAL INFERENCE] built on [OFFICIAL ANTHROPIC DOCS].

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Larger k** raises recall but lowers precision and adds tokens. [EDUCATIONAL INFERENCE]
- **LLM-judged groundedness** handles paraphrase but needs calibration; exact-quote checks are cheap but miss paraphrase. [EDUCATIONAL INFERENCE]

*Sources: SRC-EG-p06 (EXAM GUIDE)*

### Exam decision signals

- "Which metric shows relevant chunks are missing?" → recall@k.
- "Answers cite sources that don't support them" → citation accuracy/groundedness, not recall.
- "Measure if the system says it doesn't know" → unanswerable test cases.

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Only measuring end-to-end accuracy. [EDUCATIONAL INFERENCE]
- No unanswerable queries, so hallucination under missing context goes unmeasured. [EDUCATIONAL INFERENCE]

*Sources: SRC-EG-p06 (EXAM GUIDE)*

### Must-remember facts

- Retrieval: recall@k, precision@k; answer: groundedness, citation accuracy, abstention.
- Contextual retrieval: −49% (−67% with reranking) top-20 failure rate.

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. 1 − recall@20 measures? *Relevant chunks missed in the top 20.*
2. Three checks for research-agent answers? *Groundedness, coverage, source quality.*

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** After adding reranking, recall@20 is flat but precision@5 rises and groundedness improves. Explain.
*Answer:* Reranking reordered what was already retrieved, putting relevant chunks higher and pushing noise out of the context the model uses, so answers are better supported.

**Check 2.** A RAG assistant scores 92% answer accuracy but confidently answers questions that have no source. Which eval gap?
*Answer:* No unanswerable cases; add them and score abstention.

*Sources: SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS)*

## D5-C04 · Keeping suites valid: contamination, saturation and coverage gaps

### What you need to know

The Exam Guide requires **maintaining suite validity over time against contamination, saturation and coverage gaps**. [EXAM GUIDE]

The tutorial frames evals as a **live suite**: as models improve, cases that once discriminated stop doing so, and new ones must be added from ongoing monitoring. [LEARNING MODULE] Anthropic's guidance adds: an eval at 100% tracks regressions but gives no signal for improvement; near saturation, large capability gains look like small score increases. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-T34-continuous-evals-in-ci (LEARNING MODULE), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Why it matters

A stale suite gives false confidence. Anthropic's 2025 postmortem notes its evaluations didn't capture the degradation users were reporting. [OFFICIAL ANTHROPIC DOCS] An eval that has leaked, saturated or misses real usage still reports green. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-postmortem-three-issues (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Saturation:** passes all solvable tasks; graduate to regression, add harder capability tasks. [OFFICIAL ANTHROPIC DOCS]
- **Contamination** [EDUCATIONAL INFERENCE]: eval content leaking into what the system under test sees, so scores reflect memory, not skill. In application evals the common forms are few-shot examples or prompts copied from eval cases, eval data in retrieval indexes, and the agent reading checks or history in its environment. Anthropic observed Claude gaining an unfair advantage by examining git history from previous trials [OFFICIAL ANTHROPIC DOCS], and the tutorial removes `evals/` from the run's checkout. [LEARNING MODULE]
- **Coverage gaps:** production traffic the suite doesn't represent; fill from bug trackers, support queues and production monitoring. [OFFICIAL ANTHROPIC DOCS]
- **Grader bugs and harness constraints:** Opus 4.5 initially scored 42% on CORE-Bench until rigid grading (penalizing "96.12" vs "96.124991…"), ambiguous specs and stochastic tasks were fixed; it then scored 95%. [OFFICIAL ANTHROPIC DOCS]
- **Bypass resistance:** passing should require solving the problem, not exploiting loopholes. [OFFICIAL ANTHROPIC DOCS]
- **Ownership:** dedicated evals teams own infrastructure; domain experts and product teams contribute tasks. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### How it works

A quarterly (or per-model-upgrade) suite health review [EDUCATIONAL INFERENCE] built on [OFFICIAL ANTHROPIC DOCS] and [LEARNING MODULE]:
1. **Saturation:** list tasks passing in every trial for N runs; move them to regression; add harder tasks.
2. **Coverage:** compare the suite's task mix with a sample of production traffic by intent/type; add tasks for under-covered segments and every recent incident.
3. **Contamination:** grep prompts, examples, skills and retrieval corpora for eval inputs; keep a held-out set never used for prompt tuning.
4. **Validity:** read transcripts of failures; fix grader bugs and ambiguous tasks.
5. **Leading/lagging indicators:** pass rate over time and time from incident to eval; regressions caught in CI vs found in production. [LEARNING MODULE]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### Practical example

Detecting contamination between eval inputs and prompt examples or a retrieval corpus:

```python
import hashlib, re
def norm(s): return re.sub(r"\s+", " ", s.lower()).strip()
def shingles(s, n=8):
    w = norm(s).split(); return {" ".join(w[i:i+n]) for i in range(max(1, len(w)-n+1))}

def overlap(eval_input: str, corpus_texts: list[str], threshold=0.5) -> bool:
    e = shingles(eval_input)
    return any(len(e & shingles(t)) / max(1, len(e)) >= threshold for t in corpus_texts)

leaks = [t["id"] for t in EVAL_TASKS
         if overlap(t["input"], FEW_SHOT_EXAMPLES + RAG_DOCS_SAMPLE)]
# Any leak: move the task to a 'contaminated' bucket and replace it from the held-out pool.
```

[EDUCATIONAL INFERENCE]. The shingle threshold is a tunable heuristic, not a documented standard.

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

| Symptom | Validity problem | Action |
| --- | --- | --- |
| Scores ~100% for months, users still complain | Saturation + coverage gap | Graduate to regression; add tasks from production failures |
| Sudden score jump after adding examples | Contamination | Remove overlap; use held-out set |
| Low scores, transcripts look correct | Grader bug / ambiguous task | Fix grader/spec |
| Agent passes by editing tests | Bypassable grader | Restrict changes; checks outside run |

[EDUCATIONAL INFERENCE] built on [OFFICIAL ANTHROPIC DOCS] and [LEARNING MODULE].

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-T34-continuous-evals-in-ci (LEARNING MODULE)*

### Alternatives and trade-offs

- **Refreshing tasks** keeps signal but breaks comparability with history; keep a frozen core for trend lines plus a rotating set. [EDUCATIONAL INFERENCE]
- **Open contribution** (PMs, CSMs adding tasks as PRs) improves coverage but needs review for ambiguity. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Don't take eval scores at face value until someone reads transcripts." [OFFICIAL ANTHROPIC DOCS]
- "Eval passes; production regresses" → coverage gap or saturation.
- "Few-shot examples were taken from the test set" → contamination.

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Treating a 100% suite as proof of quality. [OFFICIAL ANTHROPIC DOCS]
- Tuning prompts on the same set used to gate releases. [EDUCATIONAL INFERENCE]
- Blaming the model for low scores caused by rigid graders. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Live suite: add from monitoring and incidents; retire saturated discriminators.
- Contamination: keep eval content out of prompts, indexes and the run environment.
- Read transcripts; fix graders before blaming the agent.

*Sources: SRC-T34-continuous-evals-in-ci (LEARNING MODULE), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. CORE-Bench lesson? *Grader bugs/ambiguity took a score from 42% to 95% once fixed.*
2. What did Claude exploit in some internal evals? *Git history from previous trials.*

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A support bot's suite has been at 99–100% for six months; new complaints are about multi-language tickets. What do you change?
*Answer:* Coverage gap and saturation: graduate stable tasks to regression, add multilingual tasks sourced from complaints, and track their pass rate as a capability set.

**Check 2.** After the team "improved the prompt with real examples", pass rate jumped 15 points. What do you check?
*Answer:* Whether those examples came from the eval set (contamination); re-score on a held-out set.

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

## D5-C05 · LLM-as-judge engineering: rubrics, calibration, bias and drift

### What you need to know

Exam Guide skill area **LLM-as-Judge Engineering**: analyzing LLM-as-judge evaluator quality against **human-labeled data**, including **calibration, rubric design, bias and position effects, inter-rater reliability, and judge drift across model versions**. [EXAM GUIDE]

Documented Anthropic guidance: LLM graders are fast, flexible and scalable but must be **tested for reliability first**; use detailed, clear rubrics; ask for empirical or specific output (correct/incorrect, 1–5); have the grader reason first, with **thinking on**; calibrate closely with human experts; give the judge a way out ("Unknown"); grade each dimension with an **isolated judge**; once robust, use human review only occasionally. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Why it matters

A judge is a measuring instrument. If it disagrees with humans, favors one position or drifts when its model changes, every metric built on it is wrong, and teams "fix" the product to please the judge. [EDUCATIONAL INFERENCE]

*Sources: SRC-EG-p06 (EXAM GUIDE)*

### Developer concepts

- **Rubric design:** concrete pass/fail rules ("must mention X in the first sentence or it is incorrect"); one rubric per dimension; a constrained output format. [OFFICIAL ANTHROPIC DOCS]
- **Calibration vs human labels** [EDUCATIONAL INFERENCE]: label a sample with humans; compare judge vs human with agreement, precision/recall of "fail" verdicts and a confusion matrix; iterate on the rubric until divergence is small. Anthropic's guidance requires this calibration but doesn't prescribe a statistic. [OFFICIAL ANTHROPIC DOCS]
- **Inter-rater reliability** [EDUCATIONAL INFERENCE]: measure human-human agreement first (e.g. Cohen's kappa for two raters, Krippendorff's alpha for more). It sets the ceiling: a judge can't be expected to agree with humans more than humans agree with each other. Anthropic notes inter-rater disagreement in human grading requires reconciliation. [OFFICIAL ANTHROPIC DOCS]
- **Bias and position effects** [EDUCATIONAL INFERENCE; Source gap: no Anthropic doc found that quantifies judge biases]: in pairwise comparisons judges can prefer the first or second answer; they can also favor longer answers or a particular style. Mitigate by swapping order and requiring consistent verdicts, scoring absolute rubrics instead of pairwise where possible, and blinding model identity.
- **Judge drift** [EDUCATIONAL INFERENCE]: changing the judge's model ID or prompt changes the instrument. Pin the judge model ID (every Claude API model ID is a pinned snapshot [OFFICIAL ANTHROPIC DOCS]), version the judge prompt, and re-run calibration before switching.

*Sources: SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-models-overview (OFFICIAL ANTHROPIC DOCS)*

### How it works

Judge lifecycle [EDUCATIONAL INFERENCE] built on [OFFICIAL ANTHROPIC DOCS]:
1. Write a dimension-specific rubric with a constrained verdict and an "Unknown" option.
2. Collect 100–300 outputs; have 2+ humans label a subset; compute human-human agreement.
3. Run the judge; compute judge-human agreement per dimension; read disagreements; refine the rubric.
4. Test position bias (pairwise: swap order) and length sensitivity (pad answers without changing content).
5. Freeze: pin judge model ID and prompt version; store the calibration set.
6. On any judge change or quarterly: re-run calibration; compare with the frozen baseline before trusting new scores.

*Sources: SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Practical example

An isolated, rubric-based judge with thinking, a way out, and an order-swap check for pairwise use:

```python
import anthropic, json
client = anthropic.Anthropic()
JUDGE_MODEL = "claude-opus-5-5"     # pinned; changing it requires recalibration
RUBRIC_V = "tone-v3"

def judge_tone(reply: str) -> str:
    r = client.messages.create(
        model=JUDGE_MODEL, max_tokens=2000,
        thinking={"type": "adaptive"},
        system=("Grade ONLY tone for a customer-service reply. PASS if empathetic and professional, "
                "with no blame on the customer. FAIL otherwise. If you cannot tell, answer UNKNOWN. "
                "Reply with exactly one word: PASS, FAIL or UNKNOWN."),
        messages=[{"role": "user", "content": f"<reply>{reply}</reply>"}])
    return next(b.text for b in r.content if b.type == "text").strip()

def pairwise_consistent(judge_pair, a: str, b: str) -> str | None:
    first, second = judge_pair(a, b), judge_pair(b, a)   # returns "1" or "2"
    if first == "1" and second == "2": return "a"
    if first == "2" and second == "1": return "b"
    return None   # order-dependent verdict: count as a tie and log it as position bias
```

Rubric, constrained output, thinking and "Unknown" are [OFFICIAL ANTHROPIC DOCS]; the order-swap check is [EDUCATIONAL INFERENCE]. Check the current thinking parameter options for your model before copying.

*Sources: SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

- Judge-human agreement near the human-human agreement level → usable; sample-audit occasionally.
- Agreement well below → refine rubric, split dimensions, add examples, or use code/human graders for that dimension.
- Verdict flips when order swaps → position bias; use order-swapped consensus or absolute scoring.
- Planning to change the judge model → recalibrate on the stored set before comparing scores across the change.

[EDUCATIONAL INFERENCE] built on [OFFICIAL ANTHROPIC DOCS].

*Sources: SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **One judge for all dimensions** is cheaper but less reliable than **isolated judges** per dimension. [OFFICIAL ANTHROPIC DOCS]
- **Thinking on** improves judgment on complex criteria but costs tokens and latency. [OFFICIAL ANTHROPIC DOCS]
- **Stronger judge model** may agree better with humans but costs more; validate rather than assume. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Judge scores jumped after upgrading the judge model; product unchanged" → judge drift; recalibrate.
- "Judge prefers whichever answer is shown first" → position bias; swap and require consistency.
- "How do you know the judge is good?" → agreement with human-labeled data, bounded by human-human agreement.

*Sources: SRC-EG-p06 (EXAM GUIDE)*

### Common traps

- Vague rubrics ("rate quality 1–10"), which produce inconsistent judgments. [OFFICIAL ANTHROPIC DOCS]
- No "Unknown" option, so the judge guesses. [OFFICIAL ANTHROPIC DOCS]
- Comparing scores across judge versions as if the instrument were unchanged. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Clear rubric, constrained verdict, thinking on, "Unknown" way out, isolated judge per dimension.
- Calibrate against humans; human-human agreement is the ceiling.
- Swap order for pairwise; pin and version the judge.

*Sources: SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Quick recall

1. Two documented ways to make a judge more reliable? *Detailed rubrics; reasoning with thinking on (also: "Unknown", isolated dimensions).*
2. Why measure human-human agreement first? *It's the ceiling for judge-human agreement.*

*Sources: SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** Two support leads agree on 70% of tone labels; the judge agrees with them 68% of the time. The team wants 90% judge-human agreement. Advice?
*Answer:* The judge is near the human ceiling; first tighten the rubric so humans agree more, then re-measure the judge.

**Check 2.** A pairwise judge picks "Response A" 71% of the time regardless of which system produced it. Fix?
*Answer:* Position bias: run both orders and count only consistent verdicts (or score each answer against an absolute rubric).

*Sources: SRC-EG-p06 (EXAM GUIDE)*

## D5-C06 · Online quality measurement: sampling, A/B tests, feedback and metric choice

### What you need to know

Exam Guide skill area **Online Quality Measurement**: analyzing quality on live production traffic using **live-traffic sampling, A/B testing, feedback loops, and metric selection matched to task type (extraction, generation, agentic, retrieval-grounded)**. [EXAM GUIDE]

Anthropic positions online methods alongside offline evals [OFFICIAL ANTHROPIC DOCS]:
| Method | Strength | Weakness |
| --- | --- | --- |
| Production monitoring | Real behavior at scale; ground truth | Reactive; needs instrumentation |
| A/B testing | Measures real user outcomes | Slow (days/weeks), needs traffic; little "why" |
| User feedback | Surfaces unanticipated problems with real examples | Relies on users to catch issues |
| Manual transcript review | Builds intuition; catches subtle issues | Reviewer fatigue; qualitative |
| Systematic human studies | Gold-standard judgments; calibrates graders | Expensive, slow |

*Sources: SRC-EG-p06 (EXAM GUIDE), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Why it matters

No single layer catches everything (the "Swiss cheese" model): automated evals run pre-launch and in CI, production monitoring catches drift and real-world failures after launch, A/B tests validate significant changes, and feedback plus transcript review fill the gaps. [OFFICIAL ANTHROPIC DOCS] Anthropic's 2025 postmortem commits to running evals continuously on true production systems and to better ways of using user feedback. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-postmortem-three-issues (OFFICIAL ANTHROPIC DOCS)*

### Developer concepts

- **Live-traffic sampling** [EDUCATIONAL INFERENCE]: sample a fixed percentage of production requests (stratified by feature, tenant, model and prompt version) and run offline graders or judges asynchronously. Respect content-capture settings: under metadata-only telemetry you may need explicit consent or redaction (D3).
- **A/B testing** [OFFICIAL ANTHROPIC DOCS + EDUCATIONAL INFERENCE]: randomize users (not requests, when sessions matter) to variants; pre-register the primary metric and the sample size (power analysis); analyze with confidence intervals. Anthropic notes A/B tests measure outcomes like retention and task completion but take days or weeks.
- **Feedback loops** [OFFICIAL ANTHROPIC DOCS]: explicit signals (thumbs-down, bug reports) carry real examples; triage constantly; convert failures into eval tasks; sample transcripts weekly.
- **Grader score bands** in production can feed the control bands from D3. [LEARNING MODULE]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-DOC-stats-evals (OFFICIAL ANTHROPIC DOCS), SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)*

### How it works

**Metric selection by task type** [EDUCATIONAL INFERENCE] built on [OFFICIAL ANTHROPIC DOCS] metric examples:

| Task type | Primary online metrics | Grader |
| --- | --- | --- |
| **Extraction / classification** | Field-level accuracy, F1, schema-valid rate, human correction rate | Code against sampled human labels |
| **Generation** (summaries, replies) | Rubric pass rate (tone, coverage, policy), edit distance of human edits, thumbs-down rate | Calibrated LLM judge + sampled human review |
| **Agentic** | Task completion (outcome state), pass^k on replayed tasks, turns/cost per task, escalation rate | State checks + transcript constraints |
| **Retrieval-grounded** | Groundedness, citation accuracy, abstention rate, no-answer rate | Quote/citation checks + judge |

Plus operational metrics for all: latency, cost per task, refusal rate, error rate.

*Sources: SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS), SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Practical example

Sampling live traffic for asynchronous grading without blocking the request path:

```typescript
const SAMPLE_RATE = 0.02; // 2% of eligible traffic

export async function handle(req: ClaimRequest) {
  const resp = await summarize(req);                // normal path
  if (req.consentToQualityReview && Math.random() < SAMPLE_RATE) {
    await queue.publish("quality-samples", {
      feature: "claims_summary",
      model: resp.model,
      promptVersion: PROMPT_VERSION,
      input: redactPII(req.text),
      output: redactPII(resp.text),
      ts: Date.now(),
    });                                              // graded later by judge workers
  }
  return resp;
}
```

[EDUCATIONAL INFERENCE]. The sampling rate is illustrative; size it to the precision you need (C02 power analysis) and to judge cost.

*Sources: SRC-DOC-stats-evals (OFFICIAL ANTHROPIC DOCS)*

### Decision framework

- Pre-launch / every change → offline evals in CI.
- Post-launch, continuous → monitoring + sampled grading + feedback triage.
- Significant change with enough traffic → A/B test on user outcomes.
- Subjective quality or judge calibration → periodic human study.

[OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Alternatives and trade-offs

- **Higher sampling** gives tighter estimates but more judge cost and privacy exposure. [EDUCATIONAL INFERENCE]
- **A/B tests** show real outcomes but are slow and need traffic; offline evals are fast but can miss real usage. [OFFICIAL ANTHROPIC DOCS]
- **Explicit feedback** is rich but sparse and biased toward unhappy users. [EDUCATIONAL INFERENCE]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Exam decision signals

- "Measure whether a new prompt improves task completion for real users" → A/B test with pre-set metric and sample size.
- "Extraction pipeline quality in production" → field-level accuracy on sampled, human-labeled items, not a generic judge score.
- "Agent quality" → outcome-based completion, not message tone.

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Common traps

- Using one metric (e.g. thumbs-up rate) for every task type. [EDUCATIONAL INFERENCE]
- Peeking at A/B results daily and stopping early on noise. [EDUCATIONAL INFERENCE]
- Relying mainly on users to catch issues. [OFFICIAL ANTHROPIC DOCS]

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Must-remember facts

- Layers: offline evals, monitoring, A/B, feedback, transcript review, human studies.
- Match metric to task type: extraction, generation, agentic, retrieval-grounded.
- Sample live traffic asynchronously, within privacy settings.

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS), SRC-EG-p06 (EXAM GUIDE)*

### Quick recall

1. Main downside of A/B tests? *Slow; need traffic; little "why".*
2. Agentic primary metric? *Task completion judged on outcome state.*

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

### Knowledge checks

**Check 1.** A team wants to know whether a new model improves an invoice-extraction service in production. Which metric and method?
*Answer:* Field-level accuracy (and human correction rate) on a stratified sample of production invoices labeled by humans, comparing models via a randomized split; plus cost and latency per document.

**Check 2.** Thumbs-down rate fell after a release but support tickets rose. What do you conclude?
*Answer:* Explicit feedback is sparse and biased; don't rely on one signal. Investigate with sampled transcript review and outcome metrics.

*Sources: SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)*

