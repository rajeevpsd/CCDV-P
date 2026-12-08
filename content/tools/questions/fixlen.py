"""Apply exact text replacements to a generator: python3 -I tools/questions/fixlen.py q_d2.py map.json"""
import json,sys,os
p=os.path.join(os.path.dirname(os.path.abspath(__file__)),sys.argv[1]); s=open(p).read()
R=json.load(open(sys.argv[2])); miss=[k for k in R if k not in s]
for k,v in R.items(): s=s.replace(k,v)
open(p,'w').write(s); print('missing',miss)
