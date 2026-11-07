function U(C,A){var d=document,h=d.documentElement,w=window,J=JSON.parse(A),T=".day-sched-block[data-ai],button,.ux-gh",RM=w.matchMedia?w.matchMedia("(prefers-reduced-motion:reduce)"):{matches:!1};if(U.k)return;U.k=1;
 d.head.appendChild(d.createElement("style")).textContent=C;
 function go(el,s){var f=el.getAttribute("data-sm")||"idle",e;if(f===s)return;e=J.e[f+">"+s]||[120,0];el.style.setProperty("--sm-ms",e[0]+"ms");el.style.setProperty("--sm-ez",J.z[e[1]]);el.setAttribute("data-sm",s)}
 function tg(n){return n&&n.closest?n.closest(T):null}
 d.addEventListener("pointerover",function(e){var t=tg(e.target);if(t&&t.getAttribute("data-sm")!=="pressed"&&!t.disabled)go(t,t.classList.contains("ux-sel")?"selected":"hover")},true);
 d.addEventListener("pointerout",function(e){var t=tg(e.target);if(!t||t.contains(e.relatedTarget))return;go(t,t.classList.contains("ux-sel")?"selected":"idle")},true);
 d.addEventListener("pointerdown",function(e){var t=tg(e.target);if(t&&!t.disabled)go(t,"pressed")},true);
 d.addEventListener("pointerup",function(e){var t=tg(e.target);if(t&&t.getAttribute("data-sm")==="pressed")go(t,"hover")},true);
 d.addEventListener("focusin",function(e){var t=tg(e.target);try{if(t&&t.matches(":focus-visible"))go(t,"focus")}catch(x){}});
 d.addEventListener("focusout",function(e){var t=tg(e.target);if(t&&t.getAttribute("data-sm")==="focus")go(t,"idle")});
 function sync(){requestAnimationFrame(function(){d.querySelectorAll('[data-sm="selected"]').forEach(function(x){if(!x.classList.contains("ux-sel"))go(x,"idle")});d.querySelectorAll(".ux-sel").forEach(function(x){go(x,"selected")});
  h.setAttribute("data-sm-app",d.getElementById("ux-ap")?(d.querySelector("#ux-ap .ux-undo")?"undo":"apply-preview"):"ready")})}
 w.addEventListener("click",function(){sync();setTimeout(sync,320)},true);w.addEventListener("keydown",sync,true);
 /* drag ghost from UX1: map its classes to dragging / invalid / settling (observer on body children only, attributes only on the ghost) */
 var GO=new MutationObserver(function(){var g=d.querySelector("body>.ux-gh");if(!g)return;go(g,g.classList.contains("ux-esc")||g.classList.contains("ux-bnc")?"settling":g.classList.contains("ux-no")?"invalid":g.classList.contains("ux-up")?"dragging":"drop-pending")});
 new MutationObserver(function(m){m.forEach(function(r){r.addedNodes.forEach(function(n){if(n.classList&&n.classList.contains("ux-gh")){go(n,"dragging");GO.observe(n,{attributes:true,attributeFilter:["class"]})}})});sync()}).observe(d.body,{childList:true});
 d.addEventListener("visibilitychange",function(){h.classList.toggle("sm-hid",d.hidden)});
 /* PX2b view vector (pointer + scroll velocity) -> per-slab inline translate (front) and --pr (back-face ring, registered
    non-inherited: only that slab restyles). One pass per input frame, nothing when still, frozen while a drag ghost is up. No animation
    objects: a re-render creates and restarts nothing; new slabs get their offsets in the MutationObserver callback, before first style. */
 if(RM.matches||!d.body)return;var FR=[[".card:not(.card .card)",0.9676],[":is(.card .card,.tr-mv,.mc,.cal-m,.day-sched-block):not(.card *)",-0.7697],[":is(.card .card,.tr-mv,.mc,.cal-m,.day-sched-block):is(.card *)",-1.7373]],RG=[[".card:not(.card .card)",0.6421],[".card .card,.tr-mv,.mc,.cal-m",0.9035],[".day-sched-block",-0.9035]],EX=".ux-gh,.ds-ghost,.cal-days button",TS=".card:not(.card .card),.card .card,.tr-mv,.mc,.cal-m,.day-sched-block",L=[],q=0,X=0,Y=0,V=0,ly=w.scrollY||0,K=.012,DK=.938,cx=0,cy=0;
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
