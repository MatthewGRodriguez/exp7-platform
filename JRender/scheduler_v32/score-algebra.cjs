class JFLexScore {
 constructor(values,denominator=1n){this.values=Object.freeze(values.map(BigInt));this.denominator=BigInt(denominator);if(this.values.length!==4||this.denominator<=0n)throw Error('lex shape');Object.freeze(this)}
 compare(b){if(typeof b==='number'){if(b===-Number.MAX_VALUE)return 1;throw Error('Unsupported mixed scalar/lex')}for(let i=0;i<4;i++){const d=this.values[i]*b.denominator-b.values[i]*this.denominator;if(d!==0n)return d>0n?1:-1}return 0}
 plus(b){if(b===0)return this;if(!(b instanceof JFLexScore))throw Error('Mixed score sum');return new JFLexScore(this.values.map((v,i)=>v*b.denominator+b.values[i]*this.denominator),this.denominator*b.denominator)}
 divide(n){return new JFLexScore(this.values,this.denominator*BigInt(n))}
}
function jfScoreGreater(a,b){if(a instanceof JFLexScore)return a.compare(b)>0;if(b instanceof JFLexScore){if(a===-Number.MAX_VALUE)return false;throw Error('Mixed score compare')}return a>b}
function jfScoreAdd(a,b){if(a instanceof JFLexScore)return a.plus(b);if(b instanceof JFLexScore)return b.plus(a);return a+b}
function jfScoreDivide(a,b){return a instanceof JFLexScore?a.divide(b):a/b}
