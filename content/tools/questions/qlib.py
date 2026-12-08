"""Shared helpers for question-bank generators.

Questions are authored with the correct option(s) first. place() then puts the correct
answer(s) at a target position so answer letters are balanced across the domain, and
shuffles the distractors with a fixed seed. Rationales and explanations never refer to
option letters, so re-lettering is safe.
"""
import json, random, re

LETTERS = "ABCDEF"

def Q(qid, ch, diff, scenario, stem, options, explanation, decision, lesson, src, multi=0, ts=False):
    """options: list of (text, isCorrect, rationale). multi = number to select (0 = single)."""
    n_correct = sum(1 for o in options if o[1])
    sel = multi or 1
    assert n_correct == sel, (qid, n_correct, sel)
    return {"id": qid, "domainId": qid.split("-")[1], "chapterId": ch, "difficulty": diff,
            "type": "multiple" if multi else "single", "selectCount": sel,
            "scenario": scenario.strip(), "stem": stem.strip(), "_opts": options,
            "explanation": explanation.strip(), "developerDecision": decision.strip(),
            "examLesson": lesson.strip(), "sourceIds": list(src), "status": "draft",
            "mockEligible": False, "dependsOnTimeSensitiveFact": bool(ts),
            **({"factsVerifiedOn": ts} if isinstance(ts, str) else {})}

def place(questions, seed):
    rnd = random.Random(seed)
    singles = [q for q in questions if q["type"] == "single"]
    targets = []
    while len(targets) < len(singles):
        block = [0, 1, 2, 3]; rnd.shuffle(block); targets += block
    ti = 0
    for q in questions:
        opts = q.pop("_opts")
        right = [o for o in opts if o[1]]; wrong = [o for o in opts if not o[1]]
        rnd.shuffle(wrong)
        if q["type"] == "single":
            pos = min(targets[ti], len(opts) - 1); ti += 1
            order = wrong[:pos] + right + wrong[pos:]
        else:
            order = right + wrong; rnd.shuffle(order)
        q["options"] = [{"id": LETTERS[i], "text": t.strip(), "isCorrect": c, "rationale": r.strip()}
                        for i, (t, c, r) in enumerate(order)]
        for f in ("explanation", "developerDecision", "examLesson"):
            assert not re.search(r"\b(option|answer) [A-F]\b", q[f]), (q["id"], f)
    return questions

def merge(path, domain, new):
    try:
        data = json.load(open(path))
    except FileNotFoundError:
        data = {"questions": []}
    keep = [q for q in data["questions"] if q["domainId"] != domain]
    data["questions"] = sorted(keep + new, key=lambda q: q["id"])
    json.dump(data, open(path, "w"), indent=2, ensure_ascii=False)
    return data

def stats(qs):
    from collections import Counter
    pos = Counter(o["id"] for q in qs for o in q["options"] if o["isCorrect"] and q["type"] == "single")
    return {"total": len(qs), "byChapter": dict(Counter(q["chapterId"] for q in qs)),
            "difficulty": dict(Counter(q["difficulty"] for q in qs)),
            "type": dict(Counter(q["type"] for q in qs)), "singleAnswerPositions": dict(sorted(pos.items())),
            "timeSensitive": sum(q["dependsOnTimeSensitiveFact"] for q in qs)}

def approve(path, domain):
    """Mark a domain's questions validated. Mock-eligible unless they hinge on a time-sensitive
    fact that has not been re-verified (ts=True). Pass ts="YYYY-MM-DD" in Q() once the fact has
    been re-checked against current docs; that date is stored as factsVerifiedOn."""
    data = json.load(open(path))
    for q in data["questions"]:
        if q["domainId"] == domain:
            q["status"] = "validated"
            q["mockEligible"] = (not q.get("dependsOnTimeSensitiveFact", False)) or bool(q.get("factsVerifiedOn"))
    json.dump(data, open(path, "w"), indent=2, ensure_ascii=False)

def length_bias(qs):
    lo = hi = 0
    for q in qs:
        L = [(len(o["text"]), o["isCorrect"]) for o in q["options"]]
        lo += min(L)[1]; hi += max(L)[1]
    return {"correctShortest": lo, "correctLongest": hi}
