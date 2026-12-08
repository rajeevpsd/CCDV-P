# CCDV-P Trainer: Final Quality Report (Phase 8)

Date: 2026-12-08 · Live site: https://rajeevpsd.github.io/CCDV-P/ · Repository: rajeevpsd/CCDV-P

## Summary

All 8 official exam domains are covered by validated lessons and questions. The app has every section the project instructions list. Results of the checks:

- Content validator: PASS.
- Unit tests: 66 of 66 pass.
- End-to-end browser tests: 32 of 32 pass.
- Production build: clean, with a Content Security Policy added.
- GitHub Pages: deploys from `main` through CI, and every deploy so far has succeeded.

Phase 9, the optional live Claude API tutor, is not built. It needs your explicit approval first.

## Official domains

The 8 domains and their weights match Exam Guide v1.0 (effective November 2026). An automated test checks this.

| Domain | Weight | Chapters | Questions | Mock items |
| --- | --- | --- | --- | --- |
| D1 Advanced Agent Architecture and Orchestration | 17% | 7 | 25 | 12 |
| D2 Production Integration, Reliability, and Knowledge Grounding | 20% | 8 | 30 | 14 |
| D3 Observability and Production Monitoring | 12% | 5 | 18 | 8 |
| D4 Advanced Debugging and Incident Response | 10% | 6 | 15 | 7 |
| D5 Evaluation Engineering and Quality Assurance | 12% | 6 | 18 | 8 |
| D6 Cost and Latency Optimization at Scale | 8% | 6 | 12 | 6 |
| D7 Runtime Guardrails and Production Security | 11% | 6 | 17 | 8 |
| D8 Agent Fleet Operations for Software Delivery | 10% | 6 | 15 | 7 |
| **Total** | **100%** | **50** | **150** | **70** |

**Exam facts** [EXAM GUIDE §4, §8]:
- 70 items, of which 60 are scored.
- 120 minutes.
- Scenario-based multiple choice and multiple response.
- Pass mark 720 on a scale to 1000.

## Official objectives

By your decision of 2026-12-08, the platform works at the 8-domain level only, with no objective IDs. Objective-level tracking, filters and coverage are therefore not implemented. This is deliberate, not a gap.

**Domain coverage:**
- **Fully covered (COMPLETE):** all 8 domains. Each has validated lessons with all 12 lesson parts, validated questions, glossary terms and Decision Lab exercises.
- **Partially covered:** none.
- **GAP:** none.

## Source traceability

There are 139 sources:

| Label | Sources |
| --- | --- |
| EXAM GUIDE | 8 |
| LEARNING MODULE | 46 |
| OFFICIAL ANTHROPIC DOCS | 81 |
| EXTERNAL STANDARD (OWASP, NIST) | 4 |

- 137 sources were read in full.
- 2 were located but not read in full: `SRC-DOC-batches-api` and `SRC-DOC-rag-cookbook`. Every claim that cites them is also backed by other sources that were read.
- Every lesson part, question, glossary term and Decision Lab exercise cites sources, and the validator and tests check that each cited ID exists.
- 236 statements in the lessons are labelled [EDUCATIONAL INFERENCE] where no source states the point directly.

**Source gaps:**
1. **OWASP Top 10 for LLM Applications version** (D7-C04): the 2025 list is taught. The status of the 2026 page could not be confirmed, so the lesson teaches the risk concepts rather than the numbering.
2. **LLM-judge bias, kappa and contamination** (D5) are educational inference. No Anthropic source covers them in depth.
3. **"Shadow mode" rollout steps** for AI code review (D8-C03) are educational inference.
4. **No "CCDV-P Master Requirements" document** was ever uploaded, so the project instructions were followed on their own.

## Questions

- 150 original scenario questions: 134 single-answer and 16 multiple-response. By difficulty: 26 foundation, 74 intermediate, 50 advanced.
- All 150 are validated, with an explanation for every option, a developer decision, an exam lesson and sources.
- 31 depend on time-sensitive facts. All 31 were re-verified against current docs on 2026-12-08 (field `factsVerifiedOn`), so all 150 are mock-eligible under your rule: allowed in scored mocks if re-verified.
- Tests check:
  - answer positions are balanced (no position holds 35% or more of correct answers)
  - the correct option is not usually the longest (under 50%)
  - the eligible pool can fill a full 70-item blueprint form
- Mock forms follow the blueprint exactly, using largest-remainder allocation. Scoring is all-or-nothing per item. Results are shown as a percentage and are clearly labelled as not a scaled score.

## Other content

- Glossary: 76 terms with domain filters, related terms and "commonly confused with" notes.
- Developer Decision Lab: 16 exercises, at least 2 per domain. Each has a scenario, requirements, constraints, a recommendation, alternatives with trade-offs, a changed requirement, a revised recommendation and why it changed.
- Study plans: 14-day and 30-day schedules, personalised remediation, a rapid-revision guide and a last-24-hours checklist.

## Features implemented

