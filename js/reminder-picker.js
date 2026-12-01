/* ---------- reminder picker (shared by composer and editor) ---------- */
var CHEV_R='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
var CHEV_L='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
/* בוחר תאריך ושעה פנימי: בלי חלון הבחירה המובנה של המכשיר (שגרם לקריסה באנדרואיד) */
function makeDateTimePicker(onApply){
  var root=el('div','dtp'),sel=null,vy=0,vm=0;
  var head=el('div','dtp-head'),title=el('span','dtp-title');
  var prev=el('button','dtp-nav');prev.type='button';prev.setAttribute('aria-label','חודש קודם');prev.innerHTML=CHEV_R;
  var next=el('button','dtp-nav');next.type='button';next.setAttribute('aria-label','חודש הבא');next.innerHTML=CHEV_L;
  head.appendChild(prev);head.appendChild(title);head.appendChild(next);
  var grid=el('div','dtp-grid');grid.setAttribute('role','grid');
  var tm=el('div','dtp-time');
  function tcol(max,step,label){
    var c=el('div','dtp-tc'),up=el('button','dtp-step','▲'),dn=el('button','dtp-step','▼'),inp=document.createElement('input');
    up.type=dn.type='button';up.setAttribute('aria-label',label+' למעלה');dn.setAttribute('aria-label',label+' למטה');
    inp.type='text';inp.setAttribute('inputmode','numeric');inp.maxLength=2;inp.setAttribute('aria-label',label);
    function val(){var n=parseInt(inp.value,10);return isNaN(n)?0:Math.max(0,Math.min(max-1,n))}
    function show(n){inp.value=String(((n%max)+max)%max).padStart(2,'0')}
    up.onclick=function(){show(val()+step)};dn.onclick=function(){show(val()-step)};
    inp.onblur=function(){show(val())};inp.onfocus=function(){try{inp.select()}catch(e){}};
    c.appendChild(up);c.appendChild(inp);c.appendChild(dn);
    return {el:c,get:val,set:show};
  }
  var H=tcol(24,1,'שעה'),M=tcol(60,5,'דקות');
  tm.appendChild(H.el);tm.appendChild(el('span','dtp-colon',':'));tm.appendChild(M.el);
  var ok=el('button','main','קבע תזכורת');ok.type='button';
  function today0(){var t=new Date();return new Date(t.getFullYear(),t.getMonth(),t.getDate())}
  function draw(){
    var t0=today0();
    title.textContent=new Date(vy,vm,1).toLocaleDateString('he-IL',{month:'long',year:'numeric'});
    prev.disabled=(vy===t0.getFullYear()&&vm===t0.getMonth())||new Date(vy,vm,1)<t0;
    grid.textContent='';
    ['א','ב','ג','ד','ה','ו','ש'].forEach(function(w){grid.appendChild(el('div','dtp-wd',w))});
    for(var i=0,f=new Date(vy,vm,1).getDay();i<f;i++)grid.appendChild(el('span'));
    for(var d=1,n=new Date(vy,vm+1,0).getDate();d<=n;d++){
      (function(d){
        var dt=new Date(vy,vm,d),b=el('button','dtp-d'+(dt.getTime()===t0.getTime()?' today':'')+(sel&&sel.y===vy&&sel.m===vm&&sel.d===d?' sel':''),String(d));
        b.type='button';b.disabled=dt<t0;b.setAttribute('aria-label',dt.toLocaleDateString('he-IL',{weekday:'long',day:'numeric',month:'long'}));
        b.onclick=function(){sel={y:vy,m:vm,d:d};draw()};grid.appendChild(b);
      })(d);
    }
  }
  prev.onclick=function(){vm--;if(vm<0){vm=11;vy--}draw()};
  next.onclick=function(){vm++;if(vm>11){vm=0;vy++}draw()};
  ok.onclick=function(){
    if(!sel)return;
    var d=new Date(sel.y,sel.m,sel.d,H.get(),M.get(),0,0);
    if(d.getTime()<=Date.now()){toast('הזמן שבחרת כבר עבר. בחר זמן עתידי.',{err:true});return}
    onApply(d);
  };
  root.appendChild(head);root.appendChild(grid);root.appendChild(tm);root.appendChild(ok);
  function set(d){
    var b;
    if(d)b=new Date(d);else{b=new Date(Date.now()+3600e3);b.setMinutes(Math.ceil(b.getMinutes()/5)*5,0,0)}
    sel={y:b.getFullYear(),m:b.getMonth(),d:b.getDate()};vy=sel.y;vm=sel.m;H.set(b.getHours());M.set(b.getMinutes());draw();
  }
  set(null);
  return {el:root,set:set};
}
function makeReminder(host,getDue,onPick,btnHost){
  host.textContent='';if(btnHost)btnHost.textContent='';
  var tg=el('button',btnHost?'tool':'txt rtg');tg.type='button';tg.setAttribute('aria-expanded','false');
  var ico=el('span');ico.innerHTML=ICON.bell;ico.style.cssText=btnHost?'display:inline-flex;width:16px;height:16px':'display:inline-flex;width:18px;height:18px;vertical-align:-4px;margin-inline-end:6px';
  var lab=el('span',null,'תזכורת');tg.appendChild(ico);tg.appendChild(lab);
  var row=el('div','row');row.hidden=true;row.style.marginTop='6px';
  var dtp=makeDateTimePicker(function(d){if(onPick(d))sync(true);else sync()});
  [['בעוד שעה',60],['מחר ב-8:00','tomorrow'],['בעוד שבוע','week']].forEach(function(q){
    var b=el('button',null,q[0]);b.type='button';b.onclick=function(){onPick(when(q[1]));sync(true)};row.appendChild(b);
  });
  var clr=el('button','txt','ללא תזכורת');clr.type='button';clr.onclick=function(){onPick(null);sync(true)};row.appendChild(clr);
  row.appendChild(dtp.el);
  tg.onclick=function(ev){ev.stopPropagation();row.hidden=!row.hidden;tg.setAttribute('aria-expanded',String(!row.hidden))};
  (btnHost||host).appendChild(tg);host.appendChild(row);
  function sync(collapse){
    var d=getDue();dtp.set(d?new Date(d):null);clr.hidden=!d;
    lab.textContent=d?'תזכורת: '+fmt(d):'תזכורת';if(btnHost)tg.classList.toggle('on',!!d);
    if(collapse===true){row.hidden=true;tg.setAttribute('aria-expanded','false')}
  }
  sync();return sync;
}
