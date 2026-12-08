# CCDV-P Phase 4 review copy: D5 Evaluation Engineering and Quality Assurance questions

Generated from `data/questions.json`. The JSON is the source of truth. All questions are original and have status **draft** until approved; none is an Exam Guide sample item.

**18 questions.** Difficulty: {'intermediate': 10, 'foundation': 2, 'advanced': 6}. Type: {'single': 16, 'multiple': 2}. Correct-answer positions (single-answer): {'A': 4, 'B': 4, 'C': 4, 'D': 4}. Hinge on time-sensitive facts (kept out of scored mocks): 0.


## D5-C01 Designing offline eval suites: success criteria, golden sets and graders


### Q-D5-0001 (intermediate, Choose ONE)

A team is building an eval for an agent that updates customer records through several tools. A draft grader checks that the agent called `lookup_customer`, then `validate_address`, then `update_record`, in that exact order.

**What is the better grading approach?**

- **A.** Keep the exact-order check and add more allowed orders as the agent finds new ones.
- **B.** Grade the agent's final message, which states whether the record was updated correctly.
- **C.** Grade the outcome in the environment (is the record correct?), plus key constraints.
- **D.** Use an LLM judge to rate the overall quality of the transcript from 1 to 10.

<details><summary>Answer: C</summary>

- ❌ **A**: This keeps penalising valid alternative paths and needs constant maintenance.
- ❌ **B**: Grading the transcript's claim instead of the actual outcome rewards confident but wrong reports.
- ✅ **C**: Agents often find valid paths you did not anticipate. Grade what they produced, with selected transcript constraints where they matter.
- ❌ **D**: A vague 1-10 rating is inconsistent, and a code check on the record is more reliable here.

**Explanation.** Grade outcomes, not exact paths. Check the environment's state with code where possible and add transcript constraints only where needed.

**Developer decision.** Choosing what an agent eval should grade.

**Exam lesson.** Exact tool order is usually the wrong target; grade outcomes.

**Sources.** SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D5-0002 (foundation, Choose ONE)

A team wants to start evaluating a new support agent, but believes it needs several hundred labelled cases before it can begin.

**What does Anthropic's guidance recommend?**

- **A.** Start with 20 to 50 tasks drawn from real failures, and grow the suite over time.
- **B.** Wait until production has run for a quarter so there is enough data to label.
- **C.** Generate several hundred synthetic cases with an LLM before writing any real ones.
- **D.** Use a public benchmark instead, since it already has hundreds of labelled cases.

<details><summary>Answer: A</summary>

- ✅ **A**: A small set of real failure cases is enough to start, and the suite grows from monitoring and incidents.
- ❌ **B**: Waiting leaves the agent unmeasured during its riskiest period.
- ❌ **C**: Synthetic cases can help later, but real failures are the recommended starting point.
- ❌ **D**: Public benchmarks rarely match your task and success criteria.

**Explanation.** Begin evaluation early with 20 to 50 real-failure tasks. Isolate trials so state does not leak between them.

**Developer decision.** Getting an eval programme started.

**Exam lesson.** Start with 20-50 tasks from real failures.

**Sources.** SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D5-0003 (advanced, Choose 2)

An eval for a research agent checks only that the agent runs a web search on questions that need current data. Scores are excellent, yet in production the agent searches the web for nearly every question, adding cost and latency.

**Which TWO changes improve the suite?**

- **A.** Replace the code check with an LLM judge that decides whether searching was wise.
- **B.** Raise the pass threshold on the existing should-search cases to 100 percent.
- **C.** Let trials share a browser cache so repeated searches are faster in the eval.
- **D.** Add should-not cases, where searching is unnecessary and should be penalised.
- **E.** Track cost and latency per task alongside correctness in the suite's report.

<details><summary>Answer: D, E</summary>

