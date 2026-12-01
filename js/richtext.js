/* ---------- rich editor: links look like links, source stays [text](url) ---------- */
var RT_PLAIN=(function(){try{var d=document.createElement('div');d.contentEditable='plaintext-only';return d.contentEditable==='plaintext-only'}catch(e){return false}})();
function mdLink(text,url){
  text=String(text||'').replace(/[\[\]\n​]/g,' ').replace(/\s+/g,' ').trim()||url;
  if(text===url&&!/[()\[\]<>\s]/.test(url))return url;
  return '['+text+']('+url+')';
}
function rtGet(root){
  var out='';
  (function walk(n){
    for(var c=n.firstChild;c;c=c.nextSibling){
      if(c.nodeType===3)out+=c.nodeValue;
      else if(c.nodeType===1){
        if(c.tagName==='BR')out+='\n';
        else if(c.dataset&&c.dataset.url!=null)out+=mdLink(c.textContent,c.dataset.url);
        else{if(/^(DIV|P)$/.test(c.tagName)&&out&&out.slice(-1)!=='\n')out+='\n';walk(c)}
      }
    }
  })(root);
  return out.replace(/​/g,'').replace(/ /g,' ');
}
function rtMakeLink(text,url){
  var a=el('a','lnk',text||url);a.href='#';a.dataset.url=url;a.title=url;a.contentEditable='false';
  return a;
}
function rtSet(root,md){
  root.textContent='';
  parseRich(md).forEach(function(p){root.appendChild(p.url?rtMakeLink(p.text,p.url):document.createTextNode(p.text))});
  if(root.lastChild&&root.lastChild.nodeType===1)root.appendChild(document.createTextNode('​'));
}
function rtNorm(root){if(!root.querySelector('a')&&!root.textContent.replace(/​/g,''))root.textContent=''}
function rtFocusEnd(root){
  root.focus();var r=document.createRange();r.selectNodeContents(root);r.collapse(false);
  var s=window.getSelection();s.removeAllRanges();s.addRange(r);
}
function rtRange(root){
  var s=window.getSelection();
  if(s&&s.rangeCount&&root.contains(s.anchorNode)&&root.contains(s.focusNode))return s.getRangeAt(0).cloneRange();
  var r=document.createRange();r.selectNodeContents(root);r.collapse(false);return r;
}
function initRt(root,onInput){
  root.contentEditable=RT_PLAIN?'plaintext-only':'true';
  root.addEventListener('paste',function(e){
    e.preventDefault();
    var t=(e.clipboardData&&e.clipboardData.getData('text/plain'))||'';
    if(t)document.execCommand('insertText',false,t);
  });
  root.addEventListener('input',function(){hideLkPop();rtNorm(root);onInput()});
  root.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[data-url]');
    if(!a||!root.contains(a))return;
    e.preventDefault();showLkPop(root,a);
  });
}

/* ---------- link popover (click a link while editing) + link dialog ---------- */
var lkCtx=null,lkPopA=null;
function hideLkPop(){$('lkpop').hidden=true;lkPopA=null}
function showLkPop(root,a){
  var b=$('lkpop'),host=document.querySelector('dialog#ed[open]')||document.body,url=a.dataset.url;
  if(b.parentNode!==host)host.appendChild(b);
  lkPopA=a;$('lkShow').textContent=url;
  var open=$('lkOpenA');open.href='#';
  open.onclick=function(e){e.preventDefault();hideLkPop();openLink(url)};
  b.hidden=false;
  var r=a.getBoundingClientRect(),w=b.offsetWidth,h=b.offsetHeight;
  var x=Math.max(8,Math.min(r.left+r.width/2-w/2,window.innerWidth-w-8));
  var y=r.bottom+6;if(y+h>window.innerHeight-8)y=Math.max(8,r.top-h-6);
  b.style.left=x+'px';b.style.top=y+'px';
}
function openLinkDialog(ctx){
  lkCtx=ctx;var a=ctx.anchor;
  $('lkTitle').textContent=a?'עריכת קישור':'הוספת קישור';
  $('lkText').value=a?a.textContent:(ctx.text||'');
  $('lkUrl').value=a?a.dataset.url:'';
  $('lkRemove').hidden=!a;
  $('lk').showModal();
  ($('lkUrl').value||!$('lkText').value?$('lkUrl'):$('lkUrl')).focus();
  if(!a&&!$('lkText').value)$('lkText').focus();
}
function rtChanged(root){root.dispatchEvent(new Event('input',{bubbles:true}))}
function lkApply(){
  var c=lkCtx;if(!c)return;
  var u=normUrl($('lkUrl').value);
  if(!u){$('lkUrl').focus();return}
  if(!/^(https?|otzaria):\/\/[^\s)]+$/i.test(u)){toast('אפשר להוסיף קישור לאתר (http או https) או קישור אוצריא, בלי רווחים ובלי סוגריים.',{err:true});return}
  var t=$('lkText').value.replace(/[\[\]\n]/g,' ').trim()||u;
  var root=c.rt;
  if(c.anchor){c.anchor.textContent=t;c.anchor.dataset.url=u;c.anchor.title=u}
  else{
    var a=rtMakeLink(t,u),r=c.range;r.deleteContents();r.insertNode(a);
    if(!a.nextSibling)root.appendChild(document.createTextNode('​'));
  }
  $('lk').close();rtChanged(root);rtFocusEnd(root);
}
$('lkOk').onclick=lkApply;
$('lkNo').onclick=function(){$('lk').close()};
$('lkRemove').onclick=function(){
  var c=lkCtx;if(!c||!c.anchor)return;
  var root=c.rt;c.anchor.replaceWith(document.createTextNode(c.anchor.textContent));
  $('lk').close();rtChanged(root);rtFocusEnd(root);
};
['lkText','lkUrl'].forEach(function(id){$(id).addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();lkApply()}})});
$('lk').addEventListener('mousedown',function(e){if(e.target===$('lk'))$('lk').close()});
$('lkEdit').onclick=function(){var a=lkPopA;if(!a)return;var root=a.closest('.rt');hideLkPop();openLinkDialog({rt:root,anchor:a})};
$('lkDel').onclick=function(){
  var a=lkPopA;if(!a)return;var root=a.closest('.rt');hideLkPop();
  a.replaceWith(document.createTextNode(a.textContent));rtChanged(root);
};
$('lkpop').addEventListener('mousedown',function(e){e.preventDefault()});
document.addEventListener('mousedown',function(e){
  if($('lkpop').hidden||$('lkpop').contains(e.target))return;
  if(e.target.closest&&e.target.closest('.rt a[data-url]'))return;
  hideLkPop();
},true);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('lkpop').hidden){hideLkPop()}},true);
function addLinkBtn(btnId,rootId){
  var b=$(btnId);
  b.addEventListener('mousedown',function(e){e.preventDefault()});
  b.onclick=function(){
    var root=$(rootId);root.focus();var r=rtRange(root);
    openLinkDialog({rt:root,range:r,text:r.collapsed?'':r.toString()});
  };
}
