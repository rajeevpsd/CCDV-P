# CCDV-P Exam Trainer

A study platform for the **Claude Certified Developer Professional (CCDV-P)** exam: blueprint-aligned lessons, original scenario-based practice questions and blueprint-weighted mock exams. It is a static site that runs entirely in the browser and needs no external AI services or API keys.

Live site (after GitHub Pages is enabled): https://rajeevpsd.github.io/CCDV-P/

## What is in this repository

| Path | Contents |
| --- | --- |
| `content/data/` | The validated study content: 8 exam domains, 50 lesson chapters, 150 questions, 139 traceable sources. **This is the source of truth.** |
| `content/schemas/` | JSON Schemas for every content file. |
| `content/tools/validate.py` | Checks schemas, IDs, cross-references and mock-eligibility rules. |
| `content/tools/questions/` | Question-bank generators and helpers (answer-position balancing, review rendering). |
| `content/review/` | Human-readable review copies of lessons and questions, plus phase reports. |
| `src/` | The React + TypeScript app. |

Every lesson part and question carries source labels: `[EXAM GUIDE]`, `[LEARNING MODULE]`, `[OFFICIAL ANTHROPIC DOCS]`, `[EDUCATIONAL INFERENCE]`, `[SOURCE GAP]`, and `EXTERNAL STANDARD` (OWASP, NIST).

## Develop

Requires Node 22+ and Python 3.10+.

```shell
npm install
npm run dev               # http://localhost:5173/CCDV-P/
npm run typecheck
npm test                  # content integrity and blueprint allocation tests
npm run build             # production build in dist/
pip install jsonschema referencing
npm run validate:content  # full content validation
```

## Stack

React, TypeScript, Vite and Tailwind CSS, with hash routing so deep links work on GitHub Pages. Progress storage (IndexedDB), the Study Coach and adaptive practice arrive in later phases.

## Deployment

`.github/workflows/ci-deploy.yml` validates content, type-checks, runs the tests and builds on every pull request. On pushes to `main` it also deploys to GitHub Pages. One-time setup: in **Settings → Pages**, set **Source** to **GitHub Actions**.

## Status

| Phase | Status |
| --- | --- |
| 1 Source analysis | Done |
| 2 Content architecture | Done |
| 3 Lessons (D1–D8) | Done, approved |
| 4 Question bank | Done, approved |
| 5 App foundation | This release |
| 6 Core features (Practice, Mock exam, Learn reader, Glossary) | Next |
| 7 Study Coach, adaptive practice, Focus, Progress | Planned |
| 8 Testing and deployment hardening | Planned |
