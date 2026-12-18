/* engines-pdf.js — أدوات PDF: pdf-lib للمعالجة، pdf.js للعرض/النص/التصيير، كله client-side */
(function(){
'use strict';
const $=H.esc;
const {PDFDocument,StandardFonts,rgb,degrees,PDFName,PDFString,PDFHexString,decodePDFRawStream}=PDFLib;
const base=n=>n.replace(/\.[^.]*$/,'');
const err=(out,e)=>out.innerHTML='<span class="err">⚠ '+$(e&&e.message||e)+'</span>';
const busy=(out,m)=>out.textContent=m||'جارٍ العمل…';
const PAGES={A4:[595.28,841.89],A5:[419.53,595.28],Letter:[612,792],Legal:[612,1008]};
async function bytesOf(f){Core.validate.file(f);return new Uint8Array(await f.arrayBuffer())}
function assertPdfBytes(bytes){
  if(bytes.length>Core.LIMITS.fileBytes)throw new Error('الملف كبير جدًا (الحد 200MB)');
  const head=new TextDecoder('latin1').decode(bytes.slice(0,1024));
  if(!head.includes('%PDF-'))
    throw new Error('الملف مش PDF فعليًا — مفيش ترويسة %PDF- في أوله (الامتداد ممكن يكون مضلّل)');
  return bytes;
}
async function loadDoc(src,opts){
  const bytes=src instanceof Uint8Array?src:await bytesOf(src);
  return PDFDocument.load(assertPdfBytes(bytes),
    Object.assign({ignoreEncryption:true,updateMetadata:false},opts||{}));
}
async function saveBlob(doc,opts){return new Blob([await doc.save(Object.assign({useObjectStreams:true},opts||{}))],{type:'application/pdf'})}
async function saveDownload(doc,name,out,note){
  const blob=await saveBlob(doc);H.download(blob,name);
  if(out)out.innerHTML='✓ اتنزّل <b>'+$(name)+'</b> — '+H.fmtBytes(blob.size)+(note?'<br>'+note:'');
  return blob;
}
async function copyToNew(src,indices){
  const doc=await PDFDocument.create();
  const pages=await doc.copyPages(src,indices);
  pages.forEach(p=>doc.addPage(p));return doc;
}
function parsePages(spec,total){
  spec=String(spec||'').trim().toLowerCase();
  if(!spec||spec==='all'||spec==='الكل')return Array.from({length:total},(_,i)=>i);
  const out=[];
  for(const tok of spec.split(/[,\s]+/).filter(Boolean)){
    if(tok==='odd'||tok==='فردي'){for(let i=0;i<total;i+=2)out.push(i);continue}
    if(tok==='even'||tok==='زوجي'){for(let i=1;i<total;i+=2)out.push(i);continue}
    if(tok==='last'||tok==='الأخيرة'){out.push(total-1);continue}
    const m=/^(\d*)-(\d*)$/.exec(tok);
    if(m&&(m[1]||m[2])){
      let a=m[1]?+m[1]:1,b=m[2]?+m[2]:total;
      if(a>b)[a,b]=[b,a];
      for(let i=a;i<=b;i++){if(i<1||i>total)throw new Error('صفحة '+i+' خارج النطاق (الملف '+total+' صفحة)');out.push(i-1)}
      continue;
    }
    if(/^\d+$/.test(tok)){const i=+tok;if(i<1||i>total)throw new Error('صفحة '+i+' خارج النطاق (الملف '+total+' صفحة)');out.push(i-1);continue}
    throw new Error('صيغة صفحات غير مفهومة: '+tok+' — مثال: 1,3-5,last أو odd');
  }
  return[...new Set(out)];
}
const pagesField=(label,val)=>H.text(label||'الصفحات (مثال: 1,3-5 أو odd/even أو all)',val||'all');
function hexRgb(hex){const n=parseInt(hex.slice(1),16);return rgb(((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255)}
/* ختم نص على صفحة عبر Canvas — يدعم العربية (خطوط pdf-lib القياسية لا تدعمها) */
async function stampText(doc,page,text,o){
  text=String(text).slice(0,300);
  o=o||{};const size=o.size||14,scale=3;
  const cv=document.createElement('canvas');let ctx=cv.getContext('2d');
  const font=(o.bold?'700 ':'')+(size*scale)+'px system-ui,"Segoe UI",Tahoma,sans-serif';
  ctx.font=font;const tw=ctx.measureText(text).width;
  cv.width=Math.ceil(tw+8*scale);cv.height=Math.ceil(size*scale*1.5);
  ctx=cv.getContext('2d');ctx.font=font;ctx.fillStyle=o.color||'#000';
  ctx.textBaseline='middle';ctx.direction=/[\u0600-\u06FF]/.test(text)?'rtl':'ltr';
  ctx.fillText(text,4*scale,cv.height/2);
  const img=await doc.embedPng(await(await H.canvasBlob(cv,'image/png')).arrayBuffer());
  let w=cv.width/scale,h=cv.height/scale;const{width:pw,height:ph}=page.getSize(),m=o.margin==null?36:o.margin;
  if(w>pw*.96){h*=pw*.96/w;w=pw*.96}
  let x=o.x,y=o.y;
  if(x==null){const pos=o.pos||'bc';
    x=pos[1]==='l'?m:pos[1]==='r'?pw-m-w:(pw-w)/2;
    y=pos[0]==='t'?ph-m-h:pos[0]==='m'?(ph-h)/2:m;}
  page.drawImage(img,{x,y,width:w,height:h,opacity:o.opacity==null?1:o.opacity,
    rotate:o.rotate?degrees(o.rotate):undefined});
  return{w,h};
}
const posSelect=(label,val)=>H.select(label||'الموضع',[
  ['tl','أعلى يسار'],['tc','أعلى وسط'],['tr','أعلى يمين'],['ml','وسط يسار'],['mc','المنتصف'],
  ['mr','وسط يمين'],['bl','أسفل يسار'],['bc','أسفل وسط'],['br','أسفل يمين']],val||'bc');
async function openJs(bytes,password){
  if(!window.pdfjsLib)throw new Error('مكتبة pdf.js مش محملة');
  assertPdfBytes(bytes);
  return pdfjsLib.getDocument({data:bytes.slice(),password:password||undefined}).promise;
}
async function pageLines(jsPage){
  const tc=await jsPage.getTextContent(),rows=new Map();
  for(const it of tc.items){
    if(!('str'in it))continue;
    const y=Math.round(it.transform[5]/2)*2;
    if(!rows.has(y))rows.set(y,[]);
    rows.get(y).push(it);
  }
  return[...rows.entries()].sort((a,b)=>b[0]-a[0])
    .map(([,items])=>items.sort((a,b)=>a.transform[4]-b.transform[4]).map(i=>i.str).join(' ').replace(/\s+/g,' ').trim())
    .filter(Boolean);
}
async function allText(bytes,password,sep,onProgress){
  const js=await openJs(bytes,password);let pages=[];
  for(let i=1;i<=js.numPages;i++){pages.push((await pageLines(await js.getPage(i))).join('\n'));
    if(onProgress)onProgress(i,js.numPages)}
  return{js,pages,text:pages.join(sep==null?'\n\n':sep)};
}
async function renderCanvas(jsPage,scale){
  let vp=jsPage.getViewport({scale});
  if(vp.width*vp.height>60e6){ // سقف 60 ميجابكسل للكانفس الواحد
    scale*=Math.sqrt(60e6/(vp.width*vp.height));vp=jsPage.getViewport({scale});}
  const cv=document.createElement('canvas');cv.width=Math.ceil(vp.width);cv.height=Math.ceil(vp.height);
  const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);
  await jsPage.render({canvasContext:ctx,viewport:vp}).promise;
  return cv;
}
async function rasterizePdf(bytes,o){
  o=o||{};const js=await openJs(bytes,o.password);
  const doc=await PDFDocument.create();
  const idx=o.indices||Array.from({length:js.numPages},(_,i)=>i);
  for(const i of idx){
    const page=await js.getPage(i+1),vp=page.getViewport({scale:1});
    let cv=await renderCanvas(page,(o.dpi||150)/72);
    if(o.transform)cv=o.transform(cv,i);
    const blob=await H.canvasBlob(cv,'image/jpeg',o.quality||0.85);
    const img=await doc.embedJpg(await blob.arrayBuffer());
    const p=doc.addPage([vp.width,vp.height]);
    p.drawImage(img,{x:0,y:0,width:vp.width,height:vp.height});
    if(o.onProgress)o.onProgress(i+1,idx.length);
  }
  return doc;
}
/* ---------- تحويل كتل نصية/HTML إلى PDF عبر Canvas ---------- */
const isAr=s=>/[\u0600-\u06FF]/.test(s);
function htmlToBlocks(html){
  const dom=new DOMParser().parseFromString(html,'text/html'),blocks=[];
  const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
  function walk(node){
    for(const el of node.children||[]){
      const tag=el.tagName.toLowerCase();
      if(['script','style','noscript','head'].includes(tag))continue;
      if(/^h[1-6]$/.test(tag)){const t=clean(el.textContent);if(t)blocks.push({t:'h',level:+tag[1],text:t})}
      else if(tag==='p'||tag==='blockquote'){const t=clean(el.textContent);if(t)blocks.push({t:tag==='p'?'p':'quote',text:t});
        el.querySelectorAll('img').forEach(im=>{
          if(/^data:image\//i.test(im.getAttribute('src')||''))blocks.push({t:'img',src:im.src})})}
      else if(tag==='li'){const t=clean(el.textContent);if(t)blocks.push({t:'li',text:t})}
      else if(tag==='pre'){const t=el.textContent.replace(/\n+$/,'');if(t.trim())blocks.push({t:'pre',text:t})}
      else if(tag==='img'){if(/^data:image\//i.test(el.getAttribute('src')||''))
        blocks.push({t:'img',src:el.src})}
      else if(tag==='hr')blocks.push({t:'hr'});
      else if(tag==='table'){
        const rows=[...el.querySelectorAll('tr')].map(tr=>[...tr.children].map(c=>clean(c.textContent)));
        if(rows.length)blocks.push({t:'table',rows});
      }
      else if(tag==='ul'||tag==='ol')walk(el);
      else if(el.children.length)walk(el);
      else{const t=clean(el.textContent);if(t)blocks.push({t:'p',text:t})}
    }
  }
  walk(dom.body);
  return blocks;
}
async function blocksToPdf(blocks,o){
  o=o||{};const[PW,PH]=o.pageSize||PAGES.A4,S=2,W=Math.round(PW*S),Hh=Math.round(PH*S);
  const M=(o.margin||48)*S,baseSize=(o.fontSize||13)*S;
  const pages=[];let cv,ctx,y;
  const newPage=()=>{if(pages.length>=2000)throw new Error('المستند الناتج ضخم جدًا (أكثر من 2000 صفحة)');
    cv=document.createElement('canvas');cv.width=W;cv.height=Hh;ctx=cv.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,W,Hh);y=M;pages.push(cv)};
  const setFont=(size,bold,mono)=>ctx.font=(bold?'700 ':'')+size+'px '+
    (mono?'ui-monospace,Consolas,monospace':'system-ui,"Segoe UI",Tahoma,sans-serif');
  function wrap(text,size,bold,mono,maxW){
    setFont(size,bold,mono);const lines=[];
    for(const para of String(text).split('\n')){
      const words=para.split(/\s+/).filter(Boolean);let cur='';
      if(!words.length){lines.push('');continue}
      for(const w of words){const t=cur?cur+' '+w:w;
        if(ctx.measureText(t).width>maxW&&cur){lines.push(cur);cur=w}else cur=t}
      if(cur)lines.push(cur);
    }
    return lines;
  }
  function drawLines(lines,size,bold,mono,color,indent){
    const lh=size*1.55;
    for(const ln of lines){
      if(y+lh>Hh-M)newPage();
      setFont(size,bold,mono);ctx.fillStyle=color||'#111';ctx.textBaseline='top';
      const rtl=isAr(ln)&&!mono;ctx.direction=rtl?'rtl':'ltr';
      ctx.textAlign=rtl?'right':'left';
      ctx.fillText(ln,rtl?W-M-(indent||0):M+(indent||0),y);
      y+=lh;
    }
  }
  newPage();
  if(o.title){drawLines(wrap(o.title,baseSize*1.7,true,false,W-2*M),baseSize*1.7,true,false,'#0b3d6e');y+=baseSize*.6}
  for(const b of blocks){
    if(b.t==='pagebreak'){newPage();continue}
    if(b.t==='hr'){if(y+30>Hh-M)newPage();ctx.fillStyle='#c9d4df';ctx.fillRect(M,y+8,W-2*M,2);y+=30;continue}
    if(b.t==='h'){const size=baseSize*[1.9,1.6,1.35,1.18,1.05,1][b.level-1]||baseSize*1.2;
      y+=baseSize*.5;drawLines(wrap(b.text,size,true,false,W-2*M),size,true,false,'#0b3d6e');y+=baseSize*.35;continue}
    if(b.t==='p'){drawLines(wrap(b.text,baseSize,false,false,W-2*M),baseSize);y+=baseSize*.55;continue}
    if(b.t==='quote'){drawLines(wrap(b.text,baseSize,false,false,W-2*M-36),baseSize,false,false,'#444',36);y+=baseSize*.5;continue}
    if(b.t==='li'){const lines=wrap(b.text,baseSize,false,false,W-2*M-40);
      lines[0]=(isAr(b.text)?'• ':'• ')+lines[0];drawLines(lines,baseSize,false,false,'#111',28);y+=baseSize*.25;continue}
    if(b.t==='pre'){const size=baseSize*.82;
      for(const ln of b.text.split('\n'))drawLines([ln.slice(0,140)],size,false,true,'#222');
      y+=baseSize*.5;continue}
    if(b.t==='img'){
      if(!/^data:image\//i.test(b.src||''))continue; // لا صور خارجية
      try{
        const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=b.src});
        const maxW=W-2*M,maxH=Hh-2*M;
        let w=Math.min(maxW,img.naturalWidth*S),h=w*img.naturalHeight/img.naturalWidth;
        if(h>maxH){h=maxH;w=h*img.naturalWidth/img.naturalHeight}
        if(y+h>Hh-M)newPage();
        ctx.drawImage(img,(W-w)/2,y,w,h);y+=h+baseSize*.6;
      }catch(e){/* صورة تعذر تحميلها — تُتخطى */}
      continue;
    }
    if(b.t==='table'){
      const cols=Math.max(...b.rows.map(r=>r.length),1);
      const size=cols>6?baseSize*.72:baseSize*.88,colW=(W-2*M)/cols;
      b.rows.forEach((row,ri)=>{
        const cells=row.map(c=>wrap(String(c==null?'':c).slice(0,300),size,ri===0,false,colW-14));
        const rowH=Math.max(...cells.map(c=>c.length),1)*size*1.4+12;
        if(y+rowH>Hh-M){newPage()}
        if(ri===0){ctx.fillStyle='#eaf2fb';ctx.fillRect(M,y,W-2*M,rowH)}
        cells.forEach((lines,ci)=>{
          const rtl=isAr(row[ci]||'');
          lines.forEach((ln,li)=>{setFont(size,ri===0);ctx.fillStyle='#111';ctx.textBaseline='top';
            ctx.direction=rtl?'rtl':'ltr';ctx.textAlign=rtl?'right':'left';
            ctx.fillText(ln,rtl?M+colW*(ci+1)-7:M+colW*ci+7,y+6+li*size*1.4)});
        });
        ctx.strokeStyle='#c9d4df';ctx.strokeRect(M,y,W-2*M,rowH);
        for(let ci=1;ci<cols;ci++){ctx.beginPath();ctx.moveTo(M+colW*ci,y);ctx.lineTo(M+colW*ci,y+rowH);ctx.stroke()}
        y+=rowH;
      });
      y+=baseSize*.7;continue;
    }
  }
  const doc=await PDFDocument.create();
  if(o.title)doc.setTitle(o.title);
  for(const p of pages){
    const img=await doc.embedJpg(await(await H.canvasBlob(p,'image/jpeg',0.92)).arrayBuffer());
    const page=doc.addPage([PW,PH]);page.drawImage(img,{x:0,y:0,width:PW,height:PH});
  }
  return doc;
}
/* ---------- واجهات عامة ---------- */
function singleUI(root,label,controls,run,btnText,accept){
  let file=null;const out=H.out(),info=H.el('<div class="muted"></div>');
  root.append(H.drop(accept||'.pdf,application/pdf',false,label,fs=>{
      file=fs[0];info.textContent=file.name+' — '+H.fmtBytes(file.size);out.innerHTML=''}),info);
  (Array.isArray(controls)?controls:[controls]).forEach(c=>c&&root.append(c));
  root.append(H.row(H.btn(btnText||'تنفيذ وتنزيل',async()=>{
    if(!file)return H.toast('اختر ملف الأول');
    try{await run(file,out)}catch(e){err(out,e)}})),out);
  return{out,get file(){return file}};
}
function multiUI(root,label,controls,run,btnText,accept){
  let files=[];const out=H.out(),info=H.el('<div class="muted"></div>');
  root.append(H.drop(accept||'.pdf,application/pdf',true,label,fs=>{
      files=fs;info.textContent=files.length+' ملف: '+files.map(f=>f.name).join('، ');out.innerHTML=''}),info);
  (Array.isArray(controls)?controls:[controls]).forEach(c=>c&&root.append(c));
  root.append(H.row(H.btn(btnText||'تنفيذ وتنزيل',async()=>{
    if(!files.length)return H.toast('اختر ملفات الأول');
    try{await run(files,out)}catch(e){err(out,e)}})),out);
  return{out,get files(){return files}};
}
function table(rows){return '<table>'+rows.map((r,i)=>'<tr>'+r.map(c=>`<${i?'td':'th'}>${c}</${i?'td':'th'}>`).join('')+'</tr>').join('')+'</table>'}
const pageSizeSelect=(label,val)=>H.select(label||'حجم الصفحة',
  [['A4','A4'],['A5','A5'],['Letter','Letter'],['Legal','Legal']],val||'A4');
const TOOLS={};

/* ============ التحويل إلى PDF ============ */
function textInputUI(root,label,accept,controls,run,btnText){
  const area=H.area(label,'');
  let fileText=null,fileName='';
  root.append(H.drop(accept,false,'أو اسحب ملف',async fs=>{
      try{Core.validate.file(fs[0],{maxBytes:20*1024*1024});
        fileName=fs[0].name;fileText=await fs[0].text();area.querySelector('textarea').value=fileText;
        H.toast('اتحمّل '+fileName);
      }catch(e){H.toast(e.message)}}),area);
  (Array.isArray(controls)?controls:[controls]).forEach(c=>c&&root.append(c));
  const out=H.out();
  root.append(H.row(H.btn(btnText||'حوّل إلى PDF ونزّل',async()=>{
    try{await run(H.val(area),out,fileName)}catch(e){err(out,e)}})),out);
}
TOOLS['text-to-pdf']=root=>{
  const size=H.range('حجم الخط',10,22,13),ps=pageSizeSelect(),title=H.text('عنوان (اختياري)','');
  textInputUI(root,'النص','text/plain,.txt',[H.row(title,ps),size],async(text,out)=>{
    if(!text.trim())throw new Error('اكتب نص الأول');
    busy(out,'جارٍ التحويل…');
    const blocks=text.split(/\n\s*\n/).map(p=>({t:'p',text:p.replace(/\n/g,' ')}));
    const doc=await blocksToPdf(blocks,{fontSize:H.numVal(size),pageSize:PAGES[H.val(ps)],title:H.val(title)||undefined});
    await saveDownload(doc,'text.pdf',out,'العربية مدعومة (النص يُرسم بخط النظام).');
  });
};
TOOLS['html-to-pdf']=root=>{
  const size=H.range('حجم الخط الأساسي',10,20,13),ps=pageSizeSelect();
  textInputUI(root,'كود HTML','.html,.htm,text/html',[H.row(ps),size],async(html,out)=>{
    if(!html.trim())throw new Error('الصق HTML أو اسحب ملف');
    busy(out,'جارٍ التحويل…');
    const blocks=htmlToBlocks(html);
    if(!blocks.length)throw new Error('مفيش محتوى قابل للتحويل في الـ HTML');
    const doc=await blocksToPdf(blocks,{fontSize:H.numVal(size),pageSize:PAGES[H.val(ps)]});
    await saveDownload(doc,'html.pdf',out,blocks.length+' كتلة محتوى. التخطيط المعقد (CSS) يُبسَّط لنص منظم.');
  });
};
TOOLS['markdown-to-pdf']=root=>{
  const size=H.range('حجم الخط الأساسي',10,20,13),ps=pageSizeSelect();
  textInputUI(root,'Markdown','.md,.markdown,text/markdown',[H.row(ps),size],async(md,out)=>{
    if(!md.trim())throw new Error('اكتب Markdown الأول');
    busy(out,'جارٍ التحويل…');
    const html=marked.parse(md);
    const doc=await blocksToPdf(htmlToBlocks(html),{fontSize:H.numVal(size),pageSize:PAGES[H.val(ps)]});
    await saveDownload(doc,'markdown.pdf',out);
  });
};
TOOLS['docx-to-pdf']=root=>{
  const size=H.range('حجم الخط الأساسي',10,20,13),ps=pageSizeSelect();
  singleUI(root,'اسحب ملف Word ‏(.docx)',[H.row(ps),size],async(file,out)=>{
    busy(out,'جارٍ قراءة المستند…');
    Core.validate.file(file);
    await Core.files.assertType(file,['zip'],'DOCX'); // docx أرشيف ZIP أصلًا
    const res=await mammoth.convertToHtml({arrayBuffer:await file.arrayBuffer()});
    const blocks=htmlToBlocks(res.value);
    if(!blocks.length)throw new Error('المستند فاضي أو تعذرت قراءته');
    const doc=await blocksToPdf(blocks,{fontSize:H.numVal(size),pageSize:PAGES[H.val(ps)],title:base(file.name)});
    await saveDownload(doc,base(file.name)+'.pdf',out,
      blocks.length+' كتلة (عناوين/فقرات/جداول/صور).'+(res.messages.length?' تنبيهات تحويل: '+res.messages.length:''));
  },'حوّل إلى PDF','.docx');
};
TOOLS['xlsx-to-pdf']=root=>{
  const scope=H.select('الأوراق',[['all','كل الأوراق'],['first','أول ورقة بس']],'all');
  const orient=H.select('الاتجاه',[['portrait','عمودي A4'],['landscape','أفقي A4']],'landscape');
  singleUI(root,'اسحب ملف Excel ‏(.xlsx / .xls / .csv)',[H.row(scope,orient)],async(file,out)=>{
    busy(out,'جارٍ قراءة الجداول…');
    Core.validate.file(file);
    const xType=await Core.files.detectFile(file);
    // xlsx=zip، xls=ole، csv=unknown/text — ارفض الأنواع المعروفة الغلط فقط
    if(!['zip','ole','unknown','json'].includes(xType))
      throw new Error('الملف مش Excel/CSV فعليًا (المحتوى: '+xType+')');
    const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});
    const names=H.val(scope)==='all'?wb.SheetNames:wb.SheetNames.slice(0,1);
    const blocks=[];
    for(const name of names){
      const rows=XLSX.utils.sheet_to_json(wb.Sheets[name],{header:1,defval:'',raw:false});
      blocks.push({t:'h',level:2,text:name});
      if(rows.length)blocks.push({t:'table',rows:rows.map(r=>r.map(c=>String(c)))});
      else blocks.push({t:'p',text:'(ورقة فارغة)'});
      blocks.push({t:'pagebreak'});
    }
    if(blocks[blocks.length-1].t==='pagebreak')blocks.pop();
    const ps=H.val(orient)==='landscape'?[PAGES.A4[1],PAGES.A4[0]]:PAGES.A4;
    const doc=await blocksToPdf(blocks,{fontSize:12,pageSize:ps,title:base(file.name)});
    await saveDownload(doc,base(file.name)+'.pdf',out,names.length+' ورقة: '+names.join('، '));
  },'حوّل إلى PDF','.xlsx,.xls,.csv');
};
TOOLS['pptx-to-pdf']=root=>{
  singleUI(root,'اسحب ملف PowerPoint ‏(.pptx)',null,async(file,out)=>{
    busy(out,'جارٍ استخراج الشرائح…');
    Core.validate.file(file);
    await Core.files.assertType(file,['zip'],'PPTX'); // pptx أرشيف ZIP أصلًا
    const zip=await JSZip.loadAsync(file);
    Core.files.validateZipEntries(Object.values(zip.files));
    const slideNames=Object.keys(zip.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n))
      .sort((a,b)=>(+a.match(/\d+/)[0])-(+b.match(/\d+/)[0]));
    if(!slideNames.length)throw new Error('مفيش شرائح في الملف — تأكد إنه PPTX سليم');
    const blocks=[],parser=new DOMParser();
    for(let i=0;i<slideNames.length;i++){
      const name=slideNames[i];
      const xml=parser.parseFromString(await zip.file(name).async('string'),'text/xml');
      const paras=[...xml.getElementsByTagName('a:p')]
        .map(p=>[...p.getElementsByTagName('a:t')].map(t=>t.textContent).join('').trim()).filter(Boolean);
      blocks.push({t:'h',level:2,text:'شريحة '+(i+1)+(paras[0]?' — '+paras[0]:'')});
      paras.slice(1).forEach(t=>blocks.push({t:'li',text:t}));
      /* صور الشريحة عبر ملف العلاقات */
      try{
        const relName=name.replace('ppt/slides/','ppt/slides/_rels/')+'.rels';
        if(zip.file(relName)){
          const rels=parser.parseFromString(await zip.file(relName).async('string'),'text/xml');
          const map={};[...rels.getElementsByTagName('Relationship')].forEach(r=>map[r.getAttribute('Id')]=r.getAttribute('Target'));
          for(const blip of xml.getElementsByTagName('a:blip')){
            const target=map[blip.getAttribute('r:embed')];if(!target)continue;
            const path=('ppt/slides/'+target).split('/').reduce((acc,seg)=>{
              if(seg==='..')acc.pop();else if(seg!=='.')acc.push(seg);return acc},[]).join('/');
            const entry=zip.file(path);if(!entry)continue;
            const ext=path.split('.').pop().toLowerCase();
            const mime={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',bmp:'image/bmp'}[ext];
            if(!mime)continue;
            blocks.push({t:'img',src:'data:'+mime+';base64,'+await entry.async('base64')});
          }
        }
      }catch(e){/* صور اختيارية */}
      if(i<slideNames.length-1)blocks.push({t:'pagebreak'});
    }
    const doc=await blocksToPdf(blocks,{fontSize:14,title:base(file.name)});
    await saveDownload(doc,base(file.name)+'.pdf',out,
      slideNames.length+' شريحة (نص + صور). التخطيط الأصلي والأنيميشن لا يُنقلان.');
  },'حوّل إلى PDF','.pptx');
};
TOOLS['images-to-pdf']=root=>{
  const mode=H.select('حجم الصفحة',[['a4','A4 (الصورة تُحتوى)'],['fit','على قد الصورة'],['a4fill','A4 (ملء كامل)']],'a4');
  const margin=H.range('الهامش (نقطة)',0,72,24);
  multiUI(root,'اسحب الصور (JPG/PNG/WebP/GIF)',[H.row(mode),margin],async(files,out)=>{
    busy(out,'جارٍ التجميع…');
    const doc=await PDFDocument.create();let doneN=0;
    for(const f of files){
      busy(out,'جارٍ التجميع… '+(++doneN)+'/'+files.length+' — '+f.name);
      Core.validate.file(f);
      const type=await Core.files.detectFile(f);
      if(!['png','jpeg','gif','webp','bmp','xml/svg','unknown'].includes(type))
        throw new Error(f.name+': مش صورة فعليًا (المحتوى: '+type+')');
      let img,w,h;
      if(type==='jpeg'){img=await doc.embedJpg(await f.arrayBuffer());w=img.width;h=img.height}
      else if(type==='png'){img=await doc.embedPng(await f.arrayBuffer());w=img.width;h=img.height}
      else{const el=await H.loadImage(f);const cv=document.createElement('canvas');
        cv.width=el.naturalWidth;cv.height=el.naturalHeight;cv.getContext('2d').drawImage(el,0,0);
        img=await doc.embedPng(await(await H.canvasBlob(cv,'image/png')).arrayBuffer());w=cv.width;h=cv.height}
      const m=H.numVal(margin);
      if(H.val(mode)==='fit'){
        const scale=Math.min(1,1200/Math.max(w,h));
        const page=doc.addPage([w*scale+m*2,h*scale+m*2]);
        page.drawImage(img,{x:m,y:m,width:w*scale,height:h*scale});
      }else{
        const landscape=w>h,[pw,ph]=landscape?[PAGES.A4[1],PAGES.A4[0]]:PAGES.A4;
        const page=doc.addPage([pw,ph]);
        const s=H.val(mode)==='a4fill'?Math.max((pw-m*2)/w,(ph-m*2)/h):Math.min((pw-m*2)/w,(ph-m*2)/h);
        page.drawImage(img,{x:(pw-w*s)/2,y:(ph-h*s)/2,width:w*s,height:h*s});
      }
    }
    await saveDownload(doc,'images.pdf',out,files.length+' صورة في '+doc.getPageCount()+' صفحة.');
  },'اجمع في PDF','image/*');
};

/* ============ عمليات على الصفحات ============ */
TOOLS['pdf-merge']=root=>{
  let files=[];const out=H.out(),list=H.el('<div></div>');
  const render=()=>{
    list.innerHTML=files.length?'':'<span class="muted">لسه مفيش ملفات</span>';
    files.forEach((f,i)=>{
      const row=H.el('<div class="row" style="align-items:center;margin-bottom:6px"></div>');
      row.append(H.el('<span style="flex:1">'+(i+1)+'. '+$(f.name)+' <span class="muted">'+H.fmtBytes(f.size)+'</span></span>'),
        H.btn('↑',()=>{if(i>0){[files[i-1],files[i]]=[files[i],files[i-1]];render()}},'ghost'),
        H.btn('↓',()=>{if(i<files.length-1){[files[i+1],files[i]]=[files[i],files[i+1]];render()}},'ghost'),
        H.btn('✕',()=>{files.splice(i,1);render()},'danger'));
      list.append(row);
    });
  };
  root.append(H.drop('.pdf,application/pdf',true,'اسحب ملفات PDF للدمج (تقدر ترتبها بعدين)',fs=>{files=files.concat(fs);render()}),
    list,H.row(H.btn('ادمج ونزّل',async()=>{
      if(files.length<2)return H.toast('اختر ملفين على الأقل');
      try{busy(out,'جارٍ الدمج…');const doc=await PDFDocument.create();let total=0;
        let doneN=0;
        for(const f of files){busy(out,'جارٍ الدمج… '+(++doneN)+'/'+files.length+' — '+f.name);
          const src=await loadDoc(f);
          (await doc.copyPages(src,src.getPageIndices())).forEach(p=>doc.addPage(p));
          total+=src.getPageCount()}
        await saveDownload(doc,'merged.pdf',out,files.length+' ملف — '+total+' صفحة.');
      }catch(e){err(out,e)}
    })),out);
  render();
};
TOOLS['pdf-split']=root=>{
  const mode=H.select('طريقة التقسيم',[['ranges','نطاقات محددة (كل نطاق ملف)'],['each','كل صفحة ملف لوحدها'],['every','كل N صفحة']],'ranges');
  const spec=H.text('النطاقات (مثال: 1-3, 4-6, 7-)','1-2,3-');
  const nF=H.number('N (لو اخترت كل N)',2);
  singleUI(root,'اسحب PDF للتقسيم',[H.row(mode),H.row(spec,nF)],async(file,out)=>{
    busy(out,'جارٍ التقسيم…');
    const src=await loadDoc(file),total=src.getPageCount();let groups=[];
    if(H.val(mode)==='each')groups=Array.from({length:total},(_,i)=>[i]);
    else if(H.val(mode)==='every'){const n=Math.max(1,H.numVal(nF));
      for(let i=0;i<total;i+=n)groups.push(Array.from({length:Math.min(n,total-i)},(_,j)=>i+j))}
    else groups=H.val(spec).split(',').map(s=>parsePages(s.trim(),total)).filter(g=>g.length);
    if(!groups.length)throw new Error('مفيش نطاقات صالحة');
    if(groups.length===1){await saveDownload(await copyToNew(src,groups[0]),base(file.name)+'-part1.pdf',out);return}
    const zip=new JSZip();
    for(let i=0;i<groups.length;i++)
      zip.file(base(file.name)+'-part'+(i+1)+'.pdf',await saveBlob(await copyToNew(src,groups[i])));
    H.download(await zip.generateAsync({type:'blob'}),base(file.name)+'-split.zip');
    out.innerHTML='✓ اتقسم لـ '+groups.length+' ملف داخل ZIP.';
  },'قسّم ونزّل');
};
TOOLS['pdf-extract']=root=>{
  const spec=pagesField('الصفحات المطلوبة (مثال: 1,3-5,last)');
  singleUI(root,'اسحب PDF لاستخراج صفحات منه',[H.row(spec)],async(file,out)=>{
    const src=await loadDoc(file);
    const idx=parsePages(H.val(spec),src.getPageCount());
    await saveDownload(await copyToNew(src,idx),base(file.name)+'-extract.pdf',out,
      'استُخرجت '+idx.length+' صفحة: '+idx.map(i=>i+1).join(', '));
  },'استخرج ونزّل');
};
TOOLS['pdf-extract-odd-even']=root=>{
  const which=H.select('استخرج',[['odd','الصفحات الفردية'],['even','الصفحات الزوجية'],['both','الاتنين (ZIP)']],'odd');
  singleUI(root,'اسحب PDF',[H.row(which)],async(file,out)=>{
    const src=await loadDoc(file),total=src.getPageCount();
    const odd=parsePages('odd',total),even=parsePages('even',total);
    if(H.val(which)==='both'){
      const zip=new JSZip();
      zip.file(base(file.name)+'-odd.pdf',await saveBlob(await copyToNew(src,odd)));
      if(even.length)zip.file(base(file.name)+'-even.pdf',await saveBlob(await copyToNew(src,even)));
      H.download(await zip.generateAsync({type:'blob'}),base(file.name)+'-odd-even.zip');
      out.innerHTML='✓ فردي: '+odd.length+' صفحة — زوجي: '+even.length+' صفحة.';
    }else{
      const idx=H.val(which)==='odd'?odd:even;
      if(!idx.length)throw new Error('مفيش صفحات من النوع ده');
      await saveDownload(await copyToNew(src,idx),base(file.name)+'-'+H.val(which)+'.pdf',out,idx.length+' صفحة.');
    }
  },'استخرج ونزّل');
};
TOOLS['pdf-delete-pages']=root=>{
  const spec=pagesField('الصفحات اللي هتتحذف (مثال: 2,5-7)');
  singleUI(root,'اسحب PDF لحذف صفحات منه',[H.row(spec)],async(file,out)=>{
    const src=await loadDoc(file),total=src.getPageCount();
    const del=new Set(parsePages(H.val(spec),total));
    const keep=Array.from({length:total},(_,i)=>i).filter(i=>!del.has(i));
    if(!keep.length)throw new Error('مينفعش تحذف كل الصفحات');
    await saveDownload(await copyToNew(src,keep),base(file.name)+'-trimmed.pdf',out,
      'اتحذفت '+del.size+' وبقيت '+keep.length+' صفحة.');
  },'احذف ونزّل');
};
TOOLS['pdf-duplicate']=root=>{
  const spec=pagesField('الصفحات اللي هتتكرر');
  const mode=H.select('طريقة التكرار',[['after','نسخة بعد كل صفحة أصلية'],['append','النسخ في الآخر'],['whole','تكرار المستند كله N مرة']],'after');
  const times=H.number('عدد النسخ الإضافية / مرات التكرار',1);
  singleUI(root,'اسحب PDF',[H.row(spec),H.row(mode,times)],async(file,out)=>{
    const src=await loadDoc(file),total=src.getPageCount(),t=Math.max(1,Math.min(20,H.numVal(times)||1));
    let order=[];
    if(H.val(mode)==='whole'){for(let k=0;k<t;k++)order.push(...Array.from({length:total},(_,i)=>i))}
    else{
      const sel=new Set(parsePages(H.val(spec),total));
      if(H.val(mode)==='after'){for(let i=0;i<total;i++){order.push(i);if(sel.has(i))for(let k=0;k<t;k++)order.push(i)}}
      else{order=Array.from({length:total},(_,i)=>i);
        for(let k=0;k<t;k++)order.push(...[...sel].sort((a,b)=>a-b))}
    }
    await saveDownload(await copyToNew(src,order),base(file.name)+'-duplicated.pdf',out,
      total+' ← '+order.length+' صفحة.');
  },'كرّر ونزّل');
};
TOOLS['pdf-reverse']=root=>{
  singleUI(root,'اسحب PDF لعكس ترتيب صفحاته',null,async(file,out)=>{
    const src=await loadDoc(file);
    const order=src.getPageIndices().reverse();
    await saveDownload(await copyToNew(src,order),base(file.name)+'-reversed.pdf',out,order.length+' صفحة بالعكس.');
  },'اعكس ونزّل');
};
TOOLS['pdf-reorder']=root=>{
  const spec=H.text('الترتيب الجديد (مثال: 3,1,2 أو 5-1 للعكس الجزئي)','');
  singleUI(root,'اسحب PDF لإعادة ترتيب صفحاته',[H.row(spec),
    H.el('<p class="muted">اكتب أرقام الصفحات بالترتيب اللي عايزه. الصفحات اللي مش هتذكرها هتتحذف من الناتج — أو استخدم «منظّم الصفحات» للترتيب بالسحب والصور المصغرة.</p>')],
    async(file,out)=>{
      const src=await loadDoc(file),total=src.getPageCount();
      let order=[];
      for(const tok of H.val(spec).split(/[,\s]+/).filter(Boolean)){
        const m=/^(\d+)-(\d+)$/.exec(tok);
        if(m){const a=+m[1],b=+m[2],step=a<=b?1:-1;
          for(let i=a;step>0?i<=b:i>=b;i+=step){if(i<1||i>total)throw new Error('صفحة '+i+' خارج النطاق');order.push(i-1)}}
        else if(/^\d+$/.test(tok)){const i=+tok;if(i<1||i>total)throw new Error('صفحة '+i+' خارج النطاق');order.push(i-1)}
        else throw new Error('رمز غير مفهوم: '+tok);
      }
      if(!order.length)throw new Error('اكتب الترتيب الأول');
      await saveDownload(await copyToNew(src,order),base(file.name)+'-reordered.pdf',out,
        'الترتيب: '+order.map(i=>i+1).join(' ← '));
    },'رتّب ونزّل');
};
TOOLS['pdf-rotate']=root=>{
  const angle=H.select('زاوية التدوير',[['90','90° يمين'],['180','180°'],['270','90° شمال']],'90');
  const spec=pagesField('الصفحات');
  singleUI(root,'اسحب PDF لتدوير صفحاته',[H.row(angle),H.row(spec)],async(file,out)=>{
    const doc=await loadDoc(file);
    const idx=parsePages(H.val(spec),doc.getPageCount());
    idx.forEach(i=>{const p=doc.getPage(i);
      p.setRotation(degrees((p.getRotation().angle+ +H.val(angle))%360))});
    await saveDownload(doc,base(file.name)+'-rotated.pdf',out,'اتدوّرت '+idx.length+' صفحة بـ '+H.val(angle)+'°.');
  },'دوّر ونزّل');
};
TOOLS['pdf-interleave']=root=>{
  let A=null,B=null;const out=H.out(),info=H.el('<div class="muted"></div>');
  const revB=H.check('اعكس ترتيب الملف الثاني (للطباعة على الوجهين)',false);
  const mk=(lbl,set)=>H.drop('.pdf,application/pdf',false,lbl,fs=>{set(fs[0]);
    info.textContent=(A?A.name:'—')+'  +  '+(B?B.name:'—')});
  root.append(H.row(mk('الملف الأول (صفحات فردية)',f=>A=f),mk('الملف الثاني (صفحات زوجية)',f=>B=f)),info,
    H.el('<div class="checks"></div>'),
    H.row(H.btn('ادمج بالتناوب ونزّل',async()=>{
      if(!A||!B)return H.toast('اختر الملفين');
      try{busy(out,'جارٍ الدمج…');
        const da=await loadDoc(A),db=await loadDoc(B),doc=await PDFDocument.create();
        const pa=await doc.copyPages(da,da.getPageIndices());
        let pb=await doc.copyPages(db,db.getPageIndices());
        if(revB.querySelector('input').checked)pb=pb.reverse();
        const n=Math.max(pa.length,pb.length);
        for(let i=0;i<n;i++){if(pa[i])doc.addPage(pa[i]);if(pb[i])doc.addPage(pb[i])}
        await saveDownload(doc,'interleaved.pdf',out,pa.length+' + '+pb.length+' = '+doc.getPageCount()+' صفحة بالتناوب.');
      }catch(e){err(out,e)}
    })),out);
  root.querySelector('.checks').append(revB);
};
async function embedAll(doc,srcBytes){const src=await loadDoc(srcBytes);
  return doc.embedPdf(srcBytes,src.getPageIndices())}
function drawFit(page,emb,x,y,w,h){
  const s=Math.min(w/emb.width,h/emb.height);
  page.drawPage(emb,{x:x+(w-emb.width*s)/2,y:y+(h-emb.height*s)/2,width:emb.width*s,height:emb.height*s});
}
TOOLS['pdf-n-up']=root=>{
  const nF=H.select('صفحات في الورقة',[['2','2 (أفقي)'],['4','4 (2×2)'],['6','6 (2×3)'],['9','9 (3×3)'],['16','16 (4×4)']],'4');
  const gap=H.range('المسافة بين الصفحات (نقطة)',0,36,12);
  singleUI(root,'اسحب PDF',[H.row(nF),gap],async(file,out)=>{
    busy(out,'جارٍ التجميع…');
    const bytes=await bytesOf(file),src=await loadDoc(bytes),total=src.getPageCount();
    const grids={'2':[2,1],'4':[2,2],'6':[2,3],'9':[3,3],'16':[4,4]};
    const[cols,rows]=grids[H.val(nF)],per=cols*rows;
    const[pw,ph]=cols>rows?[PAGES.A4[1],PAGES.A4[0]]:PAGES.A4;
    const doc=await PDFDocument.create(),emb=await embedAll(doc,bytes),g=H.numVal(gap);
    const cw=(pw-g*(cols+1))/cols,ch=(ph-g*(rows+1))/rows;
    for(let s=0;s<total;s+=per){
      const page=doc.addPage([pw,ph]);
      for(let k=0;k<per&&s+k<total;k++){
        const c=k%cols,r=Math.floor(k/cols);
        drawFit(page,emb[s+k],g+c*(cw+g),ph-g-(r+1)*ch-r*g,cw,ch);
      }
    }
    await saveDownload(doc,base(file.name)+'-'+per+'up.pdf',out,total+' صفحة ← '+doc.getPageCount()+' ورقة.');
  },'جمّع ونزّل');
};
TOOLS['pdf-booklet']=root=>{
  singleUI(root,'اسحب PDF لعمل كتيّب (Booklet للطباعة والطي)',[
    H.el('<p class="muted">بيعيد ترتيب الصفحات 2 في ورقة A4 أفقية بترتيب الطي (Saddle-stitch): اطبع على الوجهين (قلب على الحافة القصيرة)، اطوِ من النص ودبّس.</p>')],
    async(file,out)=>{
      busy(out,'جارٍ فرض الصفحات…');
      const bytes=await bytesOf(file),src=await loadDoc(bytes),total=src.getPageCount();
      const n=Math.ceil(total/4)*4,doc=await PDFDocument.create(),emb=await embedAll(doc,bytes);
      const[pw,ph]=[PAGES.A4[1],PAGES.A4[0]],half=pw/2;
      const order=[];
      for(let i=0;i<n/4;i++)order.push([n-1-2*i,2*i],[2*i+1,n-2-2*i]);
      for(const[left,right]of order){
        const page=doc.addPage([pw,ph]);
        if(left<total)drawFit(page,emb[left],18,18,half-36,ph-36);
        if(right<total)drawFit(page,emb[right],half+18,18,half-36,ph-36);
      }
      await saveDownload(doc,base(file.name)+'-booklet.pdf',out,
        total+' صفحة ← '+doc.getPageCount()+' وجه ورقة'+(n>total?' (أُضيفت '+(n-total)+' صفحة فارغة للإكمال)':'')+'.');
    },'اعمل الكتيّب ونزّل');
};
TOOLS['pdf-crop']=root=>{
  const t=H.number('قص من أعلى (نقطة)',36),b=H.number('قص من أسفل',36),
        l=H.number('قص من يسار',36),r=H.number('قص من يمين',36);
  const spec=pagesField('الصفحات');
  singleUI(root,'اسحب PDF لقص هوامشه',[H.row(t,b),H.row(l,r),H.row(spec),
    H.el('<p class="muted">72 نقطة = بوصة. القص بيغيّر منطقة العرض (CropBox) — المحتوى براها بيختفي من العرض والطباعة.</p>')],
    async(file,out)=>{
      const doc=await loadDoc(file),idx=parsePages(H.val(spec),doc.getPageCount());
      idx.forEach(i=>{const p=doc.getPage(i),{width:w,height:h}=p.getSize();
        const x=H.numVal(l),y=H.numVal(b),nw=w-H.numVal(l)-H.numVal(r),nh=h-H.numVal(t)-H.numVal(b);
        if(nw<36||nh<36)throw new Error('القص كبير زيادة — الصفحة هتختفي');
        p.setCropBox(x,y,nw,nh);p.setMediaBox(x,y,nw,nh)});
      await saveDownload(doc,base(file.name)+'-cropped.pdf',out,'اتقصت '+idx.length+' صفحة.');
    },'قص ونزّل');
};
TOOLS['pdf-margins']=root=>{
  const m=H.range('الهامش المضاف حول كل صفحة (نقطة)',12,144,48);
  const bg=H.color('لون الخلفية','#ffffff');
  singleUI(root,'اسحب PDF لإضافة هوامش',[m,H.row(bg)],async(file,out)=>{
    busy(out,'جارٍ العمل…');
    const bytes=await bytesOf(file),src=await loadDoc(bytes);
    const doc=await PDFDocument.create(),emb=await embedAll(doc,bytes),mm=H.numVal(m);
    emb.forEach(e=>{
      const page=doc.addPage([e.width+mm*2,e.height+mm*2]);
      page.drawRectangle({x:0,y:0,width:e.width+mm*2,height:e.height+mm*2,color:hexRgb(H.val(bg))});
      page.drawPage(e,{x:mm,y:mm,width:e.width,height:e.height});
    });
    await saveDownload(doc,base(file.name)+'-margins.pdf',out,'أُضيف هامش '+mm+' نقطة حول '+emb.length+' صفحة (المحتوى بحجمه الأصلي).');
  },'أضف ونزّل');
};
TOOLS['pdf-resize']=root=>{
  const ps=pageSizeSelect('الحجم الجديد'),land=H.check('أفقي (Landscape)',false);
  const mode=H.select('طريقة الملاءمة',[['fit','احتواء (بدون تشويه)'],['stretch','تمديد لملء الصفحة'],['center','الحجم الأصلي في المنتصف']],'fit');
  singleUI(root,'اسحب PDF لتغيير حجم صفحاته',[H.row(ps,mode),H.el('<div class="checks"></div>')],async(file,out)=>{
    busy(out,'جارٍ تغيير الحجم…');
    const bytes=await bytesOf(file),doc=await PDFDocument.create(),emb=await embedAll(doc,bytes);
    let[pw,ph]=PAGES[H.val(ps)];if(land.querySelector('input').checked)[pw,ph]=[ph,pw];
    emb.forEach(e=>{
      const page=doc.addPage([pw,ph]);
      if(H.val(mode)==='stretch')page.drawPage(e,{x:0,y:0,width:pw,height:ph});
      else if(H.val(mode)==='center')page.drawPage(e,{x:(pw-e.width)/2,y:(ph-e.height)/2,width:e.width,height:e.height});
      else drawFit(page,e,0,0,pw,ph);
    });
    await saveDownload(doc,base(file.name)+'-'+H.val(ps)+'.pdf',out,emb.length+' صفحة ← '+H.val(ps)+(land.querySelector('input').checked?' أفقي':'')+'.');
  },'غيّر الحجم ونزّل');
  root.querySelector('.checks').append(land);
};

/* ============ أختام وإضافات على الصفحات ============ */
function stampTool(root,o){
  /* o: {label, controls, text(pageIdx,total,file)->string, pos, size, color, btn, suffix} */
  singleUI(root,o.label,o.controls,async(file,out)=>{
    busy(out,'جارٍ الختم…');
    const doc=await loadDoc(file),total=doc.getPageCount();
    const idx=o.pages?o.pages(total):doc.getPageIndices();
    for(const i of idx){
      const text=o.text(i,total,file);
      if(text)await stampText(doc,doc.getPage(i),text,
        {pos:H.val(o.pos),size:H.numVal(o.size),color:H.val(o.color),bold:o.bold,opacity:o.opacity?o.opacity():1});
    }
    await saveDownload(doc,base(file.name)+o.suffix+'.pdf',out,'اتختمت '+idx.length+' صفحة.');
  },o.btn);
}
TOOLS['pdf-page-numbers']=root=>{
  const fmt=H.text('الصيغة — {n} الرقم، {total} الإجمالي','صفحة {n} من {total}');
  const start=H.number('ابدأ الترقيم من',1),pos=posSelect('الموضع','bc'),
        size=H.range('حجم الخط',8,24,12),color=H.color('اللون','#333333'),spec=pagesField('الصفحات المرقّمة');
  stampTool(root,{label:'اسحب PDF لترقيم صفحاته',controls:[H.row(fmt,start),H.row(pos,color),size,H.row(spec)],
    pos,size,color,suffix:'-numbered',btn:'رقّم ونزّل',
    pages:t=>parsePages(H.val(spec),t),
    text:(i,total)=>H.val(fmt).replaceAll('{n}',String((H.numVal(start)||1)+i)).replaceAll('{total}',String(total))});
};
TOOLS['pdf-header-footer']=root=>{
  const head=H.text('الترويسة (أعلى) — {page} {total} {date} {title}','{title}');
  const foot=H.text('التذييل (أسفل)','صفحة {page} من {total}');
  const size=H.range('حجم الخط',8,20,11),color=H.color('اللون','#555555');
  const align=H.select('المحاذاة',[['c','وسط'],['l','يسار'],['r','يمين']],'c');
  singleUI(root,'اسحب PDF لإضافة ترويسة وتذييل',[H.row(head),H.row(foot),H.row(align,color),size],
    async(file,out)=>{
      busy(out,'جارٍ العمل…');
      const doc=await loadDoc(file),total=doc.getPageCount();
      const fill=(s,i)=>s.replaceAll('{page}',String(i+1)).replaceAll('{total}',String(total))
        .replaceAll('{date}',new Date().toLocaleDateString('ar-EG'))
        .replaceAll('{title}',doc.getTitle()||base(file.name));
      for(let i=0;i<total;i++){
        const p=doc.getPage(i);
        if(H.val(head).trim())await stampText(doc,p,fill(H.val(head),i),
          {pos:'t'+H.val(align),size:H.numVal(size),color:H.val(color),margin:24});
        if(H.val(foot).trim())await stampText(doc,p,fill(H.val(foot),i),
          {pos:'b'+H.val(align),size:H.numVal(size),color:H.val(color),margin:24});
      }
      await saveDownload(doc,base(file.name)+'-header-footer.pdf',out,total+' صفحة.');
    },'أضف ونزّل');
};
TOOLS['pdf-add-date']=root=>{
  const dateF=H.field('التاريخ','<input type="date" value="'+new Date().toISOString().slice(0,10)+'">');
  const fmt=H.select('الصيغة',[['ar','عربي (١٨ ديسمبر ٢٠٢٦)'],['iso','ISO ‏(2026-12-18)'],['dmy','18/12/2026']],'ar');
  const prefix=H.text('نص قبل التاريخ','التاريخ: ');
  const pos=posSelect('الموضع','tr'),size=H.range('حجم الخط',9,24,13),color=H.color('اللون','#111111');
  const spec=pagesField('الصفحات','1');
  stampTool(root,{label:'اسحب PDF لإضافة التاريخ',controls:[H.row(dateF,fmt),H.row(prefix,pos,color),size,H.row(spec)],
    pos,size,color,suffix:'-dated',btn:'أضف التاريخ ونزّل',
    pages:t=>parsePages(H.val(spec),t),
    text:()=>{const d=new Date(H.val(dateF)+'T12:00:00');
      const s=H.val(fmt)==='iso'?H.val(dateF):H.val(fmt)==='dmy'
        ?d.toLocaleDateString('en-GB'):d.toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'});
      return H.val(prefix)+s}});
};
TOOLS['pdf-bates']=root=>{
  const prefix=H.text('البادئة','CASE-'),start=H.number('ابدأ من',1),
        digits=H.number('عدد الخانات',6),pos=posSelect('الموضع','br'),
        size=H.range('حجم الخط',8,20,11),color=H.color('اللون','#000000');
  stampTool(root,{label:'اسحب PDF لترقيم Bates (ترقيم قانوني/أرشيفي)',
    controls:[H.row(prefix,start,digits),H.row(pos,color),size],
    pos,size,color,suffix:'-bates',btn:'رقّم Bates ونزّل',
    text:i=>H.val(prefix)+String((H.numVal(start)||1)+i).padStart(Math.max(1,H.numVal(digits)||6),'0')});
};
TOOLS['pdf-watermark']=root=>{
  let imgFile=null;const out=H.out();
  const text=H.text('نص العلامة المائية','سري — CONFIDENTIAL');
  const size=H.range('حجم الخط',24,120,64),opacity=H.range('الشفافية %',5,80,18);
  const angle=H.range('زاوية الميل',-60,60,-30),color=H.color('اللون','#2b7de0');
  const tile=H.check('تكرار العلامة على الصفحة (Tile)',false);
  const spec=pagesField('الصفحات');
  let file=null;const info=H.el('<div class="muted"></div>');
  root.append(H.drop('.pdf,application/pdf',false,'اسحب PDF',fs=>{file=fs[0];info.textContent=file.name}),info,
    H.drop('image/*',false,'اختياري: صورة علامة مائية بدل النص',fs=>{imgFile=fs[0];H.toast('صورة العلامة: '+imgFile.name)}),
    H.row(text,color),size,opacity,angle,H.row(spec),H.el('<div class="checks"></div>'),
    H.row(H.btn('أضف العلامة ونزّل',async()=>{
      if(!file)return H.toast('اختر PDF الأول');
      try{busy(out,'جارٍ العمل…');
        const doc=await loadDoc(file),idx=parsePages(H.val(spec),doc.getPageCount());
        const op=H.numVal(opacity)/100;
        for(const i of idx){
          const page=doc.getPage(i),{width:pw,height:ph}=page.getSize();
          if(imgFile){
            const el=await H.loadImage(imgFile),cv=document.createElement('canvas');
            cv.width=el.naturalWidth;cv.height=el.naturalHeight;cv.getContext('2d').drawImage(el,0,0);
            const img=await doc.embedPng(await(await H.canvasBlob(cv,'image/png')).arrayBuffer());
            const w=pw*.55,h=w*cv.height/cv.width;
            page.drawImage(img,{x:(pw-w)/2,y:(ph-h)/2,width:w,height:h,opacity:op,
              rotate:degrees(H.numVal(angle))});
          }else if(tile.querySelector('input').checked){
            for(let gx=0;gx<3;gx++)for(let gy=0;gy<4;gy++)
              await stampText(doc,page,H.val(text),{x:pw*gx/3+10,y:ph*gy/4+30,
                size:H.numVal(size)*.55,color:H.val(color),opacity:op,rotate:H.numVal(angle),bold:true});
          }else{
            await stampText(doc,page,H.val(text),{pos:'mc',size:H.numVal(size),
              color:H.val(color),opacity:op,rotate:H.numVal(angle),bold:true});
          }
        }
        await saveDownload(doc,base(file.name)+'-watermarked.pdf',out,'اتختمت '+idx.length+' صفحة.');
      }catch(e){err(out,e)}
    })),out);
  root.querySelector('.checks').append(tile);
};
TOOLS['pdf-watermark-remover']=root=>{
  const cover=H.check('تغطية منطقة بمستطيل أبيض (لو العلامة في مكان ثابت)',false);
  const cx=H.number('X % من اليسار',30),cy=H.number('Y % من الأسفل',40),
        cw=H.number('العرض %',40),ch=H.number('الارتفاع %',15);
  singleUI(root,'اسحب PDF لإزالة العلامة المائية',[H.el('<div class="checks"></div>'),H.row(cx,cy),H.row(cw,ch),
    H.el('<p class="muted">بصراحة: العلامة المرسومة داخل محتوى الصفحة نفسه لا يمكن فصلها برمجيًا بشكل موثوق. الأداة دي بتشيل العلامات اللي على هيئة تعليقات/Annotations وطبقات اختيارية (OCG)، واختياريًا بتغطي منطقة ثابتة. لو العلامة جزء من المحتوى، التغطية أو إعادة إنشاء المستند هما الحل.</p>')],
    async(file,out)=>{
      busy(out,'جارٍ الفحص والإزالة…');
      const doc=await loadDoc(file);let annots=0;
      doc.getPages().forEach(p=>{
        const a=p.node.get(PDFName.of('Annots'));
        if(a){try{annots+=a.size?a.size():0}catch(e){}p.node.delete(PDFName.of('Annots'))}
      });
      try{doc.catalog.delete(PDFName.of('OCProperties'))}catch(e){}
      if(cover.querySelector('input').checked){
        doc.getPages().forEach(p=>{const{width:w,height:h}=p.getSize();
          p.drawRectangle({x:w*H.numVal(cx)/100,y:h*H.numVal(cy)/100,
            width:w*H.numVal(cw)/100,height:h*H.numVal(ch)/100,color:rgb(1,1,1)})});
      }
      await saveDownload(doc,base(file.name)+'-cleaned.pdf',out,
        'أُزيلت التعليقات/العلامات التوضيحية ('+annots+') والطبقات الاختيارية'+
        (cover.querySelector('input').checked?' + تغطية المنطقة المحددة':'')+'.');
    },'نظّف ونزّل');
  root.querySelector('.checks').append(cover);
};
TOOLS['pdf-annotate']=root=>{
  const text=H.text('نص التعليق / الختم','ملاحظة مهمة');
  const kind=H.select('النوع',[['stamp','ختم نصي ظاهر على الصفحة'],['note','تعليق لاصق (Sticky Note)'],['highlight','تمييز بمستطيل شفاف']],'stamp');
  const pos=posSelect('الموضع','tr'),color=H.color('اللون','#d32f2f'),
        size=H.range('حجم الخط',10,36,16),spec=pagesField('الصفحات','1');
  singleUI(root,'اسحب PDF لإضافة تعليق',[H.row(text,kind),H.row(pos,color),size,H.row(spec)],
    async(file,out)=>{
      busy(out,'جارٍ العمل…');
      const doc=await loadDoc(file),idx=parsePages(H.val(spec),doc.getPageCount());
      for(const i of idx){
        const page=doc.getPage(i),{width:pw,height:ph}=page.getSize();
        if(H.val(kind)==='stamp'){
          await stampText(doc,page,H.val(text),{pos:H.val(pos),size:H.numVal(size),color:H.val(color),bold:true});
        }else if(H.val(kind)==='highlight'){
          const m=48,posV=H.val(pos);
          const x=posV[1]==='l'?m:posV[1]==='r'?pw-m-220:(pw-220)/2;
          const y=posV[0]==='t'?ph-m-28:posV[0]==='m'?ph/2:m;
          page.drawRectangle({x,y,width:220,height:28,color:hexRgb(H.val(color)),opacity:.35});
          await stampText(doc,page,H.val(text),{x:x+8,y:y+5,size:12,color:'#111111'});
        }else{
          const ctx=doc.context,m=48,posV=H.val(pos);
          const x=posV[1]==='l'?m:posV[1]==='r'?pw-m-24:pw/2;
          const y=posV[0]==='t'?ph-m-24:posV[0]==='m'?ph/2:m;
          const annot=ctx.flateStream('',{
            Type:PDFName.of('Annot'),Subtype:PDFName.of('Text'),
            Rect:ctx.obj([x,y,x+24,y+24]),
            Contents:PDFHexString.fromText(H.val(text)),Open:ctx.obj(true),
            C:ctx.obj([1,.85,.2]),Name:PDFName.of('Comment')});
          const ref=ctx.register(annot);
          const existing=page.node.get(PDFName.of('Annots'));
          if(existing&&existing.push)existing.push(ref);
          else page.node.set(PDFName.of('Annots'),ctx.obj([ref]));
        }
      }
      await saveDownload(doc,base(file.name)+'-annotated.pdf',out,'أُضيف التعليق على '+idx.length+' صفحة.');
    },'أضف التعليق ونزّل');
};

/* ============ ضغط / تسطيح / ألوان / تنظيف ============ */
TOOLS['pdf-compress']=root=>{
  const mode=H.select('طريقة الضغط',[
    ['resave','إعادة حفظ محسّنة (يحافظ على النص، ضغط محدود)'],
    ['raster','تصيير الصفحات كصور JPEG (ضغط قوي، يفقد النص)']],'resave');
  const dpi=H.range('الدقة DPI (للتصيير)',72,200,120);
  const q=H.range('جودة JPEG %',40,95,75);
  const strip=H.check('حذف البيانات الوصفية',true);
  singleUI(root,'اسحب PDF لضغطه',[H.row(mode),dpi,q,H.el('<div class="checks"></div>')],async(file,out)=>{
    busy(out,'جارٍ الضغط…');
    const bytes=await bytesOf(file);let doc;
    if(H.val(mode)==='raster'){
      doc=await rasterizePdf(bytes,{dpi:H.numVal(dpi),quality:H.numVal(q)/100,
        onProgress:(i,n)=>busy(out,'جارٍ تصيير صفحة '+i+' من '+n+'…')});
    }else{
      doc=await loadDoc(bytes);
      if(strip.querySelector('input').checked)stripMetadata(doc);
    }
    const blob=await saveBlob(doc);H.download(blob,base(file.name)+'-compressed.pdf');
    const pct=file.size?Math.round((1-blob.size/file.size)*100):0;
    out.innerHTML='✓ '+H.fmtBytes(file.size)+' ← <b>'+H.fmtBytes(blob.size)+'</b> ('+
      (pct>=0?'توفير '+pct+'%':'أكبر بـ '+(-pct)+'% — جرّب التصيير')+')';
  },'اضغط ونزّل');
  root.querySelector('.checks').append(strip);
};
function stripMetadata(doc){
  doc.setTitle('');doc.setAuthor('');doc.setSubject('');doc.setKeywords([]);
  doc.setProducer('');doc.setCreator('');
  try{doc.catalog.delete(PDFName.of('Metadata'))}catch(e){}
}
TOOLS['pdf-remove-metadata']=root=>{
  singleUI(root,'اسحب PDF لحذف بياناته الوصفية',[
    H.el('<p class="muted">بيتحذف: العنوان، المؤلف، الموضوع، الكلمات المفتاحية، المنتج، وبيانات XMP.</p>')],
    async(file,out)=>{
      const doc=await loadDoc(file);
      const before={t:doc.getTitle(),a:doc.getAuthor(),s:doc.getSubject(),p:doc.getProducer()};
      stripMetadata(doc);
      await saveDownload(doc,base(file.name)+'-no-metadata.pdf',out,
        'كان: عنوان «'+$(before.t||'—')+'»، مؤلف «'+$(before.a||'—')+'»، منتج «'+$(before.p||'—')+'» — كلها اتحذفت.');
    },'احذف ونزّل');
};
TOOLS['pdf-flatten']=root=>{
  const mode=H.select('طريقة التسطيح',[
    ['form','تسطيح حقول النماذج والتعليقات (يحافظ على النص)'],
    ['raster','تصيير كامل كصور (يسطّح كل شيء، يفقد النص)']],'form');
  const dpi=H.range('الدقة DPI (للتصيير)',100,250,170);
  singleUI(root,'اسحب PDF لتسطيحه',[H.row(mode),dpi],async(file,out)=>{
    busy(out,'جارٍ التسطيح…');
    const bytes=await bytesOf(file);let doc,note='';
    if(H.val(mode)==='raster'){
      doc=await rasterizePdf(bytes,{dpi:H.numVal(dpi),quality:.88,
        onProgress:(i,n)=>busy(out,'صفحة '+i+' من '+n+'…')});
      note='اتصيّرت كل الصفحات كصور — مفيش طبقات ولا حقول قابلة للتعديل.';
    }else{
      doc=await loadDoc(bytes);
      let fields=0;try{const form=doc.getForm();fields=form.getFields().length;form.flatten()}catch(e){}
      let annots=0;doc.getPages().forEach(p=>{const a=p.node.get(PDFName.of('Annots'));
        if(a){try{annots+=a.size?a.size():0}catch(e){}p.node.delete(PDFName.of('Annots'))}});
      note='اتسطّح '+fields+' حقل نموذج وأُزيل '+annots+' تعليق.';
    }
    await saveDownload(doc,base(file.name)+'-flattened.pdf',out,note);
  },'سطّح ونزّل');
};
TOOLS['pdf-color-space']=root=>{
  const mode=H.select('التحويل',[['gray','تدرج رمادي'],['bw','أبيض وأسود (عتبة)'],['invert','عكس الألوان']],'gray');
  const dpi=H.range('الدقة DPI',100,250,160);
  const thresh=H.range('عتبة الأبيض/الأسود',60,220,150);
  singleUI(root,'اسحب PDF لتحويل ألوانه',[H.row(mode),dpi,thresh,
    H.el('<p class="muted">التحويل بيتم بتصيير الصفحات (النص بيبقى صورة). مفيد للطباعة الرمادية وتقليل الحجم.</p>')],
    async(file,out)=>{
      busy(out,'جارٍ التحويل…');
      const doc=await rasterizePdf(await bytesOf(file),{dpi:H.numVal(dpi),quality:.88,
        onProgress:(i,n)=>busy(out,'صفحة '+i+' من '+n+'…'),
        transform:cv=>{
          const ctx=cv.getContext('2d'),img=ctx.getImageData(0,0,cv.width,cv.height),d=img.data;
          for(let i=0;i<d.length;i+=4){
            const g=.299*d[i]+.587*d[i+1]+.114*d[i+2];
            if(H.val(mode)==='gray'){d[i]=d[i+1]=d[i+2]=g}
            else if(H.val(mode)==='bw'){const v=g>H.numVal(thresh)?255:0;d[i]=d[i+1]=d[i+2]=v}
            else{d[i]=255-d[i];d[i+1]=255-d[i+1];d[i+2]=255-d[i+2]}
          }
          ctx.putImageData(img,0,0);return cv;
        }});
      await saveDownload(doc,base(file.name)+'-'+H.val(mode)+'.pdf',out,'اتحوّلت '+doc.getPageCount()+' صفحة.');
    },'حوّل ونزّل');
};
TOOLS['pdf-delete-blank']=root=>{
  const sens=H.range('حساسية اعتبار الصفحة فارغة (% محتوى مرئي)',0.05,3,0.4,0.05);
  singleUI(root,'اسحب PDF لحذف صفحاته الفارغة',[sens,
    H.el('<p class="muted">الفحص مزدوج: نص قابل للاستخراج + نسبة البكسلات غير البيضاء في تصيير مصغّر.</p>')],
    async(file,out)=>{
      busy(out,'جارٍ فحص الصفحات…');
      const bytes=await bytesOf(file),js=await openJs(bytes),blank=[];
      for(let i=1;i<=js.numPages;i++){
        busy(out,'فحص صفحة '+i+' من '+js.numPages+'…');
        const page=await js.getPage(i);
        const text=(await pageLines(page)).join('').trim();
        if(text.length>3)continue;
        const cv=await renderCanvas(page,.4),ctx=cv.getContext('2d');
        const d=ctx.getImageData(0,0,cv.width,cv.height).data;
        let dark=0;for(let p=0;p<d.length;p+=16)if(d[p]<235||d[p+1]<235||d[p+2]<235)dark++;
        const pct=dark/(d.length/16)*100;
        if(pct<H.numVal(sens))blank.push(i-1);
      }
      if(!blank.length){out.innerHTML='✓ مفيش صفحات فارغة ('+js.numPages+' صفحة كلها فيها محتوى).';return}
      if(blank.length===js.numPages){out.innerHTML='⚠ كل الصفحات شكلها فارغة — ما حذفناش حاجة.';return}
      const src=await loadDoc(bytes);
      const keep=src.getPageIndices().filter(i=>!blank.includes(i));
      await saveDownload(await copyToNew(src,keep),base(file.name)+'-no-blank.pdf',out,
        'اتحذفت '+blank.length+' صفحة فارغة: '+blank.map(i=>i+1).join(', ')+' — بقيت '+keep.length+'.');
    },'افحص واحذف ونزّل');
};
TOOLS['pdf-version']=root=>{
  const ver=H.select('إصدار PDF في الناتج',[['1.4','1.4'],['1.5','1.5'],['1.6','1.6'],['1.7','1.7'],['2.0','2.0']],'1.7');
  singleUI(root,'اسحب PDF لمعرفة/تغيير إصداره',[H.row(ver)],async(file,out)=>{
    const bytes=await bytesOf(file);
    const head=new TextDecoder('latin1').decode(bytes.slice(0,16));
    const m=/%PDF-(\d\.\d)/.exec(head);
    const doc=await loadDoc(bytes);
    const blob=await saveBlob(doc);
    const outBytes=new Uint8Array(await blob.arrayBuffer());
    const hdr=new TextEncoder().encode('%PDF-'+H.val(ver));
    outBytes.set(hdr,0);
    H.download(new Blob([outBytes],{type:'application/pdf'}),base(file.name)+'-v'+H.val(ver)+'.pdf');
    out.innerHTML='الإصدار الأصلي: <b>'+(m?m[1]:'غير معروف')+'</b> — الناتج: <b>'+H.val(ver)+'</b> ('+
      doc.getPageCount()+' صفحة).<br><span class="muted">ملحوظة: تغيير رقم الإصدار في الترويسة لا يحوّل الميزات الداخلية فعليًا — مفيد للتوافق مع أنظمة بتفحص الرقم.</span>';
  },'غيّر الإصدار ونزّل');
};

/* ============ استخراج وعرض ومعلومات ============ */
TOOLS['pdf-to-text']=root=>{
  const sep=H.check('فاصل بين الصفحات (--- صفحة N ---)',true);
  const out=H.out();let file=null,lastText='';const info=H.el('<div class="muted"></div>');
  root.append(H.drop('.pdf,application/pdf',false,'اسحب PDF لاستخراج نصه',fs=>{file=fs[0];info.textContent=file.name}),info,
    H.el('<div class="checks"></div>'),
    H.row(H.btn('استخرج النص',async()=>{
      if(!file)return H.toast('اختر ملف الأول');
      try{busy(out,'جارٍ الاستخراج…');
        const{pages}=await allText(await bytesOf(file),null,null,
          (i,n)=>busy(out,'جارٍ الاستخراج… صفحة '+i+' من '+n));
        lastText=pages.map((p,i)=>(sep.querySelector('input').checked?'--- صفحة '+(i+1)+' ---\n':'')+p).join('\n\n');
        const words=lastText.split(/\s+/).filter(Boolean).length;
        out.innerHTML='<div class="muted">'+pages.length+' صفحة — '+words.toLocaleString()+' كلمة</div>'+
          '<div style="white-space:pre-wrap">'+$(lastText.slice(0,20000))+'</div>'+
          (lastText.length>20000?'<div class="muted">… (المعاينة مقصوصة، التنزيل كامل)</div>':'');
        if(!lastText.replace(/---.*?---/g,'').trim())
          out.innerHTML+='<div class="err">⚠ مفيش نص قابل للاستخراج — الملف غالبًا صور ممسوحة (محتاج OCR).</div>';
      }catch(e){err(out,e)}
    }),H.btn('نسخ',()=>lastText&&H.copy(lastText),'ghost'),
    H.btn('تنزيل .txt',()=>lastText&&H.downloadText(lastText,base(file.name)+'.txt'),'ghost')),out);
  root.querySelector('.checks').append(sep);
};
TOOLS['pdf-to-html']=root=>{
  const mode=H.select('طريقة التحويل',[
    ['flow','نص متدفق (فقرات)'],['pos','مواضع دقيقة (absolute positioning)']],'flow');
  singleUI(root,'اسحب PDF لتحويله HTML',[H.row(mode)],async(file,out)=>{
    busy(out,'جارٍ التحويل…');
    const bytes=await bytesOf(file),js=await openJs(bytes);let body='';
    for(let i=1;i<=js.numPages;i++){
      const page=await js.getPage(i);
      if(H.val(mode)==='flow'){
        const lines=await pageLines(page);
        body+='<section><h2>صفحة '+i+'</h2>'+lines.map(l=>'<p>'+$(l)+'</p>').join('')+'</section>';
      }else{
        const vp=page.getViewport({scale:1}),tc=await page.getTextContent();
        body+='<section class="page" style="width:'+Math.round(vp.width)+'px;height:'+Math.round(vp.height)+'px">';
        for(const it of tc.items){
          if(!('str'in it)||!it.str.trim())continue;
          const fs=Math.hypot(it.transform[2],it.transform[3])||12;
          body+='<span style="left:'+it.transform[4].toFixed(1)+'px;top:'+(vp.height-it.transform[5]-fs).toFixed(1)+
            'px;font-size:'+fs.toFixed(1)+'px">'+$(it.str)+'</span>';
        }
        body+='</section>';
      }
    }
    const html='<!DOCTYPE html><html lang="ar"><head><meta charset="UTF-8"><title>'+$(base(file.name))+'</title>'+
      '<style>body{font-family:system-ui,Tahoma,sans-serif;margin:30px;line-height:1.7}'+
      'section{margin-bottom:40px}h2{color:#2b7de0}.page{position:relative;border:1px solid #ccc;background:#fff;margin:0 auto 30px}'+
      '.page span{position:absolute;white-space:pre}</style></head><body>'+body+'</body></html>';
    H.downloadText(html,base(file.name)+'.html','text/html');
    out.innerHTML='✓ اتحوّلت '+js.numPages+' صفحة إلى HTML ('+H.fmtBytes(html.length)+').';
    const fr=H.el('<iframe sandbox="" style="width:100%;height:420px;border:1px solid var(--border);border-radius:12px;background:#fff"></iframe>');
    fr.srcdoc=html;out.append(fr);
  },'حوّل ونزّل HTML');
};
function pagesToImages(root,fmt){
  const dpi=H.range('الدقة DPI',72,300,150);
  const q=H.range('الجودة %',50,100,90);
  const spec=pagesField('الصفحات');
  singleUI(root,'اسحب PDF لتحويل صفحاته إلى '+(fmt==='images'?'صور':fmt.toUpperCase()),
    [dpi,...(fmt==='png'?[]:[q]),H.row(spec)],async(file,out)=>{
      busy(out,'جارٍ التصيير…');
      const js=await openJs(await bytesOf(file));
      const idx=parsePages(H.val(spec),js.numPages);
      const type=fmt==='jpg'?'image/jpeg':fmt==='webp'?'image/webp':'image/png';
      const extName=fmt==='images'?'png':fmt;
      const make=async i=>{
        const cv=await renderCanvas(await js.getPage(i+1),H.numVal(dpi)/72);
        return H.canvasBlob(cv,type,H.numVal(q)/100);
      };
      if(idx.length===1){
        H.download(await make(idx[0]),base(file.name)+'-p'+(idx[0]+1)+'.'+extName);
        out.innerHTML='✓ اتنزّلت صفحة '+(idx[0]+1)+' بدقة '+H.numVal(dpi)+' DPI.';
      }else{
        const zip=new JSZip();
        for(const i of idx){busy(out,'صفحة '+(i+1)+' من '+js.numPages+'…');
          zip.file(base(file.name)+'-p'+String(i+1).padStart(3,'0')+'.'+extName,await make(i))}
        H.download(await zip.generateAsync({type:'blob'}),base(file.name)+'-images.zip');
        out.innerHTML='✓ '+idx.length+' صورة داخل ZIP بدقة '+H.numVal(dpi)+' DPI.';
      }
    },'حوّل ونزّل');
}
TOOLS['pdf-to-images']=root=>pagesToImages(root,'images');
TOOLS['pdf-to-jpg']=root=>pagesToImages(root,'jpg');
TOOLS['pdf-to-png']=root=>pagesToImages(root,'png');
TOOLS['pdf-to-webp']=root=>pagesToImages(root,'webp');
TOOLS['pdf-screenshot']=root=>{
  const pageF=H.number('رقم الصفحة',1),dpi=H.range('الدقة DPI',100,400,200);
  const fmt=H.select('الصيغة',[['png','PNG'],['jpg','JPG']],'png');
  singleUI(root,'اسحب PDF لالتقاط صفحة كصورة',[H.row(pageF,fmt),dpi],async(file,out)=>{
    busy(out,'جارٍ التصيير…');
    const js=await openJs(await bytesOf(file));
    const p=Math.max(1,Math.min(js.numPages,H.numVal(pageF)||1));
    const cv=await renderCanvas(await js.getPage(p),H.numVal(dpi)/72);
    cv.className='preview';out.innerHTML='<div class="muted">صفحة '+p+' من '+js.numPages+' — '+cv.width+'×'+cv.height+' بكسل</div>';
    out.append(cv,H.row(H.btn('تنزيل الصورة',async()=>
      H.download(await H.canvasBlob(cv,H.val(fmt)==='jpg'?'image/jpeg':'image/png',.92),
        base(file.name)+'-p'+p+'.'+H.val(fmt)))));
  },'التقط');
};
TOOLS['pdf-viewer']=root=>{
  let js=null,page=1,scale=1.2,file=null;
  const out=H.out(),canvasBox=H.el('<div style="text-align:center;overflow:auto"></div>');
  const pageIn=H.number('صفحة',1),info=H.el('<div class="muted"></div>');
  async function show(){
    if(!js)return;
    page=Math.max(1,Math.min(js.numPages,page));
    pageIn.querySelector('input').value=page;
    const cv=await renderCanvas(await js.getPage(page),scale);
    cv.className='preview';canvasBox.innerHTML='';canvasBox.append(cv);
    info.textContent=(file?file.name+' — ':'')+'صفحة '+page+' من '+js.numPages+' — تكبير '+Math.round(scale*100)+'%';
  }
  root.append(H.drop('.pdf,application/pdf',false,'اسحب PDF لعرضه',async fs=>{
      try{file=fs[0];busy(out,'جارٍ الفتح…');js=await openJs(await bytesOf(file));page=1;out.innerHTML='';await show()}
      catch(e){err(out,e)}}),
    H.row(H.btn('‹ السابق',()=>{page--;show()},'ghost'),pageIn,
      H.btn('التالي ›',()=>{page++;show()},'ghost'),
      H.btn('انتقل',()=>{page=H.numVal(pageIn)||1;show()},'ghost'),
      H.btn('تكبير +',()=>{scale=Math.min(4,scale*1.25);show()},'ghost'),
      H.btn('تصغير −',()=>{scale=Math.max(.3,scale/1.25);show()},'ghost'),
      H.btn('نص الصفحة',async()=>{if(js)out.innerHTML='<div style="white-space:pre-wrap">'+
        $((await pageLines(await js.getPage(page))).join('\n'))+'</div>'},'ghost'),
      H.btn('تنزيل الأصلي',()=>file&&H.download(file,file.name),'ghost')),
    info,canvasBox,out);
};
TOOLS['pdf-images']=root=>{
  singleUI(root,'اسحب PDF لاستخراج الصور المضمّنة فيه',[
    H.el('<p class="muted">بيستخرج الصور الأصلية المضمّنة (مش تصيير صفحات). JPEG وFlate مدعومان؛ JPX/JBIG2/CCITT بتتذكر في التقرير بدون استخراج.</p>')],
    async(file,out)=>{
      busy(out,'جارٍ فحص الصور المضمّنة…');
      const doc=await loadDoc(file),found=[],unsupported=[];
      for(const[ref,obj]of doc.context.indirectObjects.entries()){
        if(!obj||!obj.dict)continue;
        const subtype=obj.dict.get(PDFName.of('Subtype'));
        if(!subtype||subtype.toString()!=='/Image')continue;
        const w=obj.dict.get(PDFName.of('Width')),h=obj.dict.get(PDFName.of('Height'));
        const filter=obj.dict.get(PDFName.of('Filter'));
        const fName=filter?filter.toString():'';
        const cs=obj.dict.get(PDFName.of('ColorSpace'));
        const bpc=obj.dict.get(PDFName.of('BitsPerComponent'));
        const info={w:w?w.asNumber():0,h:h?h.asNumber():0,filter:fName,cs:cs?cs.toString():'',
          bpc:bpc?bpc.asNumber():8,size:obj.contents?obj.contents.length:0};
        try{
          if(fName.includes('DCTDecode')){
            found.push({...info,blob:new Blob([obj.contents],{type:'image/jpeg'}),ext:'jpg'});
          }else if(fName.includes('FlateDecode')||!fName){
            if(!info.w||!info.h||info.w*info.h>60e6)throw new Error('dims');
            const raw=decodePDFRawStream(obj).decode();
            const comps=info.cs.includes('Gray')?1:info.cs.includes('CMYK')?4:3;
            if(info.bpc!==8)throw new Error('bpc');
            const cv=document.createElement('canvas');cv.width=info.w;cv.height=info.h;
            const ctx=cv.getContext('2d'),img=ctx.createImageData(info.w,info.h);
            for(let p=0;p<info.w*info.h;p++){
              const s=p*comps,d=p*4;
              if(comps===1){img.data[d]=img.data[d+1]=img.data[d+2]=raw[s]}
              else if(comps===3){img.data[d]=raw[s];img.data[d+1]=raw[s+1];img.data[d+2]=raw[s+2]}
              else{img.data[d]=255-Math.min(255,raw[s]+raw[s+3]);
                img.data[d+1]=255-Math.min(255,raw[s+1]+raw[s+3]);
                img.data[d+2]=255-Math.min(255,raw[s+2]+raw[s+3])}
              img.data[d+3]=255;
            }
            ctx.putImageData(img,0,0);
            found.push({...info,blob:await H.canvasBlob(cv,'image/png'),ext:'png'});
          }else unsupported.push(info);
        }catch(e){unsupported.push(info)}
      }
      if(!found.length&&!unsupported.length){out.innerHTML='مفيش صور مضمّنة في الملف ده.';return}
      out.innerHTML='<b>'+found.length+' صورة مستخرجة</b>'+
        (unsupported.length?' — '+unsupported.length+' بصيغة غير مدعومة للاستخراج ('+
          unsupported.map(u=>u.filter+' '+u.w+'×'+u.h).join('، ')+')':'')+
        table([['#','الأبعاد','الفلتر','الحجم'],...found.map((f,i)=>[i+1,f.w+'×'+f.h,$(f.filter),H.fmtBytes(f.blob.size)])]);
      const thumbs=H.el('<div class="row" style="margin-top:10px"></div>');
      found.slice(0,24).forEach((f,i)=>{
        const img=H.el('<img class="preview" style="max-width:160px" alt="">');
        img.src=Core.resources.objectUrl(f.blob);img.title='صورة '+(i+1);
        img.onload=()=>Core.resources.revoke(img.src);
        img.onclick=()=>H.download(f.blob,'image-'+(i+1)+'.'+f.ext);
        thumbs.append(img);
      });
      out.append(thumbs,H.row(H.btn('تنزيل الكل ZIP',async()=>{
        const zip=new JSZip();
        found.forEach((f,i)=>zip.file('image-'+String(i+1).padStart(3,'0')+'.'+f.ext,f.blob));
        H.download(await zip.generateAsync({type:'blob'}),base(file.name)+'-images.zip');
      })));
    },'استخرج الصور');
};
TOOLS['pdf-word-counter']=root=>{
  singleUI(root,'اسحب PDF لعدّ كلماته',null,async(file,out)=>{
    busy(out,'جارٍ الاستخراج والعدّ…');
    const{pages,text}=await allText(await bytesOf(file),null,null,
      (i,n)=>busy(out,'جارٍ الاستخراج… صفحة '+i+' من '+n));
    const words=text.split(/\s+/).filter(Boolean);
    const chars=text.replace(/\s/g,'').length;
    const sentences=(text.match(/[.!?؟۔]+/g)||[]).length;
    const freq=new Map();
    words.forEach(w=>{const k=w.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
      if(k.length>2)freq.set(k,(freq.get(k)||0)+1)});
    const top=[...freq.entries()].sort((a,b)=>b[1]-a[1]).slice(0,20);
    out.innerHTML='<div class="big-num">'+words.length.toLocaleString()+' كلمة</div>'+
      table([['المقياس','القيمة'],['الصفحات',pages.length],['الكلمات',words.length.toLocaleString()],
        ['الأحرف (بدون مسافات)',chars.toLocaleString()],['الجمل تقريبًا',sentences],
        ['متوسط كلمات/صفحة',Math.round(words.length/Math.max(1,pages.length))],
        ['زمن قراءة تقريبي',Math.max(1,Math.round(words.length/200))+' دقيقة']])+
      (top.length?'<h3>الأكثر تكرارًا</h3>'+table([['الكلمة','التكرار'],...top.map(([w,c])=>[$(w),c])]):'')+
      '<div class="muted">كلمات كل صفحة: '+pages.map((p,i)=>(i+1)+':'+p.split(/\s+/).filter(Boolean).length).join(' · ')+'</div>';
  },'عدّ');
};
TOOLS['pdf-page-counter']=root=>{
  multiUI(root,'اسحب ملفات PDF لعدّ صفحاتها',null,async(files,out)=>{
    busy(out,'جارٍ العدّ…');const rows=[];let total=0;
    for(const f of files){
      try{const d=await loadDoc(f);rows.push([$(f.name),d.getPageCount(),H.fmtBytes(f.size)]);total+=d.getPageCount()}
      catch(e){rows.push([$(f.name),'<span class="err">تعذر الفتح</span>',H.fmtBytes(f.size)])}
    }
    out.innerHTML='<div class="big-num">'+total.toLocaleString()+' صفحة</div>'+
      table([['الملف','الصفحات','الحجم'],...rows]);
  },'عدّ الصفحات');
};
TOOLS['pdf-page-dimensions']=root=>{
  singleUI(root,'اسحب PDF لقياس صفحاته',null,async(file,out)=>{
    const doc=await loadDoc(file),rows=[],groups=new Map();
    doc.getPages().forEach((p,i)=>{
      const{width:w,height:h}=p.getSize(),rot=p.getRotation().angle;
      const key=Math.round(w)+'×'+Math.round(h);
      groups.set(key,(groups.get(key)||0)+1);
      rows.push([i+1,w.toFixed(1)+'×'+h.toFixed(1),(w/72).toFixed(2)+'×'+(h/72).toFixed(2)+'″',
        (w/72*25.4).toFixed(0)+'×'+(h/72*25.4).toFixed(0)+' مم',w>h?'أفقي':'عمودي',rot+'°']);
    });
    out.innerHTML='<div class="muted">الأحجام الموجودة: '+[...groups.entries()].map(([k,c])=>k+' pt × '+c).join(' · ')+
      ' (A4 = 595×842 pt)</div>'+table([['صفحة','نقطة (pt)','بوصة','مم','الاتجاه','التدوير'],...rows]);
  },'قِس');
};
function scanObjects(doc){
  const fonts=new Map(),types=new Map(),streams=[];
  let dicts=0;
  for(const[ref,obj]of doc.context.indirectObjects.entries()){
    if(!obj)continue;
    const dict=obj.dict||obj;
    if(dict&&dict.get){
      dicts++;
      const type=dict.get(PDFName.of('Type')),sub=dict.get(PDFName.of('Subtype'));
      const key=(type?type.toString():'')+(sub?' '+sub.toString():'');
      if(key.trim())types.set(key,(types.get(key)||0)+1);
      if(type&&type.toString()==='/Font'){
        const bf=dict.get(PDFName.of('BaseFont'));
        const name=bf?bf.toString().slice(1):'(بدون اسم)';
        let embedded=false;
        const fdRef=dict.get(PDFName.of('FontDescriptor'));
        if(fdRef){try{const fd=doc.context.lookup(fdRef);
          embedded=!!(fd.get(PDFName.of('FontFile'))||fd.get(PDFName.of('FontFile2'))||fd.get(PDFName.of('FontFile3')))}catch(e){}}
        fonts.set(name+'|'+(sub?sub.toString():''),{name,subtype:sub?sub.toString().slice(1):'',embedded});
      }
    }
    if(obj.contents)streams.push({size:obj.contents.length,
      subtype:dict&&dict.get&&dict.get(PDFName.of('Subtype'))?dict.get(PDFName.of('Subtype')).toString():'',
      type:dict&&dict.get&&dict.get(PDFName.of('Type'))?dict.get(PDFName.of('Type')).toString():''});
  }
  return{fonts:[...fonts.values()],types,streams,dicts,
    total:doc.context.indirectObjects.size};
}
TOOLS['pdf-fonts']=root=>{
  singleUI(root,'اسحب PDF لفحص خطوطه',null,async(file,out)=>{
    busy(out,'جارٍ الفحص…');
    const doc=await loadDoc(file),{fonts}=scanObjects(doc);
    if(!fonts.length){out.innerHTML='مفيش خطوط معرّفة — المحتوى غالبًا صور.';return}
    out.innerHTML='<b>'+fonts.length+' خط</b>'+table([['الخط','النوع','مضمّن؟'],
      ...fonts.map(f=>['<span class="mono">'+$(f.name)+'</span>',$(f.subtype),
        f.embedded?'✓ مضمّن':'⚠ غير مضمّن (يعتمد على خطوط النظام)'])]);
    out.append(H.row(H.btn('تنزيل قائمة الخطوط',()=>
      H.downloadText(fonts.map(f=>f.name+'\t'+f.subtype+'\t'+(f.embedded?'embedded':'not embedded')).join('\n'),'fonts.txt'),'ghost')));
  },'افحص الخطوط');
};
function attachmentsOf(doc){
  const result=[];
  try{
    const names=doc.catalog.get(PDFName.of('Names'));
    const namesDict=names?doc.context.lookup(names):null;
    const ef=namesDict?namesDict.get(PDFName.of('EmbeddedFiles')):null;
    const efDict=ef?doc.context.lookup(ef):null;
    const arr=efDict?efDict.get(PDFName.of('Names')):null;
    const arrObj=arr?doc.context.lookup(arr):null;
    if(arrObj&&arrObj.asArray){
      const items=arrObj.asArray();
      for(let i=0;i+1<items.length;i+=2){
        const nameObj=items[i],spec=doc.context.lookup(items[i+1]);
        const name=nameObj.decodeText?nameObj.decodeText():String(nameObj);
        let bytes=null,mime='';
        try{
          const efd=doc.context.lookup(spec.get(PDFName.of('EF')));
          const stream=doc.context.lookup(efd.get(PDFName.of('F'))||efd.get(PDFName.of('UF')));
          bytes=decodePDFRawStream(stream).decode();
          const params=stream.dict.get(PDFName.of('Params'));
          if(params){const p=doc.context.lookup(params);
            const s=p.get(PDFName.of('Size'));if(s)result.size=s.asNumber()}
        }catch(e){}
        result.push({name,bytes,size:bytes?bytes.length:0});
      }
    }
  }catch(e){}
  return result;
}
TOOLS['pdf-attachments']=root=>{
  let file=null,addFile=null;const out=H.out(),info=H.el('<div class="muted"></div>');
  root.append(H.drop('.pdf,application/pdf',false,'اسحب PDF لفحص مرفقاته',async fs=>{
      file=fs[0];info.textContent=file.name;
      try{busy(out,'جارٍ الفحص…');
        const doc=await loadDoc(file),atts=attachmentsOf(doc);
        out.innerHTML=atts.length?'<b>'+atts.length+' مرفق</b>'+table([['الاسم','الحجم'],
            ...atts.map(a=>['<span class="mono">'+$(a.name)+'</span>',a.bytes?H.fmtBytes(a.size):'تعذر الفك'])])
          :'مفيش مرفقات مضمّنة في الملف ده.';
        atts.forEach(a=>{if(a.bytes)out.append(H.row(H.btn('تنزيل '+a.name,
          ()=>H.download(new Blob([a.bytes]),a.name),'ghost')))});
      }catch(e){err(out,e)}}),info,
    H.drop('',false,'اختياري: ملف لإرفاقه داخل الـ PDF',fs=>{addFile=fs[0];H.toast('هيترفق: '+addFile.name)}),
    H.row(H.btn('أرفق ونزّل PDF',async()=>{
        if(!file||!addFile)return H.toast('اختر PDF والملف المرفق');
        try{const doc=await loadDoc(file);
          await doc.attach(await bytesOf(addFile),addFile.name,
            {mimeType:addFile.type||'application/octet-stream',description:'مرفق عبر أدواتي'});
          await saveDownload(doc,base(file.name)+'-with-attachment.pdf',out,'أُرفق '+$(addFile.name)+' ('+H.fmtBytes(addFile.size)+').');
        }catch(e){err(out,e)}
      }),
      H.btn('حذف كل المرفقات ونزّل',async()=>{
        if(!file)return H.toast('اختر PDF الأول');
        try{const doc=await loadDoc(file);
          const names=doc.catalog.get(PDFName.of('Names'));
          if(names){const nd=doc.context.lookup(names);nd.delete(PDFName.of('EmbeddedFiles'))}
          await saveDownload(doc,base(file.name)+'-no-attachments.pdf',out,'اتحذفت كل المرفقات المضمّنة.');
        }catch(e){err(out,e)}
      },'ghost')),out);
};
TOOLS['pdf-inspector']=root=>{
  singleUI(root,'اسحب PDF لفحصه بالكامل',null,async(file,out)=>{
    busy(out,'جارٍ الفحص…');
    const bytes=await bytesOf(file),doc=await loadDoc(bytes);
    const head=new TextDecoder('latin1').decode(bytes.slice(0,16));
    const ver=(/%PDF-(\d\.\d)/.exec(head)||[])[1]||'؟';
    const encrypted=!!(doc.context.trailerInfo&&doc.context.trailerInfo.Encrypt);
    let fields=[],annots=0;
    try{fields=doc.getForm().getFields().map(f=>f.getName()+' ('+f.constructor.name.replace('PDF','')+')')}catch(e){}
    doc.getPages().forEach(p=>{const a=p.node.get(PDFName.of('Annots'));
      if(a)try{annots+=a.size?a.size():0}catch(e){}});
    const atts=attachmentsOf(doc),{fonts}=scanObjects(doc);
    let outline=[];
    try{const js=await openJs(bytes);const ol=await js.getOutline().catch(()=>null);
      if(ol)outline=ol.map(o=>o.title)}catch(e){}
    const sizes=new Map();
    doc.getPages().forEach(p=>{const{width:w,height:h}=p.getSize();
      const k=Math.round(w)+'×'+Math.round(h);sizes.set(k,(sizes.get(k)||0)+1)});
    out.innerHTML=table([['الخاصية','القيمة'],
      ['الملف',$(file.name)+' — '+H.fmtBytes(file.size)],
      ['إصدار PDF',ver],['الصفحات',doc.getPageCount()],
      ['أحجام الصفحات',[...sizes.entries()].map(([k,c])=>k+' pt × '+c).join(' · ')],
      ['مشفر / محمي',encrypted?'نعم (فيه قاموس تشفير)':'لا'],
      ['العنوان',$(doc.getTitle()||'—')],['المؤلف',$(doc.getAuthor()||'—')],
      ['الموضوع',$(doc.getSubject()||'—')],['الكلمات المفتاحية',$(doc.getKeywords()||'—')],
      ['المنتج',$(doc.getProducer()||'—')],['المنشئ',$(doc.getCreator()||'—')],
      ['تاريخ الإنشاء',doc.getCreationDate()?doc.getCreationDate().toLocaleString('ar-EG'):'—'],
      ['آخر تعديل',doc.getModificationDate()?doc.getModificationDate().toLocaleString('ar-EG'):'—'],
      ['حقول نموذج',fields.length?fields.length+': '+$(fields.slice(0,10).join('، ')):'مفيش'],
      ['تعليقات/Annotations',annots],['مرفقات',atts.length?atts.map(a=>$(a.name)).join('، '):'مفيش'],
      ['خطوط',fonts.length?fonts.map(f=>$(f.name)).join('، '):'مفيش'],
      ['فهرس/Outline',outline.length?outline.map(t=>$(t)).join(' ← '):'مفيش']]);
    out.append(H.row(H.btn('تنزيل تقرير JSON',()=>H.downloadText(JSON.stringify({
      file:file.name,size:file.size,version:ver,pages:doc.getPageCount(),encrypted,
      title:doc.getTitle(),author:doc.getAuthor(),producer:doc.getProducer(),
      fields,annotations:annots,attachments:atts.map(a=>a.name),
      fonts:fonts.map(f=>f.name),outline},null,2),'pdf-inspector.json','application/json'),'ghost')));
  },'افحص');
};
TOOLS['pdf-structure']=root=>{
  singleUI(root,'اسحب PDF لتحليل بنيته الداخلية',null,async(file,out)=>{
    busy(out,'جارٍ التحليل…');
    const doc=await loadDoc(file),scan=scanObjects(doc);
    const catalogKeys=[];
    try{doc.catalog.entries().forEach(([k])=>catalogKeys.push(k.toString()))}catch(e){}
    const streamBytes=scan.streams.reduce((s,x)=>s+x.size,0);
    out.innerHTML=table([['المقياس','القيمة'],
      ['كائنات غير مباشرة (Indirect Objects)',scan.total],
      ['قواميس (Dicts)',scan.dicts],['تدفقات (Streams)',scan.streams.length],
      ['حجم التدفقات المضغوط',H.fmtBytes(streamBytes)],
      ['الصفحات',doc.getPageCount()],
      ['مفاتيح الكتالوج','<span class="mono">'+$(catalogKeys.join(' '))+'</span>']])+
      '<h3>الكائنات حسب النوع</h3>'+table([['النوع','العدد'],
        ...[...scan.types.entries()].sort((a,b)=>b[1]-a[1]).slice(0,30)
          .map(([k,c])=>['<span class="mono">'+$(k)+'</span>',c])]);
  },'حلّل البنية');
};
TOOLS['pdf-size-analyzer']=root=>{
  singleUI(root,'اسحب PDF لتحليل أين يذهب حجمه',null,async(file,out)=>{
    busy(out,'جارٍ التحليل…');
    const doc=await loadDoc(file),scan=scanObjects(doc);
    const byKind=new Map();
    scan.streams.forEach(s=>{
      const kind=s.subtype==='/Image'?'صور':s.type==='/ObjStm'?'كائنات مضغوطة (ObjStm)':
        s.type==='/XRef'?'جدول XRef':s.subtype==='/XML'?'بيانات XMP':'محتوى/خطوط/أخرى';
      const g=byKind.get(kind)||{n:0,size:0};g.n++;g.size+=s.size;byKind.set(kind,g);
    });
    const bar=pct=>'<div style="background:var(--surface-2);border-radius:6px;height:12px;min-width:110px"><div style="background:#2b7de0;height:12px;border-radius:6px;width:'+Math.min(100,pct).toFixed(1)+'%"></div></div>';
    const largest=[...scan.streams].sort((a,b)=>b.size-a.size).slice(0,10);
    out.innerHTML='<div class="big-num">'+H.fmtBytes(file.size)+'</div>'+
      '<div class="muted">'+doc.getPageCount()+' صفحة — متوسط '+H.fmtBytes(file.size/doc.getPageCount())+'/صفحة — '+
      scan.streams.length+' تدفق</div>'+
      table([['المكوّن','العدد','الحجم','النسبة',''],
        ...[...byKind.entries()].sort((a,b)=>b[1].size-a[1].size)
          .map(([k,g])=>[k,g.n,H.fmtBytes(g.size),(g.size/file.size*100).toFixed(1)+'%',bar(g.size/file.size*100)])])+
      '<h3>أكبر التدفقات</h3>'+table([['النوع','الحجم'],
        ...largest.map(s=>['<span class="mono">'+$(s.type+' '+s.subtype)+'</span>',H.fmtBytes(s.size)])])+
      '<p class="muted">لو الصور هي الأكبر، جرّب «ضغط PDF» بالتصيير. لو المحتوى/الخطوط، إعادة الحفظ المحسّنة أنسب.</p>';
  },'حلّل الحجم');
};
TOOLS['pdf-compare']=root=>{
  let A=null,B=null;const out=H.out(),info=H.el('<div class="muted"></div>');
  const mk=(lbl,set)=>H.drop('.pdf,application/pdf',false,lbl,fs=>{set(fs[0]);
    info.textContent=(A?A.name:'—')+'  ↔  '+(B?B.name:'—')});
  root.append(H.row(mk('الملف الأول',f=>A=f),mk('الملف الثاني',f=>B=f)),info,
    H.row(H.btn('قارن',async()=>{
      if(!A||!B)return H.toast('اختر الملفين');
      try{busy(out,'جارٍ المقارنة…');
        const[ba,bb]=await Promise.all([bytesOf(A),bytesOf(B)]);
        const[da,db]=await Promise.all([loadDoc(ba),loadDoc(bb)]);
        const[ta,tb]=await Promise.all([allText(ba),allText(bb)]);
        const pageRows=[];
        const n=Math.max(ta.pages.length,tb.pages.length);
        for(let i=0;i<n;i++){
          const pa=ta.pages[i]||'',pb=tb.pages[i]||'';
          pageRows.push([i+1,pa===pb?'✓ متطابقة':'✗ مختلفة',
            pa.split(/\s+/).filter(Boolean).length,pb.split(/\s+/).filter(Boolean).length]);
        }
        const setA=new Set(ta.text.split('\n').map(s=>s.trim()).filter(Boolean));
        const setB=new Set(tb.text.split('\n').map(s=>s.trim()).filter(Boolean));
        const onlyA=[...setA].filter(l=>!setB.has(l)),onlyB=[...setB].filter(l=>!setA.has(l));
        const identical=ba.length===bb.length&&ba.every((v,i)=>v===bb[i]);
        out.innerHTML='<div class="big-num" style="font-size:22px">'+
          (identical?'✓ الملفان متطابقان بايت ببايت':ta.text===tb.text?'النص متطابق (الملفات مختلفة بنيويًا)':'✗ فيه اختلافات')+'</div>'+
          table([['','الأول','الثاني'],['الاسم',$(A.name),$(B.name)],
            ['الحجم',H.fmtBytes(A.size),H.fmtBytes(B.size)],
            ['الصفحات',da.getPageCount(),db.getPageCount()],
            ['العنوان',$(da.getTitle()||'—'),$(db.getTitle()||'—')],
            ['الكلمات',ta.text.split(/\s+/).filter(Boolean).length,tb.text.split(/\s+/).filter(Boolean).length]])+
          '<h3>حسب الصفحة</h3>'+table([['صفحة','الحالة','كلمات أ','كلمات ب'],...pageRows])+
          (onlyA.length?'<div style="margin-top:10px"><span style="color:#ff8a80">أسطر في الأول بس ('+onlyA.length+'):</span><br>'+
            onlyA.slice(0,25).map(l=>'− '+$(l)).join('<br>')+'</div>':'')+
          (onlyB.length?'<div style="margin-top:10px"><span style="color:#8be08b">أسطر في الثاني بس ('+onlyB.length+'):</span><br>'+
            onlyB.slice(0,25).map(l=>'+ '+$(l)).join('<br>')+'</div>':'');
        out.append(H.row(H.btn('تنزيل تقرير المقارنة',()=>H.downloadText(
          'مقارنة PDF\n'+A.name+' ↔ '+B.name+'\n\nفي الأول بس:\n'+onlyA.join('\n')+
          '\n\nفي الثاني بس:\n'+onlyB.join('\n'),'pdf-compare.txt'),'ghost')));
      }catch(e){err(out,e)}
    })),out);
};

/* ============ محرر / منظّم / تنقيح / توقيع ============ */
TOOLS['pdf-editor']=root=>{
  let bytes=null,fileName='doc.pdf',page=1,js=null,clickPos=null;
  const out=H.out(),box=H.el('<div style="text-align:center;overflow:auto;cursor:crosshair"></div>');
  const text=H.text('النص اللي هتضيفه','نص جديد'),size=H.range('حجم الخط',10,48,18),
        color=H.color('اللون','#d32f2f');
  const info=H.el('<div class="muted">اسحب PDF، وبعدين اضغط على مكان في الصفحة واكتب النص واضغط «أضف هنا».</div>');
  async function show(){
    js=await openJs(bytes);page=Math.max(1,Math.min(js.numPages,page));
    const cv=await renderCanvas(await js.getPage(page),1.4);
    cv.className='preview';cv.style.maxWidth='100%';
    cv.onclick=e=>{const r=cv.getBoundingClientRect();
      clickPos={x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};
      info.textContent='الموضع المختار: '+Math.round(clickPos.x*100)+'% أفقي، '+Math.round(clickPos.y*100)+'% رأسي — صفحة '+page+' من '+js.numPages};
    box.innerHTML='';box.append(cv);
    info.textContent='صفحة '+page+' من '+js.numPages+' — اضغط على الصفحة لتحديد موضع الإضافة.';
  }
  const mutate=async fn=>{
    if(!bytes)return H.toast('افتح PDF الأول');
    try{const doc=await loadDoc(bytes);await fn(doc);
      bytes=new Uint8Array(await doc.save());clickPos=null;await show();
      H.toast('اتطبق التعديل ✓')}catch(e){err(out,e)}
  };
  root.append(H.drop('.pdf,application/pdf',false,'اسحب PDF لتحريره',async fs=>{
      try{fileName=fs[0].name;bytes=await bytesOf(fs[0]);page=1;await show()}catch(e){err(out,e)}}),
    H.row(text,color),size,
    H.row(H.btn('أضف النص هنا',()=>mutate(async doc=>{
        if(!clickPos)throw new Error('اضغط على الصفحة الأول لتحديد الموضع');
        const p=doc.getPage(page-1),{width:w,height:h}=p.getSize();
        await stampText(doc,p,H.val(text),{x:clickPos.x*w,y:h-clickPos.y*h-H.numVal(size),
          size:H.numVal(size),color:H.val(color),bold:true});
      })),
      H.btn('‹ السابق',()=>{page--;show()},'ghost'),
      H.btn('التالي ›',()=>{page++;show()},'ghost'),
      H.btn('تدوير الصفحة 90°',()=>mutate(doc=>{const p=doc.getPage(page-1);
        p.setRotation(degrees((p.getRotation().angle+90)%360))}),'ghost'),
      H.btn('حذف الصفحة',()=>mutate(doc=>{if(doc.getPageCount()<=1)throw new Error('مينفعش تحذف الصفحة الوحيدة');
        doc.removePage(page-1);page=Math.max(1,page-1)}),'danger'),
      H.btn('تنزيل المعدّل',()=>{if(bytes)H.download(new Blob([bytes],{type:'application/pdf'}),
        base(fileName)+'-edited.pdf')})),info,box,out);
};
TOOLS['pdf-organizer']=root=>{
  let bytes=null,fileName='doc.pdf',items=[];
  const out=H.out(),grid=H.el('<div class="row" style="align-items:flex-start"></div>');
  const info=H.el('<div class="muted">اسحب PDF — هتظهر صوره المصغرة وتقدر ترتب/تدوّر/تحذف.</div>');
  function render(){
    grid.innerHTML='';
    items.forEach((it,i)=>{
      const card=H.el('<div style="width:150px;text-align:center;background:var(--surface-2);border:1px solid '+
        (it.deleted?'#b3261e':'#26313e')+';border-radius:12px;padding:8px;opacity:'+(it.deleted?.45:1)+'"></div>');
      const img=H.el('<img style="width:100%;border-radius:8px" alt="">');img.src=it.thumb;
      card.append(img,H.el('<div class="muted">صفحة '+(it.idx+1)+(it.rot?' — '+it.rot+'°':'')+(it.deleted?' — محذوفة':'')+'</div>'),
        H.row(H.btn('←',()=>{if(i<items.length-1){[items[i+1],items[i]]=[items[i],items[i+1]];render()}},'ghost'),
              H.btn('→',()=>{if(i>0){[items[i-1],items[i]]=[items[i],items[i-1]];render()}},'ghost')),
        H.row(H.btn('⟳',()=>{it.rot=(it.rot+90)%360;render()},'ghost'),
              H.btn(it.deleted?'استرجع':'حذف',()=>{it.deleted=!it.deleted;render()},it.deleted?'ghost':'danger')));
      grid.append(card);
    });
    info.textContent=items.filter(i=>!i.deleted).length+' صفحة هتفضل من '+items.length;
  }
  root.append(H.drop('.pdf,application/pdf',false,'اسحب PDF لتنظيم صفحاته',async fs=>{
      try{fileName=fs[0].name;bytes=await bytesOf(fs[0]);
        busy(out,'جارٍ عمل الصور المصغرة…');
        const js=await openJs(bytes);items=[];
        for(let i=1;i<=js.numPages;i++){
          busy(out,'جارٍ عمل الصور المصغرة… '+i+' من '+js.numPages);
          const cv=await renderCanvas(await js.getPage(i),.35);
          items.push({idx:i-1,rot:0,deleted:false,thumb:cv.toDataURL('image/jpeg',.7)});
        }
        out.innerHTML='';render();
      }catch(e){err(out,e)}}),
    H.row(H.btn('تنزيل بالترتيب الجديد',async()=>{
      if(!bytes)return H.toast('افتح PDF الأول');
      try{const keep=items.filter(i=>!i.deleted);
        if(!keep.length)throw new Error('كل الصفحات محذوفة');
        const src=await loadDoc(bytes),doc=await copyToNew(src,keep.map(i=>i.idx));
        keep.forEach((it,i)=>{if(it.rot){const p=doc.getPage(i);
          p.setRotation(degrees((p.getRotation().angle+it.rot)%360))}});
        await saveDownload(doc,base(fileName)+'-organized.pdf',out,keep.length+' صفحة بالترتيب الجديد.');
      }catch(e){err(out,e)}
    })),info,grid,out);
};
TOOLS['pdf-redact']=root=>{
  let bytes=null,fileName='doc.pdf',page=1,js=null,rects=[]; /* {page,x,y,w,h} نسبية */
  const out=H.out(),wrap=H.el('<div style="position:relative;display:inline-block;max-width:100%"></div>');
  const box=H.el('<div style="text-align:center;overflow:auto"></div>');box.append(wrap);
  const info=H.el('<div class="muted">اسحب PDF، وبعدين اسحب بالماوس/اللمس فوق أي منطقة عايز تحجبها.</div>');
  async function show(){
    js=await openJs(bytes);page=Math.max(1,Math.min(js.numPages,page));
    const cv=await renderCanvas(await js.getPage(page),1.4);
    cv.className='preview';cv.style.maxWidth='100%';cv.style.display='block';
    wrap.innerHTML='';wrap.append(cv);
    rects.filter(r=>r.page===page-1).forEach(r=>{
      const d=H.el('<div style="position:absolute;background:rgba(0,0,0,.88);border:2px solid #d32f2f"></div>');
      d.style.left=r.x*100+'%';d.style.top=r.y*100+'%';d.style.width=r.w*100+'%';d.style.height=r.h*100+'%';
      wrap.append(d);
    });
    let start=null,cur=null;
    cv.onpointerdown=e=>{const b=cv.getBoundingClientRect();
      start={x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height};
      cur=H.el('<div style="position:absolute;background:rgba(211,47,47,.4);border:2px dashed #d32f2f"></div>');
      wrap.append(cur);cv.setPointerCapture(e.pointerId)};
    cv.onpointermove=e=>{if(!start)return;const b=cv.getBoundingClientRect();
      const x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;
      cur.style.left=Math.min(start.x,x)*100+'%';cur.style.top=Math.min(start.y,y)*100+'%';
      cur.style.width=Math.abs(x-start.x)*100+'%';cur.style.height=Math.abs(y-start.y)*100+'%'};
    cv.onpointerup=e=>{if(!start)return;const b=cv.getBoundingClientRect();
      const x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;
      const r={page:page-1,x:Math.min(start.x,x),y:Math.min(start.y,y),
        w:Math.abs(x-start.x),h:Math.abs(y-start.y)};
      start=null;
      if(r.w>.01&&r.h>.005){rects.push(r);info.textContent=rects.length+' منطقة محجوبة — كمّل أو طبّق التنقيح.'}
      show()};
    info.textContent='صفحة '+page+' من '+js.numPages+' — مناطق محجوبة: '+rects.length;
  }
  root.append(H.drop('.pdf,application/pdf',false,'اسحب PDF لتنقيحه (حجب معلومات)',async fs=>{
      try{fileName=fs[0].name;bytes=await bytesOf(fs[0]);page=1;rects=[];await show()}catch(e){err(out,e)}}),
    H.row(H.btn('‹ السابق',()=>{page--;show()},'ghost'),H.btn('التالي ›',()=>{page++;show()},'ghost'),
      H.btn('تراجع عن آخر منطقة',()=>{rects.pop();show()},'ghost'),
      H.btn('مسح الكل',()=>{rects=[];show()},'danger'),
      H.btn('طبّق التنقيح ونزّل',async()=>{
        if(!bytes)return H.toast('افتح PDF الأول');
        if(!rects.length)return H.toast('حدد منطقة واحدة على الأقل');
        try{busy(out,'جارٍ التنقيح الآمن…');
          /* الصفحات المتأثرة تُصيَّر كصور مع حرق الحجب — النص المحجوب يختفي فعليًا */
          const affected=new Set(rects.map(r=>r.page));
          const src=await loadDoc(bytes),doc=await PDFDocument.create();
          const jsDoc=await openJs(bytes);
          for(let i=0;i<src.getPageCount();i++){
            if(!affected.has(i)){
              (await doc.copyPages(src,[i])).forEach(p=>doc.addPage(p));continue;
            }
            const jsPage=await jsDoc.getPage(i+1),vp=jsPage.getViewport({scale:1});
            const cv=await renderCanvas(jsPage,200/72),ctx=cv.getContext('2d');
            ctx.fillStyle='#000';
            rects.filter(r=>r.page===i).forEach(r=>
              ctx.fillRect(r.x*cv.width,r.y*cv.height,r.w*cv.width,r.h*cv.height));
            const img=await doc.embedJpg(await(await H.canvasBlob(cv,'image/jpeg',.9)).arrayBuffer());
            const p=doc.addPage([vp.width,vp.height]);
            p.drawImage(img,{x:0,y:0,width:vp.width,height:vp.height});
          }
          stripMetadata(doc);
          await saveDownload(doc,base(fileName)+'-redacted.pdf',out,
            'اتحجبت '+rects.length+' منطقة على '+affected.size+' صفحة. الصفحات المنقّحة اتصيّرت كصور فالنص المحجوب مش موجود أصلًا في الملف، واتحذفت البيانات الوصفية.');
        }catch(e){err(out,e)}
      })),info,box,out);
};
TOOLS['pdf-sign']=root=>{
  let file=null;const out=H.out(),info=H.el('<div class="muted"></div>');
  const pad=H.el('<canvas width="560" height="200" style="background:#fff;border-radius:12px;max-width:100%;touch-action:none;cursor:crosshair"></canvas>');
  const nameF=H.text('أو اكتب اسمك كتوقيع نصي','');
  const pageF=H.text('الصفحة (رقم أو last)','last'),pos=posSelect('موضع التوقيع','br');
  const widthF=H.range('عرض التوقيع (نقطة)',80,320,180);
  const dateChk=H.check('أضف التاريخ تحت التوقيع',true);
  const pctx=pad.getContext('2d');pctx.lineWidth=3;pctx.lineCap='round';pctx.strokeStyle='#10243e';
  let drawing=false,hasInk=false;
  const pt=e=>{const r=pad.getBoundingClientRect();
    return{x:(e.clientX-r.left)*pad.width/r.width,y:(e.clientY-r.top)*pad.height/r.height}};
  pad.onpointerdown=e=>{drawing=true;hasInk=true;const p=pt(e);pctx.beginPath();pctx.moveTo(p.x,p.y);pad.setPointerCapture(e.pointerId)};
  pad.onpointermove=e=>{if(!drawing)return;const p=pt(e);pctx.lineTo(p.x,p.y);pctx.stroke()};
  pad.onpointerup=()=>drawing=false;
  root.append(H.drop('.pdf,application/pdf',false,'اسحب PDF للتوقيع عليه',fs=>{
      file=fs[0];info.textContent=file.name}),info,
    H.el('<div class="muted">ارسم توقيعك هنا:</div>'),pad,
    H.row(H.btn('مسح الرسم',()=>{pctx.clearRect(0,0,pad.width,pad.height);hasInk=false},'ghost')),
    H.row(nameF,pageF,pos),widthF,H.el('<div class="checks"></div>'),
    H.row(H.btn('وقّع ونزّل',async()=>{
      if(!file)return H.toast('اختر PDF الأول');
      try{busy(out,'جارٍ التوقيع…');
        const doc=await loadDoc(file),total=doc.getPageCount();
        const idx=H.val(pageF).trim().toLowerCase()==='last'?total-1:
          Math.max(0,Math.min(total-1,(parseInt(H.val(pageF))||total)-1));
        const page=doc.getPage(idx),{width:pw,height:ph}=page.getSize();
        let sigCanvas=pad;
        if(!hasInk){
          if(!H.val(nameF).trim())throw new Error('ارسم توقيعك أو اكتب اسمك');
          sigCanvas=document.createElement('canvas');sigCanvas.width=560;sigCanvas.height=200;
          const c=sigCanvas.getContext('2d');
          c.font='italic 700 72px "Segoe Script","Brush Script MT",cursive';
          c.fillStyle='#10243e';c.textAlign='center';c.textBaseline='middle';
          c.fillText(H.val(nameF),280,100);
        }
        const img=await doc.embedPng(await(await H.canvasBlob(sigCanvas,'image/png')).arrayBuffer());
        const w=H.numVal(widthF),h=w*sigCanvas.height/sigCanvas.width,m=42,posV=H.val(pos);
        const x=posV[1]==='l'?m:posV[1]==='r'?pw-m-w:(pw-w)/2;
        const y=posV[0]==='t'?ph-m-h:posV[0]==='m'?(ph-h)/2:m+18;
        page.drawImage(img,{x,y,width:w,height:h});
        if(dateChk.querySelector('input').checked)
          await stampText(doc,page,new Date().toLocaleDateString('ar-EG'),
            {x:x+w/2-40,y:y-20,size:11,color:'#333333'});
        await saveDownload(doc,base(file.name)+'-signed.pdf',out,
          'اتوقّع على صفحة '+(idx+1)+'. ده توقيع مرئي (ختم صورة) — مش توقيع رقمي معتمد بشهادة.');
      }catch(e){err(out,e)}
    })),out);
  root.querySelector('.checks').append(dateChk);
};
TOOLS['pdf-presentation']=root=>{
  const title=H.text('عنوان شريحة الافتتاح (اختياري)','');
  const bg=H.color('لون خلفية الشرائح','#0b1220');
  const nums=H.check('أرقام شرائح',true);
  singleUI(root,'اسحب PDF لتحويله عرضًا تقديميًا 16:9',[H.row(title,bg),H.el('<div class="checks"></div>')],
    async(file,out)=>{
      busy(out,'جارٍ التحويل…');
      const bytes=await bytesOf(file),doc=await PDFDocument.create(),emb=await embedAll(doc,bytes);
      const[SW,SH]=[960,540];
      if(H.val(title).trim()){
        const p=doc.addPage([SW,SH]);
        p.drawRectangle({x:0,y:0,width:SW,height:SH,color:hexRgb(H.val(bg))});
        await stampText(doc,p,H.val(title),{pos:'mc',size:44,color:'#ffffff',bold:true});
      }
      for(let i=0;i<emb.length;i++){
        const p=doc.addPage([SW,SH]);
        p.drawRectangle({x:0,y:0,width:SW,height:SH,color:hexRgb(H.val(bg))});
        drawFit(p,emb[i],24,24,SW-48,SH-48);
        if(nums.querySelector('input').checked)
          await stampText(doc,p,String(i+1)+' / '+emb.length,{pos:'br',size:14,color:'#9db4c8',margin:16});
      }
      await saveDownload(doc,base(file.name)+'-presentation.pdf',out,
        doc.getPageCount()+' شريحة 16:9 — اعرضه ملء الشاشة من أي قارئ PDF.');
    },'حوّل ونزّل');
  root.querySelector('.checks').append(nums);
};
TOOLS['pdf-studio']=root=>{
  const wm=H.text('علامة مائية (اختياري)','');
  const title=H.text('عنوان المستند (Metadata)',''),author=H.text('المؤلف','');
  const rotate=H.select('تدوير كل الصفحات',[['0','بدون'],['90','90°'],['180','180°'],['270','270°']],'0');
  const nums=H.check('ترقيم الصفحات',true),clean=H.check('حذف البيانات الوصفية القديمة',false);
  multiUI(root,'اسحب ملف أو أكثر — الاستوديو بيجمع كل العمليات في خطوة واحدة',
    [H.row(wm),H.row(title,author),H.row(rotate),H.el('<div class="checks"></div>')],
    async(files,out)=>{
      busy(out,'جارٍ التنفيذ…');
      const doc=await PDFDocument.create();const steps=[];
      for(const f of files){const src=await loadDoc(f);
        (await doc.copyPages(src,src.getPageIndices())).forEach(p=>doc.addPage(p))}
      steps.push('دمج '+files.length+' ملف ('+doc.getPageCount()+' صفحة)');
      if(H.val(rotate)!=='0'){doc.getPages().forEach(p=>
        p.setRotation(degrees((p.getRotation().angle+ +H.val(rotate))%360)));steps.push('تدوير '+H.val(rotate)+'°')}
      if(H.val(wm).trim()){for(const p of doc.getPages())
        await stampText(doc,p,H.val(wm),{pos:'mc',size:56,color:'#2b7de0',opacity:.16,rotate:-30,bold:true});
        steps.push('علامة مائية')}
      if(nums.querySelector('input').checked){
        for(let i=0;i<doc.getPageCount();i++)
          await stampText(doc,doc.getPage(i),'صفحة '+(i+1)+' من '+doc.getPageCount(),
            {pos:'bc',size:11,color:'#555555',margin:24});
        steps.push('ترقيم صفحات')}
      if(clean.querySelector('input').checked){stripMetadata(doc);steps.push('حذف بيانات وصفية')}
      if(H.val(title))doc.setTitle(H.val(title));
      if(H.val(author))doc.setAuthor(H.val(author));
      await saveDownload(doc,'studio-output.pdf',out,'الخطوات: '+steps.join(' ← ')+'.');
    },'نفّذ الكل ونزّل');
  root.querySelector('.checks').append(nums,clean);
};

/* ============ حماية / قفل / فتح — بصدق عن حدود pdf-lib ============ */
/* نفس صيغة ENC1 في engines-misc: AES-256-GCM + PBKDF2 */
async function encryptBytes(data,password){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:210000,hash:'SHA-256'},km,
    {name:'AES-GCM',length:256},false,['encrypt']);
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,data));
  const out=new Uint8Array(32+ct.length);
  out.set(new TextEncoder().encode('ENC1'));out.set(salt,4);out.set(iv,20);out.set(ct,32);return out;
}
const NO_ENCRYPT_NOTE='<p class="muted">⚠ بصراحة: مكتبات المتصفح المتاحة هنا (pdf-lib) <b>لا تدعم تشفير PDF القياسي بكلمة سر</b> '+
  '(اللي بيفتح في Acrobat وبيطلب باسورد). مش هنعمل زر وهمي. البدائل الحقيقية: '+
  '(1) تشفير الملف كله بـ AES-256 — الناتج ملف .enc بيتفك من أداة «فك تشفير ملف» في الموقع، '+
  '(2) إعادة حفظ PDF ببيانات وصفية بس، بدون أي حماية فعلية.</p>';
