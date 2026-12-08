#!/usr/bin/env python3
"""CCDV-P content validator.

Checks every data file against its JSON Schema, then checks cross-references
and blueprint rules that a schema cannot express. Exits non-zero on any error.

Usage:  python3 tools/validate.py [path-to-ccdvp-phase2-folder] [--exam-guide-text FILE]
"""
import json
import sys
from pathlib import Path

from jsonschema import Draft202012Validator
from referencing import Registry, Resource

ROOT = Path(sys.argv[1]) if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else Path(__file__).resolve().parent.parent
EG_TEXT = None
if "--exam-guide-text" in sys.argv:
    EG_TEXT = Path(sys.argv[sys.argv.index("--exam-guide-text") + 1]).read_text(encoding="utf-8")

SCHEMAS = ROOT / "schemas"
DATA = ROOT / "data"

# data file -> schema file; optional files are skipped if absent (later phases add them)
FILES = {
    "domains.json": ("domain.schema.json", True),
    "sources.json": ("source-reference.schema.json", True),
    "domain-dependencies.json": ("domain-dependency.schema.json", True),
    "study-rules.json": ("study-rule.schema.json", True),
    "chapters.json": ("lesson-chapter.schema.json", False),
    "questions.json": ("question.schema.json", False),
    "glossary.json": ("glossary-term.schema.json", False),
    "decision-lab.json": ("decision-lab.schema.json", False),
}

OFFICIAL = {  # Exam Guide v1.0 p.4 blueprint table, verbatim
    "D1": ("Advanced Agent Architecture and Orchestration", 17),
    "D2": ("Production Integration, Reliability, and Knowledge Grounding", 20),
    "D3": ("Observability and Production Monitoring", 12),
    "D4": ("Advanced Debugging and Incident Response", 10),
    "D5": ("Evaluation Engineering and Quality Assurance", 12),
    "D6": ("Cost and Latency Optimization at Scale", 8),
    "D7": ("Runtime Guardrails and Production Security", 11),
    "D8": ("Agent Fleet Operations for Software Delivery", 10),
}

errors, warnings = [], []


def err(msg):
    errors.append(msg)


def load_registry():
    resources = []
    for p in SCHEMAS.glob("*.schema.json"):
        schema = json.loads(p.read_text(encoding="utf-8"))
        res = Resource.from_contents(schema)
        resources.append((schema["$id"], res))
        resources.append((p.name, res))
    return Registry().with_resources(resources)


