"""Write data/glossary.json from terms.py. Run from the content root:
    python3 -I tools/glossary/build.py
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from terms import TERMS  # noqa: E402

ids = [t["id"] for t in TERMS]
dupes = {i for i in ids if ids.count(i) > 1}
assert not dupes, dupes
terms = sorted(TERMS, key=lambda t: t["term"].lower())
json.dump({"terms": terms}, open("data/glossary.json", "w"), indent=2, ensure_ascii=False)
print(len(terms), "terms")
