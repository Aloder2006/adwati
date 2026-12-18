/* Developer engines — all client-side */
(function(){
'use strict';
function tool(root,cfg){
  const inp=H.area(cfg.label||'الإدخال',cfg.sample||'',cfg.mono!==false);
  const ctl=cfg.controls?cfg.controls():null;
  const out=H.out();let result='';
  root.append(inp);
  if(ctl)root.append(H.row(ctl.els));
  root.append(out,H.resultActions(()=>result,cfg.file||'result.txt'));
  function run(){
    try{const r=cfg.run(H.val(inp),ctl?ctl.get():{});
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
const named=(key,item)=>{item.key=key;return item;};
function controls(...items){return()=>({els:items.map(i=>i.el),get:()=>Object.fromEntries(items.map(i=>[i.key,i.get()]))});}
const enc=new TextEncoder(),dec=new TextDecoder();
const parseJSONInfo=s=>Core.parseJSON(s,{detectDuplicates:true});
const parseJSON=s=>parseJSONInfo(s).value;
const JSON_SAMPLE='{"name":"Ahmed","age":25,"skills":["Node.js","SQL"],"address":{"city":"Mansoura","zip":"35511"},"active":true}';
const JSON_ARR='[{"id":1,"name":"Ahmed","score":90},{"id":2,"name":"Sara","score":85},{"id":3,"name":"Omar","score":77}]';
const TOOLS={};

/* ============ encoders / converters ============ */
TOOLS['base64']=root=>tool(root,{label:'النص (هيتشفر Base64)',sample:'Hello, عالم! ',
  run:s=>Core.encoding.textToBase64(s)});
TOOLS['base64-decode']=root=>tool(root,{label:'Base64 (هيتفك)',sample:'SGVsbG8sIOS5hNin2YTZhSEg8J+Riw==',
  run:s=>Core.encoding.base64ToText(s.trim())});
const B32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
TOOLS['base32-encoder']=root=>{
  const mode=named('mode',sel('الاتجاه',[['enc','تشفير Base32'],['dec','فك Base32']]));
  tool(root,{sample:'Hello!',controls:controls(mode),run:(s,v)=>{
    if(v.mode==='enc'){const b=enc.encode(s);let bits=0,val=0,out='';
      for(const byte of b){val=(val<<8)|byte;bits+=8;while(bits>=5){out+=B32[(val>>>(bits-5))&31];bits-=5;}}
      if(bits>0)out+=B32[(val<<(5-bits))&31];
      while(out.length%8)out+='=';return out;}
    const clean=s.toUpperCase().replace(/=+$/,'').replace(/\s/g,'');let bits=0,val=0;const bytes=[];
    for(const ch of clean){const i=B32.indexOf(ch);if(i<0)throw new Error('حرف غير صالح في Base32: '+ch);
      val=(val<<5)|i;bits+=5;if(bits>=8){bytes.push((val>>>(bits-8))&255);bits-=8;}}
    return dec.decode(new Uint8Array(bytes));}});
};
const byteConv=(toByte,fromByte,label,sample,tokenRe)=>root=>{
  const mode=named('mode',sel('الاتجاه',[['enc','نص ← '+label],['dec',label+' ← نص']]));
  tool(root,{sample,controls:controls(mode),run:(s,v)=>v.mode==='enc'
    ?[...enc.encode(s)].map(toByte).join(' ')
    :dec.decode(new Uint8Array(s.trim().split(/[\s,]+/).filter(Boolean).map(x=>{
      if(!tokenRe.test(x))throw new Core.ToolError('PARSE_ERROR',label+' غير صالح: '+x);
      const n=fromByte(x);
      if(n>255)throw new Core.ToolError('PARSE_ERROR',label+' أكبر من بايت واحد (255): '+x);
      return n;})))});
};
TOOLS['binary-converter']=byteConv(b=>b.toString(2).padStart(8,'0'),x=>parseInt(x,2),'Binary','Hi',/^[01]+$/);
TOOLS['octal-converter']=byteConv(b=>b.toString(8).padStart(3,'0'),x=>parseInt(x,8),'Octal','Hi',/^[0-7]+$/);
TOOLS['hex-encoder']=root=>{
  const sep=named('sep',sel('الفاصل',[['','من غير فاصل'],[' ','مسافة'],[':','نقطتين :'],['\\x','\\x']]));
  tool(root,{sample:'Hello عالم',controls:controls(sep),run:(s,v)=>{
    const parts=Core.encoding.textToHex(s).match(/../g)||[];
    return v.sep==='\\x'?parts.map(p=>'\\x'+p).join(''):parts.join(v.sep);}});
};
TOOLS['hex-decoder']=root=>tool(root,{sample:'48 65 6c 6c 6f',run:s=>{
  const clean=s.replace(/0x|\\x/gi,'').replace(/[\s,;:]/g,'');
  if(/[^0-9a-f]/i.test(clean))
    throw new Core.ToolError('PARSE_ERROR','Hex غير صالح: فيه حروف خارج 0-9 و a-f');
  return Core.encoding.hexToText(clean);}});
TOOLS['ascii-converter']=root=>{
  const mode=named('mode',sel('الاتجاه',[['enc','نص ← أكواد ASCII'],['dec','أكواد ← نص']]));
  const base=named('base',sel('النظام',[['10','عشري'],['16','Hex'],['2','ثنائي']]));
  tool(root,{sample:'Hello!',controls:controls(mode,base),run:(s,v)=>{
    const b=+v.base;
    if(v.mode==='enc')return [...s].map(ch=>ch.codePointAt(0).toString(b)).join(' ');
    return s.trim().split(/[\s,]+/).filter(Boolean).map(x=>{
      const ok=b===16?/^[0-9a-f]+$/i:b===2?/^[01]+$/:/^\d+$/;
      const n=parseInt(x,b);
      if(!ok.test(x)||n>0x10FFFF)
        throw new Core.ToolError('PARSE_ERROR','كود غير صالح في النظام '+b+': '+x);
      return String.fromCodePoint(n);}).join('');}});
};
TOOLS['ascii-table']=root=>{
  const q=named('q',txt('ابحث (رقم أو حرف أو اسم)','','مثال: 65 أو A أو newline'));
  const NAMES={0:'NUL',7:'BEL',8:'BS',9:'TAB',10:'LF newline',13:'CR',27:'ESC',32:'SPACE',127:'DEL'};
  tool(root,{sample:'',label:'(الجدول تحت — استخدم البحث للفلترة)',controls:controls(q),run:(s,v)=>{
    const query=(v.q||'').trim().toLowerCase();let rows='';
    for(let i=0;i<128;i++){const ch=i<32||i===127?'·':String.fromCharCode(i);
      const name=NAMES[i]||'';
      if(query&&!(String(i)===query||ch.toLowerCase()===query||name.toLowerCase().includes(query)))continue;
      rows+='<tr><td>'+i+'</td><td>0x'+i.toString(16).toUpperCase().padStart(2,'0')+'</td><td>'+i.toString(2).padStart(7,'0')+
        '</td><td><b>'+H.esc(ch)+'</b></td><td>'+H.esc(name)+'</td></tr>';}
    return{text:'',html:'<table><tr><th>Dec</th><th>Hex</th><th>Binary</th><th>Char</th><th>Name</th></tr>'+rows+'</table>'};}});
};
TOOLS['number-base-converter']=root=>{
  const from=named('from',sel('نظام الإدخال',[['10','عشري 10'],['2','ثنائي 2'],['8','ثماني 8'],['16','Hex 16']]));
  tool(root,{sample:'255',controls:controls(from),run:(s,v)=>{
    const base=+v.from;
    let t=s.trim();const neg=t.startsWith('-');if(neg||t.startsWith('+'))t=t.slice(1);
    t=t.replace(/^0[xbo]/i,'');
    if(!t)throw new Core.ToolError('INVALID_INPUT','اكتب رقم');
    let n=0n;
    for(const ch of t){const d=parseInt(ch,36);
      if(isNaN(d)||d>=base)
        throw new Core.ToolError('PARSE_ERROR','رقم غير صالح في النظام '+base+': '+s.trim());
      n=n*BigInt(base)+BigInt(d);}
    if(neg)n=-n;
    return 'عشري (10): '+n+'\nثنائي (2): '+n.toString(2)+'\nثماني (8): '+n.toString(8)+
      '\nHex (16): '+n.toString(16).toUpperCase()+'\nBase36: '+n.toString(36).toUpperCase();}});
};
TOOLS['unicode-converter']=root=>{
  const mode=named('mode',sel('التحويل',[['esc','نص ← \\uXXXX'],['unesc','\\uXXXX ← نص'],
    ['cp','نقاط الترميز U+XXXX'],['html','HTML entities &#x;'],['utf8','بايتات UTF-8 (Hex)']]));
  tool(root,{sample:'مرحبا  A',controls:controls(mode),run:(s,v)=>{
    switch(v.mode){
      case 'esc':return [...s].map(ch=>{const c=ch.codePointAt(0);
        return c>127?'\\u{'+c.toString(16)+'}':ch;}).join('');
      case 'unesc':return s.replace(/\\u\{([0-9a-f]+)\}/gi,(m,h)=>String.fromCodePoint(parseInt(h,16)))
        .replace(/\\u([0-9a-f]{4})/gi,(m,h)=>String.fromCharCode(parseInt(h,16)));
      case 'cp':return [...s].map(ch=>ch+'  U+'+ch.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')).join('\n');
      case 'html':return [...s].map(ch=>{const c=ch.codePointAt(0);return c>127?'&#x'+c.toString(16)+';':ch;}).join('');
      case 'utf8':return (Core.encoding.textToHex(s).match(/../g)||[]).join(' ');
    }}});
};
TOOLS['unicode-inspector']=root=>tool(root,{sample:'Aéم',run:s=>{
  const rows=[...s].map(ch=>{const c=ch.codePointAt(0);
    return '<tr><td style="font-size:20px">'+H.esc(ch)+'</td><td>U+'+c.toString(16).toUpperCase().padStart(4,'0')+
      '</td><td>'+c+'</td><td>'+(Core.encoding.textToHex(ch).match(/../g)||[]).join(' ')+
      '</td><td>'+(c<128?'ASCII':c<0x800?'Latin/Arabic range':c<0x10000?'BMP':'Astral/Emoji')+'</td></tr>';}).join('');
  return{text:[...s].map(ch=>ch+' U+'+ch.codePointAt(0).toString(16).toUpperCase()).join('\n'),
    html:'<table><tr><th>الحرف</th><th>Code Point</th><th>عشري</th><th>UTF-8</th><th>النطاق</th></tr>'+rows+'</table>'+
      '<div class="muted">حروف (graphemes تقريبي): '+[...s].length+' — وحدات UTF-16: '+s.length+' — بايتات: '+enc.encode(s).length+'</div>'};}});
TOOLS['code-point-converter']=root=>{
  const mode=named('mode',sel('الاتجاه',[['enc','حرف ← Code Point'],['dec','Code Point ← حرف']]));
  tool(root,{sample:'',controls:controls(mode),run:(s,v)=>{
    if(v.mode==='enc')return [...s.trim()].map(ch=>ch+' = U+'+ch.codePointAt(0).toString(16).toUpperCase()+
      ' ('+ch.codePointAt(0)+' عشري)').join('\n');
    return s.trim().split(/[\s,]+/).filter(Boolean).map(x=>{
      const n=parseInt(x.replace(/^U\+/i,''),/^U\+/i.test(x)||/[a-f]/i.test(x)?16:10);
      return x+' = '+String.fromCodePoint(n);}).join('\n');}});
};
TOOLS['html-entities']=root=>{
  const mode=named('mode',sel('الاتجاه',[['enc','تشفير <>&"\''],['dec','فك التشفير']]));
  tool(root,{sample:'<a href="x?a=1&b=2">\'نص\'</a>',controls:controls(mode),run:(s,v)=>{
    if(v.mode==='enc')return Core.encoding.htmlEscape(s);
    const t=document.createElement('textarea');t.innerHTML=s;return t.value;}});
};
TOOLS['html-decode']=TOOLS['html-entities'];
TOOLS['url-encoder']=root=>{
  const mode=named('mode',sel('الأسلوب',[['comp','encodeURIComponent (جزء)'],['full','encodeURI (رابط كامل)']]));
  tool(root,{sample:'بحث عن أدوات مجانية & أكثر',controls:controls(mode),
    run:(s,v)=>v.mode==='full'?encodeURI(s):encodeURIComponent(s)});
};
TOOLS['url-decoder']=root=>tool(root,{sample:'%D8%A8%D8%AD%D8%AB%20%D8%B9%D9%86%20tools',
  run:s=>{try{return decodeURIComponent(s.trim());}catch(e){return decodeURI(s.trim());}}});
TOOLS['regex-escape']=root=>tool(root,{sample:'price: $10.00 (50% off) [today]*',
  run:s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')});
TOOLS['json-escape']=root=>tool(root,{sample:'سطر أول\nسطر "تاني"\tتاب',run:s=>JSON.stringify(s).slice(1,-1)});
TOOLS['json-unescape']=root=>tool(root,{sample:'\\u0645\\u0631\\u062d\\u0628\\u0627 \\"hi\\"\\nسطر جديد',
  run:s=>parseJSON('"'+s.replace(/"/g,'\\"').replace(/\\\\"/g,'\\"')+'"')});

/* ============ JSON suite ============ */
const indentSel=()=>named('indent',sel('المسافة البادئة',[['2','مسافتين'],['4','4 مسافات'],['\t','تاب']]));
const pretty=(o,v)=>JSON.stringify(o,null,v.indent==='\t'?'\t':+v.indent);
TOOLS['json-formatter']=root=>{const i=indentSel();
  tool(root,{sample:JSON_SAMPLE,file:'data.json',controls:controls(i),run:(s,v)=>pretty(parseJSON(s),v)});};
TOOLS['json-minifier']=root=>tool(root,{sample:JSON.stringify(JSON.parse(JSON_SAMPLE),null,2),file:'data.json',
  run:s=>{const o=parseJSON(s),min=JSON.stringify(o);
    return min+'\n\n— الحجم: '+s.length+' ← '+min.length+' حرف (وفّرت '+Math.round((1-min.length/s.length)*100)+'%)';}});
TOOLS['json-validator']=root=>tool(root,{sample:JSON_SAMPLE,run:s=>{
  try{const info=parseJSONInfo(s),o=info.value;
    const type=Array.isArray(o)?'مصفوفة ('+o.length+' عنصر)':o===null?'null':typeof o;
    return '✓ JSON صالح\nالنوع: '+type+'\nأقصى عمق تداخل: '+info.maxDepth+
      '\nالحجم: '+Core.text.count(s).bytes+' بايت'+
      (info.duplicateKeys.length
        ?'\n⚠ مفاتيح مكررة (الأخير بيكسب): '+[...new Set(info.duplicateKeys)].join(', '):'');
  }catch(e){
    const m=e.message.match(/position (\d+)/);let ctx='';
    if(m){const p=+m[1];ctx='\nحول الموضع '+p+': …'+s.slice(Math.max(0,p-25),p)+'◀'+s.slice(p,p+25)+'…';}
    return '✗ JSON غير صالح\n'+e.message+ctx;}}});
function jsonTree(o,key){
  const t=Array.isArray(o)?'array':o===null?'null':typeof o;
  if(t==='object'||t==='array'){
    const entries=Object.entries(o);
    return '<details open style="margin-inline-start:14px"><summary style="cursor:pointer">'+
      (key!==undefined?'<b>'+H.esc(key)+'</b>: ':'')+(t==='array'?'[ '+entries.length+' ]':'{ '+entries.length+' }')+
      '</summary>'+entries.map(([k,v])=>jsonTree(v,k)).join('')+'</details>';
  }
  const color=t==='string'?'#7ee787':t==='number'?'#79c0ff':t==='boolean'?'#ffa657':'#8b949e';
  return '<div style="margin-inline-start:14px;direction:ltr;text-align:left"><b>'+H.esc(key)+'</b>: '+
    '<span style="color:'+color+'">'+H.esc(JSON.stringify(o))+'</span> <small class="muted">'+t+'</small></div>';
}
TOOLS['json-viewer']=root=>tool(root,{sample:JSON_SAMPLE,file:'data.json',run:s=>{
  const o=parseJSON(s);
  return{text:JSON.stringify(o,null,2),html:'<div style="direction:ltr;text-align:left;font-family:monospace;font-size:13.5px">'+jsonTree(o)+'</div>'};}});
TOOLS['json-studio']=root=>{
  const action=named('action',sel('العملية',[['format','تنسيق'],['minify','تصغير'],['sort','ترتيب المفاتيح'],
    ['validate','تحقق'],['flatten','تسطيح'],['keys','المفاتيح فقط']]));
  tool(root,{sample:JSON_SAMPLE,file:'data.json',controls:controls(action),run:(s,v)=>{
    const info=parseJSONInfo(s),o=info.value;
    switch(v.action){
      case 'format':return JSON.stringify(o,null,2);
      case 'minify':return JSON.stringify(o);
      case 'sort':return JSON.stringify(sortKeys(o),null,2);
      case 'validate':return '✓ صالح — '+(Array.isArray(o)?o.length+' عنصر':Object.keys(o||{}).length+' مفتاح')+
        (info.duplicateKeys.length?'\n⚠ مفاتيح مكررة: '+[...new Set(info.duplicateKeys)].join(', '):'');
      case 'flatten':return JSON.stringify(flatten(o),null,2);
      case 'keys':return Object.keys(o||{}).join('\n');
    }}});
};
function sortKeys(o){
  if(Array.isArray(o))return o.map(sortKeys);
  if(o&&typeof o==='object')return Object.fromEntries(Object.keys(o).sort().map(k=>[k,sortKeys(o[k])]));
  return o;
}
TOOLS['json-sort-keys']=root=>tool(root,{sample:'{"z":1,"a":{"y":2,"b":3},"m":[3,1]}',file:'data.json',
  run:s=>JSON.stringify(sortKeys(parseJSON(s)),null,2)});
function flatten(o,prefix='',out={}){
  if(o&&typeof o==='object'&&Object.keys(o).length){
    for(const[k,v]of Object.entries(o))flatten(v,prefix?prefix+'.'+k:k,out);
  }else out[prefix]=o;
  return out;
}
TOOLS['json-flatten']=root=>tool(root,{sample:JSON_SAMPLE,file:'data.json',
  run:s=>JSON.stringify(flatten(parseJSON(s)),null,2)});
TOOLS['json-unflatten']=root=>tool(root,{sample:'{"a.b.c":1,"a.d":2,"list.0":"x","list.1":"y"}',file:'data.json',
  run:s=>{const flat=parseJSON(s),rootObj={};
    for(const[path,val]of Object.entries(flat)){
      const parts=path.split('.');let cur=rootObj;
      parts.forEach((p,i)=>{
        if(i===parts.length-1)cur[p]=val;
        else{if(cur[p]===undefined)cur[p]=/^\d+$/.test(parts[i+1])?[]:{};cur=cur[p];}});
    }
    const fix=o=>{if(Array.isArray(o))return o.map(fix);
      if(o&&typeof o==='object'){const ks=Object.keys(o);
        if(ks.length&&ks.every(k=>/^\d+$/.test(k)))return ks.sort((a,b)=>a-b).map(k=>fix(o[k]));
        return Object.fromEntries(ks.map(k=>[k,fix(o[k])]));}return o;};
    return JSON.stringify(fix(rootObj),null,2);}});
TOOLS['json-diff']=root=>{
  const a=H.area('JSON الأول','{"a":1,"b":2,"c":{"x":1}}',true);
  const b=H.area('JSON الثاني','{"a":1,"b":3,"d":4,"c":{"x":1,"y":2}}',true);
  const out=H.out();let result='';
  root.append(H.row(a,b),out,H.resultActions(()=>result,'diff.txt'));
  function diff(o1,o2,path,lines){
    if(Core.compare.deepEqual(o1,o2))return;
    if(o1&&o2&&typeof o1==='object'&&typeof o2==='object'){
      for(const k of new Set([...Object.keys(o1),...Object.keys(o2)])){
        if(!(k in o1))lines.push('+ '+path+'.'+k+' = '+JSON.stringify(o2[k]));
        else if(!(k in o2))lines.push('- '+path+'.'+k+' = '+JSON.stringify(o1[k]));
        else diff(o1[k],o2[k],path+'.'+k,lines);
      }
    }else lines.push('~ '+path+': '+JSON.stringify(o1)+' ← '+JSON.stringify(o2));
  }
  function run(){try{const lines=[];diff(parseJSON(H.val(a)),parseJSON(H.val(b)),'$',lines);
      result=lines.length?lines.join('\n'):'✓ متطابقين تمامًا';out.textContent=result;
    }catch(e){result='';out.innerHTML='<span class="err">'+H.esc(e.userMessage||e.message)+'</span>';}}
  [a,b].forEach(f=>f.querySelector('textarea').addEventListener('input',run));run();
};
TOOLS['json-path']=root=>{
  const path=named('path',txt('JSONPath','$.skills[0]','$.a.b[0] أو $..name أو $.items[*].id'));
  tool(root,{sample:JSON_SAMPLE,controls:controls(path),run:(s,v)=>{
    const o=parseJSON(s);let cur=[o];
    const tokens=v.path.replace(/^\$/,'').match(/\.\.[\w]+|\.[\w]+|\[(?:\d+|\*|'[^']*'|"[^"]*")\]/g)||[];
    for(const tok of tokens){
      const next=[];
      if(tok.startsWith('..')){const key=tok.slice(2);
        const walk=x=>{if(x&&typeof x==='object'){if(key in x)next.push(x[key]);
          Object.values(x).forEach(walk);}};
        cur.forEach(walk);
      }else if(tok.startsWith('.')){const key=tok.slice(1);
        cur.forEach(x=>{if(x&&typeof x==='object'&&key in x)next.push(x[key]);});
      }else{const inner=tok.slice(1,-1);
        cur.forEach(x=>{if(inner==='*'&&x&&typeof x==='object')next.push(...Object.values(x));
          else{const k=inner.replace(/^['"]|['"]$/g,'');if(x&&typeof x==='object'&&k in x)next.push(x[k]);}});}
      cur=next;
    }
    if(!cur.length)return 'مفيش نتائج للمسار ده.';
    return cur.map(x=>JSON.stringify(x,null,2)).join('\n---\n')+'\n\n— '+cur.length+' نتيجة';}});
};
function schemaOf(o){
  if(o===null)return{type:'null'};
  if(Array.isArray(o)){
    if(!o.length)return{type:'array'};
    return{type:'array',items:o.map(schemaOf).reduce(mergeSchema)};
  }
  if(typeof o==='object'){
    const props={};for(const[k,v]of Object.entries(o))props[k]=schemaOf(v);
    return{type:'object',properties:props,required:Object.keys(o),additionalProperties:false};
  }
  return{type:typeof o==='number'?(Number.isInteger(o)?'integer':'number'):typeof o};
}
function mergeSchema(a,b){
  if(JSON.stringify(a)===JSON.stringify(b))return a;
  if(a.type==='object'&&b.type==='object'){
    const props={...a.properties};
    for(const[k,v]of Object.entries(b.properties))props[k]=props[k]?mergeSchema(props[k],v):v;
    return{type:'object',properties:props,
      required:(a.required||[]).filter(k=>(b.required||[]).includes(k)),additionalProperties:false};
  }
  const types=[...new Set([...(Array.isArray(a.type)?a.type:[a.type]),...(Array.isArray(b.type)?b.type:[b.type])])];
  return{type:types.length===1?types[0]:types};
}
TOOLS['json-schema']=root=>tool(root,{sample:JSON_ARR,file:'schema.json',run:s=>
  JSON.stringify({$schema:'https://json-schema.org/draft/2020-12/schema',...schemaOf(parseJSON(s))},null,2)});
function tsType(o,name,defs){
  if(o===null)return 'null';
  if(Array.isArray(o))return o.length?tsType(o[0],name,defs)+'[]':'unknown[]';
  if(typeof o==='object'){
    const fields=Object.entries(o).map(([k,v])=>'  '+(/^[A-Za-z_$][\w$]*$/.test(k)?k:JSON.stringify(k))+': '+tsType(v,cap(k),defs)+';');
    defs.push('interface '+name+' {\n'+fields.join('\n')+'\n}');
    return name;
  }
  return typeof o;
}
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1).replace(/[^A-Za-z0-9]/g,'');
TOOLS['json-to-typescript']=root=>{
  const name=named('name',txt('اسم الـ Interface','Root'));
  tool(root,{sample:JSON_SAMPLE,file:'types.ts',controls:controls(name),run:(s,v)=>{
    const o=parseJSON(s),defs=[];
    const target=Array.isArray(o)?o[0]:o;
    tsType(target,cap(v.name||'Root'),defs);
    return defs.reverse().join('\n\n')+(Array.isArray(o)?'\n\ntype RootList = '+cap(v.name||'Root')+'[];':'');}});
};
function rowsFromJSON(o){
  const arr=Array.isArray(o)?o:[o];
  const keys=[...new Set(arr.flatMap(r=>r&&typeof r==='object'?Object.keys(r):['value']))];
  return{keys,arr};
}
TOOLS['json-to-csv']=root=>tool(root,{sample:JSON_ARR,file:'data.csv',run:s=>{
  const{keys,arr}=rowsFromJSON(parseJSON(s));
  const rows=arr.map(r=>keys.map(k=>{
    const val=r&&typeof r==='object'?r[k]:r;
    return val!==null&&typeof val==='object'?JSON.stringify(val):val;}));
  return Core.stringifyCSV(keys,rows);}});
const sqlVal=v=>v===null||v===undefined?'NULL':typeof v==='number'||typeof v==='boolean'?(typeof v==='boolean'?(v?1:0):v)
  :"'"+String(typeof v==='object'?JSON.stringify(v):v).replace(/'/g,"''")+"'";
function jsonToSql(o,table){
  const{keys,arr}=rowsFromJSON(o);
  const typeOf=k=>{const vals=arr.map(r=>r&&r[k]).filter(x=>x!==null&&x!==undefined);
    if(vals.every(x=>typeof x==='number'&&Number.isInteger(x)))return 'INT';
    if(vals.every(x=>typeof x==='number'))return 'DECIMAL(12,2)';
    if(vals.every(x=>typeof x==='boolean'))return 'BOOLEAN';
    return 'VARCHAR(255)';};
  return 'CREATE TABLE '+table+' (\n'+keys.map(k=>'  '+k+' '+typeOf(k)).join(',\n')+'\n);\n\n'+
    arr.map(r=>'INSERT INTO '+table+' ('+keys.join(', ')+') VALUES ('+
      keys.map(k=>sqlVal(r&&typeof r==='object'?r[k]:r)).join(', ')+');').join('\n');
}
TOOLS['json-to-sql']=root=>{
  const table=named('table',txt('اسم الجدول','my_table'));
  tool(root,{sample:JSON_ARR,file:'data.sql',controls:controls(table),
    run:(s,v)=>jsonToSql(parseJSON(s),(v.table||'my_table').replace(/[^\w]/g,'_'))});
};

/* ============ YAML (mini parser/serializer) ============ */
function yamlScalar(t){
  t=t.trim();
  if(t===''||t==='~'||t==='null')return null;
  if(t==='true')return true;if(t==='false')return false;
  if(/^-?\d+$/.test(t))return parseInt(t);
  if(/^-?\d+\.\d+$/.test(t))return parseFloat(t);
  if((t.startsWith('"')&&t.endsWith('"'))||(t.startsWith("'")&&t.endsWith("'"))){
    try{return t[0]==='"'?JSON.parse(t):t.slice(1,-1).replace(/''/g,"'");}catch(e){return t.slice(1,-1);}
  }
  if(t.startsWith('[')&&t.endsWith(']'))return t.slice(1,-1).split(',').map(x=>yamlScalar(x)).filter(x=>x!==null||t.length>2);
  if(t.startsWith('{')&&t.endsWith('}')){
    const o={};t.slice(1,-1).split(',').forEach(p=>{const i=p.indexOf(':');
      if(i>0)o[p.slice(0,i).trim()]=yamlScalar(p.slice(i+1));});return o;
  }
  return t;
}
function parseYAML(text){
  const lines=text.split('\n').filter(l=>l.trim()&&!l.trim().startsWith('#'))
    .map(l=>({indent:l.match(/^ */)[0].length,content:l.trim()}));
  let pos=0;
  function parseBlock(indent){
    if(pos>=lines.length)return null;
    if(lines[pos].content.startsWith('- ')||lines[pos].content==='-'){
      const arr=[];
      while(pos<lines.length&&lines[pos].indent===indent&&
            (lines[pos].content.startsWith('- ')||lines[pos].content==='-')){
        const rest=lines[pos].content.slice(1).trim();
        if(!rest){pos++;arr.push(pos<lines.length?parseBlock(lines[pos].indent):null);}
        else if(/^[^:\s][^:]*:(\s|$)/.test(rest)){
          lines[pos]={indent:indent+2,content:rest};
          arr.push(parseBlock(indent+2));
        }else{arr.push(yamlScalar(rest));pos++;}
      }
      return arr;
    }
    const obj={};
    while(pos<lines.length&&lines[pos].indent===indent&&!lines[pos].content.startsWith('- ')){
      const m=lines[pos].content.match(/^([^:]+):\s*(.*)$/);
      if(!m)throw new Error('سطر YAML غير مفهوم: '+lines[pos].content);
      const key=m[1].trim().replace(/^["']|["']$/g,''),rest=m[2];
      pos++;
      if(rest)obj[key]=yamlScalar(rest);
      else if(pos<lines.length&&lines[pos].indent>indent)obj[key]=parseBlock(lines[pos].indent);
      else if(pos<lines.length&&lines[pos].indent===indent&&lines[pos].content.startsWith('- '))
        obj[key]=parseBlock(indent);
      else obj[key]=null;
    }
    return obj;
  }
  return lines.length?parseBlock(lines[0].indent):null;
}
function toYAML(o,indent=0){
  const pad=' '.repeat(indent);
  if(o===null||o===undefined)return 'null';
  if(Array.isArray(o)){
    if(!o.length)return '[]';
    return o.map(item=>{
      if(item&&typeof item==='object'){
        const inner=toYAML(item,indent+2);
        return pad+'- '+inner.slice(indent+2);
      }
      return pad+'- '+yamlScalarOut(item);
    }).join('\n');
  }
  if(typeof o==='object'){
    const entries=Object.entries(o);
    if(!entries.length)return '{}';
    return entries.map(([k,v])=>v&&typeof v==='object'&&Object.keys(v).length
      ?pad+k+':\n'+toYAML(v,indent+2)
      :pad+k+': '+(v&&typeof v==='object'?(Array.isArray(v)?'[]':'{}'):yamlScalarOut(v))).join('\n');
  }
  return pad+yamlScalarOut(o);
}
const yamlScalarOut=v=>typeof v==='string'&&(/[:#\[\]{}'",]|^\s|\s$/.test(v)||v==='')
  ?JSON.stringify(v):String(v);
TOOLS['yaml-json']=root=>{
  const mode=named('mode',sel('الاتجاه',[['y2j','YAML ← JSON'],['j2y','JSON ← YAML']]));
  tool(root,{sample:'name: Ahmed\nage: 25\nskills:\n  - Node.js\n  - SQL\naddress:\n  city: Mansoura\nactive: true',
    controls:controls(mode),run:(s,v)=>v.mode==='y2j'
      ?JSON.stringify(parseYAML(s),null,2):toYAML(parseJSON(s))});
};
TOOLS['yaml-formatter']=root=>tool(root,{sample:'name:   Ahmed\nskills:\n    - Node.js\n    - SQL\naddress:\n    city: Mansoura',
  file:'data.yaml',run:s=>toYAML(parseYAML(s))+'\n'});

/* ============ XML / HTML / CSS / SQL formatters ============ */
function formatXML(xml){
  const doc=new DOMParser().parseFromString(xml,'text/xml');
  const err=doc.querySelector('parsererror');
  if(err)throw new Error('XML غير صالح: '+err.textContent.split('\n')[0]);
  const tokens=xml.replace(/>\s+</g,'><').split(/(<[^>]+>)/).filter(Boolean);
  let indent=0;const out=[];
  for(const tok of tokens){
    if(/^<\//.test(tok)){indent--;out.push('  '.repeat(Math.max(0,indent))+tok);}
    else if(/^<[^!?][^>]*[^/]>$/.test(tok)){out.push('  '.repeat(indent)+tok);indent++;}
    else out.push('  '.repeat(indent)+tok.trim());
  }
  return out.join('\n');
}
TOOLS['xml-formatter']=root=>tool(root,{sample:'<root><user id="1"><name>Ahmed</name><age>25</age></user><user id="2"><name>Sara</name></user></root>',
  file:'data.xml',run:s=>formatXML(s.trim())});
TOOLS['xml-validator']=root=>tool(root,{sample:'<root><item>ok</item></root>',run:s=>{
  const doc=new DOMParser().parseFromString(s,'text/xml');
  const err=doc.querySelector('parsererror');
  if(err)return '✗ XML غير صالح\n'+err.textContent.trim().split('\n').slice(0,3).join('\n');
  return '✓ XML صالح\nالعنصر الجذري: <'+doc.documentElement.tagName+'>\nعدد العناصر: '+
    doc.getElementsByTagName('*').length;}});
const VOID_TAGS=new Set(['area','base','br','col','embed','hr','img','input','link','meta','source','track','wbr']);
TOOLS['html-formatter']=root=>tool(root,{sample:'<div class="box"><h1>عنوان</h1><p>نص <b>عريض</b></p><ul><li>أول</li><li>تاني</li></ul><img src="x.png"></div>',
  file:'index.html',run:s=>{
    const tokens=s.replace(/>\s+</g,'><').trim().split(/(<[^>]+>)/).filter(Boolean);
    let indent=0;const out=[];
    for(const tok of tokens){
      const m=tok.match(/^<\/?([a-zA-Z0-9]+)/);
      if(/^<\//.test(tok)){indent=Math.max(0,indent-1);out.push('  '.repeat(indent)+tok);}
      else if(m&&!VOID_TAGS.has(m[1].toLowerCase())&&!/\/>$/.test(tok)&&!/^<!/.test(tok)){
        out.push('  '.repeat(indent)+tok);indent++;}
      else out.push('  '.repeat(indent)+tok.trim());
    }
    return out.join('\n');}});
TOOLS['html-minifier']=root=>tool(root,{sample:'<div class="box">\n  <h1> عنوان </h1>\n  <!-- تعليق -->\n  <p>نص   بمسافات</p>\n</div>',
  file:'index.html',run:s=>{const min=s.replace(/<!--[\s\S]*?-->/g,'')
    .replace(/>\s+</g,'><').replace(/\s{2,}/g,' ').trim();
    return min+'\n\n— الحجم: '+s.length+' ← '+min.length+' حرف';}});
TOOLS['css-formatter']=root=>tool(root,{sample:'.box{color:red;margin:0 auto;padding:10px}.box h1{font-size:24px;color:#333}',
  file:'style.css',run:s=>s.replace(/\/\*[\s\S]*?\*\//g,'').trim()
    .replace(/\s*{\s*/g,' {\n  ').replace(/;\s*/g,';\n  ').replace(/\s*}\s*/g,'\n}\n')
    .replace(/\n\s*\n/g,'\n').replace(/:\s+/g,': ').trim()});
TOOLS['css-minifier']=root=>tool(root,{sample:'.box {\n  color: #ff0000;\n  margin: 0px auto;\n  /* تعليق */\n  padding: 10px;\n}',
  file:'style.css',run:s=>{const min=s.replace(/\/\*[\s\S]*?\*\//g,'')
    .replace(/\s+/g,' ').replace(/\s*([{}:;,>])\s*/g,'$1').replace(/;}/g,'}')
    .replace(/#([0-9a-f])\1([0-9a-f])\2([0-9a-f])\3/gi,'#$1$2$3').replace(/\b0(px|em|rem|%)/g,'0').trim();
    return min+'\n\n— الحجم: '+s.length+' ← '+min.length+' حرف';}});
const SQL_KW=['SELECT','FROM','WHERE','JOIN','LEFT JOIN','RIGHT JOIN','INNER JOIN','OUTER JOIN','ON','GROUP BY','ORDER BY','HAVING','LIMIT','OFFSET','INSERT INTO','VALUES','UPDATE','SET','DELETE FROM','CREATE TABLE','AND','OR','UNION','DISTINCT','AS','IN','LIKE','BETWEEN','IS NULL','IS NOT NULL'];
TOOLS['sql-formatter']=root=>tool(root,{sample:'select u.id,u.name,count(o.id) as orders from users u left join orders o on o.user_id=u.id where u.active=1 group by u.id order by orders desc limit 10',
  file:'query.sql',run:s=>{let t=' '+s.replace(/\s+/g,' ').trim()+' ';
    for(const kw of SQL_KW)t=t.replace(new RegExp('\\b'+kw.replace(/ /g,'\\s+')+'\\b','gi'),'@@'+kw+'@@');
    t=t.replace(/@@(AND|OR)@@/g,'\n  $1').replace(/@@([^@]+)@@/g,'\n$1');
    return t.replace(/,/g,',\n  ').replace(/\n{2,}/g,'\n').trim().replace(/;?$/,';');}});
TOOLS['sql-minifier']=root=>tool(root,{sample:'SELECT id, name\nFROM users\nWHERE active = 1\nORDER BY name;',
  file:'query.sql',run:s=>s.replace(/--.*$/gm,'').replace(/\s+/g,' ')
    .replace(/\s*([,()=<>])\s*/g,'$1').trim()});
TOOLS['sql-in-clause']=root=>{
  const col=named('col',txt('اسم العمود','id'));
  const quote=named('quote',sel('النوع',[['auto','تلقائي'],['num','أرقام'],['str','نصوص']]));
  tool(root,{sample:'1\n2\n3\n4',controls:controls(col,quote),run:(s,v)=>{
    const vals=s.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean);
    const isNum=v.quote==='num'||(v.quote==='auto'&&vals.every(x=>/^-?\d+(\.\d+)?$/.test(x)));
    const list=vals.map(x=>isNum?x:"'"+x.replace(/'/g,"''")+"'").join(', ');
    return (v.col||'id')+' IN ('+list+')\n\n— '+vals.length+' قيمة';}});
};
TOOLS['sql-insert-generator']=root=>{
  const table=named('table',txt('اسم الجدول','users'));
  tool(root,{sample:'id,name,age\n1,Ahmed,25\n2,Sara,22',label:'CSV (أول سطر = أسماء الأعمدة)',
    file:'insert.sql',controls:controls(table),run:(s,v)=>{
      const lines=Core.parseCSV(s,{headers:false}).rows
        .filter(r=>!(r.length===1&&r[0]===''))
        .map(l=>l.map(x=>x.trim()));
      const head=lines[0]||[],rows=lines.slice(1);
      return rows.map(r=>'INSERT INTO '+(v.table||'users')+' ('+head.join(', ')+') VALUES ('+
        r.map(x=>/^-?\d+(\.\d+)?$/.test(x)?x:sqlVal(x)).join(', ')+');').join('\n');}});
};

/* ============ Regex ============ */
function regexTool(root,mode){
  const pat=H.text('النمط (Regex)','\\b\\w+@\\w+\\.\\w+\\b');
  const flags=H.text('الأعلام (flags)','gi');
  const test=H.area('نص الاختبار','راسل a@test.com أو b@example.org للتجربة',true);
  const repl=H.text('الاستبدال (للوضع ده)','[$&]');
  const out=H.out();let result='';
  root.append(H.row(pat,flags),test);
  if(mode==='replace')root.append(repl);
  root.append(out,H.resultActions(()=>result,'regex-result.txt'));
  function run(){
    try{
      const f=H.val(flags).replace(/[^gimsuy]/g,'');
      const re=new RegExp(H.val(pat),f.includes('g')?f:f+'g');
      const s=H.val(test),matches=[...s.matchAll(re)];
      if(mode==='extract'){
        result=matches.map(m=>m[0]).join('\n')||'مفيش مطابقات';
        out.textContent=result+'\n\n— '+matches.length+' مطابقة';
      }else if(mode==='split'){
        const parts=s.split(re);result=parts.join('\n');
        out.textContent=parts.map((p,i)=>(i+1)+'. '+p).join('\n')+'\n\n— '+parts.length+' جزء';
      }else if(mode==='replace'){
        result=s.replace(re,H.val(repl));out.textContent=result+'\n\n— '+matches.length+' استبدال';
      }else{
        result=matches.map(m=>m[0]).join('\n');
        let hl='',last=0;
        for(const m of matches){hl+=H.esc(s.slice(last,m.index))+
          '<mark style="background:#2b7de0;color:#fff;border-radius:3px;padding:0 2px">'+H.esc(m[0])+'</mark>';
          last=m.index+m[0].length;if(m[0]==='')last++;}
        hl+=H.esc(s.slice(last));
        const groups=matches.map((m,i)=>'مطابقة '+(i+1)+' @'+m.index+': '+JSON.stringify(m[0])+
          (m.length>1?' — مجموعات: '+m.slice(1).map(g=>JSON.stringify(g)).join(', '):'')).join('\n');
        out.innerHTML='<div style="direction:ltr;text-align:left;white-space:pre-wrap">'+hl+'</div>'+
          '<div class="muted" style="margin-top:10px;white-space:pre-wrap">'+H.esc(groups||'مفيش مطابقات')+'</div>';
      }
    }catch(e){out.innerHTML='<span class="err">Regex غير صالح: '+H.esc(e.message)+'</span>';}
  }
  [pat,flags,test,repl].forEach(f=>f.querySelector('input,textarea').addEventListener('input',run));run();
}
TOOLS['regex-tester']=root=>regexTool(root,'test');
TOOLS['regex-match-extractor']=root=>regexTool(root,'extract');
TOOLS['regex-splitter']=root=>regexTool(root,'split');
const REGEX_LIB=[
 ['إيميل','^[\\w.+-]+@[\\w-]+\\.[\\w.]+$','a@test.com'],
 ['رابط URL','https?://[^\\s/$.?#].[^\\s]*','https://example.com/x'],
 ['رقم موبايل مصري','^01[0125]\\d{8}$','01001234567'],
 ['رقم صحيح','^-?\\d+$','-42'],
 ['رقم عشري','^-?\\d+(\\.\\d+)?$','3.14'],
 ['هاشتاج','#\\w+','#tools'],
 ['منشن','@\\w+','@ahmed'],
 ['تاريخ YYYY-MM-DD','^\\d{4}-\\d{2}-\\d{2}$','2026-12-18'],
 ['وقت HH:MM','^([01]\\d|2[0-3]):[0-5]\\d$','14:30'],
 ['لون Hex','^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$','#2b7de0'],
 ['IPv4','^(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)$','192.168.1.1'],
 ['كلمة سر قوية','^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^\\w\\s]).{8,}$','Passw0rd!'],
 ['اسم مستخدم','^[a-zA-Z0-9_]{3,16}$','ahmed_25'],
 ['slug','^[a-z0-9]+(?:-[a-z0-9]+)*$','my-post-title'],
 ['UUID','^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$','550e8400-e29b-41d4-a716-446655440000'],
 ['رقم بطاقة (شكل)','^(?:\\d[ -]*?){13,16}$','4111 1111 1111 1111'],
 ['مسافات زائدة','\\s{2,}','a  b'],
 ['وسم HTML','<[^>]+>','<div class="x">'],
];
TOOLS['regex-library']=root=>{
  const q=named('q',txt('ابحث في المكتبة','','إيميل، تاريخ…'));
  tool(root,{sample:'',label:'(اختر نمط وانسخه — البحث فوق)',controls:controls(q),run:(s,v)=>{
    const query=(v.q||'').trim();
    const list=REGEX_LIB.filter(([n])=>!query||n.includes(query));
    return{text:list.map(([n,p])=>n+': '+p).join('\n'),
      html:list.map(([n,p,ex])=>{let ok=false;try{ok=new RegExp(p).test(ex);}catch(e){}
        return '<div style="margin-bottom:12px"><b>'+H.esc(n)+'</b> '+(ok?'✓':'')+
        '<div class="mono" style="background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:8px;margin-top:4px">'+H.esc(p)+'</div>'+
        '<small class="muted">مثال: '+H.esc(ex)+'</small></div>';}).join('')||'مفيش نتائج'};}});};

/* ============ URL tools ============ */
const TRACKING=/^(utm_|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|_ga|ref_src|spm|yclid)/;
TOOLS['url-parser']=root=>tool(root,{sample:'https://user:pass@www.example.com:8080/path/page.html?id=5&q=بحث#section',
  run:s=>{const u=new URL(s.trim());
    const params=[...u.searchParams.entries()].map(([k,v])=>'  '+k+' = '+v).join('\n');
    return ['البروتوكول: '+u.protocol,'المضيف: '+u.hostname,'المنفذ: '+(u.port||'(افتراضي)'),
      'المسار: '+u.pathname,'المستخدم: '+(u.username||'—'),
      'الاستعلام: '+(u.search||'—'),params,'الهاش: '+(u.hash||'—'),'الأصل: '+u.origin].filter(Boolean).join('\n');}});
TOOLS['url-cleaner']=root=>tool(root,{sample:'https://example.com/post?utm_source=facebook&utm_medium=social&id=42&fbclid=AbC123',
  run:s=>s.split('\n').filter(x=>x.trim()).map(line=>{
    try{const u=new URL(line.trim());let removed=0;
      [...u.searchParams.keys()].forEach(k=>{if(TRACKING.test(k)){u.searchParams.delete(k);removed++;}});
      return u.toString()+(removed?'   (اتشال '+removed+' باراميتر تتبع)':'');
    }catch(e){return line+'  ← رابط غير صالح';}}).join('\n')});
TOOLS['utm-cleaner']=TOOLS['url-cleaner'];
TOOLS['utm-builder']=root=>{
  const url=named('url',txt('الرابط الأساسي','https://example.com/landing'));
  const source=named('source',txt('utm_source (المصدر)','facebook'));
  const medium=named('medium',txt('utm_medium (الوسيلة)','social'));
  const campaign=named('campaign',txt('utm_campaign (الحملة)','winter_sale'));
  const term=named('term',txt('utm_term (اختياري)',''));
  const content=named('content',txt('utm_content (اختياري)',''));
  tool(root,{sample:'',label:'(املأ الحقول تحت)',controls:controls(url,source,medium,campaign,term,content),
    run:(s,v)=>{const u=new URL(v.url);
      [['utm_source',v.source],['utm_medium',v.medium],['utm_campaign',v.campaign],
       ['utm_term',v.term],['utm_content',v.content]]
        .forEach(([k,val])=>{if(val)u.searchParams.set(k,val);});
      return u.toString();}});
};
TOOLS['query-string-parser']=root=>tool(root,{sample:'name=Ahmed&age=25&skills=js&skills=sql&q=%D8%A8%D8%AD%D8%AB',
  run:s=>{const qs=s.trim().replace(/^\?/,'').split('#')[0];
    const p=new URLSearchParams(qs.includes('://')?new URL(qs).search:qs);
    const rows=[...p.entries()];
    if(!rows.length)return 'مفيش باراميترات.';
    return{text:rows.map(([k,v])=>k+' = '+v).join('\n'),
      html:'<table><tr><th>المفتاح</th><th>القيمة</th></tr>'+
        rows.map(([k,v])=>'<tr><td>'+H.esc(k)+'</td><td>'+H.esc(v)+'</td></tr>').join('')+'</table>'};}});
TOOLS['query-string-builder']=root=>tool(root,{sample:'name=Ahmed Atef\nage=25\nq=بحث عن أدوات',
  label:'كل سطر: مفتاح=قيمة',run:s=>{
    const p=new URLSearchParams();
    s.split('\n').forEach(l=>{const i=l.indexOf('=');if(i>0)p.append(l.slice(0,i).trim(),l.slice(i+1).trim());});
    return '?'+p.toString();}});
TOOLS['github-url-parser']=root=>tool(root,{sample:'https://github.com/Aloder2006/dentist-booking-api/pull/12',
  run:s=>{const u=new URL(s.trim());
    if(!u.hostname.includes('github'))throw new Error('ده مش رابط GitHub');
    const parts=u.pathname.split('/').filter(Boolean);
    const kinds={issues:'Issue',pull:'Pull Request',blob:'ملف',tree:'مجلد/فرع',commit:'Commit',releases:'Release',actions:'Actions'};
    return ['المالك: '+(parts[0]||'—'),'المستودع: '+(parts[1]||'—'),
      'النوع: '+(kinds[parts[2]]||parts[2]||'صفحة المستودع'),
      'الرقم/المسار: '+(parts.slice(3).join('/')||'—'),
      'SSH clone: git@github.com:'+parts[0]+'/'+parts[1]+'.git',
      'HTTPS clone: https://github.com/'+parts[0]+'/'+parts[1]+'.git'].join('\n');}});

/* ============ JWT ============ */
function jwtTool(root,inspect){
  tool(root,{sample:'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFobWVkIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjQxMDI0NDQ4MDB9.signature',
    run:s=>{const parts=s.trim().split('.');
      if(parts.length!==3)throw new Error('JWT لازم يكون 3 أجزاء مفصولة بنقط');
      const head=parseJSON(Core.encoding.base64UrlToText(parts[0])),
            pay=parseJSON(Core.encoding.base64UrlToText(parts[1]));
      let extra='';
      if(inspect){
        const claims={sub:'الموضوع (معرّف المستخدم)',iss:'المُصدِر',aud:'الجمهور',exp:'انتهاء الصلاحية',iat:'وقت الإصدار',nbf:'لا يصلح قبل',jti:'معرّف التوكن',name:'الاسم',email:'الإيميل',role:'الدور'};
        extra='\n\nشرح المطالبات:\n'+Object.entries(pay).map(([k,v])=>{
          let val=v;
          if(['exp','iat','nbf'].includes(k)&&typeof v==='number')
            val=new Date(v*1000).toLocaleString('ar-EG')+' ('+v+')';
          return '• '+k+(claims[k]?' ('+claims[k]+')':'')+': '+val;}).join('\n');
        if(pay.exp)extra+='\n\nالحالة: '+(pay.exp*1000>Date.now()?'✓ لسه صالح':'✗ منتهي من '+new Date(pay.exp*1000).toLocaleString('ar-EG'));
      }
      return 'Header:\n'+JSON.stringify(head,null,2)+'\n\nPayload:\n'+JSON.stringify(pay,null,2)+
        '\n\nالتوقيع: '+parts[2].slice(0,24)+'… (مش بيتم التحقق منه هنا — محتاج المفتاح السري)'+extra;}});
}
TOOLS['jwt-decoder']=root=>jwtTool(root,false);
TOOLS['jwt-inspect']=root=>jwtTool(root,true);

/* ============ network ============ */
const ipToInt=ip=>{const p=ip.trim().split('.').map(Number);
  if(p.length!==4||p.some(x=>isNaN(x)||x<0||x>255))throw new Error('عنوان IPv4 غير صالح: '+ip);
  return((p[0]<<24)|(p[1]<<16)|(p[2]<<8)|p[3])>>>0;};
const intToIp=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255].join('.');
TOOLS['subnet-calculator']=root=>{
  const cidr=named('cidr',txt('CIDR','192.168.1.10/24'));
  tool(root,{sample:'',label:'(اكتب الـ CIDR تحت)',controls:controls(cidr),run:(s,v)=>{
    const[ip,prefixStr]=(v.cidr||'').split('/');const prefix=+prefixStr;
    if(isNaN(prefix)||prefix<0||prefix>32)throw new Error('البادئة لازم 0–32');
    const ipN=ipToInt(ip),mask=prefix===0?0:(0xFFFFFFFF<<(32-prefix))>>>0;
    const network=(ipN&mask)>>>0,broadcast=(network|(~mask>>>0))>>>0;
    const hosts=prefix>=31?Math.pow(2,32-prefix):Math.pow(2,32-prefix)-2;
    return ['الشبكة: '+intToIp(network)+'/'+prefix,'قناع الشبكة: '+intToIp(mask),
      'Wildcard: '+intToIp(~mask>>>0),'البث (Broadcast): '+intToIp(broadcast),
      'أول عنوان: '+intToIp(prefix>=31?network:network+1),
      'آخر عنوان: '+intToIp(prefix>=31?broadcast:broadcast-1),
      'عدد العناوين الصالحة: '+hosts.toLocaleString('en-US'),
      'النوع: '+(/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip.trim())?'خاص (Private)':'عام (Public)')].join('\n');}});
};
TOOLS['cidr-splitter']=root=>{
  const cidr=named('cidr',txt('الشبكة الأصلية','192.168.1.0/24'));
  const newPrefix=named('newPrefix',numF('بادئة الشبكات الفرعية',26));
  tool(root,{sample:'',label:'(املأ الحقول تحت)',controls:controls(cidr,newPrefix),run:(s,v)=>{
    const[ip,pStr]=(v.cidr||'').split('/');const prefix=+pStr,np=v.newPrefix;
    if(np<=prefix||np>32)throw new Error('البادئة الجديدة لازم أكبر من '+prefix+' وأقل من أو تساوي 32');
    const count=Math.pow(2,np-prefix);
    if(count>1024)throw new Error('ده هيطلع '+count+' شبكة — كتير أوي للعرض');
    const base=ipToInt(ip)&((0xFFFFFFFF<<(32-prefix))>>>0);
    const size=Math.pow(2,32-np),lines=[];
    for(let i=0;i<count;i++){const net=(base+i*size)>>>0;
      lines.push((i+1)+'. '+intToIp(net)+'/'+np+'  ('+intToIp(net+1)+' – '+intToIp((net+size-2)>>>0)+')');}
    return count+' شبكة فرعية:\n'+lines.join('\n');}});
};
TOOLS['ip-range-to-cidr']=root=>{
  const start=named('start',txt('من','192.168.1.0'));
  const end=named('end',txt('إلى','192.168.1.255'));
  tool(root,{sample:'',label:'(املأ الحقول تحت)',controls:controls(start,end),run:(s,v)=>{
    let a=ipToInt(v.start),b=ipToInt(v.end);
    if(a>b)[a,b]=[b,a];
    const out=[];
    while(a<=b){
      let maxSize=a===0?32:Math.min(32,31-Math.floor(Math.log2(a&-a))+1);
      // largest block aligned at a
      let lowbit=a&-a;let prefix=lowbit===0?0:32-Math.log2(lowbit);
      while(prefix<32&&a+Math.pow(2,32-prefix)-1>b)prefix++;
      out.push(intToIp(a)+'/'+prefix);
      a+=Math.pow(2,32-prefix);
    }
    return out.join('\n')+'\n\n— '+(b-ipToInt(v.start)+1).toLocaleString('en-US')+' عنوان في '+out.length+' بلوك CIDR';}});
};
TOOLS['ip-converter']=root=>tool(root,{sample:'192.168.1.1',run:s=>{
  const t=s.trim();
  if(/^\d+$/.test(t)){const n=+t;return 'IPv4: '+intToIp(n)+'\nHex: 0x'+n.toString(16).toUpperCase();}
  const n=ipToInt(t);
  return ['IPv4: '+t,'عشري: '+n,'Hex: 0x'+n.toString(16).toUpperCase(),
    'ثنائي: '+t.split('.').map(x=>(+x).toString(2).padStart(8,'0')).join('.'),
    'IPv6 mapped: ::ffff:'+t,
    'عكسي (PTR): '+t.split('.').reverse().join('.')+'.in-addr.arpa'].join('\n');}});
TOOLS['ipv6-calculator']=root=>tool(root,{sample:'2001:db8::1',run:s=>{
  let t=s.trim().toLowerCase();
  if(!/^[0-9a-f:]+$/.test(t)||!t.includes(':'))throw new Error('عنوان IPv6 غير صالح');
  let groups;
  if(t.includes('::')){const[l,r]=t.split('::');
    const lg=l?l.split(':'):[],rg=r?r.split(':'):[];
    groups=[...lg,...Array(8-lg.length-rg.length).fill('0'),...rg];
  }else groups=t.split(':');
  if(groups.length!==8||groups.some(g=>!/^[0-9a-f]{1,4}$/.test(g)))throw new Error('عنوان IPv6 غير صالح');
  const full=groups.map(g=>g.padStart(4,'0')).join(':');
  let comp=groups.map(g=>parseInt(g,16).toString(16)).join(':');
  comp=comp.replace(/(^|:)(0:){2,}0(:|$)/,(m,a,b,c)=>a+'::'+(c? '' : '')).replace(/:{3,}/g,'::');
  if(comp.startsWith(':')&&!comp.startsWith('::'))comp=':'+comp;
  const first=parseInt(groups[0],16);
  const type=t==='::1'?'Loopback':t==='::'?'Unspecified':(first&0xffc0)===0xfe80?'Link-local':
    (first&0xfe00)===0xfc00?'Unique local (خاص)':(first&0xff00)===0xff00?'Multicast':'Global unicast (عام)';
  return ['المختصر: '+comp,'الكامل: '+full,'النوع: '+type,
    'أول 64 بت (الشبكة): '+groups.slice(0,4).map(g=>g.padStart(4,'0')).join(':')+'::/64'].join('\n');}});

/* ============ cron / chmod / semver ============ */
function cronField(field,min,max){
  const out=new Set();
  for(const part of field.split(',')){
    const[range,stepStr]=part.split('/');const step=stepStr?+stepStr:1;
    let lo=min,hi=max;
    if(range!=='*'){const[a,b]=range.split('-');lo=+a;hi=b!==undefined?+b:(stepStr?max:+a);}
    for(let i=lo;i<=hi;i+=step)out.add(i);
  }
  return out;
}
TOOLS['cron-helper']=root=>tool(root,{sample:'30 9 * * 1-5',label:'تعبير Cron (دقيقة ساعة يوم شهر يوم-أسبوع)',
  run:s=>{
    const names={JAN:1,FEB:2,MAR:3,APR:4,MAY:5,JUN:6,JUL:7,AUG:8,SEP:9,OCT:10,NOV:11,DEC:12,SUN:0,MON:1,TUE:2,WED:3,THU:4,FRI:5,SAT:6};
    let expr=s.trim().toUpperCase();
    for(const[k,v]of Object.entries(names))expr=expr.replace(new RegExp(k,'g'),v);
    const f=expr.split(/\s+/);
    if(f.length!==5)throw new Error('Cron لازم 5 حقول: دقيقة ساعة يوم شهر يوم-أسبوع');
    const[mi,ho,dom,mo,dow]=[cronField(f[0],0,59),cronField(f[1],0,23),cronField(f[2],1,31),
      cronField(f[3],1,12),cronField(f[4],0,7)];
    if(dow.has(7)){dow.add(0);dow.delete(7);}
    const days=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
    const desc='بيشتغل '+(f[0]==='*'?'كل دقيقة':'في الدقيقة '+[...mi].join(', '))+
      (f[1]==='*'?' من كل ساعة':' الساعة '+[...ho].join(', '))+
      (f[2]==='*'?'':' يوم '+[...dom].join(', ')+' من الشهر')+
      (f[3]==='*'?'':' في شهر '+[...mo].join(', '))+
      (f[4]==='*'?'':' أيام '+[...dow].sort().map(d=>days[d]).join(', '));
    const next=[];const d=new Date();d.setSeconds(0,0);d.setMinutes(d.getMinutes()+1);
    let guard=0;
    while(next.length<5&&guard++<600000){
      const domOk=dom.has(d.getDate()),dowOk=dow.has(d.getDay());
      const dayOk=(f[2]==='*'||f[4]==='*')?(domOk&&dowOk):(domOk||dowOk);
      if(mi.has(d.getMinutes())&&ho.has(d.getHours())&&mo.has(d.getMonth()+1)&&dayOk)
        next.push(d.toLocaleString('ar-EG'));
      d.setMinutes(d.getMinutes()+1);
    }
    return desc+'\n\nالمرات الجاية:\n'+next.map((x,i)=>(i+1)+'. '+x).join('\n');}});
TOOLS['chmod-calculator']=root=>{
  const who=['المالك','المجموعة','الآخرون'],what=['قراءة r','كتابة w','تنفيذ x'];
  const boxes=[];
  const grid=H.el('<div></div>');
  who.forEach((w,i)=>{
    const rowEl=H.el('<div class="row" style="align-items:center;margin-bottom:6px"><b style="min-width:90px">'+w+'</b></div>');
    what.forEach((p,j)=>{const c=H.check(p,i===0||j===0);boxes.push(c);rowEl.append(c);});
    grid.append(rowEl);
  });
  const name=H.text('اسم الملف/المجلد','script.sh');
  const out=H.out();let result='';
  root.append(grid,name,out,H.resultActions(()=>result,'chmod.txt'));
  function run(){
    const vals=boxes.map(b=>b.querySelector('input').checked);
    const oct=[0,1,2].map(i=>(vals[i*3]?4:0)+(vals[i*3+1]?2:0)+(vals[i*3+2]?1:0));
    const sym=vals.map((v,i)=>v?'rwx'[i%3]:'-').join('');
    result='chmod '+oct.join('')+' '+H.val(name);
    out.textContent='Octal: '+oct.join('')+'\nSymbolic: '+sym+'\nالأمر: '+result;
  }
  boxes.forEach(b=>b.querySelector('input').addEventListener('change',run));
  name.querySelector('input').addEventListener('input',run);run();
};
function parseSemver(s){
  const m=s.trim().replace(/^v/,'').match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/);
  if(!m)throw new Error('SemVer غير صالح — الشكل: MAJOR.MINOR.PATCH');
  return{major:+m[1],minor:+m[2],patch:+m[3],pre:m[4]||'',build:m[5]||''};
}
const cmpSemver=(a,b)=>a.major-b.major||a.minor-b.minor||a.patch-b.patch||
  (a.pre===b.pre?0:a.pre==='' ?1:b.pre===''?-1:a.pre<b.pre?-1:1);
TOOLS['semver-parser']=root=>tool(root,{sample:'v2.4.1-beta.2+build.123',run:s=>{
  const v=parseSemver(s);
  return ['Major: '+v.major+' (تغييرات كاسرة)','Minor: '+v.minor+' (مزايا جديدة)',
    'Patch: '+v.patch+' (إصلاحات)','Prerelease: '+(v.pre||'—'),'Build: '+(v.build||'—'),
    'مستقر: '+(v.pre?'لا (تجريبي)':'أيوه')].join('\n');}});
TOOLS['semver-calculator']=root=>{
  const other=named('other',txt('قارن مع / أو نطاق (^1.2.0)','1.5.0'));
  const bump=named('bump',sel('الترقية التالية',[['patch','Patch'],['minor','Minor'],['major','Major']]));
  tool(root,{sample:'1.2.3',label:'الإصدار الحالي',controls:controls(other,bump),run:(s,v)=>{
    const cur=parseSemver(s);
    const next={...cur,pre:'',build:''};
    if(v.bump==='major'){next.major++;next.minor=0;next.patch=0;}
    else if(v.bump==='minor'){next.minor++;next.patch=0;}
    else next.patch++;
    let lines=['التالي ('+v.bump+'): '+next.major+'.'+next.minor+'.'+next.patch];
    const o=(v.other||'').trim();
    if(/^[\^~<>=]/.test(o)){
      const base=parseSemver(o.replace(/^[\^~<>= ]+/,''));
      let ok;
      if(o.startsWith('^'))ok=cur.major===base.major&&cmpSemver(cur,base)>=0;
      else if(o.startsWith('~'))ok=cur.major===base.major&&cur.minor===base.minor&&cmpSemver(cur,base)>=0;
      else if(o.startsWith('>='))ok=cmpSemver(cur,base)>=0;
      else if(o.startsWith('<='))ok=cmpSemver(cur,base)<=0;
      else if(o.startsWith('>'))ok=cmpSemver(cur,base)>0;
      else if(o.startsWith('<'))ok=cmpSemver(cur,base)<0;
      else ok=cmpSemver(cur,base)===0;
      lines.push('هل '+s.trim()+' يحقق '+o+'؟ '+(ok?'✓ أيوه':'✗ لا'));
    }else if(o){
      const c=cmpSemver(cur,parseSemver(o));
      lines.push('المقارنة مع '+o+': '+(c===0?'متساويين':c>0?s.trim()+' أحدث':o+' أحدث'));
    }
    return lines.join('\n');}});
};
TOOLS['iso-8601-formatter']=root=>tool(root,{sample:new Date().toISOString(),
  label:'تاريخ (أي صيغة يقبلها المتصفح، أو timestamp)',run:s=>{
    const t=s.trim();const d=/^\d{10,13}$/.test(t)?new Date(+t*(t.length===10?1000:1)):new Date(t);
    if(isNaN(d))throw new Error('تاريخ غير صالح');
    return ['ISO 8601 (UTC): '+d.toISOString(),
      'ISO محلي: '+d.toLocaleString('sv-SE').replace(' ','T'),
      'Unix timestamp (ثواني): '+Math.floor(d.getTime()/1000),
      'Unix timestamp (مللي): '+d.getTime(),
      'بالعربي: '+d.toLocaleString('ar-EG',{dateStyle:'full',timeStyle:'medium'}),
      'RFC 2822: '+d.toUTCString(),
      'التاريخ بس: '+d.toISOString().slice(0,10)].join('\n');}});

/* ============ Git ============ */
const slugify=s=>s.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
TOOLS['git-branch-name']=root=>{
  const type=named('type',sel('النوع',[['feature','feature — ميزة'],['fix','fix — إصلاح'],['hotfix','hotfix — إصلاح عاجل'],
    ['chore','chore — صيانة'],['refactor','refactor'],['docs','docs'],['release','release']]));
  const ticket=named('ticket',txt('رقم التذكرة (اختياري)',''));
  tool(root,{sample:'Add user login page',label:'وصف الفرع (بالإنجليزي)',controls:controls(type,ticket),
    run:(s,v)=>v.type+'/'+(v.ticket?slugify(v.ticket)+'-':'')+slugify(s)});
};
TOOLS['conventional-commit']=root=>{
  const type=named('type',sel('النوع',[['feat','feat — ميزة'],['fix','fix — إصلاح'],['docs','docs — توثيق'],
    ['style','style'],['refactor','refactor'],['perf','perf — أداء'],['test','test'],['build','build'],['ci','ci'],['chore','chore']]));
  const scope=named('scope',txt('النطاق scope (اختياري)','auth'));
  const breaking=named('breaking',chk('تغيير كاسر (!)',false));
  tool(root,{sample:'add login with email and password',label:'وصف التغيير (سطر لكل جزء: الأول العنوان وبعده الجسم)',
    controls:controls(type,scope,breaking),run:(s,v)=>{
      const lines=s.split('\n');const subject=lines[0].trim().replace(/\.$/,'');
      const body=lines.slice(1).join('\n').trim();
      const head=v.type+(v.scope?'('+v.scope+')':'')+(v.breaking?'!':'')+': '+subject;
      return head+(body?'\n\n'+body:'')+(v.breaking?'\n\nBREAKING CHANGE: '+subject:'')+
        (head.length>72?'\n\n⚠ العنوان '+head.length+' حرف — الأفضل أقل من 72':'');}});
};
const GITIGNORE={
 'Node.js':'node_modules/\n.env\n.env.*\n!.env.example\ndist/\nbuild/\ncoverage/\nnpm-debug.log*\n.DS_Store',
 'Python':'__pycache__/\n*.py[cod]\n.venv/\nvenv/\n.env\ndist/\n*.egg-info/\n.pytest_cache/',
 'React / Vite':'node_modules/\ndist/\n.env.local\n.env.*.local\ncoverage/\n.DS_Store',
 'VS Code':'.vscode/*\n!.vscode/extensions.json\n*.code-workspace',
 'macOS / Windows':'.DS_Store\nThumbs.db\ndesktop.ini\n._*',
 'Logs & temp':'*.log\ntmp/\ntemp/\n.cache/\n*.tmp',
 'Java':'target/\n*.class\n*.jar\n.gradle/\nbuild/\n.idea/',
 'PHP / Laravel':'/vendor/\n.env\nnode_modules/\n/storage/*.key\npublic/hot',
};
TOOLS['gitignore-generator']=root=>{
  const boxes=Object.keys(GITIGNORE).map(k=>named(k,chk(k,k==='Node.js')));
  tool(root,{sample:'',label:'(اختر القوالب تحت)',file:'.gitignore',controls:controls(...boxes),
    run:(s,v)=>Object.keys(GITIGNORE).filter(k=>v[k])
      .map(k=>'# '+k+'\n'+GITIGNORE[k]).join('\n\n')||'# اختر قالب واحد على الأقل'});
};
const GIT_CMDS=[
 ['git init','بدء مستودع جديد'],['git clone <url>','نسخ مستودع'],['git status','حالة الملفات'],
 ['git add .','تجهيز كل التغييرات'],['git commit -m "msg"','حفظ تغيير'],['git push','رفع للريموت'],
 ['git pull','سحب آخر تحديثات'],['git branch','عرض الفروع'],['git checkout -b <name>','فرع جديد والتبديل له'],
 ['git switch <branch>','التبديل لفرع'],['git merge <branch>','دمج فرع'],['git rebase <branch>','إعادة تأسيس'],
 ['git log --oneline','سجل مختصر'],['git diff','الفرق غير المجهز'],['git stash','تخزين مؤقت'],
 ['git stash pop','استرجاع المخزن'],['git reset --soft HEAD~1','تراجع مع الاحتفاظ بالتغييرات'],
 ['git reset --hard HEAD','إلغاء كل التغييرات المحلية'],['git revert <hash>','عكس commit بأمان'],
 ['git cherry-pick <hash>','نقل commit معين'],['git remote -v','عرض الريموتات'],
 ['git tag v1.0.0','وسم إصدار'],['git blame <file>','مين كتب كل سطر'],
 ['git bisect start','بحث ثنائي عن bug'],['git clean -fd','حذف ملفات غير متتبعة'],
];
TOOLS['git-commands']=root=>{
  const q=named('q',txt('ابحث','','branch, stash, تراجع…'));
  tool(root,{sample:'',label:'(مرجع سريع — ابحث فوق)',controls:controls(q),run:(s,v)=>{
    const query=(v.q||'').trim().toLowerCase();
    const list=GIT_CMDS.filter(([c,d])=>!query||c.includes(query)||d.includes(query));
    return{text:list.map(([c,d])=>c+'  —  '+d).join('\n'),
      html:list.map(([c,d])=>'<div style="margin-bottom:8px"><code class="mono" style="background:var(--surface-2);border:1px solid var(--border);border-radius:6px;padding:3px 8px">'+
        H.esc(c)+'</code> <span class="muted">'+H.esc(d)+'</span></div>').join('')||'مفيش نتائج'};}});};

/* ============ HTTP reference ============ */
const HTTP_STATUS={100:'Continue',101:'Switching Protocols',200:'OK',201:'Created',202:'Accepted',204:'No Content',
206:'Partial Content',301:'Moved Permanently',302:'Found',304:'Not Modified',307:'Temporary Redirect',308:'Permanent Redirect',
400:'Bad Request',401:'Unauthorized',403:'Forbidden',404:'Not Found',405:'Method Not Allowed',408:'Request Timeout',
409:'Conflict',410:'Gone',413:'Payload Too Large',415:'Unsupported Media Type',422:'Unprocessable Entity',
429:'Too Many Requests',500:'Internal Server Error',501:'Not Implemented',502:'Bad Gateway',503:'Service Unavailable',504:'Gateway Timeout'};
const STATUS_AR={'2':'نجاح','3':'إعادة توجيه','4':'خطأ من العميل','5':'خطأ من السيرفر','1':'معلوماتي'};
TOOLS['http-status']=root=>{
  const q=named('q',txt('ابحث برقم أو اسم','','404 أو not found'));
  tool(root,{sample:'',label:'(مرجع أكواد الحالة)',controls:controls(q),run:(s,v)=>{
    const query=(v.q||'').trim().toLowerCase();
    const list=Object.entries(HTTP_STATUS).filter(([c,n])=>!query||c.startsWith(query)||n.toLowerCase().includes(query));
    return{text:list.map(([c,n])=>c+' '+n).join('\n'),
      html:list.map(([c,n])=>'<div style="margin-bottom:6px"><b style="color:'+
        (c[0]==='2'?'#7ee787':c[0]==='3'?'#79c0ff':c[0]==='4'?'#ffa657':'#ff8a80')+'">'+c+'</b> '+
        H.esc(n)+' <small class="muted">'+STATUS_AR[c[0]]+'</small></div>').join('')||'مفيش نتائج'};}});};
const HTTP_HEADERS=[
 ['Content-Type','نوع المحتوى (application/json)','رد/طلب'],['Authorization','بيانات المصادقة (Bearer token)','طلب'],
 ['Accept','أنواع المحتوى المقبولة','طلب'],['User-Agent','معرّف المتصفح/العميل','طلب'],
 ['Cache-Control','سياسة التخزين المؤقت','رد'],['ETag','بصمة النسخة للكاش','رد'],
 ['Set-Cookie','تعيين كوكي','رد'],['Cookie','الكوكيز المرسلة','طلب'],
 ['Access-Control-Allow-Origin','CORS: النطاقات المسموحة','رد'],
 ['Location','رابط إعادة التوجيه','رد'],['Retry-After','انتظر قبل إعادة المحاولة (429/503)','رد'],
 ['X-RateLimit-Remaining','الطلبات المتبقية','رد'],['Content-Length','حجم الجسم بالبايت','رد/طلب'],
 ['Accept-Encoding','الضغط المدعوم (gzip)','طلب'],['Referer','الصفحة اللي جاي منها','طلب'],
 ['Strict-Transport-Security','إجبار HTTPS (HSTS)','رد'],['X-Content-Type-Options','منع تخمين النوع (nosniff)','رد'],
 ['Content-Security-Policy','سياسة أمان المحتوى CSP','رد'],
];
TOOLS['http-headers-reference']=root=>{
  const q=named('q',txt('ابحث','','cache, cors, cookie…'));
  tool(root,{sample:'',label:'(مرجع الهيدرز)',controls:controls(q),run:(s,v)=>{
    const query=(v.q||'').trim().toLowerCase();
    const list=HTTP_HEADERS.filter(([n,d])=>!query||n.toLowerCase().includes(query)||d.includes(query));
    return{text:list.map(([n,d,t])=>n+' ('+t+'): '+d).join('\n'),
      html:'<table><tr><th>Header</th><th>الوصف</th><th>النوع</th></tr>'+
        list.map(([n,d,t])=>'<tr><td class="mono">'+H.esc(n)+'</td><td>'+H.esc(d)+'</td><td>'+t+'</td></tr>').join('')+'</table>'};}});};
const MIME={html:'text/html',css:'text/css',js:'text/javascript',json:'application/json',png:'image/png',
jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',svg:'image/svg+xml',webp:'image/webp',ico:'image/x-icon',
pdf:'application/pdf',zip:'application/zip',txt:'text/plain',csv:'text/csv',xml:'application/xml',
mp3:'audio/mpeg',mp4:'video/mp4',wav:'audio/wav',woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',
md:'text/markdown',wasm:'application/wasm',gz:'application/gzip',tar:'application/x-tar',
doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
xls:'application/vnd.ms-excel',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',apk:'application/vnd.android.package-archive'};
TOOLS['mime-lookup']=root=>tool(root,{sample:'report.pdf',label:'اسم ملف أو امتداد أو نوع MIME',run:s=>{
  const t=s.trim().toLowerCase();
  const byMime=Object.entries(MIME).filter(([,m])=>m===t);
  if(byMime.length)return t+' ← امتدادات: '+byMime.map(([e])=>'.'+e).join(', ');
  const ext=t.replace(/^\./,'').split('.').pop();
  if(MIME[ext])return '.'+ext+' ← '+MIME[ext];
  const partial=Object.entries(MIME).filter(([e,m])=>e.includes(t)||m.includes(t));
  return partial.length?partial.map(([e,m])=>'.'+e+' ← '+m).join('\n'):'مش معروف — جرّب امتداد زي pdf أو png';}});

/* ============ request generators / curl / http client ============ */
function requestBuilder(root,gen){
  const method=named('method',sel('الطريقة',['GET','POST','PUT','PATCH','DELETE']));
  const url=named('url',txt('الرابط','https://api.example.com/users'));
  const headers=named('headers',txt('هيدرز (مفتاح: قيمة، افصل بـ |)','Content-Type: application/json | Authorization: Bearer TOKEN'));
  tool(root,{sample:'{"name":"Ahmed","age":25}',label:'جسم الطلب (Body) — اتركه فاضي لو GET',
    controls:controls(method,url,headers),run:(body,v)=>{
      const hdrs={};
      (v.headers||'').split('|').forEach(h=>{const i=h.indexOf(':');
        if(i>0)hdrs[h.slice(0,i).trim()]=h.slice(i+1).trim();});
      return gen(v.method,v.url,hdrs,body.trim());}});
}
const hasBody=(m,b)=>b&&m!=='GET';
TOOLS['fetch-generator']=root=>requestBuilder(root,(m,url,h,b)=>
  'const res = await fetch('+JSON.stringify(url)+', {\n  method: '+JSON.stringify(m)+
  (Object.keys(h).length?',\n  headers: '+JSON.stringify(h,null,2).replace(/\n/g,'\n  '):'')+
  (hasBody(m,b)?',\n  body: JSON.stringify('+b+')':'')+
  '\n});\nconst data = await res.json();\nconsole.log(data);');
TOOLS['axios-generator']=root=>requestBuilder(root,(m,url,h,b)=>
  'const { data } = await axios({\n  method: '+JSON.stringify(m.toLowerCase())+
  ',\n  url: '+JSON.stringify(url)+
  (Object.keys(h).length?',\n  headers: '+JSON.stringify(h,null,2).replace(/\n/g,'\n  '):'')+
  (hasBody(m,b)?',\n  data: '+b:'')+'\n});\nconsole.log(data);');
TOOLS['curl-generator']=root=>requestBuilder(root,(m,url,h,b)=>
  'curl -X '+m+' '+JSON.stringify(url)+
  Object.entries(h).map(([k,v])=>' \\\n  -H '+JSON.stringify(k+': '+v)).join('')+
  (hasBody(m,b)?' \\\n  -d '+JSON.stringify(b):''));
TOOLS['httpie-generator']=root=>requestBuilder(root,(m,url,h,b)=>{
  let cmd='http '+m+' '+url+Object.entries(h).map(([k,v])=>' '+k+':"'+v+'"').join('');
  if(hasBody(m,b)){try{const o=parseJSON(b);
    cmd+=' '+Object.entries(o).map(([k,v])=>typeof v==='number'||typeof v==='boolean'?k+':='+v:k+'='+JSON.stringify(v)).join(' ');
  }catch(e){cmd+=" <<< '"+b+"'";}}
  return cmd;});
function parseCurl(cmd){
  const tokens=cmd.replace(/\\\n/g,' ').match(/"([^"]*)"|'([^']*)'|(\S+)/g)||[];
  const clean=tokens.map(t=>t.replace(/^["']|["']$/g,''));
  let method='GET',url='',body='';const headers={};
  for(let i=0;i<clean.length;i++){
    const t=clean[i];
    if(t==='curl')continue;
    else if(t==='-X'||t==='--request')method=clean[++i];
    else if(t==='-H'||t==='--header'){const h=clean[++i],j=h.indexOf(':');
      if(j>0)headers[h.slice(0,j).trim()]=h.slice(j+1).trim();}
    else if(['-d','--data','--data-raw','--data-binary'].includes(t)){body=clean[++i];if(method==='GET')method='POST';}
    else if(t==='-u'||t==='--user')headers['Authorization']='Basic '+Core.encoding.textToBase64(clean[++i]);
    else if(t.startsWith('-'))continue;
    else if(!url)url=t;
  }
  return{method,url,headers,body};
}
TOOLS['curl-converter']=root=>{
  const target=named('target',sel('حوّل إلى',[['fetch','fetch'],['axios','axios'],['httpie','HTTPie'],['python','Python requests']]));
  tool(root,{sample:'curl -X POST https://api.example.com/users -H "Content-Type: application/json" -H "Authorization: Bearer TOKEN" -d \'{"name":"Ahmed"}\'',
    label:'أمر curl',controls:controls(target),run:(s,v)=>{
      const{method,url,headers,body}=parseCurl(s);
      if(!url)throw new Error('مش لاقي رابط في الأمر');
      if(v.target==='fetch')return 'await fetch('+JSON.stringify(url)+', {\n  method: '+JSON.stringify(method)+
        (Object.keys(headers).length?',\n  headers: '+JSON.stringify(headers,null,2).replace(/\n/g,'\n  '):'')+
        (body?',\n  body: '+JSON.stringify(body):'')+'\n});';
      if(v.target==='axios')return 'await axios({ method: '+JSON.stringify(method.toLowerCase())+
        ', url: '+JSON.stringify(url)+
        (Object.keys(headers).length?', headers: '+JSON.stringify(headers):'')+
        (body?', data: '+body:'')+' });';
      if(v.target==='httpie')return 'http '+method+' '+url+
        Object.entries(headers).map(([k,val])=>' '+k+':"'+val+'"').join('')+(body?" <<< '"+body+"'" :'');
      return 'import requests\n\nres = requests.'+method.toLowerCase()+'('+JSON.stringify(url)+
        (Object.keys(headers).length?', headers='+JSON.stringify(headers):'')+
        (body?', json='+body:'')+')\nprint(res.json())';}});
};
TOOLS['http-client']=root=>{
  const method=H.select('الطريقة',['GET','POST','PUT','PATCH','DELETE']);
  const url=H.text('الرابط','https://jsonplaceholder.typicode.com/users/1');
  const headers=H.text('هيدرز (مفتاح: قيمة | ...)','Accept: application/json');
  const body=H.area('Body','',true);
  const out=H.out();let result='';
  root.append(H.row(method,url),headers,body,
    H.btn('إرسال الطلب ▶',async()=>{
      out.textContent='جاري الإرسال…';
      const hdrs={};H.val(headers).split('|').forEach(h=>{const i=h.indexOf(':');
        if(i>0)hdrs[h.slice(0,i).trim()]=h.slice(i+1).trim();});
      const t0=performance.now();
      try{
        const res=await fetch(H.val(url),{method:H.val(method),headers:hdrs,
          body:H.val(method)!=='GET'&&H.val(body).trim()?H.val(body):undefined});
        const text=await res.text();
        let pretty=text;try{pretty=JSON.stringify(parseJSON(text),null,2);}catch(e){}
        result=res.status+' '+res.statusText+' — '+Math.round(performance.now()-t0)+'ms\n\n'+pretty;
        out.textContent=result;
      }catch(e){
        out.innerHTML='<span class="err">فشل الطلب: '+H.esc(e.message)+
          '</span>\nغالبًا CORS: السيرفر مش سامح بطلبات من المتصفح. جرّب API عام زي jsonplaceholder.';
      }
    }),out,H.resultActions(()=>result,'response.txt'));
};

/* ============ IDs / user agent ============ */
TOOLS['uuid-generator']=root=>{
  const count=named('count',numF('العدد',5));
  const upper=named('upper',chk('حروف كبيرة',false));
  const regen=named('regen',txt('اكتب أي حاجة هنا لإعادة التوليد',''));
  tool(root,{sample:'',label:'(بيتولد تلقائيًا)',controls:controls(count,upper,regen),run:(s,v)=>{
    const n=Math.max(1,Math.min(500,v.count||1));
    return Array.from({length:n},()=>{const u=crypto.randomUUID();
      return v.upper?u.toUpperCase():u;}).join('\n');}});
};
TOOLS['nanoid-generator']=root=>{
  const count=named('count',numF('العدد',5));
  const size=named('size',numF('الطول',21));
  const regen=named('regen',txt('اكتب أي حاجة هنا لإعادة التوليد',''));
  tool(root,{sample:'',label:'(بيتولد تلقائيًا)',controls:controls(count,size,regen),run:(s,v)=>{
    const alpha='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
    const n=Math.max(1,Math.min(500,v.count||1)),len=Math.max(4,Math.min(64,v.size||21));
    return Array.from({length:n},()=>{
      const bytes=crypto.getRandomValues(new Uint8Array(len));
      return [...bytes].map(b=>alpha[b&63]).join('');}).join('\n');}});
};
TOOLS['user-agent']=root=>tool(root,{sample:navigator.userAgent,label:'User-Agent',run:s=>{
  const ua=s;
  const browser=/Edg\//.test(ua)?'Microsoft Edge':/OPR\//.test(ua)?'Opera':
    /Chrome\//.test(ua)?'Chrome':/Firefox\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'غير معروف';
  const ver=(ua.match(/(?:Chrome|Firefox|Version|Edg|OPR)\/([\d.]+)/)||[])[1]||'—';
  const os=/Windows NT 10/.test(ua)?'Windows 10/11':/Windows/.test(ua)?'Windows':
    /Android ([\d.]+)/.test(ua)?'Android '+ua.match(/Android ([\d.]+)/)[1]:
    /iPhone|iPad/.test(ua)?'iOS':/Mac OS X/.test(ua)?'macOS':/Linux/.test(ua)?'Linux':'غير معروف';
  const device=/Mobile|Android|iPhone/.test(ua)?'موبايل':/iPad|Tablet/.test(ua)?'تابلت':'كمبيوتر';
  return ['المتصفح: '+browser+' '+ver,'نظام التشغيل: '+os,'الجهاز: '+device,
    'محرك الرندر: '+(/AppleWebKit/.test(ua)?'WebKit/Blink':/Gecko/.test(ua)?'Gecko':'—'),
    '\nالنص الكامل:\n'+ua].join('\n');}});

/* ============ playgrounds / browser / keyboard / latex ============ */
function previewFrame(height){
  const f=document.createElement('iframe');
  f.setAttribute('sandbox','allow-scripts');
  f.style.cssText='width:100%;height:'+(height||320)+'px;border:1px solid var(--border);border-radius:12px;background:#fff;margin-top:14px';
  return f;
}
TOOLS['html-playground']=root=>{
  const inp=H.area('HTML','<h1 style="color:#2b7de0">أهلًا بالعالم </h1>\n<p>عدّل الكود وشوف النتيجة فورًا.</p>\n<button onclick="alert(\'اشتغل!\')">اضغطني</button>',true);
  const frame=previewFrame(300);
  root.append(inp,frame,H.row(
    H.btn('تنزيل index.html',()=>H.downloadText(H.val(inp),'index.html','text/html'),'ghost'),
    H.btn('نسخ الكود',()=>H.copy(H.val(inp)),'ghost')));
  const run=()=>{frame.srcdoc=H.val(inp);};
  inp.querySelector('textarea').addEventListener('input',run);run();
};
TOOLS['css-playground']=root=>{
  const html=H.area('HTML','<div class="card">\n  <h2>بطاقة</h2>\n  <p>نص تجريبي للتصميم.</p>\n  <button>زر</button>\n</div>',true);
  const css=H.area('CSS','body{font-family:sans-serif;background:var(--surface-2);color:#fff;display:grid;place-items:center;height:90vh;margin:0}\n.card{background:var(--surface-2);padding:24px;border-radius:16px;text-align:center}\nbutton{background:#2b7de0;color:#fff;border:0;padding:10px 22px;border-radius:10px;cursor:pointer}',true);
  const frame=previewFrame(340);
  root.append(H.row(html,css),frame,H.row(
    H.btn('تنزيل كصفحة كاملة',()=>H.downloadText('<!DOCTYPE html><html><head><meta charset="utf-8"><style>'+H.val(css)+'</style></head><body>'+H.val(html)+'</body></html>','playground.html','text/html'),'ghost')));
  const run=()=>{frame.srcdoc='<style>'+H.val(css)+'</style>'+H.val(html);};
  [html,css].forEach(f=>f.querySelector('textarea').addEventListener('input',run));run();
};
TOOLS['javascript-playground']=root=>{
  const inp=H.area('JavaScript','const nums = [1, 2, 3, 4, 5];\nconsole.log("المجموع:", nums.reduce((a,b)=>a+b,0));\nconsole.log(nums.map(n=>n*n));\nnums.length;',true);
  const out=H.out();
  root.append(inp,H.btn('تشغيل ▶',()=>{
    const logs=[];
    const fakeConsole={log:(...a)=>logs.push(a.map(x=>typeof x==='object'?JSON.stringify(x,null,2):String(x)).join(' ')),
      error:(...a)=>logs.push('✗ '+a.join(' ')),warn:(...a)=>logs.push('⚠ '+a.join(' '))};
    try{
      const fn=new Function('console','"use strict";return eval('+JSON.stringify(H.val(inp))+')');
      const result=fn(fakeConsole);
      if(result!==undefined)logs.push('← '+JSON.stringify(result));
      out.textContent=logs.join('\n')||'(مفيش مخرجات — استخدم console.log)';
    }catch(e){out.innerHTML='<span class="err">'+H.esc(e.name+': '+e.message)+'</span>'+
      (logs.length?'\n'+H.esc(logs.join('\n')):'');}
  }),out);
};
TOOLS['latex-editor']=root=>{
  const inp=H.area('LaTeX (معاينة مبسطة)','E = mc^2\n\\frac{a+b}{c} = \\sqrt{x^2 + y^2}\n\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}\n\\alpha + \\beta \\leq \\pi \\times \\infty',true);
  const prev=H.out();prev.style.cssText='text-align:center;font-size:22px;font-family:Georgia,serif;direction:ltr';
  const GREEK={alpha:'α',beta:'β',gamma:'γ',delta:'δ',epsilon:'ε',theta:'θ',lambda:'λ',mu:'μ',pi:'π',sigma:'σ',phi:'φ',omega:'ω',Delta:'Δ',Sigma:'Σ',Omega:'Ω',infty:'∞',times:'×',div:'÷',leq:'≤',geq:'≥',neq:'≠',approx:'≈',pm:'±',sum:'Σ',prod:'Π',int:'∫',partial:'∂',rightarrow:'→',Rightarrow:'⇒',forall:'∀',exists:'∃',in:'∈',cup:'∪',cap:'∩',subset:'⊂',emptyset:'∅',cdot:'·',ldots:'…'};
  function render(src){
    let t=H.esc(src);
    t=t.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g,
      '<span style="display:inline-block;vertical-align:middle;text-align:center"><span style="display:block;border-bottom:1.5px solid currentColor;padding:0 6px">$1</span><span style="display:block;padding:0 6px">$2</span></span>');
    t=t.replace(/\\sqrt\{([^{}]+)\}/g,'√<span style="border-top:1.5px solid currentColor;padding:0 3px">$1</span>');
    t=t.replace(/\^\{([^{}]+)\}/g,'<sup>$1</sup>').replace(/\^(\w)/g,'<sup>$1</sup>');
    t=t.replace(/_\{([^{}]+)\}/g,'<sub>$1</sub>').replace(/_(\w)/g,'<sub>$1</sub>');
    t=t.replace(/\\(text|mathrm|mathbf|mathit)\{([^{}]+)\}/g,'$2');
    t=t.replace(/\\([a-zA-Z]+)/g,(m,name)=>GREEK[name]||m);
    t=t.replace(/\$\$?/g,'').replace(/\n/g,'<br>');
    return t;
  }
  root.append(inp,prev,H.row(
    H.btn('نسخ LaTeX',()=>H.copy(H.val(inp)),'ghost'),
    H.btn('تنزيل .tex',()=>H.downloadText(H.val(inp),'equation.tex'),'ghost')),
    H.el('<p class="muted">معاينة مبسطة محلية (كسور وجذور ورموز يونانية وأسس) — مش محرك LaTeX كامل.</p>'));
  const run=()=>{prev.innerHTML=render(H.val(inp));};
  inp.querySelector('textarea').addEventListener('input',run);run();
};
TOOLS['browser-info']=root=>{
  const n=navigator;
  const rows=[
    ['المتصفح (User-Agent)',n.userAgent],['اللغة',n.language],
    ['اللغات',n.languages?n.languages.join(', '):'—'],
    ['المنصة',n.userAgentData?n.userAgentData.platform:n.platform],
    ['عدد الأنوية',n.hardwareConcurrency||'—'],
    ['الذاكرة التقريبية',n.deviceMemory?n.deviceMemory+' GB':'غير متاحة'],
    ['الشاشة',screen.width+'×'+screen.height+' ('+window.devicePixelRatio+'x)'],
    ['النافذة',window.innerWidth+'×'+window.innerHeight],
    ['اللمس','ontouchstart' in window?'مدعوم ('+n.maxTouchPoints+' نقطة)':'غير مدعوم'],
    ['متصل بالنت',n.onLine?'أيوه':'لا'],
    ['الاتصال',n.connection?(n.connection.effectiveType||'')+' — ~'+(n.connection.downlink||'?')+' Mbps':'غير متاح'],
    ['الكوكيز مفعلة',n.cookieEnabled?'أيوه':'لا'],
    ['المنطقة الزمنية',Intl.DateTimeFormat().resolvedOptions().timeZone],
    ['الوضع الليلي',matchMedia('(prefers-color-scheme: dark)').matches?'أيوه':'لا'],
  ];
  const out=H.out();
  out.innerHTML='<table>'+rows.map(([k,v])=>'<tr><td><b>'+H.esc(k)+'</b></td><td style="direction:ltr;text-align:left">'+H.esc(v)+'</td></tr>').join('')+'</table>';
  root.append(out,H.resultActions(()=>rows.map(([k,v])=>k+': '+v).join('\n'),'browser-info.txt'));
};
TOOLS['keyboard-tester']=root=>{
  const display=H.el('<div class="out" style="text-align:center;padding:34px"><div class="muted">اضغط أي زرار على الكيبورد…</div><div class="big-num" id="kt-key">—</div><div class="muted" id="kt-detail"></div></div>');
  const history=H.out();const pressed=[];
  root.append(display,history,H.btn('مسح السجل',()=>{pressed.length=0;history.textContent='';},'ghost'));
  function onKey(e){
    if(['Tab','Space'].includes(e.code)||e.key.startsWith('F'))e.preventDefault();
    display.querySelector('#kt-key').textContent=e.key===' '?'Space':e.key;
    display.querySelector('#kt-detail').textContent=
      'code: '+e.code+' — keyCode: '+e.keyCode+
      (e.ctrlKey?' — Ctrl':'')+(e.altKey?' — Alt':'')+(e.shiftKey?' — Shift':'')+(e.metaKey?' — Meta':'')+
      (e.repeat?' — (مكرر)':'');
    if(!e.repeat){pressed.unshift(e.key===' '?'Space':e.key);
      history.textContent='آخر أزرار: '+pressed.slice(0,40).join('  ');}
  }
  window.addEventListener('keydown',onKey);
  /* cleanup when leaving the tool page */
  const obs=new MutationObserver(()=>{if(!document.body.contains(display)){
    window.removeEventListener('keydown',onKey);obs.disconnect();}});
  obs.observe(document.body,{childList:true,subtree:true});
};

TOOLS['diff-checker']=root=>{
  const a=H.area('النص الأول','line one\nline two\nline three',true);
  const b=H.area('النص الثاني','line one\nline 2 changed\nline three\nline four',true);
  const out=H.out();let result='';
  root.append(H.row(a,b),out,H.resultActions(()=>result,'diff.txt'));
  function run(){
    let lines;
    try{lines=Core.compare.diffLines(H.val(a),H.val(b))
      .map(o=>[o.type==='add'?'+':o.type==='del'?'-':' ',o.text]);}
    catch(e){result='';out.innerHTML='<span class="err">خطأ: '+H.esc(e.userMessage||e.message)+'</span>';return;}
    result=lines.map(([t,l])=>t+' '+l).join('\n');
    const sim=(H.val(a).length+H.val(b).length<=4000)
      ?'<div class="muted">تشابه: '+Math.round(Core.compare.similarity(H.val(a),H.val(b))*100)+'%</div>':'';
    out.innerHTML=sim+lines.map(([t,l])=>'<div style="color:'+
      (t==='+'?'#7ee787':t==='-'?'#ff8a80':'#9db4c8')+
      ';direction:ltr;text-align:left;font-family:monospace">'+H.esc(t+' '+l)+'</div>').join('');
  }
  [a,b].forEach(f=>f.querySelector('textarea').addEventListener('input',run));run();
};
TOOLS['mock-json']=root=>{
  const count=named('count',numF('عدد العناصر',5));
  const regen=named('regen',txt('اكتب أي حاجة لإعادة التوليد',''));
  const FIRST=['Ahmed','Sara','Omar','Laila','Youssef','Nour','Karim','Mona'];
  const CITIES=['Mansoura','Cairo','Giza','Alexandria','Tanta'];
  tool(root,{sample:'',label:'(بيتولد تلقائيًا)',file:'mock.json',controls:controls(count,regen),
    run:(s,v)=>JSON.stringify(Array.from({length:Math.max(1,Math.min(500,v.count||5))},(_,i)=>{
      const name=FIRST[Math.floor(Math.random()*FIRST.length)];
      return{id:i+1,name,email:name.toLowerCase()+(i+1)+'@example.com',
        city:CITIES[Math.floor(Math.random()*CITIES.length)],
        age:18+Math.floor(Math.random()*48),active:Math.random()>0.3};
    }),null,2)});
};

window.ENGINES.dev=function(root,toolDef){
  const fn=TOOLS[toolDef.slug];
  if(fn)return fn(root);
  tool(root,{run:s=>s});
};
})();
