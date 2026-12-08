# CCDV-P Exam Trainer

A study platform for the **Claude Certified Developer Professional (CCDV-P)** exam: blueprint-aligned lessons, original scenario-based practice questions and blueprint-weighted mock exams. It is a static site that runs entirely in the browser and needs no external AI services or API keys.

Live site: https://rajeevpsd.github.io/CCDV-P/

## What is in this repository

| Path | Contents |
| --- | --- |
| `content/data/` | The validated study content: 8 exam domains, 50 lesson chapters, 150 questions, 76 glossary terms, 139 traceable sources. **This is the source of truth.** |
| `content/schemas/` | JSON Schemas for every content file. |
| `content/tools/validate.py` | Checks schemas, IDs, cross-references and mock-eligibility rules. |
| `content/tools/questions/` | Question-bank generators and helpers (answer-position balancing, review rendering). |
| `content/tools/glossary/` | Glossary source (`terms.py`) and `build.py`, which writes `data/glossary.json`. |
| `content/review/` | Human-readable review copies of lessons and questions, plus phase reports. |
| `src/` | The React + TypeScript app. |

Every lesson part and question carries source labels: `[EXAM GUIDE]`, `[LEARNING MODULE]`, `[OFFICIAL ANTHROPIC DOCS]`, `[EDUCATIONAL INFERENCE]`, `[SOURCE GAP]`, and `EXTERNAL STANDARD` (OWASP, NIST).

## Develop

Requires Node 22+ and Python 3.10+.

```shell
npm install
npm run dev               # http://localhost:5173/CCDV-P/
npm run typecheck
npm test                  # unit tests: content integrity, security scan, IndexedDB persistence, grading, mock scoring, coach, plans
npm run build             # production build in dist/ (adds a Content Security Policy)
npx playwright install chromium
npm run e2e               # end-to-end tests against the production build (vite preview on port 4173)
pip install jsonschema referencing
npm run validate:content  # full content validation
```

## Stack

React, TypeScript, Vite and Tailwind CSS, with hash routing so deep links work on GitHub Pages. Progress (chapter completion, answers, bookmarks, mock attempts, settings) is stored in the browser with IndexedDB, falling back to memory with a notice if IndexedDB is unavailable. Each section and each domain's lessons load on demand; a build-time index (`virtual:content-index` in `vite.config.ts`) gives Home and Learn the chapter and question lists without loading the full files.

Time-sensitive questions (product facts that can change) are scored in mocks only once re-verified against current docs; the date is stored in `factsVerifiedOn` and enforced by the validator.

## Deployment

`.github/workflows/ci-deploy.yml` validates content, type-checks, runs the tests and builds on every pull request. On pushes to `main` it also deploys to GitHub Pages. One-time setup: in **Settings → Pages**, set **Source** to **GitHub Actions**.

## How the intelligent features work

All of these are deterministic and run in the browser. Nothing is sent anywhere.

- **Podcast / narration** (`src/lib/podcast.ts`): lessons are read with the browser's speech engine. Playlists (full course, unfinished chapters, one per domain), a mini player that keeps playing across pages, resume, a voice dropdown and speed control (remembered on the device), and click-any-paragraph-to-read-from-there in the chapter reader. Code and tables are announced rather than read out.
- **Study Coach** (`src/lib/coach.ts`): applies the rules in `content/data/study-rules.json` to your answers, chapter progress and mocks. Every recommendation shows the rule and the numbers behind it. Labelled rule-based, not AI.
- **Adaptive practice** (`src/lib/adaptive.ts`): 24-question diagnostic (3 per domain), Smart Mix (spaced reviews, weak domains, then new questions by exam weight), Weak Areas, spaced review (1, 3, 7, 14, 30 days) and repeated-mistake detection. Each question says why it was picked. Exam-condition mocks never use these sets.
- **Readiness bands**: READY ≥ 75%, REVIEW 70 to < 75%, REPAIR < 70% over the last 30 answers in a domain, shown only with at least 10 answers. These are study heuristics, not a conversion of the official 720/1000 passing score.
- **Focus** (`src/lib/focus.ts`): import a score report as JSON, paste it, enter it by hand, or snapshot your app results. Priority = exam weight × points below 75%. Domains missing from a report are shown as not reported, never estimated.
- **Progress**: domain table with trend, accuracy by activity, 14-day revision history, mock history, JSON export, import (merge or replace, validated against `content/schemas/progress-export.schema.json`) and reset with typed confirmation.
- **Ask AI Tutor** (`src/lib/tutor.ts`): copies a context prompt (domain, chapter or question, your answer, the request) for your own Claude.ai Project and can open its saved link. Only `https://claude.ai/` links are accepted. During an exam-condition mock the button is not shown, and the correct answer is only included after you have seen it.

- **Study plan** (`src/lib/plans.ts`): 14-day intensive and 30-day standard schedules. Chapters follow the recommended learning order and are spread over the learning days by lesson length; review days, a coach-mode mock, remediation days, timed mocks, rapid revision and a final day follow by rule. Every day says why it is there. Also: a personalised remediation list (weight × gap, low-evidence domains listed separately), a rapid-revision guide (each chapter's must-remember facts and exam decision signals, weakest domains first, printable) and a last-24-hours checklist.
- **Developer Decision Lab** (`content/data/decision-lab.json`, built by `content/tools/decision-lab/build.py`): 16 scenarios, at least 2 per domain. Each has requirements, constraints, a recommendation with alternatives and trade-offs, a changed requirement, the revised recommendation and why it changed, the lesson it applies and its sources.

## Status

| Phase | Status |
| --- | --- |
| 1 Source analysis | Done |
| 2 Content architecture | Done |
| 3 Lessons (D1–D8) | Done, approved |
| 4 Question bank | Done, approved |
| 5 App foundation | Done, deployed |
| 6 Core features (Home, Learn reader, Practice, Mock exam, Glossary) | Done, deployed |
| 7 Podcast mode, Study Coach, adaptive practice, Focus, Progress, tutor handoff | Done, deployed |
| 7b Study plans and Developer Decision Lab | Done, deployed |
| 8 Testing and deployment | This release. See `content/review/phase8-quality-report.md` |
| 9 Optional live Claude API tutor | Not started. Needs explicit approval (paid API, secure backend) |
