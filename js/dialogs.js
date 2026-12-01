/* ---------- notifications dialog ---------- */
async function notifStatus(){
  try{
    var s=await call('notifications.checkPermissions');
    $('nStatus').textContent='';
    if(s&&s.granted)$('nStatus').appendChild(el('span','ok','ההתראות מאושרות.'));
    if(s&&s.granted)permOk=true;
  }catch(e){$('nStatus').textContent='לא ניתן לבדוק את מצב ההתראות: '+e.message}
}
async function testNotif(){
  var o=$('nOut');o.className='hint';o.textContent='שולח…';
  try{
    if(!(await ensurePerm()))throw new Error('ההתראות לא אושרו במכשיר');
    await call('notifications.sendSystem',{title:'בדיקת התראות',body:'אם ההודעה הזו מופיעה — התזכורות יגיעו גם כשהתוסף סגור.'});
    o.textContent='אוצריא שלחה את ההתראה למכשיר. אם לא הופיעה הודעה תוך כמה שניות, ההתראות חסומות בהגדרות המכשיר (ראה למטה).';
    notifStatus();
  }catch(e){o.className='hint bad';o.textContent='אוצריא לא הצליחה לשלוח התראה: '+e.message}
}

/* ---------- confirmation dialog (cancel is the default, arrows move between buttons) ---------- */
function askConfirm(msg,yesLabel){
  return new Promise(function(res){
    var d=$('cf'),done=false;
    $('cfMsg').textContent=msg;$('cfYes').textContent=yesLabel||'מחק';
    function fin(v){if(done)return;done=true;res(v);if(d.open)d.close()}
    $('cfYes').onclick=function(){fin(true)};
    $('cfNo').onclick=function(){fin(false)};
    d.onclose=function(){fin(false)};
    d.showModal();
    $('cfNo').classList.add('kf');$('cfYes').classList.remove('kf');
    $('cfNo').focus();
  });
}
function askDelete(it){
  var label=((it.title&&it.title.trim())||plain(it.text||'').replace(/\s+/g,' ').trim()).slice(0,60);
  return askConfirm('למחוק את הפתק'+(label?' "'+label+'"':'')+'?','מחק');
}
$('cf').addEventListener('focusin',function(e){
  Array.prototype.forEach.call($('cf').querySelectorAll('button'),function(b){b.classList.toggle('kf',b===e.target)});
});
$('cf').addEventListener('keydown',function(e){
  var k=e.key;
  if(k==='ArrowLeft'||k==='ArrowRight'||k==='ArrowUp'||k==='ArrowDown'){
    e.preventDefault();
    var bs=Array.prototype.slice.call($('cf').querySelectorAll('button')).sort(function(a,b){return a.getBoundingClientRect().left-b.getBoundingClientRect().left});
    (k==='ArrowLeft'||k==='ArrowUp'?bs[0]:bs[bs.length-1]).focus();
  }
});

