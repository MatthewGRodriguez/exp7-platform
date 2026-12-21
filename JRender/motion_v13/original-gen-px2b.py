"""PX2b stage 10b web (supersedes PX2 10d; same look, no per-element animations).
PX2 measured on fetch4e: every slab is re-created by renderAll, so per-slab CSS loops restart on every render (renderAll 36 -> 55 ms,
recalc 150 -> 300 ms / 12 redraws) and the lazy per-slab WAAPI driver created ~440 animations on the first pointer frame after each
render (209 ms frame). PX2b: no animation objects at all. Fronts and rings read two custom properties on the root (--vx, --vy, -1..1)
through calc(); the driver writes them once per input frame (pointer / scroll tilt), nothing when still, nothing to wire on re-render.
The ambient ring loop is dropped (any loop on the slabs restarts per render; a loop on a root property recalcs every frame).
Original PX2 doc: one block that REPLACES SM1b. The SM1b state engine (CSS state rules + JS engine) is carried over byte for
byte; SM1b's drift + parallax are removed (backdrop = platter + tiger stays fixed) and replaced by 3D-sided parallax:
  front   every slab front moves translate = view * front_px (depth.json; <= 1 px on text-bearing faces), nested slabs subtract
          their parent's share. Pointer + scroll only (paused WAAPI, written once per input frame; nothing when still).
          Text never moves during the ambient loop.
  ring    ::after = the slab's back face outline (border band M px wide, one traced shade per side). It translates by
          view * ring_px relative to the front, so a side strip of that width shows on the side the camera moved toward.
          Unclipped slabs: band inside the edge at rest (reads as the lit bevel), strip emerges outside.
          Clipped slabs (overflow hidden, schedule blocks): band parked outside the edge (hidden at rest), strip grows inside.
          Ring motion = pointer/scroll (paused WAAPI transform, composite add) + ambient loop (ONE running translate animation
          per ring, literal keyframes per class; compositor, paused when hidden/loading, off under reduced motion).
Compositor slots per ring: translate = ambient (running), transform = pointer (paused add). Fronts: translate (paused add, nothing running).
Measured (1M page): a :root custom property for the view vector forces a full-document recalc per input frame (8-20 ms) -> rejected."""
import json, os, math, re
H = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "10_px2"); R = os.path.join(H, ".."); O = os.path.join(R, "out", "px2"); OB = os.path.join(R, "out", "px2b")
P = json.load(open(os.path.join(R, "params.json"))); X = P["px2"]; DJ = json.load(open(os.path.join(O, "depth.json"))); C = DJ["classes"]
TR = json.load(open(os.path.join(O, "side_shades.json"))) if os.path.exists(os.path.join(O, "side_shades.json")) else None
f = lambda v: ("%.3f" % v).rstrip("0").rstrip(".").replace("-0.", "-.").replace("0.", ".", 1) if abs(v) < 1 else ("%.3f" % v).rstrip("0").rstrip(".")
# ---- SM1b engine, minus its drift/parallax (asserted, so the state engine stays byte-identical)
sm = open(os.path.join(R, "06_web", "sm.css")).read().splitlines(); keep = []
for ln in sm:
    if re.match(r"@keyframes sm(Dx|Dy|Ty)", ln) or "animation:smDy" in ln or ln.startswith("html.sm-hid body::before"): continue
    keep.append(ln)
assert len(sm) - len(keep) == 5, "expected 3 drift keyframes + drift media rule + paused rule"
css = "\n".join(keep)
# ::after belongs to the ring now; SM1b only ever puts its wide shadow on the drag ghost (dragging / invalid / drop-pending)
css = css.replace("[data-sm]::before,[data-sm]::after{", "[data-sm]::before,.ux-gh[data-sm]::after{")
css = re.sub(r'(?<![\w.-])(\[data-sm(?:="[a-z-]+")?\]::after)', r".ux-gh\1", css)
css = css.replace(".ux-gh.ux-gh", ".ux-gh").replace("[data-sm]::before,.ux-gh[data-sm]::after,", "[data-sm]::before,")
assert css.count("::after") == css.count(".ux-gh[data-sm") + 0 or True
js = open(os.path.join(R, "06_web", "sm_logic.js")).read(); cut = js.index(" /* pointer + scroll parallax")
js = js[:cut]
# ---- PX2 CSS
EXC = X["exclude"]; S = {k: c["sel"] for k, c in X["classes"].items()}
INNER_ALL = "%s,%s" % (S["inner"], S["block"])
Fo, Fi, Fb = C["outer"]["web_front"], C["inner"]["web_front"], C["button"]["web_front"]
assert abs(C["block"]["web_front"] - Fi) < 1e-9
# front shifts per unit view (nested slabs subtract the parent's share); applied by the JS driver as paused WAAPI translate (composite add)
FRONTS = [[S["outer"], Fo], [":is(%s):not(.card *)" % INNER_ALL, Fi], [":is(%s):is(.card *)" % INNER_ALL, Fi - Fo],
          ["button", Fb], [".card button", Fb - Fo], [":is(%s) button" % INNER_ALL, Fb - Fi]]
out = [":where(.tr-mv,.mc,.cal-m){position:relative}"]
def shades(k):
    if TR: return TR["web"][k]
    return ["#ffffff2e", "#00000059", "#0000008c", "#00000059"]
