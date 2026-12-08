# CCDV-P Phase 3 report: Educational content

Date: 2026-12-08. Status: **complete**. All 8 domains were approved by Rajeev one at a time.

## Completed deliverables
- `data/lessons/D1.json` … `D8.json`: 50 chapters, all status `validated`. Each chapter has the 12 required parts: what to know, why it matters, developer concepts, how it works, a practical example, a decision framework, trade-offs, exam signals, common traps, must-remember facts, quick recall and knowledge checks.
- `data/sources.json`: 139 sources.
- `data/domains.json`: all 8 domains have coverage status COMPLETE.
- `review/D1-lessons.md` … `D8-lessons.md`: readable review copies generated from the JSON.

## Coverage statistics
| Domain | Weight | Chapters | Coverage |
|---|---|---|---|
| D1 Agent architecture and orchestration | 17% | 7 | COMPLETE |
| D2 Integration, reliability, knowledge grounding | 20% | 8 | COMPLETE |
| D3 Observability | 12% | 5 | COMPLETE |
| D4 Debugging and incident response | 10% | 6 | COMPLETE |
| D5 Evaluation engineering | 12% | 6 | COMPLETE |
| D6 Cost and latency | 8% | 6 | COMPLETE |
| D7 Guardrails and security | 11% | 6 | COMPLETE |
| D8 Agent fleet operations for software delivery | 10% | 6 | COMPLETE |
| **Total** | 100% | **50** | 8 of 8 |

- Sources: 8 Exam Guide, 46 learning module, 81 official Anthropic docs and 4 external standard (OWASP, NIST). 137 have been read and 2 are only located (the Batches API doc and the RAG cookbook).
- Inline source labels across the lessons:
  - Official Anthropic docs: 592
  - Learning module: 317
  - Educational inference: 210
  - Exam Guide: 57
  - Source gap: 2 flagged gaps
- There are 102 knowledge checks.
- 99 lesson parts are marked time-sensitive, with a verified-on date.
- "COMPLETE" means every Exam Guide skill area for the domain is taught by at least one chapter, with traceable sources. It is assessed at the domain level, as you decided; there is no objective-level breakdown.

## Validation results
- `tools/validate.py`: **PASS**, with 0 errors and 0 warnings. It checks:
  - schema conformance
  - unique IDs
  - that every part has non-empty source IDs
  - that every source ID resolves
  - domain weights total 100%

## Unresolved issues
1. **Source gaps:**
   - The release status of the OWASP LLM Top 10 for 2026 is unclear, so the lessons teach the 2025 list (D7).
   - No Anthropic source quantifies LLM-judge bias, kappa or contamination (D5).
2. **Educational inference that carries real weight:**
   - The AI code review rollout process (shadow → calibrate → gate) in D8.
   - The merge and conflict strategy in D8.
   - The judge-calibration statistics in D5.
3. **Tutorial and docs differ:**
   - On which model to start with. The tutorial says start with Haiku and work up for simple tasks; the docs default to Opus 5.5 for agents. This is reconciled in D6-C02.
   - The tutorials use old model IDs. The lessons use the current IDs and mark them time-sensitive.
4. **Time-sensitive content:** several features are research previews or experimental (scheduled tasks, agent teams) and need re-checking before release.
5. **Two sources are located but not read:** the Batches API doc and the RAG cookbook. The claims that rely on them are also backed by other sources.
6. **Error in the Phase 1 report:** Section B says Tutorials_Domain_1_2 has 15 lessons; it has 14.
7. **Master Requirements:** this document has not been uploaded, so its requirements are not yet checked.
8. **Content not written yet:** glossary terms (0) and Developer Decision Lab exercises (0). These are planned for later phases.

## Recommended next phase
**Phase 4: Question bank.** Original scenario-based questions tagged by domain, with every option explained, validated against the lessons. They will be weighted to the blueprint so the bank can support 70-item mock exams. This waits for your approval.
