/* ---------- wiring ---------- */
$('cText').addEventListener('focus',openComposer);
initRt($('cText'),composerInput);addLinkBtn('cLinkAdd','cText');
$('cTitle').addEventListener('input',composerInput);
$('cTitle').addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();$('cText').focus()}if(e.key==='Escape'){e.preventDefault();closeComposer();$('cTitle').blur()}});
$('cText').addEventListener('keydown',function(e){if(e.key==='Escape'){e.preventDefault();closeComposer();$('cText').blur()}});
$('cClose').onclick=closeComposer;
syncComposerRem=makeReminder($('cRem'),function(){return composerItem?composerItem.due:composerDue},function(d){
  if(d&&d.getTime()<=Date.now()){toast('הזמן שבחרת כבר עבר. בחר זמן עתידי.',{err:true});return false}
  if(composerItem)return setDue(composerItem,d);
  composerDue=d?d.toISOString():null;return true;
},$('cRemBtn'));
drawComposerLab=makeLabelRow($('cLab'),function(){return composerItem?(composerItem.labels||[]):composerLabels},function(a){
  if(composerItem){composerItem.labels=a;touch(composerItem);queueSave();render()}else composerLabels=a;
},$('cLabBtn'));
function anyDialogOpen(){return $('ed').open||$('cf').open||$('lm').open||$('nd').open||$('lk').open}
document.addEventListener('mousedown',function(e){
  if(!$('menu').hidden&&!$('menu').contains(e.target))closeMenu();
  if(!$('lp').hidden&&!$('lp').contains(e.target)&&!(lpAnchor&&lpAnchor.contains(e.target))){$('lp').hidden=true;lpAnchor=null}
  var c=$('composer');
  if(c.classList.contains('open')&&!c.contains(e.target)&&!$('toast').contains(e.target)&&!$('selbar').contains(e.target)&&!$('lkpop').contains(e.target)&&!$('lp').contains(e.target)&&!anyDialogOpen())closeComposer();
});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('menu').hidden)closeMenu()});
addLinkBtn('eLinkAdd','eText');
initRt($('eText'),function(){
  var it=edItem;if(!it)return;it.text=rtGet($('eText'));touch(it);
  $('eInfo').textContent='נשמר אוטומטית';queueSave();if(it.due)queueResched(it);
});
$('eTitle').addEventListener('input',function(){
  var it=edItem;if(!it)return;it.title=$('eTitle').value;touch(it);
  $('eInfo').textContent='נשמר אוטומטית';queueSave();if(it.due)queueResched(it);
});
$('ed').addEventListener('close',closeEditor);
$('ed').addEventListener('mousedown',function(e){if(e.target===$('ed'))closeEditor()});
$('eClose').onclick=closeEditor;
$('eDone').onclick=function(){if(edItem){var it=edItem;setDone(it,!it.done);closeEditor()}};
$('eDel').onclick=function(){
  if(!edItem)return;var it=edItem;
  askDelete(it).then(function(ok){if(ok&&edItem===it){edItem=null;$('ed').close();removeItem(it)}});
};
syncEditorRem=makeReminder($('eRem'),function(){return edItem?edItem.due:null},function(d){return edItem?setDue(edItem,d):false},$('eRemBtn'));
drawEditorLab=makeLabelRow($('eLab'),function(){return edItem?(edItem.labels||[]):[]},function(a){
  if(!edItem)return;edItem.labels=a;touch(edItem);queueSave();render();
},$('eLabBtn'));
$('doneWrap').addEventListener('toggle',render);
$('export').onclick=exportDocx;
$('nOpen').onclick=function(){$('nOut').textContent='';$('nd').showModal();notifStatus()};
$('nTest').onclick=testNotif;
$('nClose').onclick=function(){$('nd').close()};
$('nd').addEventListener('mousedown',function(e){if(e.target===$('nd'))$('nd').close()});
$('lMan').onclick=function(){drawLabelManager();$('lm').showModal()};
$('lmClose').onclick=function(){$('lm').close()};
$('lm').addEventListener('mousedown',function(e){if(e.target===$('lm'))$('lm').close()});
$('lm').addEventListener('close',function(){render();if(edItem)drawEditorLab();drawComposerLab()});
$('lmAdd').onclick=addFromManager;
$('lmNew').addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();addFromManager()}});
$('q').addEventListener('input',function(){query=$('q').value.trim().toLowerCase();render()});
var lastCols=0;
window.addEventListener('resize',function(){
  var n=Math.max(1,Math.min(5,Math.floor(($('grid').clientWidth+12)/232)));
  if(n!==lastCols){lastCols=n;render()}
});
window.addEventListener('pagehide',flush);
document.addEventListener('visibilitychange',function(){if(document.hidden)flush();else{tick();pullStored()}});


