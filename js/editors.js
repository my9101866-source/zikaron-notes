/* ---------- composer (Keep-style, autosaves while typing) ---------- */
var composerItem=null,composerDue=null,composerLabels=[],syncComposerRem,drawComposerLab;
function openComposer(){$('composer').classList.add('open')}
function closeComposer(){
  if(!storageReady&&(rtGet($('cText')).trim()||$('cTitle').value.trim()||composerDue||composerLabels.length)) {
    setState('הפתק עדיין לא נשמר — ממתין לטעינת הנתונים',true);
    toast('אי אפשר לסגור את הפתק לפני שהנתונים נטענים. הטיוטה נשארה פתוחה.',{err:true});
    return;
  }
  if(tabTitled){tabTitled=false;call('ui.setTabInfo',{title:null}).catch(function(){})}
  var it=composerItem;composerItem=null;composerDue=null;composerLabels=[];
  rtSet($('cText'),'');$('cTitle').value='';hideLkPop();$('composer').classList.remove('open');syncComposerRem(true);drawComposerLab();
  if(it){if(!isBlank(it)){queueSave();flush();syncNotif(it);setState(it.due?'נשמר. תזכורת ב-'+fmt(it.due):'הפתק נשמר')}else removeItem(it,true)}
  render();
}
function composerInput(){
  var text=rtGet($('cText')),title=$('cTitle').value;
  if(!storageReady){if(text.trim()||title.trim())setState('הנתונים עדיין נטענים — הטיוטה לא נשמרה עדיין',true);return;}
  if(!composerItem){
    if(!text.trim()&&!title.trim())return;
    composerItem={id:newId(),title:title,text:text,due:composerDue,labels:composerLabels.slice(),done:false,notifId:null,created:nowIso(),updated:nowIso()};
    items.unshift(composerItem);
  }else{composerItem.text=text;composerItem.title=title;touch(composerItem)}
  queueSave();
  if(composerItem.due)queueResched(composerItem);
}

/* ---------- editor dialog ---------- */
var edItem=null,syncEditorRem,drawEditorLab;
function openEditor(it){
  closeMenu();edItem=it;fillEditor();syncEditorRem(true);$('ed').showModal();
  rtFocusEnd($('eText'));
}
function fillEditor(){
  var it=edItem;if(!it)return;
  if(rtGet($('eText'))!==it.text)rtSet($('eText'),it.text);
  if($('eTitle').value!==(it.title||''))$('eTitle').value=it.title||'';
  $('eDone').textContent=it.done?'החזר לפעילים':'סמן כבוצע';
  $('eInfo').textContent='נערך: '+fmt(it.updated);
  syncEditorRem();drawEditorLab();
}
function closeEditor(){
  var it=edItem;if(!it)return;edItem=null;closePicker();hideLkPop();
  if($('ed').open)$('ed').close();
  if(isBlank(it))removeItem(it,true);else{flush();if(it.due)queueResched(it,0)}
  render();
}

/* ---------- snooze menu ---------- */
function openMenu(btn,it){
  var m=$('menu');m.textContent='';
  var opts=[['בעוד 10 דקות',10],['בעוד שעה',60],['מחר ב-8:00','tomorrow'],['בעוד שבוע','week']];
  opts.forEach(function(o){var b=el('button',null,o[0]);b.type='button';b.setAttribute('role','menuitem');
    b.onclick=function(){closeMenu();setDue(it,when(o[1]))};m.appendChild(b)});
  var pick=el('button',null,'בחירת תאריך ושעה…');pick.type='button';pick.onclick=function(){closeMenu();openEditor(it)};m.appendChild(pick);
  if(it.due){var c=el('button',null,'הסר תזכורת');c.type='button';c.onclick=function(){closeMenu();setDue(it,null)};m.appendChild(c)}
  m.hidden=false;placePop(m,btn);m.firstChild.focus();
}

function closeMenu(){$('menu').hidden=true}

/* ---------- reminder picker directly from a closed note card ---------- */
var cardReminderPop=null;
function closeCardReminderPicker(){
  if(cardReminderPop){cardReminderPop.remove();cardReminderPop=null}
}
function openCardReminderPicker(btn,it){
  closeMenu();closeCardReminderPicker();
  var pop=el('div','pop reminder-pop');
  pop.setAttribute('role','dialog');pop.setAttribute('aria-label','בחירת תאריך ושעה לתזכורת');
  var picker=makeDateTimePicker(function(d){
    if(setDue(it,d))closeCardReminderPicker();
  });
  picker.set(it.due?new Date(it.due):null);
  pop.appendChild(picker.el);
  var quick=el('div','reminder-quick');
  [['בעוד 10 דקות',10],['בעוד שעה',60],['מחר ב-8:00','tomorrow'],['בעוד שבוע','week']].forEach(function(o){
    var b=el('button',null,o[0]);b.type='button';
    b.onclick=function(){if(setDue(it,when(o[1])))closeCardReminderPicker()};
    quick.appendChild(b);
  });
  pop.appendChild(quick);
  if(it.due){
    var clear=el('button','txt reminder-clear','הסר תזכורת');clear.type='button';
    clear.onclick=function(){if(setDue(it,null))closeCardReminderPicker()};
    pop.appendChild(clear);
  }
  pop.addEventListener('mousedown',function(e){e.stopPropagation()});
  document.body.appendChild(pop);cardReminderPop=pop;placePop(pop,btn);
  var first=pop.querySelector('.dtp-d.sel');if(first)first.focus();
}
document.addEventListener('mousedown',function(e){
  if(cardReminderPop&&!cardReminderPop.contains(e.target)&&!(e.target.closest&&e.target.closest('.ib')))closeCardReminderPicker();
});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&cardReminderPop)closeCardReminderPicker()});

