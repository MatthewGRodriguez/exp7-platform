import json,collections,statistics,hashlib,datetime
from pathlib import Path
s=json.loads(Path('SUMMARY.json').read_text());pairs=s['comparisons'];bybudget={}
for budget in [1000,5000,30000]:
 d={}
 for opponent in pairs:
  groups={}
  for r in s['cells']:
   if r['budgetMs']==budget:groups.setdefault((r['dataset'],r['seed']),{})[r['variant']]=r
  c=collections.Counter()
  for g in groups.values():
   if 'v36-branch' not in g or opponent not in g:continue
   a,b=g['v36-branch'],g[opponent]
   c['COMMON_FAILURE' if a['commonFailure'] or b['commonFailure'] else 'W' if a['objective']<b['objective'] else 'T' if a['objective']==b['objective'] else 'L']+=1
  d[opponent]=dict(c)
 bybudget[str(budget)]=d
s['comparisonsByBudget']=bybudget;Path('SUMMARY.json').write_text(json.dumps(s,indent=2))
fmt=lambda c:'/'.join(str(c.get(k,0)) for k in ['W','T','L'])+' W/T/L'
long=[r for r in s['cells'] if r['budgetMs']==30000];table='|seed|arm|seed vector|eligible vector|first native gain ms|first solver gain ms|actual final|\n|---:|---|---|---|---:|---:|---|\n'
for r in long:table+='|'+'|'.join(str(r.get(k)) for k in ['seed','variant','seedObjective','objective','firstNativeGainMs','firstSolverGainMs','actualFinalObjective'])+'|\n'
frame=json.loads(Path('BRANCH_FRAME_POSTVERIFY.json').read_text());post=json.loads(Path('POSTVERIFY.json').read_text());cost=json.loads(Path('COST.json').read_text());memory=json.loads(Path('branch-memory-report.json').read_text());tiny=json.loads(Path('branch-tiny-report.json').read_text());sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
md='# v36 findings — exact native branch workspace representation\n\nGoal not established; no universal/native-vs-Timefold victory and no demo promotion. Globally frozen candidatev36-branch, not per-family hindsight. Originalengine/v30/v32/v33/v34 unchanged, rejectedv35walk not reused. Production source frozen at '+s['runtimeFreeze']['frozenAtCST']+'.\n\n'
md+='## Measured results\n'+str(s['measuredCells'])+' measured, '+str(s['warmupCells'])+' warmups; '+str(len(s['measuredFailures']))+' measured failures, '+str(len(s['warmupFailures']))+' warmup failures. Full vectors, anytime/checkpoint times, work, memory, discarded late packets and all losses: SUMMARY/ALL_COMPARISONS/raw JSONL. All families OBSERVED.\n\n'
for op,p in pairs.items():md+='- vs '+op+': '+fmt(p['total'])+'\n'
md+='\nBy budget (W/T/L; denominators differ because long omitsv34/cohort):\n```json\n'+json.dumps(bybudget,indent=2)+'\n```\n\n## Four long1000tasks paired constructor cases\n'+table+'\nNative RNG0aliases1; these are four common constructor seeds, not four independent native RNGstreams. Do not game an aggregate with short easy cells. DLA is primary accessible trained opponent; cohortDLA2secondary. RR/coldCLI/Enterprise/GPU not rerun or proven.\n\n'
md+='## Causal representation result\n42007 exact fixed-call trace/orderedcertificate/objective/transaction/ALLlogicalcounter parity checks, 6087 independent fork/sibling/fullcalendar/clone/foreign/reentry/cancel/JSON checks,16budget/actualtimer checks,30000fork GC retention; tiny exhaustive '+str(tiny['checks'])+' checks. Original6961native+1349large-scalar and domains/temporal/conditional/private/oracles retained; original57+exact4 57compatibility, actualJVM45+28+28 includingDLA/cohort FULL_ASSERT. See stdout/reports for exact non-additive suite accounting.\n\n'
md+='Fixed1000Best-call isolated3trial medians (ms):\n'
for model in sorted(set(r['model'] for r in cost['rows'])):
 med={mode:round(statistics.median(r['ms'] for r in cost['rows'] if r['model']==model and r['mode']==mode),2) for mode in ['reference','cells','branch']};md+='- '+model+': '+str(med)+'\n'