/* ---------- several open instances share one storage: merge instead of overwrite ---------- */
function normItem(r){
  var o={};for(var k in r)o[k]=r[k];
  if(!o.created)o.created=nowIso();if(o.title==null)o.title='';if(!o.updated)o.updated=o.created;if(!Array.isArray(o.labels))o.labels=[];
  return o;
}
function mergeStored(d){
  if(!d||typeof d!=='object')return false;
  var ch=false,mine={},tombs={};
  items.forEach(function(i){mine[i.id]=i});
  deletedList.forEach(function(t){tombs[t.id]=t});
  (Array.isArray(d.deleted)?d.deleted:[]).forEach(function(t){
    if(!t||t.id==null||!t.at)return;
    var l=mine[t.id];
    if(l&&l!==composerItem&&l!==edItem&&ts(l.updated)<=ts(t.at)){items.splice(items.indexOf(l),1);delete mine[t.id];ch=true}
    var m=tombs[t.id];
    if(!m||ts(m.at)<ts(t.at)){deletedList=pruneTombs(deletedList.filter(function(x){return x.id!==t.id}).concat([{id:t.id,at:t.at}]));tombs[t.id]={id:t.id,at:t.at}}
  });
  (Array.isArray(d.items)?d.items:[]).forEach(function(r){
    if(!r||r.id==null||isBlank(r))return;
    var l=mine[r.id],tm=tombs[r.id],rt=ts(r.updated||r.created);
    if(!l){
      if(tm&&ts(tm.at)>=rt)return;
      var n=normItem(r);items.unshift(n);mine[n.id]=n;ch=true;
      if(tm)dropTomb(r.id);
      return;
    }
    if(l===composerItem||l===edItem)return;
    if(rt>ts(l.updated)){var ix=items.indexOf(l),nn=normItem(r);items[ix]=nn;mine[r.id]=nn;ch=true}
  });
  if(Array.isArray(d.labels))d.labels.map(normLabel).filter(Boolean).forEach(function(x){if(labelList.indexOf(x)<0){labelList.push(x);ch=true}});
  return ch;
}
function idleForRender(){return !edItem&&$('menu').hidden&&$('lp').hidden&&!composerItem&&!anyDialogOpen()}
function renderIfNeeded(){if(needRender&&idleForRender()){needRender=false;render()}}
async function pullStored(){
  if(!booted)return;
  try{var d=await call('storage.get',{key:KEY});if(mergeStored(d))needRender=true}catch(e){}
  renderIfNeeded();
}

/* ---------- "new note" from the reader's right-click menu ---------- */
function startNoteFromReader(d){
  var sel=String((d&&d.selectedText)||'').replace(/\r/g,'').trim();
  if(sel.length>4000)sel=sel.slice(0,4000)+'…';
  if(edItem)closeEditor();
  if(composerItem)closeComposer();
  var txt='';
  if(sel){
    var ref=String((d&&d.currentRef)||'').trim(),bk=String((d&&d.currentBook)||'').trim();
    if(bk&&ref.indexOf(bk)<0)ref=ref?bk+', '+ref:bk;
    txt=sel+(ref?'\n— '+ref:'')+'\n\n';
  }
  rtSet($('cText'),txt);$('cTitle').value='';
  openComposer();rtFocusEnd($('cText'));
  if(sel)composerInput();
  window.scrollTo(0,0);
  if(!tabTitled){tabTitled=true;call('ui.setTabInfo',{title:'פתק חדש'}).catch(function(){})}
}
on('reader.context_menu_item_clicked',function(d){
  if(!d||d.itemId!=='new-note')return;
  if(!booted){pendingNew=d;return}
  startNoteFromReader(d);
});