- ❌ **A**: A deterministic label (should search or not) is better graded with code.
- ❌ **B**: The problem is what is tested, not the threshold.
- ❌ **C**: Shared state between trials distorts results.
- ✅ **D**: A one-sided eval rewards over-triggering. Balanced suites test both when to act and when not to.
- ✅ **E**: Multidimensional success criteria catch regressions that a correctness-only score hides.

**Explanation.** Success criteria should be multidimensional, and test sets should cover both when a behaviour should and should not happen.

**Developer decision.** Designing balanced, multidimensional eval suites.

**Exam lesson.** One-sided evals reward over-triggering; add should-not cases.

**Sources.** SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS); SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS)

</details>


## D5-C02 Regression suites, CI/CD gates and release criteria


### Q-D5-0004 (intermediate, Choose ONE)

A developer merged a change to a shared skill without running anything. The team's coding agent then began producing code that violated the team's API conventions.

**What process change prevents this?**

- **A.** Run the evals with `--bare` in CI so they start faster and cost less per run.
- **B.** Ask reviewers to read every skill change more carefully before approving it.
- **C.** Let the agent update the eval checks when its behaviour legitimately changes.
- **D.** Run the evals in CI on CLAUDE.md, skill and hook changes, and gate the merges.

<details><summary>Answer: D</summary>

- ❌ **A**: `--bare` skips CLAUDE.md, skills and hooks, which are exactly what is under test.
- ❌ **B**: Human review helps but does not measure the behaviour change.
- ❌ **C**: An agent that can edit its checks can pass by changing them.
- ✅ **D**: Configuration that shapes agent behaviour needs the same CI gate as code.

**Explanation.** Evaluate CLAUDE.md, skills and hooks in CI and gate merges, because they change behaviour as much as code does.

**Developer decision.** Gating configuration changes on evals.

**Exam lesson.** Skill change merged without tests → CI eval on config, gated merge.

**Sources.** SRC-T34-continuous-evals-in-ci (LEARNING MODULE)

</details>


### Q-D5-0005 (advanced, Choose ONE)

A new prompt scores 78% on a 40-question eval versus 76% for the current prompt. Several questions share the same source documents. A product manager wants to ship today based on the 2-point gain.

**What is the right analysis before deciding?**

- **A.** Rerun both prompts once more and ship if the new one wins again on the same 40.
- **B.** Per-question paired differences, clustered errors and a confidence interval.
- **C.** Ship it, because any improvement in the average score is evidence of a better prompt.
- **D.** Use a naive standard error over all 40 questions, treating them as independent.

<details><summary>Answer: B</summary>

- ❌ **A**: A second noisy comparison does not establish significance.
- ✅ **B**: A 2-point gain on 40 related questions may be noise. Paired, clustered analysis with a confidence interval shows whether it is real.
- ❌ **C**: Raw averages without error bars can mislead, especially on small, clustered sets.
- ❌ **D**: Questions sharing documents are clustered; naive errors overstate significance.

**Explanation.** Anthropic's eval statistics guidance: report confidence intervals, cluster related questions, use paired differences, and plan sample size with power analysis.

**Developer decision.** Making release decisions from noisy eval results.

**Exam lesson.** Small score gains need paired, clustered confidence intervals.

