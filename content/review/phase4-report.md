# CCDV-P Phase 4 report: Question bank

Date: 2026-12-08. Status: **complete**. Rajeev approved D1 after review and pre-approved D2 to D8.

## Deliverables
- `data/questions.json`: 150 original scenario-based questions, all with status `validated`.
- `review/D1-questions.md` … `D8-questions.md`: review copies with answer keys and a rationale for every option.
- `tools/questions/`: the generator for each domain (`q_d1.py` … `q_d8.py`), plus these helpers:
  - `qlib.py`: answer-position balancing and approval
  - `run.py`: builds one domain
  - `render_q.py`: renders the review copies
  - `lencheck.py`: checks option lengths

## Coverage
| Domain | Weight | Questions | Mock-eligible | Per 70-item mock |
|---|---|---|---|---|
| D1 | 17% | 25 | 22 | 12 |
| D2 | 20% | 30 | 25 | 14 |
| D3 | 12% | 18 | 12 | 8 |
| D4 | 10% | 15 | 13 | 7 |
| D5 | 12% | 18 | 18 | 8 |
| D6 | 8% | 12 | 9 | 6 |
| D7 | 11% | 17 | 13 | 8 |
| D8 | 10% | 15 | 7 | 7 |
| **Total** | 100% | **150** | **119** | **70** |

- Every lesson chapter (50 of 50) has at least 2 questions.
- Difficulty: 26 foundation, 74 intermediate, 50 advanced.
- Type: 134 choose-one and 16 choose-two.

## Validation
- `tools/validate.py` reports **PASS**, with 0 errors and 0 warnings. It checks:
  - every question ID is unique and matches its domain
  - every chapter exists and belongs to the question's domain
  - every source ID resolves
  - the number of correct options matches `selectCount`
  - questions that hinge on time-sensitive facts are kept out of scored mocks
- The correct answers to choose-one questions are spread evenly across positions: 34 A, 33 B, 34 C, 33 D.
- Length check: the correct option is not noticeably (more than 8 characters) longer or shorter than every distractor in any question.
- No two scenarios are near-duplicates: no pair shares more than 40% of its words.
- Every option has a rationale. Every question records the developer decision it tests, an exam lesson, and labelled sources.

## Open issues
1. **The mock pool supports only one full 70-item form without repeats.**
   - 31 questions hinge on product details that may change: beta headers, feature availability, defaults, and limits.
   - Under the Phase 2 rule these are kept out of scored mocks.
   - D8 has exactly 7 eligible questions for its 7 mock slots.
2. **Small changes to approved D1 questions.** I lightly reworded 6 options in D1 to remove answer-length cues. The meaning and the answers are unchanged.
3. **No independent review of the answer keys.** I wrote every key and rationale from the approved lessons and their sources, and checked them while writing. No second reviewer has checked them.
4. **Phase 1 report error still open.** Section B says Domain_1_2 has 15 lessons; it has 14.

## Next
**Phase 5: Application foundation.** This means React, TypeScript, Vite, Tailwind and GitHub Pages. Any repository change needs Rajeev's go-ahead.

## Addendum (2026-12-08): time-sensitive questions re-verified

Decision: time-sensitive questions may be scored in mock exams once re-verified against current official docs.

- All 31 time-sensitive questions were re-checked against the current docs pages they cite on 2026-12-08. Each now carries `factsVerifiedOn: "2026-12-08"` and is mock-eligible.
- One correction: Q-D2-0008's scenario said the MCP connector broke after failover to Claude on Google Cloud (Anthropic managed). Current docs list the MCP connector (beta) as available there; MCP tunnels are not. The scenario now says MCP tunnel, matching the option rationale and the D2 lesson. The answers are unchanged.
- Validator rule: a time-sensitive question is mock-eligible only with `factsVerifiedOn`.
- Mock pool: 150 eligible (was 119). Each domain now has at least twice its 70-item allocation except D6 (12 for 6) and D8 (15 for 7), which still allow two distinct forms.