on('theme.changed',applyTheme);
on('plugin.suspended',function(){flush()});
on('plugin.resumed',function(){
  if(!booted){bootPlugin(null);return}
  tick();pullStored().then(function(){if(booted)render()})
});
var bootRunning=false,bootIntervalsStarted=false;
async function bootPlugin(p){
  if(bootRunning||booted)return;
  bootRunning=true;
  applyTheme(p&&p.theme);
  try{
    var loaded=await load();
    if(!loaded){
      var message='טעינת הפתקים נכשלה'+(storageLoadError&&storageLoadError.message?': '+storageLoadError.message:'')+'. לא בוצעה שמירה.';
      booted=false;
      setState('טעינת הפתקים נכשלה — לא בוצעה שמירה',true);
      toast(message,{err:true,action:'נסה שוב',onAction:function(){bootPlugin(p)}});
      return;
    }
    booted=true;render();tick();notifStatus();
    setState(items.length?'כל השינויים נשמרו':'');
    if(rtGet($('cText')).trim()||$('cTitle').value.trim())composerInput();
    // reschedule reminders that were never confirmed as scheduled (older versions, earlier failures)
    items.forEach(function(it){if(!it.done&&it.due&&Date.parse(it.due)>Date.now()&&it.notifOk!==true)syncNotif(it)});
    if(pendingNew){var pn=pendingNew;pendingNew=null;startNoteFromReader(pn)}
    if(!bootIntervalsStarted){
      bootIntervalsStarted=true;
      setInterval(function(){if(!document.hidden&&!dirty)pullStored();else renderIfNeeded()},5000);
      setInterval(tick,10000);
      setInterval(function(){if(!edItem&&$('menu').hidden&&$('lp').hidden&&!composerItem&&!anyDialogOpen())render()},60000);
    }
  }finally{
    bootRunning=false;
  }
}
on('plugin.boot',function(p){bootPlugin(p)});