**Sources.** SRC-DOC-stats-evals (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D5-0006 (intermediate, Choose ONE)

A bank's customer-facing agent must handle a funds-transfer task correctly every time it is asked, not just once in several attempts.

**Which metric fits this requirement?**

- **A.** Average score across all trials, which balances consistency and capability equally.
- **B.** pass@k: the chance that at least one of k trials succeeds, which measures capability.
- **C.** pass^k: the probability that all k trials succeed, which measures consistency.
- **D.** The single best trial's score, which shows the agent's peak performance on the task.

<details><summary>Answer: C</summary>

- ❌ **A**: An average can look good while individual users still hit failures.
- ❌ **B**: pass@k fits tasks where one success is enough, such as generating candidate solutions.
- ✅ **C**: pass^k measures how often an agent succeeds every time, which matches customer-facing reliability needs.
- ❌ **D**: Peak performance says nothing about reliability.

**Explanation.** pass@k suits "one success is enough"; pass^k suits "must work every time".

**Developer decision.** Choosing reliability metrics for agent evals.

**Exam lesson.** Customer-facing consistency → pass^k.

**Sources.** SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D5-0007 (advanced, Choose ONE)

A team is upgrading its production model to a new pinned version. Its CI suite currently gates only prompt changes with a regression set.

**What should the release criteria for the model upgrade include?**

- **A.** Only the regression suite, since the model ID change does not alter any prompts or tools.
- **B.** Full regression and capability suites, cost, latency, refusals, judge recalibration.
- **C.** Only a tool-selection eval, because tool behaviour changes most often between models.
- **D.** A week of production traffic on the new model, then a review of user complaints.

<details><summary>Answer: B</summary>

- ❌ **A**: Model changes alter behaviour even with identical prompts.
- ✅ **B**: A model upgrade can change quality, cost, latency, refusals and even how LLM judges score, so each needs checking.
- ❌ **C**: Tool selection matters but is only one of several dimensions that can change.
- ❌ **D**: Relying on users to find issues is the weakest detection layer.

**Explanation.** Release criteria scale with the change. Model upgrades need full regression and capability suites, cost and latency per task, refusal rate, and recalibrated judges.

**Developer decision.** Defining release criteria by type of change.

**Exam lesson.** Model upgrade → full suites, cost/latency, refusals, judge recalibration.

**Sources.** SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS); SRC-T34-continuous-evals-in-ci (LEARNING MODULE)

</details>


## D5-C03 Retrieval precision and groundedness metrics


### Q-D5-0008 (foundation, Choose ONE)

A RAG team wants a metric showing whether relevant passages are making it into the set of chunks passed to the model.

**Which metric should they track?**

- **A.** End-to-end accuracy: whether the final answer matches the reference answer.
- **B.** Precision@k: the share of the top k retrieved chunks that are actually relevant.
- **C.** Groundedness: whether each claim in the answer is supported by the retrieved text.
- **D.** Recall@k: the share of relevant passages found among the top k retrieved.

<details><summary>Answer: D</summary>

- ❌ **A**: This mixes retrieval and generation, so it cannot show which one failed.
- ❌ **B**: Precision shows noise in what was retrieved, not whether relevant chunks were missed.
- ❌ **C**: Groundedness measures the answer, not the retrieval step.
- ✅ **D**: Recall@k measures whether relevant chunks are retrieved at all within the top k.

**Explanation.** Measure retrieval and answers separately: recall@k and precision@k for retrieval; groundedness, citation accuracy and abstention for answers.

**Developer decision.** Picking stage-specific retrieval metrics.

**Exam lesson.** Relevant chunks missing → recall@k.

**Sources.** SRC-DOC-contextual-retrieval (OFFICIAL ANTHROPIC DOCS); SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D5-0009 (intermediate, Choose ONE)

A legal assistant retrieves the right passages (recall@10 is high), but reviewers find answers that cite passages which do not support the claims made.

**What should the team measure and fix?**

- **A.** Citation accuracy and groundedness, then tighten grounding with quotes and citations.
- **B.** Recall@20 instead of recall@10, to make sure even more relevant passages are retrieved.
- **C.** Precision@10, then add a reranker to remove irrelevant chunks from the retrieved set.
- **D.** End-to-end accuracy against reference answers, and switch to a larger embedding model.

<details><summary>Answer: A</summary>

- ✅ **A**: Retrieval is working; the failure is in how answers use and cite sources.
- ❌ **B**: Recall is already high; widening k does not fix unsupported citations.
- ❌ **C**: Precision may matter, but the observed problem is claims not supported by their citations.
- ❌ **D**: Embeddings affect retrieval, which is not the failing stage.

**Explanation.** Good retrieval with poor groundedness points to the generation stage: grounding instructions, quote-first, and native citations.