def main():
    registry = load_registry()
    data = {}
    for fname, (sname, required) in FILES.items():
        path = DATA / fname
        if not path.exists():
            if required:
                err(f"{fname}: required file missing")
            continue
        doc = json.loads(path.read_text(encoding="utf-8"))
        schema = json.loads((SCHEMAS / sname).read_text(encoding="utf-8"))
        v = Draft202012Validator(schema, registry=registry, format_checker=Draft202012Validator.FORMAT_CHECKER)
        for e in sorted(v.iter_errors(doc), key=lambda e: list(e.path)):
            err(f"{fname}: schema: {'/'.join(map(str, e.path)) or '(root)'}: {e.message}")
        data[fname] = doc

    # lessons: one file per domain under data/lessons/, merged into chapters.json
    lesson_schema = json.loads((SCHEMAS / "lesson-chapter.schema.json").read_text(encoding="utf-8"))
    lv = Draft202012Validator(lesson_schema, registry=registry, format_checker=Draft202012Validator.FORMAT_CHECKER)
    merged = data.setdefault("chapters.json", {"chapters": []})
    seen_ids = {c["id"] for c in merged["chapters"]}
    for path in sorted((DATA / "lessons").glob("*.json")):
        doc = json.loads(path.read_text(encoding="utf-8"))
        for e in sorted(lv.iter_errors(doc), key=lambda e: list(e.path)):
            err(f"lessons/{path.name}: schema: {'/'.join(map(str, e.path)) or '(root)'}: {e.message}")
        for c in doc.get("chapters", []):
            if c.get("id") in seen_ids:
                err(f"lessons/{path.name}: duplicate chapter id {c.get('id')}")
            seen_ids.add(c.get("id"))
            if path.stem != c.get("domainId"):
                err(f"lessons/{path.name}: chapter {c.get('id')} belongs to {c.get('domainId')}")
            merged["chapters"].append(c)

    # ---- blueprint rules
    doms = {d["id"]: d for d in data.get("domains.json", {}).get("domains", [])}
    if set(doms) != set(OFFICIAL):
        err(f"domains.json: expected domains {sorted(OFFICIAL)}, found {sorted(doms)}")
    for did, (name, w) in OFFICIAL.items():
        d = doms.get(did)
        if not d:
            continue
        if d["officialName"] != name:
            err(f"{did}: officialName '{d['officialName']}' does not match Exam Guide '{name}'")
        if d["weightPercent"] != w:
            err(f"{did}: weight {d['weightPercent']} does not match Exam Guide {w}")
        if d["number"] != int(did[1:]):
            err(f"{did}: number field {d['number']} does not match id")
        if EG_TEXT is not None:
            flat = " ".join(EG_TEXT.split())
            if name not in flat:
                err(f"{did}: name not found in supplied Exam Guide text")
            for scope in d["scopeInGuide"]:
                if scope not in flat:
                    err(f"{did}: scope label '{scope}' not found in Exam Guide text")
    total = sum(d["weightPercent"] for d in doms.values())
    if doms and total != 100:
        err(f"domains.json: weights total {total}, expected 100")

    # ---- source references
    sources = {s["id"]: s for s in data.get("sources.json", {}).get("sources", [])}
    if len(sources) != len(data.get("sources.json", {}).get("sources", [])):
        err("sources.json: duplicate source IDs")
    for s in sources.values():
        for did in s["domainIds"]:
            if did not in OFFICIAL:
                err(f"{s['id']}: unknown domain {did}")
        if s["label"] == "SOURCE GAP":
            err(f"{s['id']}: a SOURCE GAP is not a citable source")

    def check_refs(owner, ids):
        for sid in ids:
            if sid not in sources:
                err(f"{owner}: cites unknown source {sid}")

    for d in doms.values():
        check_refs(d["id"] + ".examGuideRef", [d["examGuideRef"]])
        if not sources.get(d["examGuideRef"], {}).get("label") == "EXAM GUIDE":
            err(f"{d['id']}: examGuideRef must point to an EXAM GUIDE source")
        for gap in d["gapTopics"]:
            if not gap["closingSourceIds"]:
                err(f"{d['id']}: gap '{gap['topic']}' has no closing source")
            check_refs(f"{d['id']} gap '{gap['topic'][:40]}'", gap["closingSourceIds"])
        tutorial_refs = [s for s in sources.values() if s["label"] == "LEARNING MODULE" and d["id"] in s["domainIds"]]
        if not tutorial_refs:
            warnings.append(f"{d['id']}: no tutorial lesson maps to this domain")

    # ---- dependencies: acyclic and learning order respects prerequisites
    dep = data.get("domain-dependencies.json")
    if dep:
        order = dep["learningOrder"]
        if set(order) != set(OFFICIAL):
            err("domain-dependencies.json: learningOrder must list all 8 domains once")
        graph = {}
        for e in dep["dependencies"]:
            if e["from"] == e["to"]:
                err(f"dependency {e['from']}->{e['to']} is a self-loop")
            graph.setdefault(e["from"], []).append(e["to"])
            if e["kind"] == "prerequisite" and order.index(e["from"]) > order.index(e["to"]):
                err(f"learningOrder puts {e['to']} before its prerequisite {e['from']}")
        state = {}

        def visit(n, stack):
            state[n] = 1
            for m in graph.get(n, []):
                if state.get(m) == 1:
                    err(f"dependency cycle: {' -> '.join(stack + [m])}")
                elif not state.get(m):
                    visit(m, stack + [m])
            state[n] = 2

        for n in list(graph):
            if not state.get(n):
                visit(n, [n])

    # ---- later-phase content (checked when present)
    chapters = {c["id"]: c for c in data.get("chapters.json", {}).get("chapters", [])}
    for c in chapters.values():
        if not c["id"].startswith(c["domainId"] + "-"):
            err(f"{c['id']}: id prefix does not match domainId {c['domainId']}")
        for pname, part in c["parts"].items():
            check_refs(f"{c['id']}.{pname}", part["sourceIds"])
            for sid in part["sourceIds"]:
                if sources.get(sid, {}).get("status") == "located" and c["status"] == "validated":
                    err(f"{c['id']}.{pname}: validated chapter cites {sid}, which is located but not read")
                elif sources.get(sid, {}).get("status") == "located":
                    warnings.append(f"{c['id']}.{pname}: cites {sid}, which is located but not read")
            if part.get("timeSensitive") and not part.get("verifiedOn"):
                err(f"{c['id']}.{pname}: time-sensitive part needs verifiedOn")

    orders = {}
    for c in chapters.values():
        key = (c["domainId"], c["order"])
        if key in orders:
            err(f"{c['id']}: order {c['order']} already used by {orders[key]}")
        orders[key] = c["id"]

    gap_only = {cid for cid, c in chapters.items()
                if all(sources.get(s, {}).get("label") in (None, "SOURCE GAP", "EDUCATIONAL INFERENCE")
                       for p in c["parts"].values() for s in p["sourceIds"])}
    for q in data.get("questions.json", {}).get("questions", []):
        qid = q["id"]
        if not qid.startswith(f"Q-{q['domainId']}-"):
            err(f"{qid}: id does not match domainId {q['domainId']}")
        if q["chapterId"] not in chapters:
            err(f"{qid}: unknown chapter {q['chapterId']}")
        elif chapters[q["chapterId"]]["domainId"] != q["domainId"]:
            err(f"{qid}: chapter belongs to another domain")
        check_refs(qid, q["sourceIds"])
        opt_ids = [o["id"] for o in q["options"]]
        if len(set(opt_ids)) != len(opt_ids):
            err(f"{qid}: duplicate option ids")
        n_correct = sum(o["isCorrect"] for o in q["options"])
        if n_correct != q["selectCount"]:
            err(f"{qid}: {n_correct} correct options but selectCount is {q['selectCount']}")
        if q["status"] == "validated" and q["chapterId"] in gap_only:
            err(f"{qid}: validated question on a chapter with no verified source")
        if q["mockEligible"] and q["status"] != "validated":
            err(f"{qid}: only validated questions may be mockEligible")
        if q["mockEligible"] and q.get("dependsOnTimeSensitiveFact") and not q.get("factsVerifiedOn"):
            err(f"{qid}: time-sensitive question needs factsVerifiedOn before it can be scored in mocks")
        if q.get("factsVerifiedOn") and not q.get("dependsOnTimeSensitiveFact"):
            err(f"{qid}: factsVerifiedOn is only for time-sensitive questions")

    glossary = {t["id"]: t for t in data.get("glossary.json", {}).get("terms", [])}
    for t in glossary.values():
        check_refs(t["id"], t["sourceIds"])
        for rid in t.get("relatedTermIds", []) + [c["termId"] for c in t.get("confusedWith", [])]:
            if rid not in glossary:
                err(f"{t['id']}: related term {rid} does not exist")
    for x in data.get("decision-lab.json", {}).get("exercises", []):
        check_refs(x["id"], x["sourceIds"])
        for cid in x.get("relatedChapterIds", []):
            if cid not in chapters:
                err(f"{x['id']}: related chapter {cid} does not exist")

    # ---- report
    labels = {}
    for s in sources.values():
        labels[s["label"]] = labels.get(s["label"], 0) + 1
    print(f"Domains: {len(doms)} (weights total {total if doms else 0}%)")
    print(f"Sources: {len(sources)} {labels}")
    print(f"Chapters: {len(chapters)}  Questions: {len(data.get('questions.json', {}).get('questions', []))}  Glossary: {len(glossary)}")
    for w in warnings:
        print("WARNING:", w)
    for e in errors:
        print("ERROR:", e)
    print("RESULT:", "FAIL" if errors else "PASS", f"({len(errors)} errors, {len(warnings)} warnings)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
