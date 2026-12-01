/* ---------- device notifications ---------- */
var permOk=false,notifChain=Promise.resolve(),rsTimers={},notifWarned=false;
async function ensurePerm(){
  if(permOk)return true;
  var s=await call('notifications.checkPermissions');
  if(s&&s.granted){permOk=true;return true}
  var q=await call('notifications.requestPermissions');
  permOk=!!(q&&q.granted);return permOk;
}
function queueResched(it,delay){
  clearTimeout(rsTimers[it.id]);
  rsTimers[it.id]=setTimeout(function(){delete rsTimers[it.id];syncNotif(it)},delay==null?1500:delay);
}
function syncNotif(it){notifChain=notifChain.then(function(){return doSync(it)});return notifChain}
async function doSync(it){
  var alive=items.indexOf(it)>=0;
  if(it.notifId){try{await call('notifications.cancel',{id:it.notifId})}catch(e){}}
  if(!alive||it.done||!it.due||Date.parse(it.due)<=Date.now()+5000||isBlank(it)){
    it.notifId=null;it.notifOk=null;it.notifErr=null;if(alive)queueSave();return;
  }
  try{
    if(!(await ensurePerm()))throw new Error('ההתראות לא אושרו במכשיר');
    it.notifId=it.notifId||newId();
    await call('notifications.scheduleSystem',{title:notifTitle(it),body:notifBody(it),scheduledTime:new Date(it.due).toISOString(),id:it.notifId});
    it.notifOk=true;it.notifErr=null;
  }catch(e){
    it.notifOk=false;it.notifErr=e.message;
    if(!notifWarned){notifWarned=true;toast('התזכורת נשמרה, אבל לא הצלחתי לתזמן התראה במכשיר: '+e.message+'. התזכורת תוצג בתוך אוצריא כשהתוסף פתוח. עזרה: כפתור "התראות" בתחתית הדף.',{err:true,ms:12000})}
  }
  queueSave();render();
}

/* ---------- in-app reminders (fallback while the tab is open) ---------- */
var ringing=[];
function beep(){
  try{
    var C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    var ctx=new C();[0,0.25].forEach(function(t){
      var o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=880;o.connect(g);g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001,ctx.currentTime+t);g.gain.exponentialRampToValueAtTime(0.25,ctx.currentTime+t+0.02);
      g.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+t+0.2);o.start(ctx.currentTime+t);o.stop(ctx.currentTime+t+0.22);
    });
    setTimeout(function(){try{ctx.close()}catch(e){}},1000);
  }catch(e){}
}
function tick(){
  if(!booted)return;
  var now=Date.now(),fresh=[],any=false;
  items.forEach(function(it){
    if(it.done||!it.due||it===composerItem)return;
    var t=Date.parse(it.due);
    if(t<=now&&it.alertedFor!==it.due){
      it.alertedFor=it.due;any=true;
      if(ringing.indexOf(it)<0)ringing.push(it);
      if(now-t<5*60000)fresh.push(it);
    }
  });
  if(!any)return;
  queueSave();render();renderRing();
  if(fresh.length){
    beep();
    fresh.forEach(function(it){
      var txt=notifBody(it);
      call('ui.showMessage',{message:'⏰ '+(it.title&&it.title.trim()?it.title.trim()+': ':'תזכורת: ')+txt,tapOpenPlugin:true}).catch(function(){});
      if(it.notifOk!==true){call('notifications.sendSystem',{title:notifTitle(it),body:txt}).catch(function(){})}
    });
  }
}
function renderRing(){
  ringing=ringing.filter(function(it){return items.indexOf(it)>=0&&!it.done&&isLate(it)});
  var r=$('ring');r.textContent='';
  if(!ringing.length){r.hidden=true;return}
  r.hidden=false;
  r.appendChild(el('h2',null,ringing.length===1?'⏰ תזכורת':'⏰ '+ringing.length+' תזכורות'));
  ringing.forEach(function(it){
    var d=el('div','it');
    if(it.title&&it.title.trim())d.appendChild(el('div','ttl-t',it.title));
    var rt=el('div','t');renderRich(rt,it.text||'');d.appendChild(rt);
    d.appendChild(el('div','hint','זמן התזכורת: '+fmt(it.due)));
    var row=el('div','row');
    [['בוצע',function(){setDone(it,true)}],['דחה 10 דק׳',function(){setDue(it,when(10))}],['דחה שעה',function(){setDue(it,when(60))}],['דחה למחר',function(){setDue(it,when('tomorrow'))}],
     ['מחק',function(){askDelete(it).then(function(ok){if(ok)removeItem(it)})}],
     ['סגור',function(){ringing=ringing.filter(function(x){return x!==it});renderRing()}]].forEach(function(a){
      var b=el('button',null,a[0]);b.type='button';b.onclick=a[1];row.appendChild(b)});
    d.appendChild(row);r.appendChild(d);
  });
}
