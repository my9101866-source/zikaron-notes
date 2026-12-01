var KEY='notes', items=[], labelList=[], booted=false, curLabel=null, query='', deletedList=[], lastSync=null;
var UNL='\u0001';
var $=function(i){return document.getElementById(i)};
var ICON={
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12l5 5L20 7"/></svg>',
  undo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/></svg>',
  bell:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8a6 6 0 1112 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 003.4 0"/></svg>',
  trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  warn:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17v.5"/></svg>',
  tag:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/></svg>',
  notes:'<svg viewBox="0 0 120 96" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="18" width="58" height="62" rx="9" transform="rotate(-6 43 49)" style="fill:color-mix(in srgb,var(--tertiary,#78536b) 16%,transparent)"/><rect x="42" y="10" width="62" height="66" rx="9" transform="rotate(5 73 43)" style="fill:color-mix(in srgb,var(--primary,#3f51b5) 18%,transparent)"/><path d="M58 34h30M58 46h30M58 58h18" transform="rotate(5 73 43)"/></svg>'
};

/* ---------- Otzaria bridge ---------- */
async function call(m,p){
  var r=await Otzaria.call(m,p);
  if(r&&r.success===false){var e=r.error;throw new Error((e&&(e.message||e.code))||e||'שגיאה')}
  return r&&r.data;
}
function on(ev,fn){try{Otzaria.on(ev,fn)}catch(e){}}
function themeReady(){document.documentElement.classList.remove('pending')}
var themeFallbackTimer=null;
function applyTheme(th){
  if(!th||!th.colorScheme)return;
  if(themeFallbackTimer){clearTimeout(themeFallbackTimer);themeFallbackTimer=null}
  var cs=th.colorScheme,r=document.documentElement.style;
  for(var k in cs){if(typeof cs[k]==='string')r.setProperty('--'+k,cs[k])}
  themeReady();
}
/* מסתירים את הדף עד לקבלת ערכת הצבעים מאוצריא. אם הקריאה נכשלת או מתעכבת, מציגים צבעי ברירת מחדל אחרי 5 שניות. */
themeFallbackTimer=setTimeout(function(){themeFallbackTimer=null;themeReady()},5000);
function finishThemeRequest(r){
  if(r&&r.success!==false&&r.data)applyTheme(r.data);
  else if(themeFallbackTimer){clearTimeout(themeFallbackTimer);themeFallbackTimer=null;themeReady()}
}
try{Promise.resolve(Otzaria.call('app.getTheme')).then(finishThemeRequest).catch(function(){if(themeFallbackTimer){clearTimeout(themeFallbackTimer);themeFallbackTimer=null;themeReady()}})}catch(e){if(themeFallbackTimer){clearTimeout(themeFallbackTimer);themeFallbackTimer=null;themeReady()}}

/* ---------- helpers ---------- */
function newId(){return Math.floor(Math.random()*2000000000)+1}
function nowIso(){return new Date().toISOString()}
function fmt(iso){return new Date(iso).toLocaleString('he-IL',{dateStyle:'medium',timeStyle:'short'})}
function toLocalInput(d){
  var p=function(n){return String(n).padStart(2,'0')};
  return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes());
}
function when(q){
  var d=new Date();
  if(q==='tomorrow'){d.setDate(d.getDate()+1);d.setHours(8,0,0,0)}
  else if(q==='week'){d.setDate(d.getDate()+7);d.setHours(8,0,0,0)}
  else d=new Date(d.getTime()+Number(q)*60000);
  return d;
}
function isLate(it){return !it.done&&!!it.due&&Date.parse(it.due)<=Date.now()}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
function iconBtn(icon,title,fn){
  var b=el('button','ib');b.type='button';b.innerHTML=ICON[icon];b.title=title;b.setAttribute('aria-label',title);
  b.onclick=function(ev){ev.stopPropagation();fn(b)};return b;
}
function autosize(t){t.style.height='auto';t.style.height=(t.scrollHeight+2)+'px'}
function isBlank(it){return !((it.title&&it.title.trim())||(it.text&&it.text.trim()))}
function placePop(m,anchor){
  var r=anchor.getBoundingClientRect(),mw=m.offsetWidth,mh=m.offsetHeight;
  var left=Math.min(Math.max(8,r.right-mw),window.innerWidth-mw-8);
  var top=r.bottom+4;if(top+mh>window.innerHeight-8)top=Math.max(8,r.top-mh-4);
  m.style.left=left+'px';m.style.top=top+'px';
}

