import json,sys
dom=sys.argv[1]
for q in json.load(open('data/questions.json'))['questions']:
  if q['domainId']!=dom: continue
  c=[o for o in q['options'] if o['isCorrect']]; w=sorted(len(o['text']) for o in q['options'] if not o['isCorrect'])
  for o in c:
    flag = 'LONG' if len(o['text'])>w[-1] else ('SHORT' if len(o['text'])<w[0] else '')
    if flag: print(q['id'],flag,len(o['text']),w,'|',o['text'])