function protectUI(root,mode){
  let file=null;const out=H.out(),info=H.el('<div class="muted"></div>');
  const pw=H.field(mode==='change'?'كلمة السر الجديدة':'كلمة السر','<input type="password" autocomplete="new-password">');
  const pw2=H.field('تأكيد كلمة السر','<input type="password" autocomplete="new-password">');
  const oldPw=mode==='change'?H.field('كلمة السر الحالية (لفتح الملف)','<input type="password">'):null;
  const perms=mode==='restrict'?[
    H.check('منع الطباعة (نيّة موثقة فقط)',true),
    H.check('منع النسخ (نيّة موثقة فقط)',true),
    H.check('منع التعديل (نيّة موثقة فقط)',true)]:[];
  root.append(H.drop('.pdf,application/pdf',false,'اسحب PDF',fs=>{file=fs[0];info.textContent=file.name}),info,
    H.el(NO_ENCRYPT_NOTE),
    ...(perms.length?[H.el('<div class="checks"></div>')]:[]),
    H.row(...(oldPw?[oldPw]:[]),pw,pw2),
    H.row(H.btn('تشفير AES ونزّل .enc',async()=>{
        if(!file)return H.toast('اختر ملف الأول');
        try{
          if(!H.val(pw))throw new Error('اكتب كلمة السر');
          if(H.val(pw)!==H.val(pw2))throw new Error('التأكيد مش مطابق');
          busy(out,'جارٍ التشفير…');
          let data=await bytesOf(file);
          if(mode==='change'){
            /* فك الحماية الحالية أولًا عبر pdf.js ثم تشفير الناتج بالجديدة */
            const doc=await rasterizePdf(data,{password:H.val(oldPw)||undefined,dpi:170,quality:.9});
            data=new Uint8Array(await doc.save());
          }
          const ct=await encryptBytes(data,H.val(pw));
          H.download(new Blob([ct],{type:'application/octet-stream'}),file.name+'.enc');
          out.innerHTML='✓ اتشفر بـ AES-256-GCM ('+H.fmtBytes(ct.length)+'). لفكّه: أداة «فك تشفير ملف» في قسم الخصوصية بنفس كلمة السر.'+
            (mode==='change'?' الملف اتفتح بالباسورد القديم واتصيّر كصور قبل التشفير بالجديد (النص بقى صورة).':'');
        }catch(e){err(out,e)}
      }),
      H.btn('إعادة حفظ PDF بدون حماية حقيقية',async()=>{
        if(!file)return H.toast('اختر ملف الأول');
        try{busy(out,'جارٍ إعادة الحفظ…');
          let doc;
          if(mode==='change'){
            doc=await rasterizePdf(await bytesOf(file),{password:H.val(oldPw)||undefined,dpi:170,quality:.9});
          }else{
            const src=await loadDoc(file);
            doc=await copyToNew(src,src.getPageIndices());
          }
          if(mode==='restrict'){
            const intended=perms.map((c,i)=>c.querySelector('input').checked?
              ['no-print','no-copy','no-edit'][i]:null).filter(Boolean);
            doc.setKeywords(['intended-restrictions: '+intended.join(', ')]);
            doc.setSubject('قيود مقصودة غير مُنفذة تقنيًا: '+intended.join(', '));
          }
          await saveDownload(doc,base(file.name)+'-resaved.pdf',out,
            '⚠ الملف ده <b>مش محمي</b> — أي حد يقدر يفتحه. '+
            (mode==='restrict'?'القيود اتوثقت في البيانات الوصفية بس ومش مُنفذة.':''));
        }catch(e){err(out,e)}
      },'ghost')),out);
  if(perms.length)root.querySelector('.checks').append(...perms);
}
TOOLS['pdf-protect']=root=>protectUI(root,'protect');
TOOLS['pdf-restrict']=root=>protectUI(root,'restrict');
TOOLS['pdf-change-password']=root=>protectUI(root,'change');
TOOLS['pdf-unlock']=root=>{
  const pw=H.field('كلمة سر الملف (لو له)','<input type="password">');
  const mode=H.select('طريقة الفتح',[
    ['copy','نسخ الصفحات لملف جديد (يحافظ على النص — لملفات القيود بدون تشفير فعلي)'],
    ['raster','فتح بالباسورد وتصيير الصفحات (للملفات المشفرة فعليًا — يفقد النص)']],'copy');
  singleUI(root,'اسحب PDF محمي/مقيد',[H.row(pw,mode),
    H.el('<p class="muted">لو الملف مشفر فعليًا وكلمة السر صح، التصيير بيفتحه. لو القيود بس (منع طباعة/نسخ) بدون تشفير، نسخ الصفحات بيشيلها وبيحافظ على النص.</p>')],
    async(file,out)=>{
      busy(out,'جارٍ الفتح…');
      const bytes=await bytesOf(file);
      if(H.val(mode)==='raster'){
        const doc=await rasterizePdf(bytes,{password:H.val(pw)||undefined,dpi:180,quality:.9,
          onProgress:(i,n)=>busy(out,'صفحة '+i+' من '+n+'…')});
        await saveDownload(doc,base(file.name)+'-unlocked.pdf',out,
          'اتفتح واتصيّر '+doc.getPageCount()+' صفحة بدون حماية (النص بقى صورة).');
      }else{
        const src=await loadDoc(bytes);
        const encrypted=!!(src.context.trailerInfo&&src.context.trailerInfo.Encrypt);
        const doc=await copyToNew(src,src.getPageIndices());
        await saveDownload(doc,base(file.name)+'-unlocked.pdf',out,
          encrypted?'⚠ الملف كان فيه قاموس تشفير — اتنسخت الصفحات، لكن لو المحتوى مشفر فعليًا ممكن يطلع تالف؛ جرّب طريقة التصيير بالباسورد.'
                  :'اتنسخت '+doc.getPageCount()+' صفحة لملف جديد بدون قيود، والنص محفوظ.');
      }
    },'افتح ونزّل');
};

window.ENGINES.pdf=(root,tool)=>{
  const fn=TOOLS[tool.slug];
  if(fn)fn(root,tool);
  else root.innerHTML='<p class="err">الأداة دي لسه مش جاهزة.</p>';
};
window.ENGINES.pdf._internals={parsePages,htmlToBlocks,slugs:Object.keys(TOOLS)};
})();
