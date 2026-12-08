"""Build one domain: python3 -I tools/questions/run.py D2 [--approve]"""
import sys, os, json, importlib.util
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qlib import place, merge, stats, approve, length_bias
dom = sys.argv[1]
spec = importlib.util.spec_from_file_location("g", os.path.join(os.path.dirname(os.path.abspath(__file__)), f"q_{dom.lower()}.py"))
g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
qs = place(g.QS, seed=f"{dom}-v1")
merge("data/questions.json", dom, qs)
if "--approve" in sys.argv: approve("data/questions.json", dom)
print(json.dumps({**stats(qs), **length_bias(qs)}))