| Section | Implemented |
| --- | --- |
| Home | Exam overview; Study Coach, rule-based with reasons and labelled not AI; domain readiness with evidence thresholds; streak; exam countdown; today's study-plan day |
| Learn / Podcast | 50 chapters with 12 parts each, knowledge checks and completion tracking. Narration uses browser speech, with a voice dropdown, speed, Stop, click-a-paragraph-to-read, playlists, a mini player across pages and resume |
| Practice | Filters by domain, chapter, difficulty and source (new, incorrect, bookmarked); diagnostic; Smart Mix; Weak Areas; spaced review (1, 3, 7, 14, 30 days); "why this question"; explanations and developer decisions; bookmarks |
| Decision Lab | 16 exercises with domain and focus filters and completion tracking |
| Mock exam | Blueprint distribution; exam-condition and coach modes; timer; navigator; mark for review; resume; results by domain with remediation. No answers are shown during an exam-condition attempt |
| Focus | Score report by JSON file, paste, manual entry or app snapshot; validation; weakness ranking by weight × gap; remediation plan; comparison between reports. Missing domains are shown, never invented |
| Glossary | Search, domain filter, related and confused terms |
| Progress | Learning completion; practice and mock accuracy; domain trends; 14-day revision history; mock history; JSON export and import (merge or replace, validated); reset with typed confirmation |
| Study plan | 14-day and 30-day plans, remediation, rapid revision (printable), last-24-hours checklist |
| Tutor handoff | "Ask AI Tutor" in Learn, Practice, mock review and Decision Lab. It copies context for your Claude.ai Project and accepts only https://claude.ai links. It is absent during exam-condition mocks, and the correct answer is included only after you have seen it |

**Readiness bands** are READY ≥ 75%, REVIEW 70 to < 75%, REPAIR < 70% and NOT STARTED, calculated over the last 30 answers per domain. A band is shown only once there are at least 10 answers. The bands are labelled as study heuristics.

## Tests

| Check | Result |
| --- | --- |
| Content validator (`content/tools/validate.py`) | PASS, 0 errors, 0 warnings |
| TypeScript (`tsc -b`) | Clean |
| Unit tests (Vitest) | 66 passed, 0 failed |
| End-to-end tests (Playwright, production build) | 32 passed, 0 failed (desktop, plus mobile in dark mode) |
| Production build | Clean, no chunk-size warnings |

**Unit tests** (66) cover:
- content integrity: domain weights, exam facts, all lesson parts present, question quality and answer-position balance, references
- a security scan: no API keys, no calls to AI services from the browser, no CCAR-P content
- IndexedDB persistence through a real IndexedDB implementation
- grading and mock assembly and scoring
- readiness, the Study Coach rules, adaptive selection, Focus analysis, export and import validation, tutor context, study plans and Decision Lab

**End-to-end tests** (32) cover:
- every page renders with no console errors and no horizontal scrolling on desktop and mobile
- chapter completion persists after reload
- narration: voice and speed are remembered, and clicking a paragraph starts reading there (with a speech stub, because CI browsers have no voices)
- practice
- mock exam: no answers shown in exam mode, resume after reload, per-domain items 12/14/8/7/8/6/8/7, and domain results add up to the total
- Focus validation
- progress export and import, and rejection of a bad file
- tutor link validation and clipboard
- study plan and Decision Lab

Unit tests, end-to-end tests and the content validator now run in CI on every pull request.

## Security

- No API credentials anywhere in the code or content; a test enforces this.
- The app makes no network calls to external services.
- The production build sets a Content Security Policy:
  - scripts only from the site itself, plus one hashed inline theme script
  - no `object-src`
  - `form-action 'none'`
  - `connect-src 'self'`
- It also sets `referrer: no-referrer`.
- Imports are size-limited (10 MB) and schema-validated.
- The tutor opens only https://claude.ai links.

## Deployment

GitHub Actions builds and deploys `main` to GitHub Pages. The deploys after PR 3 and PR 4 succeeded.

The live site can't be opened from the build environment, because github.io is blocked there. Deployment was confirmed through the GitHub Actions deploy run instead. The same production build was tested end to end locally.

## CCAR-P content

No CCAR-P domains, objectives, weights or content were copied. CCAR-P was used only as a reference for the navigation pattern. A test checks that "CCAR" does not appear anywhere in the app source or content data.

## Remaining issues

1. **Phase 9, the live Claude API tutor, is not built.** It needs explicit approval, a secure backend, consent, rate limits and cost controls.
2. **Time-sensitive facts:** 31 questions and some lesson parts depend on facts that can change. Re-verify them (and update `factsVerifiedOn`) before each content release, or whenever the exam guide or the docs change.
3. **Narration quality** depends on the voices in your browser and device. Automated tests use a stub, so listen once on your own devices.
4. **Accessibility:** controls are labelled and keyboard-usable, but there has been no manual screen-reader audit and no automated accessibility scan.
5. **Objective-level features** (objective filters, an objective coverage matrix) are out of scope by your domain-only decision.
6. **The Phase 1 report** says the Domain 1–2 tutorial has 15 lessons. It has 14.
