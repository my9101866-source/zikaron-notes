/* ---------- grid rendering (masonry columns, like Keep) ---------- */
function card(it){
  var c=el('div','card'+(it.done?' done':'')+(isLate(it)?' late':''));
  c.tabIndex=0;c._it=it;c.setAttribute('aria-label','פתק: '+(it.title||it.text||'').slice(0,60));
  var first=(it.labels||[])[0];
  c.style.setProperty('--ac',first?lcVar(first):'var(--primary)');
  c.onclick=function(ev){
    var sl=window.getSelection();if(sl&&!sl.isCollapsed&&sl.toString().trim())return;
    if(ev.target.closest&&ev.target.closest('a'))return;
    openEditor(it);
  };
  c.onkeydown=function(e){if(e.key==='Enter'&&e.target===c){e.preventDefault();openEditor(it)}};
  if(it.title&&it.title.trim())c.appendChild(el('div','ttl-t',it.title));
  if(it.text&&it.text.trim()){var tx=el('div','t');renderRich(tx,it.text);c.appendChild(tx)}
  if(it.labels&&it.labels.length){
    var lr=el('div','labs');
    it.labels.forEach(function(l){lr.appendChild(labChip(l,{click:function(){curLabel=l;render()}}))});
    c.appendChild(lr);
  }
  if(it.due){
    var ch=el('div','chip');ch.innerHTML=ICON.clock;ch.appendChild(el('span',null,(isLate(it)?'עבר הזמן: ':'')+fmt(it.due)));
    if(!it.done&&!isLate(it)&&it.notifOk===false){var w=el('span');w.innerHTML=ICON.warn;w.title='לא תוזמנה התראה במכשיר: '+(it.notifErr||'');ch.appendChild(w)}
    c.appendChild(ch);
  }
  var a=el('div','acts');
  a.appendChild(iconBtn(it.done?'undo':'check',it.done?'החזר לפעילים':'סמן כבוצע',function(){setDone(it,!it.done)}));
  if(!it.done)a.appendChild(iconBtn('bell','בחירת תאריך ושעה לתזכורת',function(b){openCardReminderPicker(b,it)}));
  a.appendChild(iconBtn('trash','מחק',function(){askDelete(it).then(function(ok){if(ok)removeItem(it)})}));
  c.appendChild(a);
  return c;
}
function masonry(host,list){
  host.textContent='';
  var w=host.clientWidth||$('grid').clientWidth||600;
  var n=Math.max(1,Math.min(5,Math.floor((w+12)/232)));
  var cols=[];for(var i=0;i<n;i++){var col=el('div','col');host.appendChild(col);cols.push(col)}
  list.forEach(function(it){
    var best=cols[0];cols.forEach(function(c){if(c.offsetHeight<best.offsetHeight)best=c});
    best.appendChild(card(it));
  });
  host.dataset.cols=n;
}
function sortActive(a,b){
  var la=isLate(a),lb=isLate(b);
  if(la!==lb)return la?-1:1;
  if(a.due&&b.due)return Date.parse(a.due)-Date.parse(b.due);
  if(a.due!==b.due)return a.due?-1:1;
  return Date.parse(b.updated)-Date.parse(a.updated);
}
function matches(it){
  if(curLabel===UNL){if((it.labels||[]).length)return false}
  else if(curLabel!==null&&!hasLabel(it,curLabel))return false;
  if(query){
    var hay=((it.title||'')+' '+plain(it.text||'')+' '+(it.labels||[]).join(' ')).toLowerCase();
    if(hay.indexOf(query)<0)return false;
  }
  return true;
}
function emptyBox(msg){var d=el('div','empty');var s=el('div');s.innerHTML=ICON.notes;d.appendChild(s.firstChild);d.appendChild(el('div',null,msg));return d}
function render(){
  if(!booted)return;
  closeMenu();
  renderLabelBar();
  var vis=items.filter(function(i){return i!==composerItem&&!isBlank(i)}),shown=vis.filter(matches);
  var act=shown.filter(function(i){return !i.done}).sort(sortActive);
  var fin=shown.filter(function(i){return i.done}).sort(function(a,b){return Date.parse(b.updated)-Date.parse(a.updated)});
  $('secOpen').textContent='פתקים'+(act.length?' ('+act.length+')':'');
  if(act.length)masonry($('grid'),act);
  else{
    $('grid').textContent='';
    $('grid').appendChild(emptyBox(vis.length&&!shown.length?'לא נמצאו פתקים שמתאימים לחיפוש או לתווית.':'אין פתקים פעילים. כתוב משהו בתיבה למעלה — הוא יישמר מעצמו.'));
  }
  $('doneWrap').hidden=!fin.length;
  $('secDone').textContent='הושלמו ('+fin.length+')';
  if($('doneWrap').open)masonry($('gridDone'),fin);else $('gridDone').textContent='';
}

/* ---------- export (Save As dialog) ---------- */
function downloadFallback(blob,name){
  var u=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=u;a.download=name+'.docx';document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(u)},30000);
}
async function exportDocx(){
  var list=items.filter(function(i){return !isBlank(i)});
  if(!list.length){toast('אין פתקים ליצוא.',{err:true});return}
  await flush();
  var name='פתקים ותזכורות '+new Date().toLocaleDateString('he-IL').replace(/[\\\/.:]/g,'-');
  var blob;
  try{blob=new Blob([buildDocx(list,fmt)],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})}
  catch(e){toast('יצירת הקובץ נכשלה: '+e.message,{err:true});return}
  var b;
  try{
    b=await call('fs.beginBinaryWrite',{purpose:'user-file',expectedSize:blob.size});
    var r=await fetch(b.uploadUrl,{method:'PUT',headers:{'Content-Type':blob.type},body:blob});
    if(!r.ok)throw new Error('העלאת הקובץ נכשלה ('+r.status+')');
    var c=await call('fs.commitUserFileWrite',{writeToken:b.writeToken,suggestedName:name,extension:'docx',title:'איפה לשמור את הפתקים?'});
    if(c&&c.cancelled)toast('השמירה בוטלה.');
    else toast('הקובץ נשמר: '+((c&&c.name)||name+'.docx'));
  }catch(e){
    if(b&&b.writeToken){try{await call('fs.abortBinaryWrite',{writeToken:b.writeToken})}catch(x){}}
    var denied=/permission|forbidden|הרשא/i.test(e.message);
    downloadFallback(blob,name);
    toast(denied?'אין לתוסף הרשאת "שמירה לקבצים אישיים" (אפשר להפעיל בניהול הרשאות), לכן הקובץ נשמר בתיקיית ההורדות.'
                :'חלון השמירה לא נפתח ('+e.message+'), לכן הקובץ נשמר בתיקיית ההורדות.',{err:true,ms:12000});
  }
}