/*DOCXLIB_START*/
var CRC_T=(function(){var t=[],c,n,k;for(n=0;n<256;n++){c=n;for(k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(b){var c=0xFFFFFFFF;for(var i=0;i<b.length;i++)c=CRC_T[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function zipStore(files){
  var enc=new TextEncoder(),parts=[],cen=[],off=0;
  var dt=((2024-1980)<<9)|(1<<5)|1,tm=0;
  function u16(v){return [v&255,(v>>>8)&255]}
  function u32(v){return [v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255]}
  files.forEach(function(f){
    var nm=enc.encode(f.name),d=f.data,crc=crc32(d);
    var lh=[].concat(u32(0x04034b50),u16(20),u16(0x0800),u16(0),u16(tm),u16(dt),u32(crc),u32(d.length),u32(d.length),u16(nm.length),u16(0));
    parts.push(new Uint8Array(lh),nm,d);
    cen.push([].concat(u32(0x02014b50),u16(20),u16(20),u16(0x0800),u16(0),u16(tm),u16(dt),u32(crc),u32(d.length),u32(d.length),u16(nm.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(off)),nm);
    off+=lh.length+nm.length+d.length;
  });
  var cs=0,cparts=[];
  cen.forEach(function(c){var a=Array.isArray(c)?new Uint8Array(c):c;cparts.push(a);cs+=a.length});
  var end=new Uint8Array([].concat(u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(cs),u32(off),u16(0)));
  var all=parts.concat(cparts,[end]),tot=0;all.forEach(function(p){tot+=p.length});
  var out=new Uint8Array(tot),o=0;all.forEach(function(p){out.set(p,o);o+=p.length});
  return out;
}
function xe(s){return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function wRun(text,o){
  o=o||{};
  var rp='<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>'+(o.bold?'<w:b/><w:bCs/>':'')+(o.strike?'<w:strike/>':'')+
    (o.color?'<w:color w:val="'+o.color+'"/>':'')+'<w:sz w:val="'+(o.sz||24)+'"/><w:szCs w:val="'+(o.sz||24)+'"/>'+(o.u?'<w:u w:val="single"/>':'')+'<w:rtl/>';
  var lines=String(text).split(/\r?\n/),x='';
  lines.forEach(function(l,i){x+=(i?'<w:br/>':'')+'<w:t xml:space="preserve">'+xe(l)+'</w:t>'});
  return '<w:r><w:rPr>'+rp+'</w:rPr>'+x+'</w:r>';
}
function wPara(runs,o){
  o=o||{};
  return '<w:p><w:pPr>'+(o.keep?'<w:keepNext/>':'')+'<w:bidi/><w:spacing w:before="'+(o.before||0)+'" w:after="'+(o.after==null?120:o.after)+'"/></w:pPr>'+runs+'</w:p>';
}
function wRuns(text,o,links){
  var x='';
  parseRich(text||'').forEach(function(p){
    if(p.url){
      var id='rId'+(10+links.length);links.push({id:id,url:p.url});
      x+='<w:hyperlink r:id="'+id+'" w:history="1">'+wRun(p.text,{bold:o.bold,strike:o.strike,color:'0563C1',sz:o.sz,u:true})+'</w:hyperlink>';
    }else x+=wRun(p.text,o);
  });
  return x;
}
function buildDocx(list,fmtDate){
  var enc=new TextEncoder(),b='',links=[];
  b+=wPara(wRun('פתקים ותזכורות',{bold:true,sz:36}),{after:200,keep:true});
  function section(title,arr){
    if(!arr.length)return;
    if(title)b+=wPara(wRun(title,{bold:true,sz:28}),{before:240,after:120,keep:true});
    arr.forEach(function(it){
      var hasT=!!(it.title&&it.title.trim()),hasX=!!(it.text&&it.text.trim());
      var o={strike:!!it.done,color:it.done?'7F7F7F':null};
      if(hasT)b+=wPara(wRun(it.title.trim(),{bold:true,sz:26,strike:o.strike,color:o.color}),{after:(hasX||it.due)?40:160,keep:hasX});
      if(hasX)b+=wPara(wRuns(it.text,o,links),{after:it.due?40:160});
      if(it.due)b+=wPara(wRun('תזכורת: '+fmtDate(it.due),{sz:20,color:'595959'}),{after:160});
    });
  }
  var act=list.filter(function(i){return !i.done}),fin=list.filter(function(i){return i.done});
  act.sort(function(a,b2){if(!a.due)return 1;if(!b2.due)return -1;return new Date(a.due)-new Date(b2.due)});
  section(null,act);section('הושלמו',fin);
  var NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  var doc='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document '+NS+'><w:body>'+b+
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/><w:bidi/></w:sectPr></w:body></w:document>';
  var styles='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles '+NS+'><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="en-US" w:bidi="he-IL"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:bidi/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>';
  var ct='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>';
  var rels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  var drels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'+links.map(function(l){return '<Relationship Id="'+l.id+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="'+xe(l.url).replace(/"/g,'&quot;')+'" TargetMode="External"/>'}).join('')+'</Relationships>';
  return zipStore([
    {name:'[Content_Types].xml',data:enc.encode(ct)},
    {name:'_rels/.rels',data:enc.encode(rels)},
    {name:'word/document.xml',data:enc.encode(doc)},
    {name:'word/_rels/document.xml.rels',data:enc.encode(drels)},
    {name:'word/styles.xml',data:enc.encode(styles)}
  ]);
}
/*DOCXLIB_END*/
