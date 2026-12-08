"""Render one domain's questions as a Markdown review copy.
Usage: python3 -I tools/questions/render_q.py D1 > review/D1-questions.md"""
import json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qlib import stats
dom = sys.argv[1]
qs = [q for q in json.load(open("data/questions.json"))["questions"] if q["domainId"] == dom]
src = {s["id"]: s for s in json.load(open("data/sources.json"))["sources"]}
chs = {c["id"]: c["title"] for c in json.load(open(f"data/lessons/{dom}.json"))["chapters"]}
d = next(x for x in json.load(open("data/domains.json"))["domains"] if x["id"] == dom)
st = stats(qs)
out = [f"# CCDV-P Phase 4 review copy: {dom} {d['officialName']} questions\n",
       "Generated from `data/questions.json`. The JSON is the source of truth. All questions are original and have status **draft** until approved; none is an Exam Guide sample item.\n",
       f"**{st['total']} questions.** Difficulty: {st['difficulty']}. Type: {st['type']}. Correct-answer positions (single-answer): {st['singleAnswerPositions']}. Hinge on time-sensitive facts (kept out of scored mocks): {st['timeSensitive']}.\n"]
for cid in sorted(st["byChapter"]):
    out.append(f"\n## {cid} {chs.get(cid, '')}\n")
    for q in [q for q in qs if q["chapterId"] == cid]:
        kind = "Choose ONE" if q["type"] == "single" else f"Choose {q['selectCount']}"
        ts = " · time-sensitive" if q["dependsOnTimeSensitiveFact"] else ""
        out.append(f"\n### {q['id']} ({q['difficulty']}, {kind}{ts})\n\n{q['scenario']}\n\n**{q['stem']}**\n")
        for o in q["options"]:
            out.append(f"- **{o['id']}.** {o['text']}")
        key = ", ".join(o["id"] for o in q["options"] if o["isCorrect"])
        out.append(f"\n<details><summary>Answer: {key}</summary>\n")
        for o in q["options"]:
            mark = "✅" if o["isCorrect"] else "❌"
            out.append(f"- {mark} **{o['id']}**: {o['rationale']}")
        out.append(f"\n**Explanation.** {q['explanation']}\n\n**Developer decision.** {q['developerDecision']}\n\n**Exam lesson.** {q['examLesson']}\n")
        out.append("**Sources.** " + "; ".join(f"{s} ({src[s]['label']})" for s in q["sourceIds"]) + "\n\n</details>\n")
print("\n".join(out))