**Developer decision.** Mapping metric results to the failing stage.

**Exam lesson.** Answers cite unsupporting sources → groundedness/citation accuracy, not recall.

**Sources.** SRC-DOC-citations (OFFICIAL ANTHROPIC DOCS); SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D5-0010 (intermediate, Choose ONE)

A product team wants to know whether its policy assistant says "I don't know" when the knowledge base contains no answer, instead of inventing one.

**What should they add to the eval suite?**

- **A.** A judge that rates how confident each answer sounds on a five-point scale.
- **B.** A check that every answer includes at least one citation to the knowledge base.
- **C.** Unanswerable questions whose correct outcome is an honest abstention.
- **D.** More answerable questions in areas where the knowledge base is thin.

<details><summary>Answer: C</summary>

- ❌ **A**: Confidence of tone is not the same as correctly abstaining.
- ❌ **B**: An assistant could cite something irrelevant rather than abstain.
- ✅ **C**: Without unanswerable cases, hallucination under missing context is never measured.
- ❌ **D**: These test coverage, not whether the assistant abstains when there is no answer.

**Explanation.** Abstention is its own metric. Include unanswerable queries and allow "I don't know" in the prompt.

**Developer decision.** Measuring abstention behaviour.

**Exam lesson.** Measure whether the system says it doesn't know → unanswerable cases.

**Sources.** SRC-DOC-reduce-hallucinations (OFFICIAL ANTHROPIC DOCS)

</details>


## D5-C04 Keeping suites valid: contamination, saturation and coverage gaps


### Q-D5-0011 (intermediate, Choose ONE)

An eval suite has scored about 100% for six months. Meanwhile, users report new types of failures that the suite never shows.

**What should the team do?**

- **A.** Graduate the saturated tasks to regression and add new ones from production failures.
- **B.** Raise the pass threshold so the suite becomes harder to pass on the same tasks.
- **C.** Treat the 100% score as proof of quality and ask users for more detailed bug reports.
- **D.** Delete the suite and rely on A/B tests in production for quality measurement.

<details><summary>Answer: A</summary>

- ✅ **A**: A saturated suite no longer discriminates. Keep it as a regression guard and add tasks from monitoring and incidents.
- ❌ **B**: The same tasks still miss the new failure types.
- ❌ **C**: A perfect score on an outdated suite is not proof of quality.
- ❌ **D**: Offline regression protection is still valuable; it needs new tasks, not removal.

**Explanation.** Suites saturate. Move saturated tasks to regression and keep adding discriminating tasks from production.

**Developer decision.** Keeping an eval suite useful over time.

**Exam lesson.** ~100% for months while users complain → saturation and coverage gap.

**Sources.** SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D5-0012 (advanced, Choose ONE)

After a developer added ten few-shot examples to a prompt, the eval score jumped from 71% to 93%. A reviewer notices that several examples are near-copies of eval questions.

**What is the problem, and the fix?**

- **A.** Saturation: the suite is now too easy and needs harder questions.
- **B.** Contamination: remove the overlap and re-measure on a held-out set.
- **C.** Nothing; few-shot examples are expected to raise scores by this much.
- **D.** Grader bias: the judge prefers answers that follow a few-shot format.

<details><summary>Answer: B</summary>

- ❌ **A**: The jump comes from overlap with the test items, not from the suite becoming too easy.
- ✅ **B**: Eval content leaking into prompts inflates scores. Keep eval items out of prompts, indexes and the run environment.
- ❌ **C**: A gain driven by test overlap will not generalise to production.
- ❌ **D**: The examples mirror the questions themselves; that is contamination.

**Explanation.** Contamination makes scores meaningless. Keep test content out of prompts and retrieval indexes, and confirm gains on held-out data.

**Developer decision.** Protecting eval validity.

**Exam lesson.** Examples taken from the test set → contamination.

**Sources.** SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D5-0013 (intermediate, Choose ONE)

