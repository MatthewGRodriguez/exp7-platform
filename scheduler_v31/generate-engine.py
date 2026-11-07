from pathlib import Path
import hashlib,json,difflib
p=Path('provenance/JFactor_exp6.js');s=p.read_text();assert hashlib.sha256(s.encode()).hexdigest()=='c65acb90525ad8f502d785d0dc3b90dc319be0d16dbbb56b194d9023e246b87a'
s=Path('score-algebra.cjs').read_text()+'\n'+s
rules=[('if (jV > bestJ)','if (jfScoreGreater(jV, bestJ))',1),('if (jV > highestJFind)','if (jfScoreGreater(jV, highestJFind))',2),('j += highestJFind','j = jfScoreAdd(j, highestJFind)',6),('j = option.length > 0 ? j / option.length : 0','j = option.length > 0 ? jfScoreDivide(j, option.length) : 0',1),('this.j = option.length > 0 ? j / option.length : 0','this.j = option.length > 0 ? jfScoreDivide(j, option.length) : 0',1)]
# Replace the longer mean expression first to avoid substring collision.
for a,b,n in [rules[4],*rules[:4]]:
 assert s.count(a)==n,(a,s.count(a),n);s=s.replace(a,b)
s+='\nmodule.exports.JFLexScore=JFLexScore;module.exports.jfScoreGreater=jfScoreGreater;module.exports.jfScoreAdd=jfScoreAdd;module.exports.jfScoreDivide=jfScoreDivide;\n'
Path('jfactor-lex.experimental.cjs').write_text(s);Path('ENGINE_PATCH.diff').write_text(''.join(difflib.unified_diff(p.read_text().splitlines(True),s.splitlines(True),fromfile='original',tofile='experimental')));Path('ENGINE_PROVENANCE.json').write_text(json.dumps({'originalSHA256':hashlib.sha256(p.read_bytes()).hexdigest(),'experimentalSHA256':hashlib.sha256(s.encode()).hexdigest(),'rules':rules,'scope':'Opt-in comparison/add/mean algebra ONLY; original numeric operations as fallback; clone/probe/simulation/commit flow unchanged.'},indent=2))
