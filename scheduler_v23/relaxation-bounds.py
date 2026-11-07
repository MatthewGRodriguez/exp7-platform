# Independent report-only separable unary relaxation; NEVER imported by a solver.
import json
from pathlib import Path
M=60000;out={}
for m in json.load(open('bench-data.json')):
 total=[0,0,0,0];bad=[]
 for t in m['tasks']:
  best=None
  for o in t['options']:
   if t.get('userPick')and o['ref']!=t['userPick']:continue
   for start in range(m['horizon'][0],m['horizon'][1],m['step']*M):
    end=start+o['duration']*M;p=t.get('pin');old=t.get('previous')
    if end>m['horizon'][1]or(t.get('deadline')is not None and end>t['deadline'])or not any(start>=a and end<=b for a,b in t['windows']):continue
    if p and p.get('enabled')and(start!=p['start']or(p.get('ref')and o['ref']!=p['ref'])):continue
    if any(k not in m['resources']or q>m['resources'][k]['capacity']or(q and not any(start>=a and end<=b for a,b in m['resources'][k]['availability']))for k,q in o['resources'].items()):continue
    v=[o['rank'],int(bool(t.get('pref'))and o['ref']!=t['pref']),int(bool(old)and(o['ref']!=old['ref']or start!=old['start'])),abs(start-old['start'])//M if old else 0]
    if best is None or v<best:best=v
  if best is None:bad.append(t['id'])
  else:total=[a+b for a,b in zip(total,best)]
 out[m['id']]={'lowerBound':None if bad else total,'emptyUnaryDomains':bad,'proof':'Independent lex-min per-task unary domain vectors sum to an optimistic lex bound: lex ordering is translation-invariant and additive. Dependencies/inter-task capacities dropped, not solved. A neutral-valid schedule equal to this bound proves objective optimum for THIS fixture; otherwise no gap-optimality claim.'}
Path('RELAXATION_BOUNDS.json').write_text(json.dumps(out,indent=2)+'\n')
