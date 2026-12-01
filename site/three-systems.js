(function(){var R=document.querySelector(".tsys"),$=function(s,c){return [].slice.call((c||R).querySelectorAll(s))};
var topic="money",mode="policy",filter=-1;
var tOn="flex items-center gap-2 rounded-full px-5 py-3 text-[13px] font-extrabold tab-active",tOff="flex items-center gap-2 rounded-full px-5 py-3 text-[13px] font-extrabold border border-[var(--line-dark)] bg-white";
function toggle(el,cls,on){cls.split(" ").forEach(function(c){el.classList.toggle(c,on)})}
function paint(){var key=topic+"-"+mode;$("[data-panel]").forEach(function(p){p.hidden=p.getAttribute("data-panel")!==key});
$("[data-topic]").forEach(function(b){var on=b.getAttribute("data-topic")===topic;b.className=on?tOn:tOff;b.setAttribute("aria-selected",on)});
$("[data-mode]").forEach(function(b){var m=b.getAttribute("data-mode"),on=m===mode;b.setAttribute("aria-pressed",on);
b.className="rounded-full px-4 py-2 text-[12px] font-extrabold "+(on?(m==="policy"?"bg-[#0F1113] text-white":"bg-[#E85D2A] text-white"):"text-[#5A5F64]")});
$("[data-panel]").forEach(function(p){var grids=$("div.grid",p);grids.forEach(function(g,r){var kids=[].slice.call(g.children);if(kids.length!==4)return;
kids.slice(1).forEach(function(c,i){var off=filter>=0&&filter!==i;
if(r===0){toggle(c,"bg-[#0F1113] text-white",!off);toggle(c,"bg-[#E9E4D8] text-[#8A8F94]",off)}else c.classList.toggle("opacity-35",off);
toggle(c,"hidden md:block",off)})})});
$("[data-card]").forEach(function(b){var on=+b.getAttribute("data-card")===filter;b.className=b.getAttribute(on?"data-on":"data-off");b.setAttribute("aria-pressed",on);
$("[data-v]",b).forEach(function(v){v.hidden=(v.getAttribute("data-v")==="on")!==on})})}
$("[data-topic]").forEach(function(b){b.addEventListener("click",function(){topic=b.getAttribute("data-topic");paint()})});
$("[data-mode]").forEach(function(b){b.addEventListener("click",function(){mode=b.getAttribute("data-mode");paint()})});
$("[data-card]").forEach(function(b){b.addEventListener("click",function(){var i=+b.getAttribute("data-card");filter=filter===i?-1:i;paint()})});
var track=R.querySelector(".timeline-scroll");$("[data-scroll]").forEach(function(b){b.addEventListener("click",function(){track.scrollBy({left:+b.getAttribute("data-scroll"),behavior:"smooth"})})});
var K="ht-visit-checklist",ticks=[];try{ticks=JSON.parse(localStorage.getItem(K))||[]}catch(e){}
var items=$("[data-check]");
function list(){var n=0;items.forEach(function(b,i){var on=!!ticks[i];if(on)n++;b.className=b.getAttribute(on?"data-on":"data-off");b.setAttribute("aria-pressed",on);
["[data-dot]","[data-q]"].forEach(function(s){var el=b.querySelector(s);el.className=el.getAttribute(on?"data-on":"data-off")});
b.querySelector("[data-state]").textContent=on?"Asked":"Tap to mark as asked"});
var pct=Math.round(n/7*100);R.querySelector("[data-count]").textContent=n;R.querySelector("[data-pct]").textContent=pct+"%";R.querySelector("[data-bar]").style.width=pct+"%";
R.querySelector("[data-msg]").textContent=n===0?"Start with the first question. The number comes before the tour.":n<7?"Good. Keep going — the hurt-and-transfer questions are the ones people skip.":"You asked all seven. Now get the answers in writing."}
items.forEach(function(b,i){b.addEventListener("click",function(){ticks[i]=!ticks[i];try{localStorage.setItem(K,JSON.stringify(ticks))}catch(e){}list()})});list();
})();