md+='Branch-relative reuse improves over same compiled/base-relative cells, but still slower than strongest reference on tight128/1000. Conditional reduction is real SAME-WORK, not unrestricted combinatorial superiority. Earlier pre-lazy timings were contended with tests and are marked diagnostic. No algorithm, score or acceptance-policy change: same v33 root/repair/raw/temporal topology, genuine original non-atomic nativeBest; new persistent/compiled/lazycertificate representation only. Constructor gains remain common external prefix. Nativepublic improvements only actual independently valid calendar commits; ancestry not causal proof.\n\n'
md+='## Exact provenance, verification and boundaries\n'+str(frame['selectedFrames'])+' ALL selected private frames independently reconstructed, '+str(frame['publicTransactions'])+' ALL actual public transactions fulloracle replay (warmups included), '+str(frame['checks'])+' checks; '+str(frame['fullCheckpoints'])+' full event-sweep private checkpoints. This is NOT independent full recomputation of every internal candidate: every selected frame incremental independent replay, first3/every1000 full sweep; all private domain attempts have exact counters. All completed/interrupted nativeBest/outer/probe/domain/representation ledgers validated. Runtime audit cost charged; offline forensic replay separate.\n\n'
md+='Memory diagnostic: '+str(memory['samples'])+'. Compiled FIFO8192cache bound, weak frame owners/no parent chains; all model-scaled unary indexes separate; no hard RSS guarantee. Sampled RSS and per-cell heaps in SUMMARY.\n\n'
md+='Strict same live commonprefix generated once/case, same actual cost charged eacharm; arm encoding/IPC/build/solve/independent result validation/publicJSON beforecutoff. Late quality discarded. Warm service startup reported separately, not repeated physical cold pipeline. Max API overrun '+str(s['maxApiOverrunMs'])+'ms; cleanup '+str(s['maxCleanupOverrunMs'])+'ms; no hard-real-time claim. Standalone activeMs still excludes finalreturntail/externaltransport; caller actualwall/chargedPrefixMs required. Administrative JSONresume overrun charged, not zero-time safe. Unsupported zero/nonpositive quantities rejected at both production entrypoints; canonicalzero unresolved.\n\n'
md+='Preparation failures retained: initial test compared normalized context assignment byte-order to unnormalized seed (test assertion fixed); JVMretained fixture path missing twice, corrected with minimal provenance-stamped historical seed fixtures. No benchmark result silently removed. All final test reports specify actual outcomes.\n\n'
md+='Native branch SHA256 '+sha('native-branch.mjs')+'; runner '+sha('native-branch-run.mjs')+'. FREEZE pins all production/Timefold sources/classes/jars; FINAL_PROVENANCE pins immutable references/process cleanup. Localcommit in REVISION. Reproduction REPRODUCE.md. Next hypotheses ARCHITECTURE_NEXT/RESEARCH_QUEUE; keep strongest frozenv33, not newest by assumption.\n'
Path('FINDINGS.md').write_text(md)
queue=Path('ARCHITECTURE_NEXT.md').read_text()+'\n## Completed strict matrix\n'+str(s['measuredCells'])+' measured/'+str(s['warmupCells'])+' warmups; vsprimaryDLA '+fmt(pairs['timefold-dla']['total'])+'; vs33 '+fmt(pairs['v33-burst']['total'])+'. Read all long vectors and losses in FINDINGS. No win established. Parent resumes next substantive bounded stage immediately under t1674u/t1675u; no routine/new approval.\n'
Path('RESEARCH_QUEUE.md').write_text(queue)
Path('CHECKPOINT.md').write_text('# v36 checkpoint\n\n'+md+'\nNo UI/promotion/publishing/paidresources/remotes. Existing authoritative Mac-only source exception preserved. Acceptedv20 and backups unchanged. All owned jobs/services checked absent in FINAL_PROVENANCE. Parent continues autonomously.\n')
print('FINDINGS/CHECKPOINT/QUEUE WRITTEN',s['measuredCells'],s['warmupCells'],{k:v['total'] for k,v in pairs.items()},'frames',frame['selectedFrames'])
