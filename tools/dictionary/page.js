(function(){
var $=function(i){return document.getElementById(i)},all=function(s){return [].slice.call(document.querySelectorAll(s))};
var T=all('.dl-t').map(function(e){return{e:e,id:e.id,n:e.dataset.n,c:e.dataset.c,p:e.dataset.p,d:e.querySelector('.d').textContent,x:e.querySelector('.dl-ex').textContent}});
var C=all('.dx-row').map(function(e){return{n:e.querySelector('h3').textContent,h:e.getAttribute('href'),d:'Course '+e.querySelector('b').textContent}});
var K='ht-dict-saved',S=[];try{S=JSON.parse(localStorage.getItem(K))||[]}catch(e){}
if(!Array.isArray(S))S=[];
var q=$('dl-q'),sug=$('dl-sug'),cat='all';
function norm(s){return s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
function rank(name,def,k){var n=norm(name);return n===k?0:n.indexOf(k)===0?1:(' '+n).indexOf(' '+k)>-1?2:n.indexOf(k)>-1?3:def&&(' '+norm(def)).indexOf(' '+k)>-1?4:9}
function draw(){var k=norm(q.value),c=0;
 T.forEach(function(t){var ok=(cat==='all'||(cat==='saved'?S.indexOf(t.id)>-1:t.c===cat))&&(!k||rank(t.n,t.d,k)<9);t.e.hidden=!ok;if(ok)c++});
 all('.dl-l').forEach(function(h){var e=h.nextElementSibling,v=false;while(e&&e.classList.contains('dl-t')){if(!e.hidden)v=true;e=e.nextElementSibling}h.hidden=!v});
 $('dl-n').textContent=c+(c===1?' term':' terms')+(k?' for “'+q.value.trim()+'”':'');
 $('dl-none').hidden=c>0;$('dl-none-t').textContent=cat==='saved'&&!k?'Nothing saved yet. Tap Save on any term to keep it here on this device.':'No match yet. Try a shorter word, or submit the term and tell us what it means.';
 $('dl-clear').hidden=!k&&cat==='all';
 all('.dl-f [data-c]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.c===cat)})}
function sugg(){var k=norm(q.value);sug.textContent='';if(!k){sug.hidden=true;return}
 var r=C.map(function(c){return[rank(c.n,'',k),c.n,c.h,c.d]}).concat(T.map(function(t){return[rank(t.n,'',k),t.n,'#'+t.id,t.p]})).filter(function(x){return x[0]<9}).sort(function(a,b){return a[0]-b[0]}).slice(0,6);
 r.forEach(function(x){var a=document.createElement('a'),s=document.createElement('small');a.href=x[2];a.textContent=x[1];s.textContent=x[3];a.appendChild(s);sug.appendChild(a)});sug.hidden=!r.length}
function reset(){q.value='';cat='all';draw();sug.hidden=true}
q.addEventListener('input',function(){draw();sugg()});
q.addEventListener('keydown',function(e){if(e.key==='Escape')sug.hidden=true});
document.addEventListener('click',function(e){if(!e.target.closest('.dl-s'))sug.hidden=true;
 var a=e.target.closest('a[href^="#t-"]');if(a){reset()}
 var g=e.target.closest('a[href^="#letter-"]');if(g){reset()}
 var b=e.target.closest('[data-c]');if(b&&b.matches('button,a')){cat=b.dataset.c;if(b.tagName==='A')q.value='';draw()}
 var act=e.target.closest('[data-a]');if(act)go(act)});
$('dl-form').addEventListener('submit',function(e){e.preventDefault();cat='all';draw();sug.hidden=true;q.blur();$('library').scrollIntoView()});
$('dl-clear').addEventListener('click',reset);
function go(b){var id=b.closest('[data-id]').dataset.id,t=T.filter(function(x){return x.id===id})[0],a=b.dataset.a;
 if(a==='say'){speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(t.n);u.lang='en-US';u.rate=.85;speechSynthesis.speak(u)}
 if(a==='save'){var i=S.indexOf(id);i<0?S.push(id):S.splice(i,1);try{localStorage.setItem(K,JSON.stringify(S))}catch(e){}marks();if(cat==='saved')draw()}
 if(a==='share'){var l=location.origin+'/dictionary/#'+id,done=function(m){b.lastChild.textContent=m;b.classList.add('msg');setTimeout(function(){b.lastChild.textContent='Share';b.classList.remove('msg')},1800)};
  if(navigator.share)navigator.share({title:t.n+' | Hoop Think Dictionary',text:t.n+': '+t.d,url:l}).catch(function(){});
  else if(navigator.clipboard)navigator.clipboard.writeText(l).then(function(){done('Link copied')},function(){done('Copy failed')});else done('Copy failed')}}
function marks(){all('[data-a=save]').forEach(function(b){var on=S.indexOf(b.closest('[data-id]').dataset.id)>-1;b.setAttribute('aria-pressed',on);b.lastChild.textContent=on?'Saved':'Save'})}
// Word of the day: one term per calendar day, the same for every reader, stepping through the whole list
var now=new Date(),day=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/864e5)-20809,st=37;
(function g(){function f(a,b){return b?f(b,a%b):a}while(f(st,T.length)!==1)st++})();
var base=T.findIndex(function(t){return t.id==='t-court-vision'}),w=T[(((base+day*st)%T.length)+T.length)%T.length];
$('dl-w').textContent=w.n;$('dl-w').href='#'+w.id;$('dl-wp').textContent=w.p;$('dl-wd').textContent=w.d;$('dl-wx').textContent=w.x;$('wotd').dataset.id=w.id;
if(!('speechSynthesis' in window))all('[data-a=say]').forEach(function(b){b.hidden=true});
var f=$('dl-submit');f.addEventListener('submit',function(e){e.preventDefault();var b=f.querySelector('button'),m=$('dl-msg');b.disabled=true;
 fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(new FormData(f)).toString()}).then(function(r){if(!r.ok)throw 0;f.reset();m.textContent='Got it. We review every term before it goes in.'}).catch(function(){m.textContent='That didn’t send. Check your connection and try again.'}).then(function(){b.disabled=false})});
marks();draw();
if(/^#t-/.test(location.hash)){var h=$(location.hash.slice(1));if(h)h.scrollIntoView()}
})();