/* קישורים בתוך הטקסט: [טקסט](https://...) או כתובת חשופה. גם קישורי אוצריא (otzaria://) */
function parseRich(s){
  var out=[],re=/\[([^\]\n]+)\]\(((?:https?|otzaria):\/\/[^\s)]+)\)|((?:https?|otzaria):\/\/[^\s<>()\[\]]+)/gi,last=0,m;
  s=String(s==null?'':s);
  while((m=re.exec(s))){
    if(m.index>last)out.push({text:s.slice(last,m.index)});
    if(m[1]!=null)out.push({text:m[1],url:m[2]});
    else{var u=m[3],tail='',mm=/[.,;:!?\u05BE]+$/.exec(u);if(mm){tail=mm[0];u=u.slice(0,u.length-tail.length)}out.push({text:u,url:u});if(tail)out.push({text:tail})}
    last=m.index+m[0].length;
  }
  if(last<s.length)out.push({text:s.slice(last)});
  return out;
}
function plain(s){return parseRich(s).map(function(p){return p.text}).join('')}
function renderRich(host,text){
  parseRich(text).forEach(function(p){
    if(p.url){var a=el('a','lnk',p.text);a.href=p.url;a.title=p.url;a.onclick=function(ev){ev.stopPropagation();ev.preventDefault();openLink(p.url)};host.appendChild(a)}
    else host.appendChild(document.createTextNode(p.text));
  });
}
/* כתובת שמוסיפים לטקסט: קישור אוצריא אפשר לכתוב בלי הקידומת otzaria:// (למשל open/book/123 או book/123) */
function normUrl(u){
  u=String(u||'').trim();if(!u)return '';
  if(/^(open|plugin)\//i.test(u))return 'otzaria://'+u;
  if(/^(book|pdf|search|detection|library|settings|history|bookmarks|tools|calendar|gematria|notes|daily_page)(\/|\?|$)/i.test(u))return 'otzaria://open/'+u;
  if(/^[a-z][a-z0-9+.-]*:/i.test(u))return u;
  return 'https://'+u;
}
async function openLink(u){
  if(/^otzaria:\/\//i.test(u)){return openOtzariaLink(u)}
  try{await call('app.openUrl',{url:u})}
  catch(e){try{window.open(u,'_blank')}catch(x){toast('פתיחת הקישור נכשלה: '+e.message,{err:true})}}
}
function notifTitle(it){return (it.title&&it.title.trim())?it.title.trim().slice(0,80):'תזכורת'}
function notifBody(it){
  var b=plain(it.text||'').replace(/\s+/g,' ').trim().slice(0,140);
  return b||((it.title&&it.title.trim())||'').slice(0,140)||'תזכורת';
}

/* ---------- status + toast ---------- */
function setState(t,err){var s=$('state');s.textContent=t;s.className='state'+(err?' err':'')}
var toastTimer=null;
function toast(msg,o){
  o=o||{};var t=$('toast');t.textContent='';t.className='toast'+(o.err?' err':'');
  t.appendChild(el('span',null,msg));
  if(o.action){var b=el('button',null,o.action);b.type='button';b.onclick=function(){hideToast();o.onAction()};t.appendChild(b)}
  var ds=document.querySelectorAll('dialog[open]'),host=ds.length?ds[ds.length-1]:document.body;
  if(t.parentNode!==host)host.appendChild(t);
  t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(hideToast,o.ms||(o.err?9000:4000));
}
function hideToast(){$('toast').hidden=true}

/* ---------- storage (autosave) ---------- */
var saveTimer=null,saving=Promise.resolve(),dirty=false,needRender=false,pendingNew=null,tabTitled=false;
var storageReady=false,storageLoadError=null;
async function load(){
  storageReady=false;storageLoadError=null;
  try{
    var d=await call('storage.get',{key:KEY});
    if(d!=null&&(typeof d!=='object'||Array.isArray(d)))throw new Error('מבנה הנתונים אינו תקין');
    var nextItems=d&&d.items!=null?d.items:[];
    var nextLabels=d&&d.labels!=null?d.labels:[];
    var nextDeleted=d&&d.deleted!=null?d.deleted:[];
    if(!Array.isArray(nextItems)||!Array.isArray(nextLabels)||!Array.isArray(nextDeleted))throw new Error('מבנה הנתונים אינו תקין');
    nextItems=nextItems.map(function(it){
      if(!it||typeof it!=='object'||Array.isArray(it))throw new Error('נמצא פתק במבנה לא תקין');
      var item={};for(var k in it)item[k]=it[k];
      if(!item.id)item.id=newId();
      if(!item.created)item.created=nowIso();
      if(item.title==null)item.title='';
      if(!item.updated)item.updated=item.created;
      if(!Array.isArray(item.labels))item.labels=[];
      return item;
    });
    items=nextItems;
    labelList=nextLabels.map(normLabel).filter(Boolean);
    deletedList=nextDeleted.filter(function(x){return x&&x.id!=null&&x.at});
    lastSync=(d&&d.lastSync)||null;
    storageReady=true;
    return true;
  }catch(e){
    storageLoadError=e;
    storageReady=false;
    return false;
  }
}
function queueSave(){
  if(!storageReady){setState('הנתונים לא נטענו — השמירה נעצרה',true);return}
  dirty=true;setState('שומר…');clearTimeout(saveTimer);saveTimer=setTimeout(flush,400)
}
function flush(){
  clearTimeout(saveTimer);saveTimer=null;
  if(!storageReady)return saving;
  if(!dirty)return saving;
  dirty=false;
  saving=saving.then(async function(){
    var cur=await call('storage.get',{key:KEY});
    if(mergeStored(cur))needRender=true;
    var snap=JSON.parse(JSON.stringify(items.filter(function(i){return !isBlank(i)}))),labs=labelList.slice();
    return call('storage.set',{key:KEY,value:{v:4,items:snap,labels:labs,deleted:deletedList.slice(),lastSync:lastSync}});
  }).then(
    function(){if(!dirty)setState('כל השינויים נשמרו')},
    function(e){dirty=true;setState('השמירה נכשלה — מנסה שוב…',true);clearTimeout(saveTimer);saveTimer=setTimeout(flush,3000)}
  );
  return saving;
}