An agent scores 45% on a coding eval. When an engineer reads the transcripts, most failing runs look correct; the grader expects an exact output string, while the agent prints equivalent output with different whitespace.

**What should the team do?**

- **A.** Keep the score as is, since strict graders keep the bar high for production.
- **B.** Change the prompt so the agent always prints the exact string the grader expects.
- **C.** Switch to a stronger model and rerun, since 45% suggests a capability gap.
- **D.** Fix the grader so it accepts equivalent output, then rerun the eval.

<details><summary>Answer: D</summary>

- ❌ **A**: A grader that fails correct output measures formatting, not capability.
- ❌ **B**: This teaches the agent to fit a grader bug instead of fixing the measurement.
- ❌ **C**: The transcripts show the agent is mostly right; the score reflects the grader.
- ✅ **D**: Read transcripts before trusting scores. A rigid grader can make a capable agent look bad.

**Explanation.** Don't take eval scores at face value until someone reads transcripts. Fix graders before blaming the agent.

**Developer decision.** Separating grader defects from agent defects.

**Exam lesson.** Low scores but transcripts look correct → grader bug.

**Sources.** SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)

</details>


## D5-C05 LLM-as-judge engineering: rubrics, calibration, bias and drift


### Q-D5-0014 (intermediate, Choose ONE)

In a pairwise comparison, an LLM judge prefers whichever response is shown first in noticeably more cases than expected.

**What is the best mitigation?**

- **A.** Always show the newer system's answer first so that any bias favours the change being tested.
- **B.** Use a larger judge model, because position bias only affects smaller models.
- **C.** Judge each pair in both orders and accept only consistent verdicts, or score absolutely.
- **D.** Ask the judge to ignore the order in which answers appear in the prompt.

<details><summary>Answer: C</summary>

- ❌ **A**: This builds bias into the result rather than removing it.
- ❌ **B**: Larger judges can still show position bias; the mitigation is procedural.
- ✅ **C**: Position bias is handled by swapping the order and requiring consistency, or avoiding pairwise judging.
- ❌ **D**: An instruction does not reliably remove a bias; order swapping does.

**Explanation.** LLM judges can show position, length and style biases. Order-swapped consensus or absolute scoring reduces position bias.

**Developer decision.** Engineering pairwise judges.

**Exam lesson.** Judge prefers whichever answer comes first → swap order, require consistency.

**Sources.** SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D5-0015 (advanced, Choose ONE)

A team upgraded its LLM judge to a newer model. Overnight, scores for an unchanged product rose by 6 points.

**What should the team conclude and do?**

- **A.** The product improved, because the newer judge understands quality better than the old one.
- **B.** Average the old and new judges' scores to smooth over the change in the trend line.
- **C.** Remove the judge and switch to exact-match grading for all dimensions.
- **D.** The instrument changed: recalibrate the judge on stored human labels before comparing.

<details><summary>Answer: D</summary>

- ❌ **A**: The product did not change, so the score shift comes from the judge.
- ❌ **B**: Averaging two uncalibrated instruments does not make either trustworthy.
- ❌ **C**: Exact match cannot grade open-ended quality; the fix is calibration.
- ✅ **D**: A judge upgrade is a measurement change. Pin and version judges, and recalibrate against human-labelled data.

**Explanation.** Judges drift when their model changes. Version the judge, recalibrate on a stored human-labelled set, and avoid comparing scores across judge versions.

**Developer decision.** Managing judge drift.

**Exam lesson.** Judge scores jumped after a judge upgrade with no product change → recalibrate.

