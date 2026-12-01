/* ---------- note actions ---------- */
function touch(it){it.updated=nowIso()}
function setDone(it,v){it.done=v;touch(it);if(!v)it.alertedFor=null;queueSave();syncNotif(it);render();renderRing();if(edItem===it)fillEditor()}
function setDue(it,d){
  if(d&&d.getTime()<=Date.now()){toast('הזמן שבחרת כבר עבר. בחר זמן עתידי.',{err:true});return false}
  it.due=d?d.toISOString():null;it.alertedFor=null;it.done=false;it.notifOk=null;touch(it);
  queueSave();if(items.indexOf(it)>=0)syncNotif(it);
  render();renderRing();if(edItem===it)fillEditor();
  if(d)setState('תזכורת ב-'+fmt(it.due));
  return true;
}
function removeItem(it,silent){
  var idx=items.indexOf(it);if(idx<0)return;
  items.splice(idx,1);addTomb(it.id);syncNotif(it);queueSave();render();renderRing();
  if(!silent)toast('הפתק נמחק',{action:'ביטול',ms:8000,onAction:function(){
    items.splice(Math.min(idx,items.length),0,it);dropTomb(it.id);it.notifId=null;queueSave();syncNotif(it);render();
  }});
}

/* ---------- labels (like Google Keep) ---------- */
function normLabel(s){return String(s==null?'':s).replace(/\s+/g,' ').trim().slice(0,30)}
function hasLabel(it,l){return (it.labels||[]).indexOf(l)>=0}
function allLabels(){
  var seen={},out=[];
  labelList.concat.apply(labelList.slice(),items.map(function(i){return i.labels||[]})).forEach(function(l){if(l&&!seen[l]){seen[l]=1;out.push(l)}});
  return out.sort(function(a,b){return a.localeCompare(b,'he')});
}
function addLabel(name){
  name=normLabel(name);if(!name)return '';
  if(allLabels().indexOf(name)<0){labelList.push(name);queueSave()}
  return name;
}
var LC=['--primary','--tertiary','--secondary'];
function lcVar(name){var h=0;for(var i=0;i<name.length;i++)h=(h*31+name.charCodeAt(i))>>>0;return 'var('+LC[h%3]+',var(--primary))'}
function labChip(name,o){
  o=o||{};
  var c=el(o.click?'button':'span','lab');
  if(o.click){c.type='button';c.title='הצג רק פתקים עם התווית הזו';c.onclick=function(ev){ev.stopPropagation();o.click()}}
  c.style.setProperty('--lc',lcVar(name));
  c.appendChild(el('span',null,name));
  if(o.remove){var x=el('button','lx','×');x.type='button';x.title='הסר תווית';x.setAttribute('aria-label','הסר את התווית '+name);x.onclick=function(ev){ev.stopPropagation();o.remove()};c.appendChild(x)}
  return c;
}
function makeLabelRow(host,getL,setL,btnHost){
  function draw(){
    host.textContent='';if(btnHost)btnHost.textContent='';
    getL().forEach(function(l){host.appendChild(labChip(l,{remove:function(){setL(getL().filter(function(x){return x!==l}));draw()}}))});
    var b=el('button',btnHost?'tool':'addlab');b.type='button';b.innerHTML=ICON.tag+'<span>'+(btnHost?'תווית':(getL().length?'תוויות':'הוסף תווית'))+'</span>';
    b.onclick=function(){openLabelPicker(b,getL,function(a){setL(a);draw()})};
    (btnHost||host).appendChild(b);
  }
  draw();return draw;
}
function closePicker(){var p=$('lp');if(!p.hidden){p.hidden=true;if(lpAnchor&&lpAnchor.isConnected)lpAnchor.focus()}lpAnchor=null}
var lpAnchor=null;
function openLabelPicker(anchor,getL,setL){
  closeMenu();
  var p=$('lp'),dlg=document.querySelector('dialog[open]'),host=dlg||document.body;
  if(p.parentNode!==host)host.appendChild(p);
  lpAnchor=anchor;p.textContent='';
  var inp=document.createElement('input');inp.type='text';inp.placeholder='חפש או צור תווית…';inp.setAttribute('aria-label','שם תווית');inp.autocomplete='off';inp.maxLength=30;
  var list=el('div','lplist');
  p.appendChild(inp);p.appendChild(list);
  function draw(){
    list.textContent='';
    var t=normLabel(inp.value),sel=getL(),all=allLabels(),shown=0;
    all.forEach(function(l){
      if(t&&l.indexOf(t)<0)return;shown++;
      var on=sel.indexOf(l)>=0,b=el('button','lpi'+(on?' on':''));b.type='button';b.setAttribute('role','menuitemcheckbox');b.setAttribute('aria-checked',on?'true':'false');
      b.appendChild(el('span','ck',on?'✓':''));
      var dot=el('span','dot');dot.style.setProperty('--lc',lcVar(l));b.appendChild(dot);b.appendChild(el('span',null,l));
      b.onclick=function(){setL(on?sel.filter(function(x){return x!==l}):sel.concat([l]));draw()};
      list.appendChild(b);
    });
    if(t&&all.indexOf(t)<0){
      var c=el('button','lpi');c.type='button';c.appendChild(el('span','ck','+'));c.appendChild(el('span',null,'צור תווית "'+t+'"'));
      c.onclick=function(){var n=addLabel(t);setL(getL().concat([n]));inp.value='';draw();inp.focus()};
      list.appendChild(c);
    }
    if(!shown&&!t)list.appendChild(el('div','hint','עדיין אין תוויות. הקלד שם ולחץ Enter כדי ליצור.'));
  }
  inp.oninput=draw;
  inp.onkeydown=function(e){
    if(e.key==='Enter'){
      e.preventDefault();var t=normLabel(inp.value);if(!t)return;
      var n=addLabel(t),sel=getL();
      if(sel.indexOf(n)<0)setL(sel.concat([n]));
      inp.value='';draw();
    }else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closePicker()}
  };
  draw();p.hidden=false;placePop(p,anchor);inp.focus();
}
function renderLabelBar(){
  var b=$('lbar'),labs=allLabels();b.textContent='';
  if(curLabel!==null&&curLabel!==UNL&&labs.indexOf(curLabel)<0)curLabel=null;
  if(!labs.length){b.hidden=true;curLabel=null;return}
  b.hidden=false;
  var vis=items.filter(function(i){return i!==composerItem&&!isBlank(i)});
  function chip(text,val,lc,count,cls){
    var c=el('button','lf'+(cls?' '+cls:'')+(curLabel===val?' on':''));c.type='button';
    c.setAttribute('aria-pressed',curLabel===val?'true':'false');
    if(lc)c.style.setProperty('--lc',lc);
    c.appendChild(el('span',null,text));c.appendChild(el('span','cnt',String(count)));
    c.onclick=function(){curLabel=(curLabel===val)?null:val;render()};
    return c;
  }
  b.appendChild(chip('הכל',null,null,vis.length,'all'));
  labs.forEach(function(l){b.appendChild(chip(l,l,lcVar(l),vis.filter(function(i){return hasLabel(i,l)}).length))});
  var un=vis.filter(function(i){return !(i.labels&&i.labels.length)}).length;
  if(un&&un!==vis.length)b.appendChild(chip('ללא תווית',UNL,'var(--outline)',un));
}
function renameLabel(old,nw){
  nw=normLabel(nw);if(!nw||nw===old)return;
  items.forEach(function(it){
    var a=it.labels||[],i=a.indexOf(old);
    if(i>=0){a.splice(i,1);if(a.indexOf(nw)<0)a.push(nw);it.labels=a;touch(it)}
  });
  var li=labelList.indexOf(old);if(li>=0)labelList.splice(li,1);
  if(labelList.indexOf(nw)<0)labelList.push(nw);
  if(curLabel===old)curLabel=nw;
  queueSave();render();
}
function deleteLabel(l){
  items.forEach(function(it){var had=(it.labels||[]).indexOf(l)>=0;it.labels=(it.labels||[]).filter(function(x){return x!==l});if(had)touch(it)});
  labelList=labelList.filter(function(x){return x!==l});
  if(curLabel===l)curLabel=null;
  queueSave();render();
}
function drawLabelManager(){
  var host=$('lmList');host.textContent='';
  var labs=allLabels();
  if(!labs.length)host.appendChild(el('p','hint','עדיין אין תוויות. אפשר ליצור כאן, או ישירות מתוך פתק.'));
  labs.forEach(function(l){
    var row=el('div','lmrow'),dot=el('span','dot');dot.style.setProperty('--lc',lcVar(l));row.appendChild(dot);
    var inp=document.createElement('input');inp.type='text';inp.value=l;inp.maxLength=30;inp.setAttribute('aria-label','שם התווית '+l);
    inp.onchange=function(){var n=normLabel(inp.value);if(n&&n!==l)renameLabel(l,n);drawLabelManager()};
    inp.onkeydown=function(e){if(e.key==='Enter'){e.preventDefault();inp.blur()}};
    row.appendChild(inp);
    var cnt=items.filter(function(i){return !isBlank(i)&&hasLabel(i,l)}).length;
    row.appendChild(el('span','hint',cnt+' פתקים'));
    var del=iconBtn('trash','מחק את התווית',function(){
      askConfirm('למחוק את התווית "'+l+'"? הפתקים עצמם לא יימחקו.','מחק תווית').then(function(ok){if(ok){deleteLabel(l);drawLabelManager()}});
    });
    row.appendChild(del);host.appendChild(row);
  });
}
function addFromManager(){
  var n=addLabel($('lmNew').value);$('lmNew').value='';
  if(n){render()}drawLabelManager();$('lmNew').focus();
}
