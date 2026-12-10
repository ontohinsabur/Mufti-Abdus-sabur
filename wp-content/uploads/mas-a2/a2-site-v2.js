/* Mufti Abdus Sabur — A2 site script v2: menu, hero motion, growth effects, scroll progress */
(function(){
 var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 function menu(){
  var h=document.querySelector('.a2-hdr'),b=h&&h.querySelector('.a2-mtog');if(!b)return;
  b.addEventListener('click',function(){var o=h.classList.toggle('open');b.setAttribute('aria-expanded',o?'true':'false');});
  h.querySelectorAll('.a2-nav a').forEach(function(a){a.addEventListener('click',function(){h.classList.remove('open');b.setAttribute('aria-expanded','false');});});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&h.classList.contains('open')){h.classList.remove('open');b.setAttribute('aria-expanded','false');b.focus();}});
 }
 function progress(){
  var d=document.documentElement,t=0;
  function up(){t=0;var m=d.scrollHeight-innerHeight;d.style.setProperty('--a2-sp',m>0?Math.min(1,scrollY/m).toFixed(4):1);}
  addEventListener('scroll',function(){if(!t){t=1;requestAnimationFrame(up);}},{passive:true});addEventListener('resize',up);up();
 }
 function particles(host,wrap){
  var c=document.createElement('canvas');c.setAttribute('aria-hidden','true');wrap.appendChild(c);
  var ctx=c.getContext('2d');if(!ctx)return;
  var W=0,H=0,dpr=Math.min(devicePixelRatio||1,2),pts=[],sp=[],raf=0,last=0,on=false;
  function size(){var r=host.getBoundingClientRect();W=r.width;H=r.height;c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
   var n=Math.round(Math.min(60,Math.max(22,W*H/18000)));pts=[];for(var i=0;i<n;i++)pts.push({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.35,vy:(Math.random()-.5)*.35,r:Math.random()*1.6+.9,p:Math.random()*6.28});}
  function draw(t){var dt=last?Math.min(50,t-last)/16.7:1;last=t;ctx.clearRect(0,0,W,H);var L=W<600?95:130,i,j,a,b;
   for(i=0;i<pts.length;i++){a=pts[i];a.x+=a.vx*dt;a.y+=a.vy*dt;if(a.x<-10)a.x=W+10;if(a.x>W+10)a.x=-10;if(a.y<-10)a.y=H+10;if(a.y>H+10)a.y=-10;
    for(j=i+1;j<pts.length;j++){b=pts[j];var dx=a.x-b.x,dy=a.y-b.y,d=dx*dx+dy*dy;if(d<L*L){ctx.strokeStyle='rgba(24,119,242,'+(.16*(1-Math.sqrt(d)/L)).toFixed(3)+')';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}}}
   for(i=0;i<pts.length;i++){a=pts[i];a.p+=.03*dt;ctx.fillStyle='rgba(24,119,242,'+(.3+.25*Math.sin(a.p)).toFixed(3)+')';ctx.beginPath();ctx.arc(a.x,a.y,a.r,0,6.283);ctx.fill();}
   if(Math.random()<.03*dt&&sp.length<7)sp.push({x:Math.random()*W,y:H+10,v:.6+Math.random()*1.1,l:40+Math.random()*70,a:0});
   for(i=sp.length-1;i>=0;i--){var s=sp[i];s.y-=s.v*2*dt;s.a=Math.min(1,s.a+.03*dt);var g=ctx.createLinearGradient(s.x,s.y,s.x,s.y+s.l);g.addColorStop(0,'rgba(66,183,255,'+(.5*s.a).toFixed(3)+')');g.addColorStop(1,'rgba(66,183,255,0)');ctx.strokeStyle=g;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(s.x,s.y);ctx.lineTo(s.x,s.y+s.l);ctx.stroke();ctx.fillStyle='rgba(24,119,242,'+(.7*s.a).toFixed(3)+')';ctx.beginPath();ctx.arc(s.x,s.y,1.8,0,6.283);ctx.fill();if(s.y+s.l<-10)sp.splice(i,1);}
   if(on)raf=requestAnimationFrame(draw);}
  function start(){if(on)return;on=true;last=0;raf=requestAnimationFrame(draw);}function stop(){on=false;cancelAnimationFrame(raf);}
  size();var rt;addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(size,200);});
  if('IntersectionObserver' in window){new IntersectionObserver(function(es){es.forEach(function(e){e.isIntersecting&&!document.hidden?start():stop();});}).observe(host);}else start();
  document.addEventListener('visibilitychange',function(){document.hidden?stop():start();});
 }
 function heroes(){
  var hs=document.querySelectorAll('.a2-fx-hero,.mas-pagehead,main.mas-professional-article section.mas-article-hero,.olx .page-header');
  hs.forEach(function(h){if(h.querySelector('.a2-anim'))return;h.classList.add('a2-fx-host');
   var w=document.createElement('div');w.className='a2-anim';w.setAttribute('aria-hidden','true');
   w.innerHTML='<div class="a2g"></div><span class="a2o a2o1"></span><span class="a2o a2o2"></span><span class="a2o a2o3"></span><div class="a2s"></div>';
   h.insertBefore(w,h.firstChild);if(!reduce)particles(h,w);});
 }
 function growth(){
  var L=document.querySelectorAll('.mga');if(!L.length)return;
  L.forEach(function(l){l.parentNode.classList.add('mga-host');});
  function set(l,on){l.classList.toggle('on',on);}
  if(reduce)return;
  if(!('IntersectionObserver' in window)){L.forEach(function(l){set(l,true);});return;}
  var io=new IntersectionObserver(function(es){es.forEach(function(e){set(e.target,e.isIntersecting&&!document.hidden);});},{rootMargin:'80px 0px'});
  L.forEach(function(l){io.observe(l);});
 }
 function init(){menu();progress();heroes();growth();}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