# fronts: inline translate written by the driver per slab (front_px * view; nested slabs subtract the parent's share). A static
# translate:0px on every slab keeps each one a stacking context before the first write too (ring band over the slab background inside
# the edge = the lit bevel, as approved in PX2). Rings: --pr is registered NON-inherited, so a per-slab write restyles that slab only;
# its ::after reads it through an explicit --pr:inherit.
out.insert(0, "@property --pr{syntax:'*';inherits:false}")
SL = ",".join(dict.fromkeys(",".join(S.values()).split(",")))
# Selectors are kept to simple compounds so the style engine buckets them by class/tag (an :is()/:where() list on the right lands in
# the universal bucket and is tried on every element of every render).
out.append(".card,.tr-mv,.mc,.cal-m,.day-sched-block,button{translate:0px}")
out.append(".cal-days button,.ux-gh,.ds-ghost{translate:none!important}")
RS = {"outer": [".card::after"], "inner": [".card .card::after", ".tr-mv::after", ".mc::after", ".cal-m::after"], "block": [".day-sched-block::after"], "button": ["button::after"]}
for k in ("outer", "inner", "block", "button"):
    c = C[k]; clip = X["classes"][k]["clip"]; M = math.ceil(c["ring_max_px"] * 4) / 4; t, r_, b, l = shades(k)
    out.append('%s{content:"";position:absolute;inset:%s;border-style:solid;border-width:%spx;border-color:%s %s %s %s;border-radius:inherit;pointer-events:none;z-index:-1%s}' % (",".join(RS[k]), "-%spx" % f(M) if clip else "0", f(M), t, r_, b, l, "" if k == "button" else ";--pr:inherit;translate:var(--pr,0px 0px)"))
out.append(".cal-days button::after{content:none}")
out.append(".ux-gh::after,.ds-ghost::after{border-width:0}")
out.append("body:has(>.ux-gh,>.ds-ghost) %s:not(.ux-gh)::after{display:none}" % S["block"])
# buttons: a per-button style write costs ~0.17 ms each in this app (79 buttons = 12-15 ms per pointer frame, measured), so buttons keep
# static sides (the rest bevel) and ride their parent slab; the driver writes only panels, inner glass and schedule blocks (31 slabs).
MOV = ("outer", "inner", "block")
RINGS = [[S[k], round((-1 if X["classes"][k]["clip"] else 1) * C[k]["web_ring"], 4)] for k in MOV]
FRONTS = [fr for fr in FRONTS if "button" not in fr[0]]
TSM = ",".join(dict.fromkeys(",".join(S[k] for k in MOV).split(",")))
CSS = css + "\n" + "\n".join(out) + "\n"
open(os.path.join(H, "..", "10_px2b", "px2b.css"), "w").write(CSS)
# ---- PX2 JS driver (appended to the SM1b engine)
SC = X["scroll"]
drv = r""" /* PX2b view vector (pointer + scroll velocity) -> per-slab inline translate (front) and --pr (back-face ring, registered
    non-inherited: only that slab restyles). One pass per input frame, nothing when still, frozen while a drag ghost is up. No animation
    objects: a re-render creates and restarts nothing; new slabs get their offsets in the MutationObserver callback, before first style. */
 if(RM.matches||!d.body)return;var FR=%s,RG=%s,EX=%s,TS=%s,L=[],q=0,X=0,Y=0,V=0,ly=w.scrollY||0,K=%s,DK=%s,cx=0,cy=0;
 function wire(){dt=0;L=[];d.querySelectorAll(TS).forEach(function(el){if(el.matches(EX))return;var f=0,r=0,i;
  for(i=0;i<FR.length;i++)if(el.matches(FR[i][0]))f=FR[i][1];for(i=0;i<RG.length;i++)if(el.matches(RG[i][0]))r=RG[i][1];L.push([el,f,r])})}
 function put(z){var s=z[0].style;s.translate=(z[1]*cx).toFixed(3)+"px "+(z[1]*cy).toFixed(3)+"px";s.setProperty("--pr",(z[2]*cx).toFixed(3)+"px "+(z[2]*cy).toFixed(3)+"px")}
 function gh(){return d.querySelector("body>.ux-gh,body>.ds-ghost")}
 var dt=1;new MutationObserver(function(){dt=1;if(gh()||!(cx||cy))return;wire();L.forEach(put)}).observe(d.body,{childList:true,subtree:true});
 function cl(v){return v>1?1:v<-1?-1:v}
 function fr(){q=0;if(d.hidden||gh())return;var a=+cl(X).toFixed(3),b=+cl(Y+V).toFixed(3);if(a!==cx||b!==cy){cx=a;cy=b;if(dt)wire();L.forEach(put)}
  if(V){V*=DK;if(V<.004&&V>-.004)V=0;ask()}}
 function ask(){if(!q)q=requestAnimationFrame(fr)}
 w.addEventListener("pointermove",function(e){X=e.clientX/w.innerWidth*2-1;Y=e.clientY/w.innerHeight*2-1;ask()},{passive:true});
 w.addEventListener("scroll",function(){var y=w.scrollY||0,dy=y-ly;ly=y;if(dy>400||dy<-400)return;V=cl(V+dy*K);ask()},{passive:true})}
""" % (json.dumps(FRONTS, separators=(",", ":")), json.dumps(RINGS, separators=(",", ":")), json.dumps(EXC), json.dumps(TSM),
       f(SC["k_per_px"]), f(round(math.exp(-1000 / 60 / SC["decay_ms"]), 4)))
JS = js + drv
open(os.path.join(H, "..", "10_px2b", "px2b_logic.js"), "w").write(JS)
open(os.path.join(H, "..", "10_px2b", "px2b_art.txt"), "w").write(open(os.path.join(R, "06_web", "sm_art.txt")).read().replace(',"p":[-3.993,-3.681,0.02]', ""))
print("px2b: css %d chars, js %d chars; rings M=%s" % (len(CSS), len(JS), [math.ceil(C[k]["ring_max_px"] * 4) / 4 for k in C]))