/* ---------- opening things in Otzaria (search / source detection / otzaria:// links) ---------- */
async function copyText(t){
  try{await navigator.clipboard.writeText(t);return true}catch(e){}
  try{
    var h=document.querySelector('dialog[open]')||document.body,ta=document.createElement('textarea');
    ta.value=t;ta.style.cssText='position:fixed;opacity:0;top:0;left:0';h.appendChild(ta);ta.select();
    var ok=document.execCommand('copy');ta.remove();return ok;
  }catch(e){return false}
}
async function tryCalls(list){
  var err=null,msgs=[];
  for(var i=0;i<list.length;i++){
    try{var r=await call(list[i][0],list[i][1]);if(r!==false)return {ok:true};err=err||new Error('x');if(msgs.indexOf('הפעולה החזירה "לא הצליחה"')<0)msgs.push('הפעולה החזירה "לא הצליחה"')}
    catch(e){err=e;var m=(e&&e.message)||String(e);if(msgs.indexOf(m)<0)msgs.push(m)}
  }
  /* כל השגיאות השונות, כדי שנראה אילו הרשאות חסרות */
  return {ok:false,err:err?new Error(msgs.join(' | ')):null};
}
async function openInOtzaria(kind,q,o){
  o=o||{};
  q=plain(q||'').replace(/\s+/g,' ').trim().slice(0,300);
  var name=kind==='search'?'החיפוש':'איתור המקורות';
  var copied=q?await copyText(q):false;
  if(kind==='search'&&q){
    var r=await tryCalls([['reader.openSearchTab',o.mode?{query:q,settings:{mode:o.mode}}:{query:q}]]);
    if(r.ok)return;
    toast('לא הצלחתי לפתוח את החיפוש'+(r.err?' ('+r.err.message+')':'')+'.'+(copied?' הטקסט הועתק — פתח חיפוש באוצריא והדבק (Ctrl+V).':''),{err:true,ms:13000});
    return;
  }
  /* ל"איתור מקורות" אין כרגע פעולה ב-SDK שמקבלת טקסט, לכן מעתיקים ללוח */
  toast('הטקסט הועתק. פתח באוצריא את '+name+' והדבק אותו (Ctrl+V).',{ms:9000});
}
async function openOtzariaLink(u){
  var m=/^otzaria:\/\/([^?#]*)(?:\?([^#]*))?/i.exec(u);
  if(!m){toast('הקישור אינו תקין.',{err:true});return}
  var parts=m[1].split('/').filter(Boolean).map(function(s){try{return decodeURIComponent(s)}catch(e){return s}});
  var qs={};
  (m[2]||'').split('&').forEach(function(kv){
    if(!kv)return;var i=kv.indexOf('='),k=i<0?kv:kv.slice(0,i),v=i<0?'':kv.slice(i+1);
    try{v=decodeURIComponent(v.replace(/\+/g,' '))}catch(e){}
    qs[k]=v;
  });
  if(parts[0]&&parts[0].toLowerCase()==='open')parts.shift();
  var kind=(parts[0]||'').toLowerCase();
  if(kind==='search'||kind==='detection'){return openInOtzaria(kind,qs.q||'',{mode:qs.mode})}
  var tries=[];
  if((kind==='book'||kind==='pdf')&&parts[1]){
    var n=Number(parts[1]),idx=(qs.index!=null&&qs.index!==''&&!isNaN(Number(qs.index)))?Number(qs.index):null;
    var ids=[];
    if(qs.uid)ids.push({bookUid:String(qs.uid)});
    /* id מספרי כמו בתיעוד; bookId הוא שם הספר (מחרוזת) ולכן לא נשלח מספר בשדה הזה */
    if(!isNaN(n)){ids.push({bookUid:'id:'+n});ids.push({id:n,source:'library'});ids.push({id:n});ids.push({id:n,type:kind==='pdf'?'pdf':'text'})}
    else ids.push({bookId:String(parts[1])});
    /* קודם עם ההדגשה (m), ואם אוצריא מחזירה "לא הצליחה" — בלי ההדגשה, ואז בלי המיקום */
    var forms=[];
    if(idx!=null&&qs.m)forms.push({index:idx,markText:String(qs.m)});
    if(idx!=null)forms.push({index:idx});
    forms.push({});
    forms.forEach(function(f){
      ids.forEach(function(b){
        var pp=JSON.parse(JSON.stringify(b));
        for(var k in f)pp[k]=f[k];
        tries.push(['reader.openBook',pp]);
      });
    });
  }else{
    var map={library:'library',reading:'reading',inspection:'reading',tools:'more',more:'more',settings:'settings'};
    if(map[kind])tries.push(['navigation.goTo',{target:map[kind]}]);
  }
  if(!tries.length){
    toast('הקישור הזה (otzaria://'+m[1]+') אינו נתמך מתוך תוסף. אפשר לפתוח ספרים (book/…), את הספרייה, הקריאה, הכלים וההגדרות.',{err:true,ms:10000});return;
  }
  var r=await tryCalls(tries);
  if(r.ok)return;
  toast('לא הצלחתי לפתוח את הקישור'+(r.err?' ('+r.err.message+')':'')+'. אם כתוב "לא הצליחה" — בדוק שמזהה הספר בקישור קיים באוצריא.',{err:true,ms:12000});
}

/* ---------- selection toolbar: copy / link / search / detection ---------- */
var selCtx=null,lastPt={x:0,y:0,t:0},SEL_IDS=['cTitle','eTitle'];
function curSel(){
  var a=document.activeElement;
  if(a&&SEL_IDS.indexOf(a.id)>=0&&a.selectionStart!==a.selectionEnd){
    var txt=a.value.slice(a.selectionStart,a.selectionEnd);
    if(!txt.trim())return null;
    var isT=(a.id==='cTitle'||a.id==='eTitle'),r=a.getBoundingClientRect(),recent=Date.now()-lastPt.t<2500;
    return {text:txt,el:a,s:a.selectionStart,e:a.selectionEnd,editable:!isT,isTitle:isT,
      title:function(){return $(a.id.charAt(0)==='c'?'cTitle':'eTitle').value},
      pt:{x:recent?lastPt.x:r.left+r.width/2,y:recent?lastPt.y:r.top}};
  }
  var s=window.getSelection();
  if(s&&s.rangeCount&&!s.isCollapsed){
    var rtOf=function(n){var h=n&&(n.nodeType===1?n:n.parentElement);return h&&h.closest?h.closest('.rt'):null};
    var rt=rtOf(s.anchorNode);
    if(rt&&rt===rtOf(s.focusNode)&&s.toString().trim()){
      var rr0=s.getRangeAt(0).getBoundingClientRect();
      return {text:s.toString(),editable:true,isTitle:false,rt:rt,range:s.getRangeAt(0).cloneRange(),
        title:function(){return $(rt.id==='cText'?'cTitle':'eTitle').value},
        pt:{x:rr0.left+rr0.width/2,y:rr0.top}};
    }
    var t=s.toString().trim(),up=function(n){var h=n&&(n.nodeType===1?n:n.parentElement);return h&&h.closest?h.closest('.card'):null};
    var c=up(s.anchorNode);
    if(t&&c&&c===up(s.focusNode)&&c._it){
      var rr=s.getRangeAt(0).getBoundingClientRect();
      return {text:t,editable:false,isTitle:false,title:function(){return c._it.title||''},pt:{x:rr.left+rr.width/2,y:rr.top}};
    }
  }
  return null;
}
function showSel(mode){
  var b=$('selbar'),host=document.querySelector('dialog#ed[open]')||document.body;
  if(b.parentNode!==host)host.appendChild(b);
  $('sbMain').hidden=mode!=='main';$('sbPick').hidden=mode!=='pick';
  $('sbLinkBtn').hidden=!selCtx.editable;
  b.hidden=false;
  var w=b.offsetWidth,h=b.offsetHeight,x=selCtx.pt.x-w/2,y=selCtx.pt.y-h-12;
  if(y<8)y=selCtx.pt.y+26;
  x=Math.max(8,Math.min(x,window.innerWidth-w-8));y=Math.max(8,Math.min(y,window.innerHeight-h-8));
  b.style.left=x+'px';b.style.top=y+'px';
}
function hideSel(){$('selbar').hidden=true;selCtx=null}
function updateSelBar(){
  var b=$('selbar');
  if(!b.hidden&&b.contains(document.activeElement))return;
  var c=curSel();
  if(!c){hideSel();return}
  selCtx=c;showSel('main');
}
$('selbar').addEventListener('mousedown',function(e){e.preventDefault()});
$('sbCopy').onclick=function(){var t=selCtx&&selCtx.text;hideSel();if(t)copyText(t).then(function(ok){toast(ok?'הועתק':'ההעתקה נכשלה',{err:!ok,ms:1800})})};
$('sbSearch').onclick=function(){var t=selCtx&&selCtx.text;hideSel();if(t)openInOtzaria('search',t)};
$('sbDetect').onclick=function(){
  if(!selCtx)return;
  var ttl=selCtx.isTitle?'':(selCtx.title()||'').trim();
  if(ttl){showSel('pick');return}
  var t=selCtx.text;hideSel();openInOtzaria('detection',t);
};
$('sbWithT').onclick=function(){if(!selCtx)return;var t=(selCtx.title()||'').trim()+' '+selCtx.text;hideSel();openInOtzaria('detection',t)};
$('sbNoT').onclick=function(){if(!selCtx)return;var t=selCtx.text;hideSel();openInOtzaria('detection',t)};
$('sbLinkBtn').onclick=function(){var c=selCtx;if(!c||!c.rt)return;hideSel();openLinkDialog({rt:c.rt,range:c.range,text:c.text})};
document.addEventListener('mousedown',function(e){if(!$('selbar').contains(e.target))hideSel()},true);
document.addEventListener('mouseup',function(e){
  if($('selbar').contains(e.target))return;
  lastPt={x:e.clientX,y:e.clientY,t:Date.now()};setTimeout(updateSelBar,0);
});
document.addEventListener('keyup',function(e){if(!$('selbar').contains(e.target))setTimeout(updateSelBar,0)});
window.addEventListener('scroll',function(){if(!$('selbar').contains(document.activeElement))hideSel()},true);
var selTimer=null;
document.addEventListener('selectionchange',function(){
  if(!window.matchMedia||!matchMedia('(pointer:coarse)').matches)return;
  clearTimeout(selTimer);selTimer=setTimeout(updateSelBar,350);
});

function ts(s){return Date.parse(s)||0}
function pruneTombs(a){var lim=Date.now()-365*864e5;a=a.filter(function(d){return ts(d.at)>lim});return a.length>3000?a.slice(a.length-3000):a}
function addTomb(id){deletedList=pruneTombs(deletedList.filter(function(d){return d.id!==id}).concat([{id:id,at:nowIso()}]))}
function dropTomb(id){deletedList=deletedList.filter(function(d){return d.id!==id})}
