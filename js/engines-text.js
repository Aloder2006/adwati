/* Text engines — all client-side */
(function(){
'use strict';
const SAMPLE='Hello World! This is a sample text.\nاكتب أو الصق النص هنا وشوف النتيجة فورًا.\nContact: hello@example.com — https://example.com #tools @user';
/* generic one-input tool: cfg{sample,mono,label,controls():{els,get},run(text,vals)->string|{text,html},file} */
function tool(root,cfg){
  const inp=H.area(cfg.label||'النص',cfg.sample!==undefined?cfg.sample:SAMPLE,cfg.mono);
  const ctl=cfg.controls?cfg.controls():null;
  const out=H.out(); let result='';
  const actions=H.resultActions(()=>result,cfg.file||'result.txt');
  root.append(inp);
  if(ctl)root.append(H.row(ctl.els));
  root.append(out,actions);
  function run(){
    try{
      const r=cfg.run(H.val(inp),ctl?ctl.get():{});
      if(typeof r==='string'){result=r;out.textContent=r;}
      else{result=r.text??'';out.innerHTML=r.html??H.esc(result);}
    }catch(e){result='';out.innerHTML='<span class="err">خطأ: '+H.esc(e.message)+'</span>';}
  }
  inp.querySelector('textarea').addEventListener('input',run);
  if(ctl)ctl.els.forEach(el=>el.addEventListener&&el.addEventListener('input',run));
  run();
}
const chk=(label,def)=>{const c=H.check(label,def);return{el:c,get:()=>c.querySelector('input').checked};};
const sel=(label,opts,val)=>{const s=H.select(label,opts,val);return{el:s,get:()=>H.val(s)};};
const txt=(label,val,ph)=>{const t=H.text(label,val||'',ph||'');return{el:t,get:()=>H.val(t)};};
const numF=(label,val)=>{const n=H.number(label,val);return{el:n,get:()=>H.numVal(n)};};
function controls(...items){return()=>({els:items.map(i=>i.el),get:()=>Object.fromEntries(items.map(i=>[i.key,i.get()]))});}
function named(key,item){item.key=key;return item;}

/* ---------- word splitting & cases ---------- */
function splitWords(s){
  return String(s).replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g,'$1 $2')
    .split(/[^A-Za-z0-9\u0600-\u06FF]+/).filter(Boolean);
}
const cap=w=>w.charAt(0).toUpperCase()+w.slice(1).toLowerCase();
const CASES={
  'camel-case':s=>splitWords(s).map((w,i)=>i?cap(w):w.toLowerCase()).join(''),
  'pascal-case':s=>splitWords(s).map(cap).join(''),
  'snake-case':s=>splitWords(s).map(w=>w.toLowerCase()).join('_'),
  'kebab-case':s=>splitWords(s).map(w=>w.toLowerCase()).join('-'),
  'constant-case':s=>splitWords(s).map(w=>w.toUpperCase()).join('_'),
  'dot-case':s=>splitWords(s).map(w=>w.toLowerCase()).join('.'),
  'path-case':s=>splitWords(s).map(w=>w.toLowerCase()).join('/'),
  'title-case':s=>s.toLowerCase().replace(/(^|\s)(\S)/g,(m,a,b)=>a+b.toUpperCase()),
  'sentence-case':s=>s.toLowerCase().replace(/(^\s*\S|[.!?؟]\s+\S)/g,m=>m.toUpperCase()),
  'lowercase':s=>s.toLowerCase(),
};
/* ---------- unicode fancy styles ---------- */
function styleMap(upper,lower,digit,exceptions){
  return s=>[...s].map(ch=>{
    if(exceptions&&exceptions[ch])return exceptions[ch];
    const c=ch.codePointAt(0);
    if(c>=65&&c<=90&&upper)return String.fromCodePoint(upper+c-65);
    if(c>=97&&c<=122&&lower)return String.fromCodePoint(lower+c-97);
    if(c>=48&&c<=57&&digit)return String.fromCodePoint(digit+c-48);
    return ch;
  }).join('');
}
const STYLES={
  'Bold عريض':styleMap(0x1D400,0x1D41A,0x1D7CE),
  'Italic مائل':styleMap(0x1D434,0x1D44E,null,{h:'ℎ'}),
  'Bold Italic':styleMap(0x1D468,0x1D482),
  'Script خط يد':styleMap(0x1D49C,0x1D4B6,null,{B:'ℬ',E:'ℰ',F:'ℱ',H:'ℋ',I:'ℐ',L:'ℒ',M:'ℳ',R:'ℛ',e:'ℯ',g:'ℊ',o:'ℴ'}),
  'Fraktur قوطي':styleMap(0x1D504,0x1D51E,null,{C:'ℭ',H:'ℌ',I:'ℑ',R:'ℜ',Z:'ℨ'}),
  'Double-struck':styleMap(0x1D538,0x1D552,0x1D7D8,{C:'ℂ',H:'ℍ',N:'ℕ',P:'ℙ',Q:'ℚ',R:'ℝ',Z:'ℤ'}),
  'Monospace':styleMap(0x1D670,0x1D68A,0x1D7F6),
  'Sans':styleMap(0x1D5A0,0x1D5BA,0x1D7E2),
  'Sans Bold':styleMap(0x1D5D4,0x1D5EE,0x1D7EC),
  'Bubble فقاعات':s=>[...s].map(ch=>{const c=ch.codePointAt(0);
    if(c>=65&&c<=90)return String.fromCodePoint(0x24B6+c-65);
    if(c>=97&&c<=122)return String.fromCodePoint(0x24D0+c-97);
    if(ch==='0')return '⓪'; if(c>=49&&c<=57)return String.fromCodePoint(0x2460+c-49);
    return ch;}).join(''),
  'Small Caps':s=>{const m={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ꜰ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ꞯ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'};
    return [...s.toLowerCase()].map(ch=>m[ch]||ch).join('');},
  'Strikethrough مشطوب':s=>[...s].map(ch=>ch==='\n'?ch:ch+'\u0336').join(''),
  'Underline تحته خط':s=>[...s].map(ch=>ch==='\n'?ch:ch+'\u0332').join(''),
  'Upside Down مقلوب':s=>{const m={a:'ɐ',b:'q',c:'ɔ',d:'p',e:'ǝ',f:'ɟ',g:'ƃ',h:'ɥ',i:'ᴉ',j:'ɾ',k:'ʞ',l:'l',m:'ɯ',n:'u',o:'o',p:'d',q:'b',r:'ɹ',s:'s',t:'ʇ',u:'n',v:'ʌ',w:'ʍ',x:'x',y:'ʎ',z:'z',A:'∀',B:'𐐒',C:'Ɔ',D:'ᗡ',E:'Ǝ',F:'Ⅎ',G:'⅁',H:'H',I:'I',J:'ſ',K:'ʞ',L:'˥',M:'W',N:'N',O:'O',P:'Ԁ',Q:'Ό',R:'ᴚ',S:'S',T:'⊥',U:'∩',V:'Λ',W:'M',X:'X',Y:'⅄',Z:'Z','1':'Ɩ','2':'ᄅ','3':'Ɛ','4':'ㄣ','5':'Ƽ','6':'9','7':'ㄥ','8':'8','9':'6','0':'0','?':'¿','!':'¡','.':'˙',',':"'","'":',','"':'„','(' :')',')':'(','[':']',']':'[','{':'}','}':'{'};
    return [...s].reverse().map(ch=>m[ch]||ch).join('');},
};
function fancyTool(styleName){
  return root=>tool(root,{sample:'Hello World 123',run:s=>STYLES[styleName](s)});
}
/* ---------- stats ---------- */
const wordsOf=s=>Core.text.words(s); /* Intl.Segmenter: punctuation/Arabic-aware, not whitespace split */
const sentencesOf=s=>s.split(/[.!?؟…]+/).map(x=>x.trim()).filter(Boolean);
const parasOf=s=>s.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
function stats(s){
  const w=wordsOf(s),sent=sentencesOf(s),par=parasOf(s),cnt=Core.text.count(s);
  const freq={};w.forEach(x=>{const k=x.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');if(k)freq[k]=(freq[k]||0)+1;});
  const top=Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,10);
  return{w,sent,par,freq,top,
    chars:cnt.chars,charsNoSpace:cnt.charsNoSpaces,lines:cnt.lines,bytes:cnt.bytes,
    unique:Object.keys(freq).length,
    avgWord:w.length?(w.join('').length/w.length):0,
    longest:w.reduce((a,b)=>b.length>a.length?b:a,''),
    readMin:w.length/200,speakMin:w.length/130};
}
const statText=(pairs)=>pairs.map(([k,v])=>k+': '+v).join('\n');
/* ---------- diff (Core Myers) ---------- */
function diffLines(a,b){
  return Core.compare.diffLines(a,b)
    .map(o=>[o.type==='add'?'+':o.type==='del'?'-':' ',o.text]);
}
function diffTool(root,md){
  const a=H.area(md?'النص الأصلي (Markdown)':'النص الأول','line one\nline two\nline three',true);
  const b=H.area(md?'النص الجديد (Markdown)':'النص الثاني','line one\nline 2 changed\nline three\nline four',true);
  const out=H.out();let result='';
  root.append(H.row(a,b),out,H.resultActions(()=>result,'diff.txt'));
  function run(){
    let d;
    try{d=diffLines(H.val(a),H.val(b));}
    catch(e){result='';out.innerHTML='<span class="err">خطأ: '+H.esc(e.userMessage||e.message)+'</span>';return;}
    result=d.map(([t,l])=>t+' '+l).join('\n');
    const add=d.filter(x=>x[0]==='+').length,del=d.filter(x=>x[0]==='-').length;
    /* levenshtein similarity is O(n*m): only for reasonably sized texts */
    const sim=(H.val(a).length+H.val(b).length<=4000)
      ?' — تشابه: '+Math.round(Core.compare.similarity(H.val(a),H.val(b))*100)+'%':'';
    out.innerHTML='<div class="muted">إضافات: '+add+' — حذف: '+del+sim+'</div>'+d.map(([t,l])=>{
      const c=t==='+'?'#7ee787':t==='-'?'#ff8a80':'#9db4c8';
      return '<div style="color:'+c+';direction:ltr;text-align:left;font-family:monospace">'+H.esc(t+' '+l)+'</div>';}).join('');
  }
  [a,b].forEach(f=>f.querySelector('textarea').addEventListener('input',run));run();
}
/* ---------- markdown helpers ---------- */
function mdToHtml(md){
  if(window.marked&&marked.parse)return marked.parse(md);
  return '<pre>'+H.esc(md)+'</pre>';
}
const MD_SAMPLE='# عنوان رئيسي\n\nده **نص عريض** وده *مائل* وده [رابط](https://example.com).\n\n## قسم تاني\n\n- عنصر أول\n- عنصر تاني\n\n```js\nconsole.log("hi");\n```\n\n> اقتباس جميل\n';
function mdPreviewTool(root,editor){
  const inp=H.area('Markdown',MD_SAMPLE,true);
  const prev=H.out();prev.style.whiteSpace='normal';
  root.append(inp,prev,H.row(
    H.btn('نسخ HTML',()=>H.copy(mdToHtml(H.val(inp))),'ghost'),
    H.btn('تنزيل .md',()=>H.downloadText(H.val(inp),'document.md','text/markdown'),'ghost'),
    H.btn('تنزيل .html',()=>H.downloadText('<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="utf-8"><body>'+mdToHtml(H.val(inp))+'</body></html>','document.html','text/html'),'ghost')));
  const run=()=>{prev.innerHTML=mdToHtml(H.val(inp));};
  inp.querySelector('textarea').addEventListener('input',run);run();
}
function htmlToMd(html){
  const doc=new DOMParser().parseFromString(html,'text/html');
  function walk(node){
    let out='';
    node.childNodes.forEach(n=>{
      if(n.nodeType===3){out+=n.textContent.replace(/\s+/g,' ');return;}
      if(n.nodeType!==1)return;
      const tag=n.tagName.toLowerCase(),inner=walk(n).trim();
      if(/^h[1-6]$/.test(tag))out+='\n\n'+'#'.repeat(+tag[1])+' '+inner+'\n';
      else if(tag==='p')out+='\n\n'+inner+'\n';
      else if(tag==='br')out+='  \n';
      else if(tag==='strong'||tag==='b')out+='**'+inner+'**';
      else if(tag==='em'||tag==='i')out+='*'+inner+'*';
      else if(tag==='code'&&n.parentElement.tagName!=='PRE')out+='`'+inner+'`';
      else if(tag==='pre')out+='\n\n```\n'+n.textContent.trim()+'\n```\n';
      else if(tag==='a')out+='['+(inner||n.getAttribute('href')||'')+']('+(n.getAttribute('href')||'')+')';
      else if(tag==='img')out+='!['+(n.getAttribute('alt')||'')+']('+(n.getAttribute('src')||'')+')';
      else if(tag==='li')out+='\n- '+inner;
      else if(tag==='blockquote')out+='\n\n> '+inner.replace(/\n/g,'\n> ')+'\n';
      else if(tag==='hr')out+='\n\n---\n';
      else if(tag==='tr')out+='\n| '+[...n.children].map(c=>walk(c).trim()).join(' | ')+' |';
      else out+=walk(n);
    });
    return out;
  }
  return walk(doc.body).replace(/\n{3,}/g,'\n\n').trim()+'\n';
}
/* ---------- extractors ---------- */
function extractTool(re,sample,post){
  return root=>{
    const dedupe=named('dedupe',chk('إزالة المكرر',true));
    const sort=named('sort',chk('ترتيب أبجدي',false));
    tool(root,{sample,controls:controls(dedupe,sort),run:(s,v)=>{
      let found=s.match(re)||[];
      if(post)found=found.map(post);
      if(v.dedupe)found=[...new Set(found)];
      if(v.sort)found=found.some(x=>x.includes('\n'))
        ?found.sort((a,b)=>new Intl.Collator('ar',{numeric:true,sensitivity:'base'}).compare(a,b))
        :Core.text.sortLines(found.join('\n')).split('\n');
      return found.length?found.join('\n')+'\n\n— العدد: '+found.length:'مفيش نتائج.';
    }});
  };
}
/* ---------- morse / rot13 / slug ---------- */
const MORSE={A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',M:'--',N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',Y:'-.--',Z:'--..',0:'-----',1:'.----',2:'..---',3:'...--',4:'....-',5:'.....',6:'-....',7:'--...',8:'---..',9:'----.','.':'.-.-.-',',':'--..--','?':'..--..','!':'-.-.--','/':'-..-.','(':'-.--.',')':'-.--.-','&':'.-...',':':'---...',';':'-.-.-.','=':'-...-','+':'.-.-.','-':'-....-','_':'..--.-','"':'.-..-.','$':'...-..-','@':'.--.-.'};
const MORSE_REV=Object.fromEntries(Object.entries(MORSE).map(([k,v])=>[v,k]));
const AR_LAT={'ا':'a','أ':'a','إ':'e','آ':'a','ب':'b','ت':'t','ث':'th','ج':'g','ح':'h','خ':'kh','د':'d','ذ':'z','ر':'r','ز':'z','س':'s','ش':'sh','ص':'s','ض':'d','ط':'t','ظ':'z','ع':'a','غ':'gh','ف':'f','ق':'q','ك':'k','ل':'l','م':'m','ن':'n','ه':'h','ة':'a','و':'o','ؤ':'o','ي':'y','ى':'a','ئ':'y','ء':'','َ':'','ُ':'','ِ':'','ّ':'','ْ':''};
const slugify=(s,keepAr)=>Core.normalize.arabicClean(s.toLowerCase().trim(),{diacritics:true})
  .split('').map(c=>keepAr?c:(AR_LAT[c]!==undefined?AR_LAT[c]:c)).join('')
  .replace(keepAr?/[^\p{L}\p{N}]+/gu:/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const LOREM='lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');
const pick=a=>a[Math.floor(Math.random()*a.length)];
const capFirst=s=>s.charAt(0).toUpperCase()+s.slice(1);
function loremSentence(){const n=6+Math.floor(Math.random()*10);const w=Array.from({length:n},()=>pick(LOREM));return capFirst(w.join(' '))+'.';}

const TOOLS={};
/* fancy family */
TOOLS['bold-text-generator']=fancyTool('Bold عريض');
TOOLS['italic-text-generator']=fancyTool('Italic مائل');
TOOLS['cursive-text-generator']=fancyTool('Script خط يد');
TOOLS['bubble-text']=fancyTool('Bubble فقاعات');
TOOLS['small-caps-text']=fancyTool('Small Caps');
TOOLS['strikethrough-text']=fancyTool('Strikethrough مشطوب');
TOOLS['upside-down-text']=fancyTool('Upside Down مقلوب');
TOOLS['fancy-text-generator']=root=>tool(root,{sample:'Hello World',run:s=>
  Object.entries(STYLES).map(([name,fn])=>name+'\n'+fn(s)).join('\n\n')});
TOOLS['fancy-to-plain-text']=root=>tool(root,{sample:'𝐇𝐞𝐥𝐥𝐨 Ⓦⓞⓡⓛⓓ 𝒇𝒂𝒏𝒄𝒚',run:s=>{
  const rev={'ᴀ':'a','ʙ':'b','ᴄ':'c','ᴅ':'d','ᴇ':'e','ꜰ':'f','ɢ':'g','ʜ':'h','ɪ':'i','ᴊ':'j','ᴋ':'k','ʟ':'l','ᴍ':'m','ɴ':'n','ᴏ':'o','ᴘ':'p','ꞯ':'q','ʀ':'r','ꜱ':'s','ᴛ':'t','ᴜ':'u','ᴠ':'v','ᴡ':'w','ʏ':'y','ᴢ':'z'};
  return s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').split('').map(c=>rev[c]||c).join('');
}});
/* cases */
Object.keys(CASES).forEach(slug=>{TOOLS[slug]=root=>tool(root,{sample:'hello world example text',run:s=>s.split('\n').map(CASES[slug]).join('\n')});});
TOOLS['case-converter']=root=>tool(root,{sample:'hello world example',run:s=>[
  ['UPPERCASE',s.toUpperCase()],['lowercase',s.toLowerCase()],
  ['Title Case',CASES['title-case'](s)],['Sentence case',CASES['sentence-case'](s)],
  ['camelCase',CASES['camel-case'](s)],['PascalCase',CASES['pascal-case'](s)],
  ['snake_case',CASES['snake-case'](s)],['kebab-case',CASES['kebab-case'](s)],
  ['CONSTANT_CASE',CASES['constant-case'](s)],['dot.case',CASES['dot-case'](s)],
  ['path/case',CASES['path-case'](s)],
  ['aLtErNaTiNg',[...s].map((c,i)=>i%2?c.toUpperCase():c.toLowerCase()).join('')],
  ['Reversed',[...s].reverse().join('')],
].map(([k,v])=>k+': '+v).join('\n')});
TOOLS['slug-generator']=root=>{
  const keep=named('keep',chk('الاحتفاظ بالعربي في الرابط',false));
  tool(root,{sample:'أفضل أدوات أونلاين مجانية 2026!',controls:controls(keep),
    run:(s,v)=>s.split('\n').filter(x=>x.trim()).map(x=>slugify(x,v.keep)).join('\n')});
};
/* counters & analyzers */
TOOLS['word-counter']=root=>tool(root,{run:s=>{const t=stats(s);return statText([
  ['الكلمات',t.w.length],['الحروف',t.chars],['الحروف بدون مسافات',t.charsNoSpace],
  ['الجمل',t.sent.length],['الفقرات',t.par.length],['السطور',t.lines],
  ['كلمات فريدة',t.unique],['متوسط طول الكلمة',t.avgWord.toFixed(1)],
  ['أطول كلمة',t.longest||'—'],['وقت القراءة',Math.max(1,Math.round(t.readMin*60))+' ثانية']]);}});
TOOLS['character-counter']=root=>tool(root,{run:s=>{const c=Core.text.count(s);return statText([
  ['كل الحروف',c.chars],['بدون مسافات',c.charsNoSpaces],
  ['حروف فقط', (s.match(/\p{L}/gu)||[]).length],['أرقام',(s.match(/\d/g)||[]).length],
  ['مسافات',(s.match(/\s/g)||[]).length],['كلمات',c.words],
  ['بايتات UTF-8',c.bytes]]);}});
TOOLS['line-counter']=root=>tool(root,{run:s=>statText([
  ['السطور',s?s.split('\n').length:0],['سطور غير فارغة',s.split('\n').filter(l=>l.trim()).length],
  ['سطور فارغة',s.split('\n').filter(l=>!l.trim()).length],
  ['أطول سطر (حرف)',Math.max(0,...s.split('\n').map(l=>l.length))]])});
TOOLS['sentence-counter']=root=>tool(root,{run:s=>{const t=stats(s);return statText([
  ['الجمل',t.sent.length],['الكلمات',t.w.length],
  ['متوسط كلمات الجملة',t.sent.length?(t.w.length/t.sent.length).toFixed(1):0]]) +
  (t.sent.length?'\n\n'+t.sent.map((x,i)=>(i+1)+'. '+x).join('\n'):'');}});
TOOLS['paragraph-counter']=root=>tool(root,{run:s=>{const t=stats(s);return statText([
  ['الفقرات',t.par.length],['الكلمات',t.w.length],
  ['متوسط كلمات الفقرة',t.par.length?(t.w.length/t.par.length).toFixed(1):0]]) +
  (t.par.length?'\n\n'+t.par.map((x,i)=>'['+(i+1)+'] '+x.slice(0,120)+(x.length>120?'…':'')).join('\n'):'');}});
TOOLS['reading-time']=root=>{
  const wpm=named('wpm',numF('كلمة في الدقيقة (قراءة)',200));
  tool(root,{sample:Array(3).fill(SAMPLE).join('\n\n'),controls:controls(wpm),run:(s,v)=>{
    const w=wordsOf(s).length,mins=w/Math.max(1,v.wpm);
    const fmt=m=>m<1?Math.round(m*60)+' ثانية':Math.floor(m)+' دقيقة و '+Math.round((m%1)*60)+' ثانية';
    return statText([['الكلمات',w],['وقت القراءة',fmt(mins)],['وقت النطق (130 ك/د)',fmt(w/130)],
      ['قراءة سريعة (300 ك/د)',fmt(w/300)],['قراءة بطيئة (150 ك/د)',fmt(w/150)]]);}});
};
TOOLS['text-analyzer']=root=>tool(root,{run:s=>{const t=stats(s);return statText([
  ['الحروف',t.chars],['الحروف بدون مسافات',t.charsNoSpace],['الكلمات',t.w.length],
  ['كلمات فريدة',t.unique],['الجمل',t.sent.length],['الفقرات',t.par.length],['السطور',t.lines],
  ['متوسط طول الكلمة',t.avgWord.toFixed(2)],['أطول كلمة',t.longest||'—'],
  ['متوسط كلمات الجملة',t.sent.length?(t.w.length/t.sent.length).toFixed(1):0],
  ['وقت القراءة',Math.round(t.readMin*60)+' ثانية'],
  ['روابط',(s.match(/https?:\/\/\S+/g)||[]).length],['إيميلات',(s.match(/[\w.+-]+@[\w-]+\.[\w.]+/g)||[]).length],
  ['هاشتاجات',(s.match(/#[\p{L}\p{N}_]+/gu)||[]).length]])+
  '\n\nأكتر كلمات تكرارًا:\n'+(t.top.map(([w,c])=>w+' × '+c).join('\n')||'—');}});
TOOLS['social-character-counter']=root=>tool(root,{run:s=>{
  const limits=[['X / تويتر',280],['إنستجرام كابشن',2200],['فيسبوك بوست',63206],['لينكدإن بوست',3000],
    ['تيك توك كابشن',2200],['يوتيوب عنوان',100],['يوتيوب وصف',5000],['واتساب حالة',700],['تيليجرام رسالة',4096],['SMS',160]];
  return 'الحروف: '+s.length+' — الكلمات: '+wordsOf(s).length+'\n\n'+
    limits.map(([n,l])=>(s.length<=l?'✓ ':'✗ ')+n+': '+s.length+' / '+l+(s.length>l?' (زيادة '+(s.length-l)+')':' (باقي '+(l-s.length)+')')).join('\n');}});
/* extractors */
TOOLS['extract-emails']=extractTool(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,'Mail me at a@test.com or B@Example.org, not a@test');
TOOLS['extract-urls']=extractTool(/https?:\/\/[^\s<>"')\]]+/g,'Visit https://example.com/page?a=1 and http://test.org/x.');
TOOLS['extract-hashtags']=extractTool(/#[\p{L}\p{N}_]+/gu,'بوست جديد #تسويق #مصر #web_dev #تسويق');
TOOLS['extract-mentions']=extractTool(/@[\p{L}\p{N}_.]+/gu,'شكرًا @ahmed و @sara.dev على المساعدة');
TOOLS['extract-numbers']=extractTool(/-?\d[\d,]*(?:\.\d+)?/g,'السعر 1,250.50 والكمية 30 وخصم -5');
TOOLS['extract-phone-numbers']=extractTool(/(?:\+?\d[\d\s-]{7,}\d)/g,'كلمني على +20 100 123 4567 أو 01001234567');
/* line tools */
const lineTool=(run,sample,ctls)=>root=>tool(root,{sample:sample||'banana\napple\ncherry\napple\n\n  date  ',
  controls:ctls,run:(s,v)=>run(s.split('\n'),v,s)});
TOOLS['sort-lines']=(()=>{const dir=named('dir',sel('الترتيب',[['asc','أبجدي تصاعدي'],['desc','أبجدي تنازلي'],['len','حسب الطول'],['num','رقمي'],['rev','عكس الترتيب']]));
  const ded=named('ded',chk('إزالة المكرر',false));
  return lineTool((lines,v)=>{let l=lines.filter(x=>x.trim()!=='');
    if(v.ded)l=[...new Set(l)];
    if(v.dir==='asc')l=l.length?Core.text.sortLines(l.join('\n')).split('\n'):l;
    else if(v.dir==='desc')l=l.length?Core.text.sortLines(l.join('\n'),{desc:true}).split('\n'):l;
    else if(v.dir==='len')l.sort((a,b)=>a.length-b.length);
    else if(v.dir==='num')l.sort((a,b)=>(parseFloat(a)||0)-(parseFloat(b)||0));
    else l.reverse();
    return l.join('\n');},'banana\nApple\ncherry\n10\n2',controls(dir,ded));})();
TOOLS['reverse-lines']=lineTool(l=>l.reverse().join('\n'));
TOOLS['shuffle-lines']=lineTool(l=>{const a=l.filter(x=>x.trim());for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a.join('\n');});
TOOLS['remove-duplicate-lines']=(()=>{const ci=named('ci',chk('تجاهل حالة الأحرف',true));
  const tr=named('tr',chk('تجاهل المسافات الطرفية',true));
  return lineTool((l,v,s)=>{
    /* Core modes: caseInsensitive also trims; keep the exact ci-without-trim combo local (still O(n) Set) */
    if(v.ci&&!v.tr){const seen=new Set(),out=[];let removed=0;
      for(const line of l){const k=line.toLowerCase();
        if(seen.has(k)){removed++;continue;}seen.add(k);out.push(line);}
      return out.join('\n')+'\n\n— اتشال '+removed+' سطر مكرر';}
    const out=Core.text.dedupeLines(s,{mode:v.ci?'caseInsensitive':v.tr?'trimmed':undefined});
    const removed=l.length-out.split('\n').length;
    return out+'\n\n— اتشال '+removed+' سطر مكرر';},null,controls(ci,tr));})();
TOOLS['remove-empty-lines']=lineTool(l=>l.filter(x=>x.trim()!=='').join('\n'));
TOOLS['trim-whitespace']=lineTool(l=>l.map(x=>x.trim()).join('\n').trim());
TOOLS['remove-extra-spaces']=root=>tool(root,{sample:'نص   فيه    مسافات   كتير\n\n\n\nوسطور فاضية كتير',
  run:s=>s.replace(/[ \t]+/g,' ').replace(/ +\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim()});
TOOLS['line-numbers']=(()=>{const mode=named('mode',sel('الوضع',[['add','إضافة أرقام'],['remove','إزالة الأرقام']]));
  const start=named('start',numF('يبدأ من',1));
  const sep=named('sep',sel('الفاصل',[['. ','نقطة'],[') ','قوس'],[': ','نقطتين'],['\t','تاب']]));
  return lineTool((l,v)=>v.mode==='remove'
    ?l.map(x=>x.replace(/^\s*\d+\s*[.):\t]\s?/,'')).join('\n')
    :l.map((x,i)=>String(v.start+i).padStart(String(v.start+l.length-1).length,'0')+v.sep+x).join('\n'),
    'أول سطر\nتاني سطر\nتالت سطر',controls(mode,start,sep));})();
TOOLS['line-break-formatter']=(()=>{const mode=named('mode',sel('التحويل',[
    ['br','سطر جديد ← <br>'],['p','كل فقرة ← <p>'],['space','إزالة فواصل الأسطر (مسافة)'],
    ['double','سطر واحد ← سطرين'],['single','سطرين ← سطر واحد'],['comma','فواصل ← قائمة بفاصلة'],['list','كل سطر عنصر قائمة -']]));
  return root=>tool(root,{sample:'سطر أول\nسطر تاني\n\nفقرة جديدة',controls:controls(mode),run:(s,v)=>{
    switch(v.mode){
      case 'br':return s.replace(/\n/g,'<br>\n');
      case 'p':return parasOf(s).map(p=>'<p>'+p.replace(/\n/g,'<br>')+'</p>').join('\n');
      case 'space':return s.replace(/\s*\n\s*/g,' ').trim();
      case 'double':return s.replace(/\n/g,'\n\n');
      case 'single':return s.replace(/\n{2,}/g,'\n');
      case 'comma':return s.split('\n').map(x=>x.trim()).filter(Boolean).join(', ');
      case 'list':return s.split('\n').map(x=>x.trim()).filter(Boolean).map(x=>'- '+x).join('\n');
    }}});})();
/* find / clean / analyze words */
TOOLS['find-replace']=root=>{
  const find=named('find',txt('ابحث عن','world'));
  const repl=named('repl',txt('استبدل بـ','there'));
  const regex=named('regex',chk('Regex',false));
  const ci=named('ci',chk('تجاهل الحالة',false));
  const whole=named('whole',chk('كلمة كاملة',false));
  tool(root,{controls:controls(find,repl,regex,ci,whole),run:(s,v)=>{
    if(!v.find)return s;
    const esc=v.find.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    let count,out;
    if(!v.regex&&!v.whole){
      count=v.ci?(s.match(new RegExp(esc,'gi'))||[]).length:s.split(v.find).length-1;
      out=Core.text.replace(s,v.find,v.repl,{caseSensitive:!v.ci});
    }else{
      let pat=v.regex?v.find:esc;
      if(v.whole)pat='\\b'+pat+'\\b';
      const flags='g'+(v.ci?'i':'');
      let re;
      try{re=new RegExp(pat,flags);}
      catch(e){throw new Core.ToolError('PARSE_ERROR','تعبير نمطي غير صالح: '+e.message);}
      count=(s.match(re)||[]).length;
      out=Core.text.replace(s,pat,v.repl,{regex:true,flags});
    }
    return out+'\n\n— تم استبدال '+count+' مرة';
  }});
};
TOOLS['duplicate-word-finder']=root=>tool(root,{sample:'the cat and the dog and the bird and cat',
  run:s=>{const f={};wordsOf(s.toLowerCase()).forEach(w=>{const k=w.replace(/[^\p{L}\p{N}]/gu,'');if(k)f[k]=(f[k]||0)+1;});
    const dups=Object.entries(f).filter(([,c])=>c>1).sort((a,b)=>b[1]-a[1]);
    const consec=[];const ws=wordsOf(s);
    for(let i=1;i<ws.length;i++)if(ws[i].toLowerCase()===ws[i-1].toLowerCase())consec.push(ws[i]);
    return (dups.length?dups.map(([w,c])=>w+' × '+c).join('\n'):'مفيش كلمات مكررة.')+
      (consec.length?'\n\n⚠ تكرار متتالي (غالبًا غلطة): '+[...new Set(consec)].join(', '):'');}});
TOOLS['repeated-phrase-finder']=root=>{
  const n=named('n',numF('عدد كلمات العبارة',3));
  tool(root,{sample:'the quick brown fox jumps over the quick brown dog and the quick brown fox runs',
    controls:controls(n),run:(s,v)=>{const w=wordsOf(s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,''));
      const size=Math.max(2,Math.min(8,v.n||3)),f={};
      for(let i=0;i+size<=w.length;i++){const p=w.slice(i,i+size).join(' ');f[p]=(f[p]||0)+1;}
      const reps=Object.entries(f).filter(([,c])=>c>1).sort((a,b)=>b[1]-a[1]);
      return reps.length?reps.map(([p,c])=>'"'+p+'" × '+c).join('\n'):'مفيش عبارات مكررة بطول '+size+' كلمات.';}});
};
TOOLS['text-cleaner']=root=>{
  const opts=[['html','إزالة وسوم HTML',true],['urls','إزالة الروابط',false],['emails','إزالة الإيميلات',false],
    ['emoji','إزالة الإيموجي',false],['punct','إزالة علامات الترقيم',false],['numbers','إزالة الأرقام',false],
    ['spaces','توحيد المسافات',true],['empty','إزالة السطور الفارغة',true],['trim','قص الأطراف',true]]
    .map(([k,l,d])=>named(k,chk(l,d)));
  tool(root,{sample:'<p>أهلًا ★ زور https://example.com أو راسل a@b.com</p>\n\n\nنص   تاني 123!',
    controls:controls(...opts),run:(s,v)=>{let t=s;
      if(v.html)t=t.replace(/<[^>]*>/g,' ');
      if(v.urls)t=t.replace(/https?:\/\/\S+/g,'');
      if(v.emails)t=t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g,'');
      if(v.emoji)t=t.replace(/[\p{Extended_Pictographic}\uFE0F]/gu,'');
      if(v.punct)t=t.replace(/[^\p{L}\p{N}\s]/gu,'');
      if(v.numbers)t=t.replace(/\d+/g,'');
      if(v.spaces)t=t.replace(/[ \t]+/g,' ');
      if(v.empty)t=t.split('\n').filter(l=>l.trim()).join('\n');
      if(v.trim)t=t.split('\n').map(l=>l.trim()).join('\n').trim();
      return t;}});
};
TOOLS['strip-html-tags']=root=>{
  const br=named('br',chk('تحويل <br> و </p> لسطر جديد',true));
  tool(root,{sample:'<h1>عنوان</h1><p>فقرة <b>عريضة</b> و<a href="#">رابط</a></p><p>فقرة تانية &amp; رمز</p>',
    mono:true,controls:controls(br),run:(s,v)=>{let t=s;
      if(v.br)t=t.replace(/<br\s*\/?>/gi,'\n').replace(/<\/(p|div|h[1-6]|li|tr)>/gi,'\n');
      const d=document.createElement('textarea');d.innerHTML=t.replace(/<[^>]*>/g,'');
      return d.value.replace(/\n{3,}/g,'\n\n').trim();}});
};
TOOLS['text-redactor']=root=>{
  const mask=named('mask',sel('أسلوب الإخفاء',[['stars','نجوم ***'],['block','مربعات ███'],['label','[محذوف]']]));
  tool(root,{sample:'راسلني على ahmed@test.com أو كلمني 01001234567، الرقم القومي 29901011234567 وكارت 4111 1111 1111 1111 ورابط https://secret.example.com/x',
    controls:controls(mask),run:(s,v)=>{
      const M={stars:'***',block:'████',label:'[محذوف]'}[v.mask];
      let counts={};
      const sub=(re,name)=>{s=s.replace(re,()=>{counts[name]=(counts[name]||0)+1;return M;});};
      sub(/[\w.+-]+@[\w-]+\.[\w.]+/g,'إيميلات');
      sub(/https?:\/\/\S+/g,'روابط');
      sub(/\b(?:\d[ -]?){13,19}\b/g,'أرقام طويلة/كروت');
      sub(/(?:\+?\d[\d\s-]{8,}\d)/g,'تليفونات');
      const summary=Object.entries(counts).map(([k,c])=>k+': '+c).join(' — ');
      return s+(summary?'\n\n— تم إخفاء: '+summary:'\n\n— مفيش بيانات حساسة اتلقت');}});
};
TOOLS['smart-quotes']=root=>{
  const mode=named('mode',sel('التحويل',[['smart','"مستقيمة" ← “ذكية”'],['straight','“ذكية” ← "مستقيمة"'],['guillemets','«فرنسية»']]));
  tool(root,{sample:'He said "hello" and it\'s fine -- really...',controls:controls(mode),run:(s,v)=>{
    if(v.mode==='straight')return s.replace(/[“”«»]/g,'"').replace(/[‘’]/g,"'");
    let t=s.replace(/--/g,'—').replace(/\.\.\./g,'…');
    if(v.mode==='guillemets')return t.replace(/"([^"]*)"/g,'«$1»').replace(/(\w)'(\w)/g,'$1’$2');
    return t.replace(/"([^"]*)"/g,'“$1”').replace(/(\w)'(\w)/g,'$1’$2').replace(/'([^']*)'/g,'‘$1’');
  }});
};
TOOLS['whitespace-visualizer']=root=>tool(root,{sample:'نص فيه  مسافات\tوتاب\nوسطر جديد',
  run:s=>{const vis=s.replace(/ /g,'·').replace(/\t/g,'→\t').replace(/\n/g,'¶\n');
    return vis+'\n\n— مسافات: '+(s.match(/ /g)||[]).length+'، تابات: '+(s.match(/\t/g)||[]).length+
      '، سطور: '+s.split('\n').length+'\n(· مسافة، → تاب، ¶ نهاية سطر)';}});
TOOLS['caption-formatter']=root=>{
  const dots=named('dots',numF('سطور فاصلة قبل الهاشتاجات',3));
  tool(root,{sample:'بوست جديد عن التسويق!\nتابعونا للمزيد #تسويق #مصر #socialmedia',
    controls:controls(dots),run:(s,v)=>{
      const tags=s.match(/#[\p{L}\p{N}_]+/gu)||[];
      const body=s.replace(/#[\p{L}\p{N}_]+/gu,'').replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim();
      if(!tags.length)return body;
      const sep='\n'+'.\n'.repeat(Math.max(0,v.dots));
      return body+sep+[...new Set(tags)].join(' ');}});
};
TOOLS['hashtag-formatter']=root=>{
  const mode=named('mode',sel('الأسلوب',[['space','مسافة بينهم'],['lines','كل هاشتاج سطر'],['comma','فاصلة']]));
  tool(root,{sample:'تسويق, مصر, social media, #WebDev, ريادة أعمال',controls:controls(mode),run:(s,v)=>{
    const tags=[...new Set(s.split(/[,\n،]+/).map(t=>t.trim().replace(/^#+/,'').replace(/\s+/g,'_')).filter(Boolean).map(t=>'#'+t))];
    const joiner={space:' ',lines:'\n',comma:', '}[v.mode];
    return tags.join(joiner)+'\n\n— العدد: '+tags.length+(tags.length>30?'\n⚠ إنستجرام بيقبل 30 هاشتاج كحد أقصى':'');}});
};
TOOLS['thread-splitter']=root=>{
  const limit=named('limit',numF('حد الحروف لكل جزء',280));
  const numbered=named('numbered',chk('ترقيم الأجزاء (1/n)',true));
  tool(root,{sample:Array(4).fill(SAMPLE).join(' '),controls:controls(limit,numbered),run:(s,v)=>{
    const lim=Math.max(30,v.limit||280),words=s.trim()?s.trim().split(/\s+/):[],parts=[];let cur='';
    for(const w of words){if((cur+' '+w).trim().length>lim-8&&cur){parts.push(cur.trim());cur=w;}else cur+=' '+w;}
    if(cur.trim())parts.push(cur.trim());
    return parts.map((p,i)=>(v.numbered?'('+(i+1)+'/'+parts.length+') ':'')+p).join('\n\n———\n\n')+
      '\n\n— '+parts.length+' جزء';}});
};
/* lorem / morse / rot13 */
TOOLS['lorem-ipsum']=root=>{
  const type=named('type',sel('النوع',[['para','فقرات'],['sent','جمل'],['words','كلمات']]));
  const count=named('count',numF('العدد',3));
  const start=named('start',chk('يبدأ بـ Lorem ipsum',true));
  const regen=H.btn('توليد جديد',()=>{});
  tool(root,{sample:'',label:'(النتيجة بتتولد تلقائيًا — غيّر العدد أو اكتب أي حرف هنا لإعادة التوليد)',
    controls:controls(type,count,start),run:(s,v)=>{
      const n=Math.max(1,Math.min(100,v.count||3));let out=[];
      if(v.type==='words')out=[Array.from({length:n},()=>pick(LOREM)).join(' ')];
      else if(v.type==='sent')out=Array.from({length:n},loremSentence);
      else out=Array.from({length:n},()=>Array.from({length:3+Math.floor(Math.random()*4)},loremSentence).join(' '));
      let text=out.join(v.type==='para'?'\n\n':' ');
      if(v.start)text='Lorem ipsum dolor sit amet, consectetur adipiscing elit. '+text;
      return text;}});
};
TOOLS['morse-code']=root=>{
  const mode=named('mode',sel('الاتجاه',[['auto','تلقائي'],['enc','نص ← مورس'],['dec','مورس ← نص']]));
  tool(root,{sample:'SOS hello 123',mono:true,controls:controls(mode),run:(s,v)=>{
    const isMorse=/^[.\-\/\s]+$/.test(s.trim())&&/[.-]/.test(s);
    const dec=v.mode==='dec'||(v.mode==='auto'&&isMorse);
    if(dec)return s.trim().split(/\s*\/\s*|\s{2,}/).map(word=>
      word.trim().split(/\s+/).map(code=>MORSE_REV[code]||'�').join('')).join(' ');
    return s.toUpperCase().split('\n').map(line=>line.split(' ').map(word=>
      [...word].map(ch=>MORSE[ch]||'').filter(Boolean).join(' ')).join(' / ')).join('\n');}});
};
TOOLS['rot13']=root=>{
  const shift=named('shift',numF('مقدار الإزاحة (13 = ROT13)',13));
  tool(root,{sample:'Hello, World!',mono:true,controls:controls(shift),run:(s,v)=>{
    const n=((v.shift%26)+26)%26;
    return s.replace(/[a-z]/gi,ch=>{const base=ch<='Z'?65:97;
      return String.fromCharCode((ch.charCodeAt(0)-base+n)%26+base);});}});
};
/* markdown family */
TOOLS['markdown-preview']=root=>mdPreviewTool(root,false);
TOOLS['markdown-editor']=root=>mdPreviewTool(root,true);
TOOLS['markdown-to-html']=root=>tool(root,{sample:MD_SAMPLE,mono:true,file:'document.html',
  run:s=>mdToHtml(s)});
TOOLS['html-to-markdown']=root=>tool(root,{sample:'<h1>عنوان</h1><p>فقرة <strong>عريضة</strong> و<a href="https://example.com">رابط</a></p><ul><li>أول</li><li>تاني</li></ul>',
  mono:true,file:'document.md',run:s=>htmlToMd(s)});
TOOLS['markdown-formatter']=root=>tool(root,{sample:'#عنوان بدون مسافة\n\n\n\nنص   \n-   عنصر\n* عنصر تاني\n\n##قسم\nسطر',mono:true,file:'document.md',
  run:s=>{let t=s.replace(/\r\n/g,'\n');
    t=t.replace(/^(#{1,6})([^\s#])/gm,'$1 $2');               // space after #
    t=t.replace(/[ \t]+$/gm,'');                              // trailing spaces
    t=t.replace(/^(\s*)[*+]\s+/gm,'$1- ');                    // unify bullets
    t=t.replace(/^(\s*)-\s{2,}/gm,'$1- ');
    t=t.replace(/\n{3,}/g,'\n\n');                            // collapse blanks
    t=t.replace(/([^\n])\n(#{1,6}\s)/g,'$1\n\n$2');           // blank before heading
    t=t.replace(/(#{1,6}\s.*)\n([^\n#])/g,'$1\n\n$2');        // blank after heading
    return t.trim()+'\n';}});
TOOLS['markdown-toc']=root=>{
  const depth=named('depth',numF('أقصى مستوى عنوان',3));
  tool(root,{sample:MD_SAMPLE,mono:true,controls:controls(depth),run:(s,v)=>{
    const heads=[...s.matchAll(/^(#{1,6})\s+(.+)$/gm)].filter(m=>m[1].length<=Math.max(1,v.depth||3));
    if(!heads.length)return 'مفيش عناوين (#) في النص.';
    return heads.map(m=>'  '.repeat(m[1].length-1)+'- ['+m[2].trim()+'](#'+slugify(m[2],true)+')').join('\n');}});
};
TOOLS['markdown-link-extractor']=root=>tool(root,{sample:MD_SAMPLE+'\n![صورة](https://example.com/img.png)',
  mono:true,run:s=>{
    const links=[...s.matchAll(/(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)];
    if(!links.length)return 'مفيش روابط Markdown.';
    return links.map(m=>(m[1]?'صورة':'رابط')+': '+m[2]+' → '+m[3]).join('\n')+
      '\n\n— العدد: '+links.length;}});
TOOLS['markdown-diff']=root=>diffTool(root,true);
TOOLS['text-diff']=root=>diffTool(root,false);

TOOLS['uppercase']=root=>tool(root,{sample:'hello world',run:s=>s.toUpperCase()});

window.ENGINES.text=function(root,toolDef){
  const fn=TOOLS[toolDef.slug];
  if(fn)return fn(root);
  /* fallback: generic transform so unknown text slugs still work */
  tool(root,{run:s=>s});
};
})();
