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
npm test                  # content integrity, rendering, grading, mock assembly and readiness tests
npm run build             # production build in dist/
pip install jsonschema referencing
npm run validate:content  # full content validation
```

## Stack

React, TypeScript, Vite and Tailwind CSS, with hash routing so deep links work on GitHub Pages. Progress (chapter completion, answers, bookmarks, mock attempts, settings) is stored in the browser with IndexedDB, falling back to memory with a notice if IndexedDB is unavailable. Each section and each domain's lessons load on demand; a build-time index (`virtual:content-index` in `vite.config.ts`) gives Home and Learn the chapter and question lists without loading the full files.

Time-sensitive questions (product facts that can change) are scored in mocks only once re-verified against current docs; the date is stored in `factsVerifiedOn` and enforced by the validator.

## Deployment

`.github/workflows/ci-deploy.yml` validates content, type-checks, runs the tests and builds on every pull request. On pushes to `main` it also deploys to GitHub Pages. One-time setup: in **Settings → Pages**, set **Source** to **GitHub Actions**.

## Status

| Phase | Status |
| --- | --- |
| 1 Source analysis | Done |
| 2 Content architecture | Done |
| 3 Lessons (D1–D8) | Done, approved |
| 4 Question bank | Done, approved |
| 5 App foundation | Done, deployed |
| 6 Core features (Home, Learn reader, Practice, Mock exam, Glossary) | This release |
| 7 Study Coach, adaptive practice, Focus, Progress, tutor handoff | Next |
| 8 Testing and deployment hardening | Planned |
