import {instantiate} from './js_out/browser/jrender_runtime_wasip3.js';
import * as cli from '@bytecodealliance/preview3-shim/cli';
import * as random from '@bytecodealliance/preview3-shim/random';
import * as clocks from '@bytecodealliance/preview3-shim/clocks';
import modules from './browser_modules.json';
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export async function loadComponent(){
 if(typeof WebAssembly.Suspending!=='function'||typeof WebAssembly.promising!=='function')throw Error('HOST_JSPI_MISSING: requires WebAssembly.Suspending/promising; no fallback');
 const imports={};for(const [k,v] of Object.entries(random))imports['wasi:random/'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())]=v;for(const [k,v] of Object.entries(cli)){const kebab=k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());imports['wasi:cli/'+kebab]=v;}
 imports['wasi:clocks/monotonic-clock']=clocks.monotonicClock;
 imports['wasi:clocks/system-clock']=clocks.systemClock;
 return await instantiate(async name=>{if(!(name in modules))throw Error('CORE_MODULE_MISSING:'+name);return WebAssembly.compile(decode(modules[name]));},imports);
}
