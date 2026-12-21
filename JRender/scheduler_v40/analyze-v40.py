from pathlib import Path
import json,collections,statistics,datetime
J=lambda n:json.loads(Path(n).read_text())
cost=J('COMPONENT_COST.json');bench=J('COMPONENT_BENCH.json');s=J('SUMMARY.pre-depth-fix.json');by=collections.defaultdict(dict)
for r in bench['rows']:
 if r['phase']!='warmup':by[(r['phase'],r['dataset'],r['seed'])][r['arm']]=r
comparisons={}
for phase in ['measured-short','measured-long']:
 comparisons[phase]={}
 for opponent in ['v33-burst','v37-rule4']:
  comparisons[phase][opponent]={}
  for arm in ['off','stream','count','first']:
   pairs=[g for k,g in by.items()if k[0]==phase and arm in g and opponent in g];c=collections.Counter('W' if g[arm]['objective']<g[opponent]['objective']else'L'if g[arm]['objective']>g[opponent]['objective']else'T'for g in pairs if not g[arm]['error']and not g[opponent]['error']);comparisons[phase][opponent][arm]={'W':c['W'],'T':c['T'],'L':c['L'],'matched':len(pairs),'excludedRuntimeFailuresNotVictories':sum(bool(g[arm]['error']or g[opponent]['error'])for g in pairs)}
work={}
for arm in ['v33-burst','v37-rule4','off','stream','count','first']:
 rs=[r for r in bench['rows']if r['phase']!='warmup'and r['arm']==arm];ds=[r.get('domainStats')or{}for r in rs];fs=[r.get('factorStats')or{}for r in rs];gs=[r.get('stats')or{}for r in rs];cs=[r.get('calendarStats')or r.get('stats')or{}for r in rs];a=sum(x.get('assessments',0)for x in ds);bad=sum(x.get('assessedInvalid',0)for x in ds);w={'cells':len(rs),'selectedPrivateAudited':sum(r['privateAudited']for r in rs),'publicTransactionsReplayed':sum(r['publicTransactionsReplayed']for r in rs),'allPrivateAssessments':a,'allPrivateCompletedInvalid':bad,'invalidPercentOfStartedAssessments':bad*100/a if a else None,'assessmentReasons':dict(sum((collections.Counter(x.get('reasonCounts',{}))for x in ds),collections.Counter())),'maxCallerOverrunMs':max((r['callerOverrunMs']for r in rs),default=0),'lateNotifications':sum(r['lateNotifications']for r in rs),'componentAncestryGainsNotCausalProof':sum(r['componentAncestryGainsNotCausalProof']for r in rs),'firstGainMedianMsAmongGaining':statistics.median(r['firstGainMs']for r in rs if r['firstGainMs']is not None)if any(r['firstGainMs']is not None for r in rs)else None,'firstComponentAncestryGainTimes':[min(q['ms']for q in r['quality']if q['hasComponent'])for r in rs if any(q['hasComponent']for q in r['quality'])]}
 for field in ['workspaceBestStarted','workspaceBestCompleted','workspaceBestInterrupted','workspaceProbes','componentBranches','componentSelected','componentLineageSelected']:w[field]=sum(x.get(field,0)for x in gs)
 for field in ['candidateAttempts','completedCounts','partialEvictions','probeStarted','probeCompleted','probeInterrupted','compileStarted','compileCompleted','compileInterrupted','streamStarted','streamCompleted','streamInterrupted','unrankStarted','unrankCompleted','unrankInterrupted','bindStarted','bindCompleted','bindInterrupted']:w[field]=sum(x.get(field,0)for x in fs)
 for field in ['outerStarted','outerCompleted','outerInterrupted','nestedStarted','nestedCompleted','nestedInterrupted','validateCalls','deltaEvaluations','invalidDeltas']:w['nativeCalendar_'+field]=sum(x.get(field,0)for x in cs)
 work[arm]=w
s.update({'atCST':datetime.datetime.now().isoformat()+' CST','comparisons':comparisons,'work':work,'finalRows':len(bench['rows']),'finalFailures':bench['failures'],'initialRowsPreserved':len(J('COMPONENT_BENCH.initial.json')['rows']),'preDepthFixRowsPreserved':len(J('COMPONENT_BENCH.pre-depth-fix.json')['rows']),'totalPrivateAudited':sum(r['privateAudited']for r in bench['rows']),'totalPublicTransactionsReplayed':sum(r['publicTransactionsReplayed']for r in bench['rows']),'longVectors':[{k:r[k]for k in ['dataset','seed','arm','objective','firstGainMs','callerOverrunMs']}for r in bench['rows']if r['phase']=='measured-long']})
Path('SUMMARY.json').write_text(json.dumps(s,indent=2))
md='# All exact-final-source native diagnostic outcomes (NOT globalTimefold comparison)\n\n|phase|dataset|seed|arm|eligible objective|firstgain ms|privateaudited|publictxreplayed|actualcaller ms|overrun ms|latenotification|error|\n|---|---|---:|---|---|---:|---:|---:|---:|---:|---:|---|\n'
for r in bench['rows']:md+='|'+'|'.join(map(str,[r['phase'],r['dataset'],r['seed'],r['arm'],r['objective'],r['firstGainMs'],r['privateAudited'],r['publicTransactionsReplayed'],r['actualCallerMs'],r['callerOverrunMs'],r['lateNotifications'],r['error']]))+'|\n'
md+='\nBoth priorentire156cellmatrices,allwarmups/losses/errors/audits preserved .initial and .pre-depth-fix; no percase best-of. Finalsource factor admission192cells includesall48warmups+144measured; initialindividualtimingretention limitation COST_RETENTION_LIMITATION. Sourcecostimports unchanged by finalresume-only schemafix; no policy tuning.\n';Path('ALL_COMPARISONS.md').write_text(md)
print(json.dumps({'atCST':s['atCST'],'comparisons':comparisons,'private':s['totalPrivateAudited'],'public':s['totalPublicTransactionsReplayed']},indent=2))
