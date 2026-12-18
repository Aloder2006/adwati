/* engines-file.js — أدوات الملفات: كلها client-side */
(function(){
'use strict';
const $=H.esc;
const base=n=>n.replace(/\.[^.]*$/,'');
const ext=n=>{const m=/\.([^.]+)$/.exec(n);return m?m[1].toLowerCase():''};
function err(out,e){out.innerHTML='<span class="err">⚠ '+$(e&&e.message||e)+'</span>'}
function busy(out,m){out.textContent=m||'جارٍ العمل…'}
async function sha(buf,algo){const h=await crypto.subtle.digest(algo||'SHA-256',buf);return[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('')}
/* MD5 (RFC 1321) — تنفيذ نقي لأن WebCrypto لا يدعمه */
function md5(bytes){
  const S=[7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  const K=[];for(let i=0;i<64;i++)K[i]=Math.floor(Math.abs(Math.sin(i+1))*4294967296);
  const len=bytes.length,total=((len+9+63)>>6)<<6,msg=new Uint8Array(total);
  msg.set(bytes);msg[len]=0x80;
  const dv=new DataView(msg.buffer);dv.setUint32(total-8,(len<<3)>>>0,true);dv.setUint32(total-4,Math.floor(len/536870912),true);
  let a0=0x67452301,b0=0xefcdab89,c0=0x98badcfe,d0=0x10325476;
  const M=new Int32Array(16);
  for(let off=0;off<total;off+=64){
    for(let i=0;i<16;i++)M[i]=dv.getInt32(off+i*4,true);
    let A=a0,B=b0,C=c0,D=d0;
    for(let i=0;i<64;i++){
      let F,g;
      if(i<16){F=(B&C)|(~B&D);g=i}else if(i<32){F=(D&B)|(~D&C);g=(5*i+1)%16}
      else if(i<48){F=B^C^D;g=(3*i+5)%16}else{F=C^(B|~D);g=(7*i)%16}
      F=(F+A+K[i]+M[g])|0;A=D;D=C;C=B;
      B=(B+((F<<S[i])|(F>>>(32-S[i]))))|0;
    }
    a0=(a0+A)|0;b0=(b0+B)|0;c0=(c0+C)|0;d0=(d0+D)|0;
  }
  return[a0,b0,c0,d0].map(v=>[0,8,16,24].map(s=>((v>>s)&255).toString(16).padStart(2,'0')).join('')).join('');
}
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(bytes){let c=0xffffffff;for(let i=0;i<bytes.length;i++)c=CRC_T[(c^bytes[i])&255]^(c>>>8);return((c^0xffffffff)>>>0).toString(16).padStart(8,'0')}
function entropy(bytes){if(!bytes.length)return 0;const f=new Float64Array(256);for(const b of bytes)f[b]++;let e=0;for(const c of f)if(c){const p=c/bytes.length;e-=p*Math.log2(p)}return e}
const SIGS=[
 ['PDF','application/pdf',[0x25,0x50,0x44,0x46]],['PNG','image/png',[0x89,0x50,0x4e,0x47]],
 ['JPEG','image/jpeg',[0xff,0xd8,0xff]],['GIF','image/gif',[0x47,0x49,0x46,0x38]],
 ['ZIP / Office Open XML','application/zip',[0x50,0x4b,0x03,0x04]],
 ['ZIP (فارغ)','application/zip',[0x50,0x4b,0x05,0x06]],
 ['RAR','application/vnd.rar',[0x52,0x61,0x72,0x21]],['7-Zip','application/x-7z-compressed',[0x37,0x7a,0xbc,0xaf,0x27,0x1c]],
 ['GZIP','application/gzip',[0x1f,0x8b]],['BZIP2','application/x-bzip2',[0x42,0x5a,0x68]],
 ['XZ','application/x-xz',[0xfd,0x37,0x7a,0x58,0x5a,0x00]],
 ['MP3','audio/mpeg',[0x49,0x44,0x33]],['FLAC','audio/flac',[0x66,0x4c,0x61,0x43]],
 ['OGG','audio/ogg',[0x4f,0x67,0x67,0x53]],['WAV','audio/wav',[0x52,0x49,0x46,0x46]],
 ['EXE/DLL (Windows)','application/x-msdownload',[0x4d,0x5a]],['ELF (Linux)','application/x-elf',[0x7f,0x45,0x4c,0x46]],
 ['SQLite','application/vnd.sqlite3',[0x53,0x51,0x4c,0x69,0x74,0x65]],
 ['BMP','image/bmp',[0x42,0x4d]],['ICO','image/x-icon',[0x00,0x00,0x01,0x00]],
 ['TIFF','image/tiff',[0x49,0x49,0x2a,0x00]],['TIFF','image/tiff',[0x4d,0x4d,0x00,0x2a]],
 ['OLE2 (DOC/XLS/PPT قديم)','application/x-ole-storage',[0xd0,0xcf,0x11,0xe0]],
 ['RTF','application/rtf',[0x7b,0x5c,0x72,0x74,0x66]],['TAR','application/x-tar',null,257,[0x75,0x73,0x74,0x61,0x72]],
 ['MP4/MOV','video/mp4',null,4,[0x66,0x74,0x79,0x70]],['WebM/Matroska','video/webm',[0x1a,0x45,0xdf,0xa3]],
 ['PSD','image/vnd.adobe.photoshop',[0x38,0x42,0x50,0x53]],['WASM','application/wasm',[0x00,0x61,0x73,0x6d]],
 ['Class (Java)','application/java-vm',[0xca,0xfe,0xba,0xbe]],['Parquet','application/vnd.apache.parquet',[0x50,0x41,0x52,0x31]],
];
async function detectType(file,head){
  for(const[name,mime,sig,off,sig2]of SIGS){
    const s=sig||sig2,o=sig?0:(off||0);
    if(head.length>=o+s.length&&s.every((b,i)=>head[o+i]===b)){
      if(name.startsWith('ZIP')){
        try{const z=await JSZip.loadAsync(file);const names=Object.keys(z.files);
          try{Core.files.validateZipEntries(Object.values(z.files))}
          catch(e){return{name:'ZIP (أرشيف خطير/ضخم)',mime,detail:e.message}}
          if(names.some(n=>n.startsWith('word/')))return{name:'DOCX (Word)',mime:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',detail:'ZIP يحتوي word/'};
          if(names.some(n=>n.startsWith('xl/')))return{name:'XLSX (Excel)',mime:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',detail:'ZIP يحتوي xl/'};
          if(names.some(n=>n.startsWith('ppt/')))return{name:'PPTX (PowerPoint)',mime:'application/vnd.openxmlformats-officedocument.presentationml.presentation',detail:'ZIP يحتوي ppt/'};
          if(names.some(n=>n==='AndroidManifest.xml'||n.endsWith('.dex')))return{name:'APK (Android)',mime:'application/vnd.android.package-archive',detail:'ZIP يحتوي AndroidManifest/dex'};
          if(names.some(n=>n.endsWith('.class')))return{name:'JAR (Java)',mime:'application/java-archive',detail:'ZIP يحتوي .class'};
          return{name:'ZIP',mime,detail:names.length+' عنصر داخل الأرشيف'};
        }catch(e){return{name,mime}}
      }
      if(name==='WAV'&&!(head[8]===0x57&&head[9]===0x41))continue;
      if(name==='MP4/MOV'){const brand=String.fromCharCode(...head.slice(8,12));return{name:'MP4/MOV ('+brand.trim()+')',mime}}
      return{name,mime};
    }
  }
  if(head.length>=12&&String.fromCharCode(...head.slice(0,4))==='RIFF'&&String.fromCharCode(...head.slice(8,12))==='WEBP')
    return{name:'WebP',mime:'image/webp'};
  const txt=new TextDecoder('utf-8',{fatal:false}).decode(head.slice(0,2048)).trimStart();
  if(/^<\?xml|^<svg/i.test(txt))return{name:txt.toLowerCase().includes('<svg')?'SVG':'XML',mime:'image/svg+xml'};
  if(/^<!doctype html|^<html/i.test(txt))return{name:'HTML',mime:'text/html'};
  if(/^[\[{]/.test(txt)){
    if(file.size>5*1024*1024)return{name:'JSON (محتمل — كبير للتحقق الكامل)',mime:'application/json'};
    try{JSON.parse(await file.text());return{name:'JSON',mime:'application/json'}}catch(e){}}
  const printable=head.slice(0,1024).every(b=>b===9||b===10||b===13||b>=32);
  if(printable&&head.length)return{name:'نص عادي (Text)',mime:'text/plain'};
  return{name:'غير معروف (Binary)',mime:'application/octet-stream'};
}
function table(rows){return '<table>'+rows.map((r,i)=>'<tr>'+r.map(c=>`<${i?'td':'th'}>${c}</${i?'td':'th'}>`).join('')+'</tr>').join('')+'</table>'}
function multiUI(root,label,accept,extra,run,btnText){
  let files=[];const out=H.out(),list=H.el('<div class="muted"></div>');
  const drop=H.drop(accept,true,label,fs=>{files=fs;list.textContent=files.length+' ملف: '+files.map(f=>f.name).join('، ');out.innerHTML=''});
  root.append(drop,list);if(extra)root.append(extra);
  root.append(H.row(H.btn(btnText||'تنفيذ',async()=>{if(!files.length)return H.toast('اختر ملفات الأول');try{await run(files,out)}catch(e){err(out,e)}})));
  root.append(out);return{get files(){return files}};
}
function singleUI(root,label,accept,extra,run,btnText){
  let file=null;const out=H.out(),list=H.el('<div class="muted"></div>');
  const drop=H.drop(accept,false,label,fs=>{file=fs[0];list.textContent=file.name+' — '+H.fmtBytes(file.size);out.innerHTML=''});
  root.append(drop,list);if(extra)root.append(extra);
  root.append(H.row(H.btn(btnText||'تنفيذ',async()=>{if(!file)return H.toast('اختر ملف الأول');try{await run(file,out)}catch(e){err(out,e)}})));
  root.append(out);
}

const TOOLS={};
/* ---------- batch-rename ---------- */
TOOLS['batch-rename']=root=>{
  const pat=H.text('نمط الاسم — {name} {n} {ext} {date} {size}','{name}-{n}');
  const find=H.text('ابحث عن (في الاسم الأصلي)',''),rep=H.text('واستبدل بـ','');
  const start=H.number('بداية الترقيم',1),pad=H.number('أصفار الترقيم (مثال 3 = 001)',2);
  const casing=H.select('حالة الأحرف',[['keep','كما هي'],['lower','صغيرة'],['upper','كبيرة'],['title','أول حرف كبير']],'keep');
  const preview=H.out();
  const compute=files=>files.map((f,i)=>{
    let nm=base(f.name);const fv=H.val(find);
    if(fv)nm=nm.split(fv).join(H.val(rep));
    const d=new Date(f.lastModified),ds=d.toISOString().slice(0,10);
    let out=H.val(pat).replaceAll('{name}',nm).replaceAll('{n}',String((H.numVal(start)||1)+i).padStart(Math.max(0,H.numVal(pad)||0),'0'))
      .replaceAll('{ext}',ext(f.name)).replaceAll('{date}',ds).replaceAll('{size}',String(f.size));
    if(!H.val(pat).includes('{ext}')&&ext(f.name))out+='.'+ext(f.name);
    const c=H.val(casing);if(c==='lower')out=out.toLowerCase();else if(c==='upper')out=out.toUpperCase();
    else if(c==='title')out=out.replace(/\b\w/g,m=>m.toUpperCase());
    return Core.files.safeName(out);
  });
  multiUI(root,'اسحب الملفات اللي عايز تعيد تسميتها','',H.el('<div></div>'),async(files,out)=>{
    const names=compute(files),seen=new Map();
    names.forEach((n,i)=>{let cand=n,k=2;const e=ext(n);
      while(seen.has(cand))cand=base(n)+'-'+(k++)+(e?'.'+e:'');
      names[i]=cand;seen.set(cand,1)});
    out.innerHTML=table([['قبل','بعد','الحجم'],...files.map((f,i)=>[$(f.name),$(names[i]),H.fmtBytes(f.size)])]);
    const zip=new JSZip();files.forEach((f,i)=>zip.file(names[i],f));
    H.download(await zip.generateAsync({type:'blob',compression:'STORE'}),'renamed.zip');
    H.toast('اتنزّل renamed.zip بالأسماء الجديدة ✓');
  },'معاينة وتنزيل ZIP');
  root.prepend(H.row(pat),H.row(find,rep),H.row(start,pad,casing));
};
/* ---------- duplicate-files ---------- */
TOOLS['duplicate-files']=root=>{
  multiUI(root,'اسحب ملفات للبحث عن المكرر منها','',null,async(files,out)=>{
    busy(out,'جارٍ حساب البصمات (SHA-256)…');
    const bySize=new Map();files.forEach(f=>{if(!bySize.has(f.size))bySize.set(f.size,[]);bySize.get(f.size).push(f)});
    const groups=new Map();let hashed=0;
    const candidates=[...bySize.values()].filter(g=>g.length>1).flat();
    candidates.forEach(f=>Core.validate.file(f));
    const results=await Core.execution.batch(candidates,
      f=>Core.hashing.fileSha256(f),
      {concurrency:2,onProgress:frac=>busy(out,'جارٍ حساب البصمات… '+Math.round(frac*100)+'%')});
    results.forEach((r,i)=>{if(!r.ok)throw r.error;hashed++;
      if(!groups.has(r.value))groups.set(r.value,[]);groups.get(r.value).push(candidates[i])});
    const dup=[...groups.entries()].filter(([,g])=>g.length>1);
    const wasted=dup.reduce((s,[,g])=>s+g[0].size*(g.length-1),0);
    if(!dup.length){out.innerHTML='✓ مفيش ملفات مكررة. اتفحص '+files.length+' ملف ('+hashed+' اتحسبت بصمته بعد تجميع الحجم).';return}
    out.innerHTML='<b>'+dup.length+' مجموعة مكررة</b> — مساحة مهدورة: <b>'+H.fmtBytes(wasted)+'</b>'+
      dup.map(([h,g])=>'<div style="margin-top:10px">'+g.length+' نسخ × '+H.fmtBytes(g[0].size)+' <span class="mono muted">'+h.slice(0,16)+'…</span><br>'+
        g.map(f=>'&nbsp;&nbsp;• '+$(f.name)).join('<br>')+'</div>').join('');
    const keep=[],seenHash=new Set();
    for(const f of files){ /* نسخة واحدة من كل بصمة + الفريدة */ }
    const inDup=new Set(dup.flatMap(([,g])=>g));
    files.forEach(f=>{if(!inDup.has(f))keep.push(f)});dup.forEach(([,g])=>keep.push(g[0]));
    const zip=new JSZip();const used=new Set();
    keep.forEach(f=>{let n=f.name,i=2;const e=ext(f.name);
      while(used.has(n))n=base(f.name)+' ('+i+++')'+(e?'.'+e:'');used.add(n);zip.file(Core.files.safeName(n),f)});
    out.append(H.row(H.btn('تنزيل ZIP بالنسخ الفريدة فقط ('+keep.length+')',async()=>{
      H.download(await zip.generateAsync({type:'blob',compression:'STORE'}),'unique-files.zip')},'ghost'),
      H.btn('تنزيل تقرير',()=>H.downloadText(dup.map(([h,g])=>h+'\n'+g.map(f=>'  '+f.name+' ('+f.size+' B)').join('\n')).join('\n\n'),'duplicates.txt'),'ghost')));
  },'ابحث عن المكرر');
};
/* ---------- file-compare ---------- */
TOOLS['file-compare']=root=>{
  let A=null,B=null;const out=H.out(),info=H.el('<div class="muted"></div>');
  const mk=(lbl,set)=>H.drop('',false,lbl,fs=>{set(fs[0]);info.textContent=(A?A.name:'—')+'  ↔  '+(B?B.name:'—')});
  root.append(H.row(mk('الملف الأول',f=>A=f),mk('الملف الثاني',f=>B=f)),info,
    H.row(H.btn('قارن',async()=>{
      if(!A||!B)return H.toast('اختر الملفين');
      try{
        busy(out,'جارٍ المقارنة…');
        Core.validate.file(A);Core.validate.file(B);
        const[ba,bb]=await Promise.all([A.arrayBuffer(),B.arrayBuffer()]);
        const[ha,hb]=await Promise.all([sha(ba),sha(bb)]);
        const ua=new Uint8Array(ba),ub=new Uint8Array(bb),n=Math.min(ua.length,ub.length);
        let diff=0,first=-1;for(let i=0;i<n;i++)if(ua[i]!==ub[i]){diff++;if(first<0)first=i}
        const same=ha===hb;
        let html='<div class="big-num" style="font-size:22px">'+(same?'✓ الملفان متطابقان تمامًا':'✗ الملفان مختلفان')+'</div>'+
          table([['','الأول','الثاني'],['الاسم',$(A.name),$(B.name)],['الحجم',H.fmtBytes(A.size),H.fmtBytes(B.size)],
            ['SHA-256','<span class="mono">'+ha.slice(0,24)+'…</span>','<span class="mono">'+hb.slice(0,24)+'…</span>'],
            ['بايتات مختلفة',diff.toLocaleString()+' من '+n.toLocaleString(),first>=0?'أول اختلاف عند بايت '+first:'—']]);
        const isText=u=>u.slice(0,4096).every(b=>b===9||b===10||b===13||b>=32);
        if(!same&&isText(ua)&&isText(ub)){
          const la=new TextDecoder().decode(ua).split(/\r?\n/),lb=new TextDecoder().decode(ub).split(/\r?\n/);
          const sa=new Set(la),sb=new Set(lb);
          const onlyA=la.filter(l=>l.trim()&&!sb.has(l)),onlyB=lb.filter(l=>l.trim()&&!sa.has(l));
          html+='<div style="margin-top:10px">أسطر: '+la.length+' ↔ '+lb.length+
            '<br><span style="color:#ff8a80">− في الأول بس ('+onlyA.length+'):</span><br>'+onlyA.slice(0,30).map(l=>'− '+$(l)).join('<br>')+
            '<br><span style="color:#8be08b">+ في الثاني بس ('+onlyB.length+'):</span><br>'+onlyB.slice(0,30).map(l=>'+ '+$(l)).join('<br>')+'</div>';
        }
        out.innerHTML=html;
      }catch(e){err(out,e)}
    })),out);
};
/* ---------- file-hash ---------- */
TOOLS['file-hash']=root=>{
  const expect=H.text('بصمة متوقعة للتحقق (اختياري)','','الصق SHA-256 هنا');
  singleUI(root,'اسحب ملف لحساب بصماته','',H.row(expect),async(file,out)=>{
    busy(out,'جارٍ الحساب…');
    Core.validate.file(file);
    const buf=await file.arrayBuffer(),bytes=new Uint8Array(buf);
    const rows=[];
    for(const a of['SHA-1','SHA-256','SHA-384','SHA-512'])rows.push([a,'<span class="mono">'+await sha(buf,a)+'</span>']);
    rows.push(['MD5','<span class="mono">'+md5(bytes)+'</span>'],['CRC32','<span class="mono">'+crc32(bytes)+'</span>']);
    const ex=H.val(expect).trim().toLowerCase();
    let verdict='';
    if(ex){const match=rows.some(r=>r[1].includes(ex));verdict='<div style="margin:8px 0">'+(match?'✓ البصمة المتوقعة مطابقة':'✗ البصمة المتوقعة مش مطابقة لأي خوارزمية')+'</div>'}
    out.innerHTML='<b>'+$(file.name)+'</b> — '+H.fmtBytes(file.size)+verdict+table([['الخوارزمية','البصمة'],...rows]);
    const sha256=rows[1][1].replace(/<[^>]+>/g,'');
    out.append(H.row(H.btn('نسخ SHA-256',()=>H.copy(sha256),'ghost'),
      H.btn('تنزيل .sha256',()=>H.downloadText(sha256+'  '+file.name+'\n',file.name+'.sha256'),'ghost')));
  },'احسب البصمات');
};
/* ---------- file-inspector ---------- */
TOOLS['file-inspector']=root=>{
  singleUI(root,'اسحب أي ملف لفحصه','',null,async(file,out)=>{
    busy(out);
    Core.validate.file(file);
    const buf=await file.arrayBuffer(),bytes=new Uint8Array(buf),head=bytes.slice(0,4096);
    const det=await detectType(file,head);
    const rows=[['الاسم',$(file.name)],['الحجم',H.fmtBytes(file.size)+' ('+file.size.toLocaleString()+' بايت)'],
      ['النوع المعلن (MIME)',$(file.type||'—')],['النوع الحقيقي (Magic Bytes)',$(det.name)+' — '+$(det.mime)+(det.detail?' ('+$(det.detail)+')':'')],
      ['الامتداد','.'+ext(file.name)],['آخر تعديل',new Date(file.lastModified).toLocaleString('ar-EG')],
      ['الإنتروبيا',entropy(bytes.slice(0,262144)).toFixed(3)+' bits/byte '+(entropy(bytes.slice(0,262144))>7.5?'(مضغوط/مشفر غالبًا)':entropy(bytes.slice(0,262144))<4?'(بيانات منظمة/نصية)':'')],
      ['SHA-256','<span class="mono">'+await sha(buf)+'</span>'],
      ['أول 32 بايت (Hex)','<span class="mono">'+[...head.slice(0,32)].map(b=>b.toString(16).padStart(2,'0')).join(' ')+'</span>']];
    if(det.name==='PDF'&&window.pdfjsLib){try{const d=await pdfjsLib.getDocument({data:bytes.slice()}).promise;
      rows.push(['صفحات PDF',String(d.numPages)]);const m=await d.getMetadata().catch(()=>null);
      if(m&&m.info)rows.push(['عنوان PDF',$(m.info.Title||'—')],['مؤلف PDF',$(m.info.Author||'—')]);}catch(e){rows.push(['PDF','تعذر فتحه: '+$(e.message)])}}
    if(file.type.startsWith('image/')){try{const img=await H.loadImage(file);rows.push(['أبعاد الصورة',img.naturalWidth+'×'+img.naturalHeight+' بكسل'])}catch(e){}}
    if(det.name.includes('ZIP')||['DOCX','XLSX','PPTX','APK','JAR'].some(k=>det.name.startsWith(k))){
      try{const z=await JSZip.loadAsync(file);
        try{Core.files.validateZipEntries(Object.values(z.files));
          rows.push(['عناصر الأرشيف',Object.keys(z.files).length+' عنصر'])}
        catch(e){rows.push(['تحذير أرشيف',$(e.message)])}}catch(e){}}
    out.innerHTML=table([['الخاصية','القيمة'],...rows]);
    if(det.mime.startsWith('text/')||det.name.startsWith('JSON')){
      const t=await file.slice(0,262144).text();
      out.innerHTML+='<div style="margin-top:10px" class="muted">معاينة نصية (أول 2000 حرف'+(file.size>262144?' من أول 256KB':'')+'):</div><div class="mono">'+$(t.slice(0,2000))+'</div>';
    }
    out.append(H.row(H.btn('تنزيل تقرير JSON',()=>H.downloadText(JSON.stringify({name:file.name,size:file.size,type:file.type,detected:det,modified:new Date(file.lastModified).toISOString()},null,2),'inspector.json','application/json'),'ghost')));
  },'افحص الملف');
};
/* ---------- file-size-analyzer ---------- */
TOOLS['file-size-analyzer']=root=>{
  multiUI(root,'اسحب ملفات لتحليل أحجامها','',null,async(files,out)=>{
    const total=files.reduce((s,f)=>s+f.size,0);
    const byExt=new Map();files.forEach(f=>{const e=ext(f.name)||'(بدون)';const g=byExt.get(e)||{n:0,s:0};g.n++;g.s+=f.size;byExt.set(e,g)});
    const sorted=[...files].sort((a,b)=>b.size-a.size);
    const bar=(pct)=>'<div style="background:var(--surface-2);border-radius:6px;height:12px;min-width:120px"><div style="background:#2b7de0;height:12px;border-radius:6px;width:'+pct.toFixed(1)+'%"></div></div>';
    out.innerHTML='<div class="big-num">'+H.fmtBytes(total)+'</div><div class="muted">'+files.length+' ملف — المتوسط '+H.fmtBytes(total/files.length)+
      ' — الأكبر '+$(sorted[0].name)+' ('+H.fmtBytes(sorted[0].size)+')</div>'+
      '<h3>حسب الامتداد</h3>'+table([['الامتداد','العدد','الحجم','النسبة',''],...[...byExt.entries()].sort((a,b)=>b[1].s-a[1].s)
        .map(([e,g])=>['.'+$(e),g.n,H.fmtBytes(g.s),(g.s/total*100).toFixed(1)+'%',bar(g.s/total*100)])])+
      '<h3>أكبر 20 ملف</h3>'+table([['الملف','الحجم','النسبة'],...sorted.slice(0,20).map(f=>[$(f.name),H.fmtBytes(f.size),(f.size/total*100).toFixed(1)+'%'])]);
    out.append(H.row(H.btn('تنزيل CSV',()=>H.downloadText(
      Core.stringifyCSV(['name','size_bytes','extension'],
        sorted.map(f=>({name:f.name,size_bytes:f.size,extension:ext(f.name)}))),
      'sizes.csv','text/csv'),'ghost')));
  },'حلّل الأحجام');
};
/* ---------- file-type-detector ---------- */
TOOLS['file-type-detector']=root=>{
  multiUI(root,'اسحب ملفات لاكتشاف نوعها الحقيقي','',null,async(files,out)=>{
    busy(out,'جارٍ الفحص…');const rows=[];let doneN=0;
    for(const f of files){busy(out,'جارٍ الفحص… '+(++doneN)+'/'+files.length);
      const head=new Uint8Array(await f.slice(0,4096).arrayBuffer());
      const det=await detectType(f,head);
      const e=ext(f.name);
      const okExt={pdf:['pdf'],png:['png'],jpeg:['jpg','jpeg'],gif:['gif'],webp:['webp'],zip:['zip'],
        docx:['docx'],xlsx:['xlsx'],pptx:['pptx'],mp3:['mp3'],mp4:['mp4','mov','m4v'],wav:['wav'],exe:['exe','dll'],
        svg:['svg'],json:['json'],html:['html','htm'],rar:['rar'],gzip:['gz','tgz']};
      const key=Object.keys(okExt).find(k=>det.name.toLowerCase().startsWith(k));
      const mismatch=key&&e&&!okExt[key].includes(e);
      rows.push([$(f.name),'.'+$(e||'—'),$(det.name),$(det.mime),mismatch?'<span class="err">⚠ الامتداد لا يطابق المحتوى</span>':'✓']);
    }
    out.innerHTML=table([['الملف','الامتداد','النوع الحقيقي','MIME','الحالة'],...rows]);
  },'اكتشف النوع');
};
/* ---------- folder-inspector ---------- */
TOOLS['folder-inspector']=root=>{
  const out=H.out(),info=H.el('<div class="muted"></div>');
  const drop=H.el('<div class="drop"><div style="font-size:34px"></div><div>اضغط واختر مجلدًا كاملًا لفحصه</div><input type="file" webkitdirectory multiple></div>');
  const inp=drop.querySelector('input');drop.onclick=()=>inp.click();
  let files=[];
  inp.onchange=()=>{files=[...inp.files];info.textContent=files.length+' ملف داخل المجلد';out.innerHTML=''};
  root.append(drop,info,H.row(H.btn('افحص المجلد',async()=>{
    if(!files.length)return H.toast('اختر مجلد الأول');
    try{
      const total=files.reduce((s,f)=>s+f.size,0);
      const rel=f=>f.webkitRelativePath||f.name;
      const dirs=new Set();let maxDepth=0;
      files.forEach(f=>{const p=rel(f).split('/');maxDepth=Math.max(maxDepth,p.length-1);
        for(let i=1;i<p.length;i++)dirs.add(p.slice(0,i).join('/'))});
      const byExt=new Map(),byDir=new Map();
      files.forEach(f=>{const e=ext(f.name)||'(بدون)';const g=byExt.get(e)||{n:0,s:0};g.n++;g.s+=f.size;byExt.set(e,g);
        const d=rel(f).split('/').slice(0,-1).join('/')||'.';byDir.set(d,(byDir.get(d)||0)+f.size)});
      const sorted=[...files].sort((a,b)=>b.size-a.size);
      const empty=files.filter(f=>f.size===0).length;
      out.innerHTML='<div class="big-num">'+H.fmtBytes(total)+'</div><div class="muted">'+files.length+' ملف في '+dirs.size+
        ' مجلد فرعي — أقصى عمق '+maxDepth+' — ملفات فارغة: '+empty+'</div>'+
        '<h3>حسب الامتداد</h3>'+table([['الامتداد','العدد','الحجم'],...[...byExt.entries()].sort((a,b)=>b[1].s-a[1].s).slice(0,25)
          .map(([e,g])=>['.'+$(e),g.n,H.fmtBytes(g.s)])])+
        '<h3>أكبر المجلدات</h3>'+table([['المجلد','الحجم'],...[...byDir.entries()].sort((a,b)=>b[1]-a[1]).slice(0,15)
          .map(([d,s])=>['<span class="mono">'+$(d)+'</span>',H.fmtBytes(s)])])+
        '<h3>أكبر 15 ملف</h3>'+table([['المسار','الحجم'],...sorted.slice(0,15).map(f=>['<span class="mono">'+$(rel(f))+'</span>',H.fmtBytes(f.size)])]);
      out.append(H.row(H.btn('تنزيل قائمة CSV كاملة',()=>H.downloadText(
        Core.stringifyCSV(['path','size_bytes'],files.map(f=>({path:rel(f),size_bytes:f.size}))),
        'folder.csv','text/csv'),'ghost')));
    }catch(e){err(out,e)}
  })),out);
};
/* ---------- font-inspector ---------- */
TOOLS['font-inspector']=root=>{
  const sample=H.text('نص المعاينة','أبجد هوز حطي كلمن — The quick brown fox 0123456789');
  singleUI(root,'اسحب ملف خط (TTF / OTF / WOFF)','.ttf,.otf,.woff,.woff2',H.row(sample),async(file,out)=>{
    Core.validate.file(file,{maxBytes:64*1024*1024});
    const buf=await file.arrayBuffer(),dv=new DataView(buf),bytes=new Uint8Array(buf);
    const tag=String.fromCharCode(...bytes.slice(0,4));
    const rows=[['الملف',$(file.name)],['الحجم',H.fmtBytes(file.size)],['الصيغة',tag==='OTTO'?'OpenType/CFF':tag==='wOFF'?'WOFF':tag==='wOF2'?'WOFF2':'TrueType']];
    if(tag!=='wOFF'&&tag!=='wOF2'&&buf.byteLength>12){
      const num=Math.min(dv.getUint16(4),256),tables={};
      for(let i=0;i<num;i++){const o=12+i*16;if(o+16>buf.byteLength)break;
        const off=dv.getUint32(o+8),len=dv.getUint32(o+12);
        if(off+len<=buf.byteLength)tables[String.fromCharCode(...bytes.slice(o,o+4))]={off,len}}
      rows.push(['جداول الخط',Object.keys(tables).join(', ')]);
      if(tables.head)rows.push(['وحدات لكل Em',String(dv.getUint16(tables.head.off+18))]);
      if(tables.maxp)rows.push(['عدد الحروف (Glyphs)',String(dv.getUint16(tables.maxp.off+4))]);
      if(tables['OS/2']){rows.push(['الوزن (Weight Class)',String(dv.getUint16(tables['OS/2'].off+4))],
        ['العرض (Width Class)',String(dv.getUint16(tables['OS/2'].off+6))])}
      if(tables.name){
        const o=tables.name.off,count=dv.getUint16(o+2),strOff=o+dv.getUint16(o+4),names={};
        const ids={1:'العائلة',2:'النمط',4:'الاسم الكامل',6:'PostScript',16:'العائلة المفضلة',17:'النمط المفضل'};
        for(let i=0;i<count;i++){const r=o+6+i*12,plat=dv.getUint16(r),id=dv.getUint16(r+6),len=dv.getUint16(r+8),off=dv.getUint16(r+10);
          if(!ids[id]||names[ids[id]])continue;
          let s='';if(plat===3||plat===0){for(let j=0;j+1<len;j+=2)s+=String.fromCharCode(dv.getUint16(strOff+off+j))}
          else s=new TextDecoder('latin1').decode(bytes.slice(strOff+off,strOff+off+len));
          if(s.trim())names[ids[id]]=s}
        for(const[k,v]of Object.entries(names))rows.push([k,$(v)]);
      }
    }else rows.push(['ملحوظة','WOFF/WOFF2 مضغوط — المعاينة تحت شغالة، لكن جداول الاسم مش بتتقرأ مباشرة']);
    out.innerHTML=table([['الخاصية','القيمة'],...rows]);
    try{
      const fam='InspectFont'+Date.now();
      const face=new FontFace(fam,buf);await face.load();document.fonts.add(face);
      const prev=H.el('<div style="margin-top:14px"></div>');
      [16,24,36,54].forEach(sz=>{const d=H.el('<div></div>');d.style.cssText='font-family:'+fam+';font-size:'+sz+'px;line-height:1.5;color:#fff';
        d.textContent=H.val(sample);prev.append(d)});
      out.append(prev);
    }catch(e){out.innerHTML+='<div class="err">تعذر تحميل الخط للمعاينة: '+$(e.message)+'</div>'}
  },'افحص وعاين الخط');
};
/* ---------- hex-viewer ---------- */
TOOLS['hex-viewer']=root=>{
  let bytes=null,name='';const out=H.out(),info=H.el('<div class="muted"></div>');
  const offF=H.number('الإزاحة (Offset)',0),lenF=H.number('عدد البايتات المعروضة',512);
  const searchF=H.text('بحث (نص أو Hex مثل: 50 4B 03)','');
  function render(){
    if(!bytes)return;
    const off=Math.max(0,Math.min(H.numVal(offF)||0,bytes.length));
    const len=Math.max(16,Math.min(H.numVal(lenF)||512,16384));
    const slice=bytes.slice(off,off+len);let lines=[];
    for(let i=0;i<slice.length;i+=16){
      const chunk=slice.slice(i,i+16);
      const hex=[...chunk].map(b=>b.toString(16).padStart(2,'0')).join(' ').padEnd(47);
      const asc=[...chunk].map(b=>b>=32&&b<127?String.fromCharCode(b):'.').join('');
      lines.push((off+i).toString(16).padStart(8,'0')+'  '+hex+'  |'+asc+'|');
    }
    out.innerHTML='<div class="mono" style="font-size:12.5px;white-space:pre;overflow:auto">'+$(lines.join('\n'))+'</div>'+
      '<div class="muted">عرض '+slice.length+' بايت من '+bytes.length.toLocaleString()+' — بداية '+off+'</div>';
  }
  const drop=H.drop('',false,'اسحب ملف لعرضه Hex',async fs=>{
    try{Core.validate.file(fs[0])}catch(e){H.toast(e.message);return}
    name=fs[0].name;bytes=new Uint8Array(await fs[0].arrayBuffer());
    info.textContent=name+' — '+H.fmtBytes(bytes.length);offF.querySelector('input').value=0;render();
  });
  root.append(drop,info,H.row(offF,lenF,searchF),H.row(
    H.btn('عرض',render),
    H.btn('السابق',()=>{offF.querySelector('input').value=Math.max(0,(H.numVal(offF)||0)-(H.numVal(lenF)||512));render()},'ghost'),
    H.btn('التالي',()=>{offF.querySelector('input').value=(H.numVal(offF)||0)+(H.numVal(lenF)||512);render()},'ghost'),
    H.btn('بحث',()=>{
      if(!bytes)return H.toast('اختر ملف الأول');
      const q=H.val(searchF).trim();if(!q)return;
      let pat;
      if(/^[0-9a-fA-F]{2}( [0-9a-fA-F]{2})+$/.test(q))pat=q.split(' ').map(h=>parseInt(h,16));
      else pat=[...new TextEncoder().encode(q)];
      const hits=[];outer:for(let i=0;i+pat.length<=bytes.length&&hits.length<50;i++){
        for(let j=0;j<pat.length;j++)if(bytes[i+j]!==pat[j])continue outer;hits.push(i)}
      if(!hits.length){H.toast('مش موجود');return}
      offF.querySelector('input').value=hits[0];render();
      out.innerHTML='<div>'+hits.length+' نتيجة عند: '+hits.join(', ')+(hits.length>=50?' (أول 50)':'')+'</div>'+out.innerHTML;
    },'ghost'),
    H.btn('تنزيل Dump كامل',()=>{
      if(!bytes)return;const parts=[];
      for(let s0=0;s0<bytes.length;s0+=65536){const lines=[];
        for(let i=s0;i<Math.min(bytes.length,s0+65536);i+=16){const c=bytes.slice(i,i+16);
          lines.push(i.toString(16).padStart(8,'0')+'  '+[...c].map(b=>b.toString(16).padStart(2,'0')).join(' ').padEnd(47)+'  |'+[...c].map(b=>b>=32&&b<127?String.fromCharCode(b):'.').join('')+'|')}
        parts.push(lines.join('\n')+'\n')}
      H.download(new Blob(parts,{type:'text/plain'}),base(name)+'.hex.txt');
    },'ghost')),out);
};
/* ---------- zip helpers ---------- */
async function zipEntries(file){
  Core.validate.file(file);
  const type=await Core.files.detectFile(file);
  // docx/xlsx/pptx/epub/jar/apk كلها ZIP؛ الأرشيف الفارغ (PK0506) يظهر unknown في Core
  if(type!=='zip'&&type!=='unknown')
    throw new Error('الملف مش أرشيف ZIP فعليًا (المحتوى: '+type+')');
  const zip=await JSZip.loadAsync(file);
  const entries=Object.values(zip.files);
  Core.files.validateZipEntries(entries); // ZIP bomb + path traversal + حدود
  return{zip,entries};
}
function entryTable(entries,checks){
  return table([[...(checks?['✓']:[]),'الاسم','الحجم','مضغوط','النسبة','التاريخ'],
    ...entries.map((e,i)=>[...(checks?['<input type="checkbox" class="zent" data-i="'+i+'" checked>']:[]),
      (e.dir?'':'')+'<span class="mono">'+$(e.name)+'</span>',
      e.dir?'—':H.fmtBytes(e._data?e._data.uncompressedSize:0),
      e.dir?'—':H.fmtBytes(e._data?e._data.compressedSize:0),
      e.dir||!e._data||!e._data.uncompressedSize?'—':Math.round(100-(e._data.compressedSize/e._data.uncompressedSize*100))+'%',
      e.date?e.date.toLocaleDateString('ar-EG'):'—'])]);
}
/* ---------- zip-browser ---------- */
TOOLS['zip-browser']=root=>{
  let state=null;const out=H.out();
  const drop=H.drop('.zip,.jar,.apk,.docx,.xlsx,.pptx,.epub',false,'اسحب أرشيف ZIP لتصفحه',async fs=>{
    try{busy(out,'جارٍ فتح الأرشيف…');state=await zipEntries(fs[0]);state.file=fs[0];
      const tot=state.entries.reduce((s,e)=>s+(e._data?e._data.uncompressedSize:0),0);
      out.innerHTML='<b>'+$(fs[0].name)+'</b> — '+state.entries.filter(e=>!e.dir).length+' ملف، الحجم بعد الفك '+H.fmtBytes(tot)+
        ' (الأرشيف '+H.fmtBytes(fs[0].size)+')'+entryTable(state.entries,true)+
        '<div class="muted">اضغط اسم ملف نصي في القائمة تحت للمعاينة، أو اختر عناصر ونزّلها.</div>';
      const sel=H.el('<div class="row" style="margin-top:10px"></div>');
      state.entries.filter(e=>!e.dir).slice(0,200).forEach(e=>{
        sel.append(H.btn(e.name.split('/').pop(),async()=>{
          const isText=/\.(txt|md|json|xml|html|csv|js|css|log)$/i.test(e.name);
          const size=e._data?e._data.uncompressedSize:0;
          if(isText&&size<=10*1024*1024){
            const t=await e.async('string');
            out.innerHTML='<b class="mono">'+$(e.name)+'</b><div class="mono" style="white-space:pre-wrap">'+$(t.slice(0,8000))+'</div>';
          }else H.download(await e.async('blob'),e.name.split('/').pop());
        },'ghost'));
      });
      out.append(sel,H.row(
        H.btn('تنزيل المحدد كـ ZIP',async()=>{
          const idx=[...out.querySelectorAll('.zent:checked')].map(c=>+c.dataset.i);
          const z=new JSZip();for(const i of idx){const e=state.entries[i];if(!e.dir)z.file(e.name,await e.async('blob'))}
          H.download(await z.generateAsync({type:'blob'}),'selected.zip');
        }),
        H.btn('تنزيل كل ملف لوحده',async()=>{
          for(const e of state.entries)if(!e.dir){H.download(await e.async('blob'),e.name.split('/').pop());
            await new Promise(r=>setTimeout(r,350))}
        },'ghost')));
    }catch(e){err(out,e)}
  });
  root.append(drop,out);
};
/* ---------- zip-create ---------- */
TOOLS['zip-create']=root=>{
  const nameF=H.text('اسم الأرشيف','archive'),folderF=H.text('مجلد داخل الأرشيف (اختياري)','');
  const level=H.range('مستوى الضغط (0 = بدون، 9 = أقصى)',0,9,6);
  multiUI(root,'اسحب الملفات اللي عايز تضغطها','',H.el('<div></div>'),async(files,out)=>{
    busy(out,'جارٍ الضغط…');
    const zip=new JSZip();
    const folder=H.val(folderF).trim().split('/').map(seg=>Core.files.safeName(seg))
      .filter(seg=>seg&&seg!=='file').join('/');
    const rootDir=folder?zip.folder(folder):zip,used=new Set();
    files.forEach(f=>{let n=Core.files.safeName(f.name),i=2;const e=ext(f.name);
      while(used.has(n))n=base(f.name)+' ('+i+++')'+(e?'.'+e:'');used.add(n);rootDir.file(n,f)});
    const lv=H.numVal(level);
    const blob=await zip.generateAsync({type:'blob',compression:lv?'DEFLATE':'STORE',compressionOptions:{level:lv}},
      m=>busy(out,'جارٍ الضغط… '+Math.round(m.percent)+'%'));
    const total=files.reduce((s,f)=>s+f.size,0);
    out.innerHTML='✓ '+files.length+' ملف: '+H.fmtBytes(total)+' ← <b>'+H.fmtBytes(blob.size)+'</b> ('+
      (total?Math.round(100-blob.size/total*100):0)+'% توفير)';
    H.download(blob,(H.val(nameF).trim()||'archive')+'.zip');
  },'أنشئ ونزّل ZIP');
  root.prepend(H.row(nameF,folderF),level);
};
/* ---------- zip-tool ---------- */
TOOLS['zip-tool']=root=>{
  let state=null,addFiles=[];const out=H.out(),info=H.el('<div class="muted"></div>');
  const drop=H.drop('.zip',false,'اسحب ZIP للتعديل عليه (إضافة/حذف/إعادة حزم)',async fs=>{
    try{busy(out);state=await zipEntries(fs[0]);state.file=fs[0];
      info.textContent=fs[0].name+' — '+state.entries.length+' عنصر';
      out.innerHTML=entryTable(state.entries,true)+'<div class="muted">علّم على اللي عايز تحتفظ بيه، وبعدين أعد الحزم. ملحوظة: JSZip لا يدعم ZIP بكلمة سر — الأرشيف الناتج بدون حماية.</div>';
    }catch(e){err(out,e)}
  });
  const addDrop=H.drop('',true,'اسحب ملفات لإضافتها للأرشيف',fs=>{addFiles=fs;H.toast(fs.length+' ملف جاهز للإضافة')});
  root.append(drop,info,addDrop,H.row(
    H.btn('أعد الحزم ونزّل',async()=>{
      if(!state)return H.toast('افتح ZIP الأول');
      try{busy(out,'جارٍ إعادة الحزم…');
        const idx=new Set([...out.querySelectorAll('.zent:checked')].map(c=>+c.dataset.i));
        const z=new JSZip();let kept=0;
        for(let i=0;i<state.entries.length;i++){const e=state.entries[i];
          if(idx.has(i)&&!e.dir){z.file(e.name,await e.async('blob'),{date:e.date});kept++}}
        addFiles.forEach(f=>z.file(f.name,f));
        const blob=await z.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:6}});
        out.innerHTML='✓ اتحفظ '+kept+' عنصر + '+addFiles.length+' جديد — الحجم '+H.fmtBytes(blob.size);
        H.download(blob,base(state.file.name)+'-modified.zip');
      }catch(e){err(out,e)}
    }),
    H.btn('فك الكل (تنزيل منفصل)',async()=>{
      if(!state)return H.toast('افتح ZIP الأول');
      for(const e of state.entries)if(!e.dir){H.download(await e.async('blob'),e.name.split('/').pop());
        await new Promise(r=>setTimeout(r,350))}
    },'ghost')),out);
};

window.ENGINES.file=(root,tool)=>{
  const fn=TOOLS[tool.slug];
  if(fn)fn(root,tool);
  else root.innerHTML='<p class="err">الأداة دي لسه مش جاهزة.</p>';
};
window.ENGINES.file._internals={md5,crc32,detectType,entropy,slugs:Object.keys(TOOLS)};
})();