**Sources.** SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS); SRC-DOC-models-overview (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D5-0016 (intermediate, Choose ONE)

A team's judge rubric reads "Rate the quality of this answer from 1 to 10." Two runs of the same judge on the same answers disagree often, and human reviewers disagree with it.

**Which change will improve the judge most?**

- **A.** Ask the judge for a longer justification before the score on each answer it grades.
- **B.** A specific rubric per dimension, a constrained verdict, and an "Unknown" option.
- **C.** Average three runs of the same vague rubric to reduce the variance in the scores.
- **D.** Switch to a 1-100 scale so the judge can express finer differences in quality.

<details><summary>Answer: B</summary>

- ❌ **A**: Reasoning can help, but it does not fix a vague rubric.
- ✅ **B**: Clear, specific rubrics with constrained outputs and a way out produce consistent, calibratable judgments.
- ❌ **C**: Averaging reduces noise but leaves the judge measuring an undefined quality.
- ❌ **D**: A finer scale on a vague rubric increases inconsistency.

**Explanation.** Good judges have clear rubrics, constrained verdicts, an "Unknown" option, thinking enabled, and one dimension per judge, and are calibrated against humans.

**Developer decision.** Writing rubrics that make LLM judges reliable.

**Exam lesson.** Vague 1-10 rubrics produce inconsistent judgments.

**Sources.** SRC-DOC-develop-tests (OFFICIAL ANTHROPIC DOCS); SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)

</details>


## D5-C06 Online quality measurement: sampling, A/B tests, feedback and metric choice


### Q-D5-0017 (intermediate, Choose ONE)

A product team wants to know whether a new onboarding prompt increases the share of users who complete setup. They plan to check the dashboard each morning and stop the test as soon as the new prompt looks ahead.

**What is wrong with this plan?**

- **A.** Peeking and stopping early on noise; fix metric and sample size first.
- **B.** The test should run on all users at once to reach significance faster.
- **C.** A/B tests cannot measure prompt changes; use an offline eval instead.
- **D.** The metric should be thumbs-up rate, which works for every type of task.

<details><summary>Answer: A</summary>

- ✅ **A**: Stopping when results first look good inflates false positives. Define the metric and sample size before starting.
- ❌ **B**: That removes the control group the comparison depends on.
- ❌ **C**: A/B tests are the right tool for user-outcome effects of a significant change.
- ❌ **D**: No single metric fits every task; setup completion is the outcome they care about.

**Explanation.** A/B tests need a pre-set metric and sample size. Daily peeking with early stopping produces false wins.

**Developer decision.** Running online experiments correctly.

**Exam lesson.** Peeking at A/B results and stopping early on noise is a trap.

**Sources.** SRC-DOC-stats-evals (OFFICIAL ANTHROPIC DOCS); SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS)

</details>


### Q-D5-0018 (advanced, Choose 2)

An invoice-extraction pipeline is live. Leadership asks for a production quality metric. One engineer proposes a generic LLM judge score of "overall quality".

**Which TWO measures fit this task best?**

- **A.** A generic judge's 1-10 overall quality score on every document processed.
- **B.** Field-level accuracy on a sample of live documents, labelled by humans.
- **C.** Ongoing monitoring with sampled grading, plus triage of user corrections.
- **D.** Tone and helpfulness ratings of the pipeline's output messages.
- **E.** Thumbs-up rate from the finance staff who use the extracted data.

<details><summary>Answer: B, C</summary>

- ❌ **A**: A vague score does not show which fields are wrong.
- ✅ **B**: Extraction quality is measured per field against ground truth, not by a generic score.
- ✅ **C**: Online layers (monitoring, sampled grading, feedback) catch issues offline evals miss.
- ❌ **D**: Tone is not a property of extracted fields.
- ❌ **E**: Feedback is useful but sparse and not field-specific.

**Explanation.** Match the metric to the task type. Extraction uses field-level accuracy, supported by monitoring, sampled grading and feedback.

**Developer decision.** Choosing production quality metrics by task type.

**Exam lesson.** Extraction quality in production → field-level accuracy on sampled, labelled items.

**Sources.** SRC-DOC-demystifying-evals (OFFICIAL ANTHROPIC DOCS); SRC-T34-closing-the-loop-on-metrics (LEARNING MODULE)

</details>

