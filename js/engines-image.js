(function(){
'use strict';
const C=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const ctx2=c=>c.getContext('2d',{willReadFrequently:true});
const clone=c=>{const n=C(c.width,c.height);ctx2(n).drawImage(c,0,0);return n};
function fromImg(img,w,h){const c=C(w||img.naturalWidth||img.width,h||img.naturalHeight||img.height);ctx2(c).drawImage(img,0,0,c.width,c.height);return c}
function cover(x,img,dx,dy,dw,dh){const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height,s=Math.max(dw/iw,dh/ih),sw=dw/s,sh=dh/s;x.drawImage(img,(iw-sw)/2,(ih-sh)/2,sw,sh,dx,dy,dw,dh)}
function contain(x,img,dx,dy,dw,dh){const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height,s=Math.min(dw/iw,dh/ih),w=iw*s,h=ih*s;x.drawImage(img,dx+(dw-w)/2,dy+(dh-h)/2,w,h)}
function rr(x,a,b,w,h,r){r=Math.min(r,w/2,h/2);x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
const hexRgb=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]};
const rgbHex=(r,g,b)=>'#'+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const clamp=v=>v<0?0:v>255?255:v;
function pixel(src,fn){const c=clone(src),x=ctx2(c),d=x.getImageData(0,0,c.width,c.height),a=d.data;
 for(let i=0,p=0;i<a.length;i+=4,p++){const o=fn(a[i],a[i+1],a[i+2],a[i+3],p%c.width,(p/c.width)|0);a[i]=clamp(o[0]);a[i+1]=clamp(o[1]);a[i+2]=clamp(o[2]);if(o[3]!==undefined)a[i+3]=clamp(o[3])}
 x.putImageData(d,0,0);return c}
function filtered(src,f){const c=C(src.width,src.height),x=ctx2(c);x.filter=f;x.drawImage(src,0,0);return c}
function conv(src,k,div,off){div=div||k.reduce((s,v)=>s+v,0)||1;off=off||0;const w=src.width,h=src.height,sx=ctx2(src),sd=sx.getImageData(0,0,w,h).data,out=C(w,h),ox=ctx2(out),od=ox.createImageData(w,h),o=od.data;
 for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){let r=0,g=0,b=0;for(let ky=-1;ky<=1;ky++)for(let kx=-1;kx<=1;kx++){const px=Math.min(w-1,Math.max(0,xx+kx)),py=Math.min(h-1,Math.max(0,y+ky)),i=(py*w+px)*4,kv=k[(ky+1)*3+kx+1];r+=sd[i]*kv;g+=sd[i+1]*kv;b+=sd[i+2]*kv}
  const i=(y*w+xx)*4;o[i]=clamp(r/div+off);o[i+1]=clamp(g/div+off);o[i+2]=clamp(b/div+off);o[i+3]=sd[i+3]}
 ox.putImageData(od,0,0);return out}
function scaled(src,w,h,smooth=true){const c=C(w,h),x=ctx2(c);x.imageSmoothingEnabled=smooth;if(smooth)x.imageSmoothingQuality='high';x.drawImage(src,0,0,c.width,c.height);return c}
function paletteOf(src,n){const s=scaled(src,Math.min(160,src.width),Math.max(1,Math.round(src.height*Math.min(160,src.width)/src.width))),d=ctx2(s).getImageData(0,0,s.width,s.height).data,map=new Map();
 for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;const key=(d[i]>>4)<<8|(d[i+1]>>4)<<4|(d[i+2]>>4);const e=map.get(key)||{r:0,g:0,b:0,c:0};e.r+=d[i];e.g+=d[i+1];e.b+=d[i+2];e.c++;map.set(key,e)}
 return[...map.values()].sort((a,b)=>b.c-a.c).slice(0,n).map(e=>({hex:rgbHex(e.r/e.c,e.g/e.c,e.b/e.c),r:e.r/e.c,g:e.g/e.c,b:e.b/e.c,count:e.c}))}
/* ---------- GIF encoder (256-colour 3-3-2 palette + LZW) ---------- */
function gifEncode(frames,delayMs){ // frames: canvases, same size
 const w=frames[0].width,h=frames[0].height,delay=Math.max(2,Math.round(delayMs/10)),bytes=[];
 const push=(...a)=>bytes.push(...a),pushStr=s=>{for(const ch of s)bytes.push(ch.charCodeAt(0))};
 pushStr('GIF89a');push(w&255,w>>8,h&255,h>>8,0xF7,0,0);
 for(let i=0;i<256;i++){const r=(i>>5)&7,g=(i>>2)&7,b=i&3;push(r*255/7|0,g*255/7|0,b*255/3|0)}
 push(0x21,0xFF,11);pushStr('NETSCAPE2.0');push(3,1,0,0,0);
 for(const fr of frames){
  push(0x21,0xF9,4,0,delay&255,delay>>8,0,0);
  push(0x2C,0,0,0,0,w&255,w>>8,h&255,h>>8,0);
  const d=ctx2(fr).getImageData(0,0,w,h).data,idx=new Uint8Array(w*h);
  for(let i=0,p=0;i<d.length;i+=4,p++)idx[p]=((d[i]>>5)<<5)|((d[i+1]>>5)<<2)|(d[i+2]>>6);
  push(8);
  // LZW
  let dict=new Map(),next=258,codeSize=9;const out=[];let cur=0,bits=0;
  const emit=code=>{cur|=code<<bits;bits+=codeSize;while(bits>=8){out.push(cur&255);cur>>=8;bits-=8}};
  emit(256);let prefix=idx[0];
  for(let i=1;i<idx.length;i++){const k=idx[i],key=(prefix<<8)|k;
   if(dict.has(key)){prefix=dict.get(key)}
   else{emit(prefix);if(next<4096){dict.set(key,next++);if(next-1>=(1<<codeSize)&&codeSize<12)codeSize++}
    else{emit(256);dict=new Map();next=258;codeSize=9}
    prefix=k}}
  emit(prefix);emit(257);if(bits>0)out.push(cur&255);
  for(let i=0;i<out.length;i+=255){const chunk=out.slice(i,i+255);push(chunk.length,...chunk)}
  push(0);
 }
 push(0x3B);return new Blob([new Uint8Array(bytes)],{type:'image/gif'})}
window.__gifEncode=gifEncode;
/* ---------- GIF decoder (frames) ---------- */
function gifDecode(buf){const b=new Uint8Array(buf);let p=0;const u16=()=>b[p++]|(b[p++]<<8);
 const sig=String.fromCharCode(...b.slice(0,6));if(!sig.startsWith('GIF'))throw new Error('الملف مش GIF');
 p=6;const W=u16(),H=u16(),packed=b[p++];p+=2;let gct=null;
 if(!W||!H||W>4096||H>4096||W*H>25e6)throw new Error('أبعاد GIF ضخمة/غير صالحة ('+W+'×'+H+')');
 const readCT=n=>{const t=[];for(let i=0;i<n;i++){t.push([b[p],b[p+1],b[p+2]]);p+=3}return t};
 if(packed&0x80)gct=readCT(1<<((packed&7)+1));
 const frames=[];let gce={delay:100,trans:-1,disposal:0},prev=null;
 const canvas=C(W,H),cx=ctx2(canvas);
 while(p<b.length){const marker=b[p++];
  if(marker===0x3B)break;
  if(marker===0x21){const label=b[p++];
   if(label===0xF9){const sz=b[p++];const pk=b[p];gce={disposal:(pk>>2)&7,delay:(b[p+1]|(b[p+2]<<8))*10||100,trans:(pk&1)?b[p+3]:-1};p+=sz;p++}
   else{let sz;while((sz=b[p++])>0)p+=sz}
   continue}
  if(marker!==0x2C)break;
  const left=u16(),top=u16(),w=u16(),h=u16(),pk=b[p++];
  if(!w||!h||w>4096||h>4096||frames.length>=500)throw new Error('فريم GIF ضخم أو عدد الفريمات تجاوز 500');
  const ct=(pk&0x80)?readCT(1<<((pk&7)+1)):gct,interlace=!!(pk&0x40);
  const minCode=b[p++];let data=[];let sz;while((sz=b[p++])>0){for(let i=0;i<sz;i++)data.push(b[p++])}
  // LZW decode
  const clear=1<<minCode,eoi=clear+1;let dict,codeSize,bitPos=0;
  const reset=()=>{dict=[];for(let i=0;i<clear;i++)dict.push([i]);dict.push(null);dict.push(null);codeSize=minCode+1};
  reset();const indices=[];let prevCode=null;
  const readCode=()=>{let v=0;for(let i=0;i<codeSize;i++){const byte=data[bitPos>>3];if(byte===undefined)return -1;v|=((byte>>(bitPos&7))&1)<<i;bitPos++}return v};
  while(true){const code=readCode();if(code<0||code===eoi)break;
   if(code===clear){reset();prevCode=null;continue}
   let entry;if(dict[code])entry=dict[code];else if(prevCode!==null)entry=[...dict[prevCode],dict[prevCode][0]];else break;
   indices.push(...entry);
   if(prevCode!==null){dict.push([...dict[prevCode],entry[0]]);if(dict.length===(1<<codeSize)&&codeSize<12)codeSize++}
   prevCode=code;if(indices.length>=w*h)break}
  if(gce.disposal===3)prev=clone(canvas);
  const img=cx.createImageData(w,h);
  const order=[];if(interlace){for(const[start,step]of[[0,8],[4,8],[2,4],[1,2]])for(let y=start;y<h;y+=step)order.push(y)}else for(let y=0;y<h;y++)order.push(y);
  for(let row=0;row<h;row++){const y=order[row];for(let xx=0;xx<w;xx++){const idx=indices[row*w+xx];if(idx===undefined||idx===gce.trans)continue;const col=ct&&ct[idx];if(!col)continue;const i=(y*w+xx)*4;img.data[i]=col[0];img.data[i+1]=col[1];img.data[i+2]=col[2];img.data[i+3]=255}}
  const tmp=C(w,h);ctx2(tmp).putImageData(img,0,0);cx.drawImage(tmp,left,top);
  frames.push({canvas:clone(canvas),delay:gce.delay});
  if(gce.disposal===2)cx.clearRect(left,top,w,h);
  else if(gce.disposal===3&&prev){cx.clearRect(0,0,W,H);cx.drawImage(prev,0,0)}
  gce={delay:100,trans:-1,disposal:0};
 }
 if(!frames.length)throw new Error('مفيش فريمات في الـ GIF');
 return frames}
window.__gifDecode=gifDecode;
/* ---------- ICO (PNG-embedded) ---------- */
async function icoBlob(src,sizes){const pngs=[];
 for(const s of sizes){const c=C(s,s);cover(ctx2(c),src,0,0,s,s);pngs.push({s,data:new Uint8Array(await(await H.canvasBlob(c,'image/png')).arrayBuffer())})}
 const head=6+16*pngs.length;let off=head,total=head+pngs.reduce((a,p)=>a+p.data.length,0);
 const buf=new Uint8Array(total),dv=new DataView(buf.buffer);
 dv.setUint16(0,0,true);dv.setUint16(2,1,true);dv.setUint16(4,pngs.length,true);
 pngs.forEach((p,i)=>{const o=6+i*16;buf[o]=p.s>=256?0:p.s;buf[o+1]=p.s>=256?0:p.s;dv.setUint16(o+4,1,true);dv.setUint16(o+6,32,true);dv.setUint32(o+8,p.data.length,true);dv.setUint32(o+12,off,true);buf.set(p.data,off);off+=p.data.length});
 return new Blob([buf],{type:'image/x-icon'})}
/* ---------- EXIF / metadata parsing ---------- */
const TAGS={0x010F:'Make',0x0110:'Model',0x0112:'Orientation',0x011A:'XResolution',0x011B:'YResolution',0x0128:'ResolutionUnit',0x0131:'Software',0x0132:'DateTime',0x013B:'Artist',0x0100:'ImageWidth',0x0101:'ImageLength',0x0102:'BitsPerSample',0x0103:'Compression',0x0106:'Photometric',0x829A:'ExposureTime',0x829D:'FNumber',0x8822:'ExposureProgram',0x8827:'ISO',0x9003:'DateTimeOriginal',0x9004:'DateTimeDigitized',0x9201:'ShutterSpeed',0x9202:'Aperture',0x9204:'ExposureBias',0x9209:'Flash',0x920A:'FocalLength',0xA002:'PixelXDimension',0xA003:'PixelYDimension',0xA405:'FocalLength35mm',0xA434:'LensModel',0xA433:'LensMake',0x010E:'ImageDescription',0x8298:'Copyright',0x8769:'ExifIFD',0x8825:'GPSIFD',0x0002:'GPSLatitude',0x0004:'GPSLongitude',0x0001:'GPSLatRef',0x0003:'GPSLonRef',0x0006:'GPSAltitude'};
async function parseMeta(file){const buf=await file.arrayBuffer(),b=new Uint8Array(buf),rows=[];
 rows.push(['الملف',file.name],['الحجم',H.fmtBytes(file.size)],['النوع',file.type||'—'],['آخر تعديل',new Date(file.lastModified).toLocaleString('ar-EG')]);
 if(b[0]===0xFF&&b[1]===0xD8){let p=2;
  while(p<b.length-4){if(b[p]!==0xFF)break;const marker=b[p+1],len=(b[p+2]<<8)|b[p+3];
   if(marker===0xE1&&String.fromCharCode(...b.slice(p+4,p+10))==='Exif\0\0'){
    const t=p+10,dv=new DataView(buf),le=String.fromCharCode(b[t],b[t+1])==='II';
    const u16=o=>dv.getUint16(t+o,le),u32=o=>dv.getUint32(t+o,le);
    const readVal=(type,count,off)=>{const sizes={1:1,2:1,3:2,4:4,5:8,7:1,9:4,10:8};const total=(sizes[type]||1)*count;const base=total<=4?t+off:t+u32(off);
     if(type===2)return String.fromCharCode(...b.slice(base,base+count)).replace(/\0.*$/,'');
     const vals=[];for(let i=0;i<Math.min(count,8);i++){const o=base+i*(sizes[type]||1);
      if(type===3)vals.push(dv.getUint16(o,le));else if(type===4)vals.push(dv.getUint32(o,le));
      else if(type===5){const n=dv.getUint32(o,le),d=dv.getUint32(o+4,le);vals.push(d?((n/d).toFixed(4)+' ('+n+'/'+d+')'):n)}
      else if(type===10){const n=dv.getInt32(o,le),d=dv.getInt32(o+4,le);vals.push(d?(n/d).toFixed(3):n)}
      else if(type===9)vals.push(dv.getInt32(o,le));else vals.push(b[o])}
     return vals.join(', ')};
    const walk=(off,depth)=>{if(!off||depth>3)return;const n=u16(off);
     for(let i=0;i<n;i++){const e=off+2+i*12,tag=u16(e),type=u16(e+2),count=u32(e+4);
      if(tag===0x8769||tag===0x8825){walk(u32(e+8),depth+1);continue}
      const name=TAGS[tag]||('0x'+tag.toString(16).toUpperCase().padStart(4,'0'));
      try{rows.push([name,String(readVal(type,count,e+8))])}catch(_){}}
    };
    try{walk(u32(4),0)}catch(_){rows.push(['EXIF','تعذر قراءة بعض البيانات'])}
   }
   if(marker===0xDA)break;p+=2+len}
 }else if(b[0]===0x89&&b[1]===0x50){let p=8;const dv=new DataView(buf);
  while(p<b.length-8){const len=dv.getUint32(p),type=String.fromCharCode(...b.slice(p+4,p+8));
   if(type==='tEXt'||type==='iTXt'){const txt=new TextDecoder().decode(b.slice(p+8,p+8+len));rows.push(['PNG '+type,txt.replace(/\0/g,': ').slice(0,300)])}
   if(type==='IHDR'){rows.push(['Bit depth',b[p+16]],['Color type',b[p+17]])}
   if(type==='IEND')break;p+=12+len}
 }else if(String.fromCharCode(...b.slice(0,4))==='RIFF'){rows.push(['الصيغة','WebP (RIFF)'])}
 return rows}
function metaTable(rows){return '<table>'+rows.map(r=>`<tr><th>${H.esc(r[0])}</th><td>${H.esc(r[1])}</td></tr>`).join('')+'</table>'}
/* ---------- generic single-image factory ---------- */
function buildControls(specs,onChange){const wrap=H.el('<div></div>'),fields={};
 const rows=[];let cur=[];
 const flush=()=>{if(cur.length){rows.push(H.row(...cur));cur=[]}};
 for(const s of specs||[]){const[key,type,label,a,b2,c2]=s;let f;
  if(type==='range')f=H.range(label,a,b2,c2,s[6]||1);
  else if(type==='select')f=H.select(label,a,b2);
  else if(type==='color')f=H.color(label,a);
  else if(type==='text')f=H.text(label,a||'',b2||'');
  else if(type==='number')f=H.number(label,a);
  else if(type==='check'){f=H.check(label,!!a);fields[key]=f;cur.push(f);f.querySelector('input').onchange=onChange;continue}
  fields[key]=f;cur.push(f);
  f.querySelector('input,select,textarea').addEventListener('input',onChange);
  if(cur.length>=3)flush()}
 flush();rows.forEach(r=>wrap.append(r));
 const values=()=>{const v={};for(const k in fields){const inp=fields[k].querySelector('input,select,textarea');v[k]=inp.type==='checkbox'?inp.checked:(inp.type==='range'||inp.type==='number'?parseFloat(inp.value)||0:inp.value)}return v};
 return{wrap,values,fields}}
function downloadRow(getCanvas,base,defFmt){const fmt=H.select('صيغة التنزيل',[['image/png','PNG'],['image/jpeg','JPG'],['image/webp','WebP']],defFmt||'image/png');
 const q=H.range('الجودة %',10,100,92);
 const btn=H.btn('تنزيل الصورة',async()=>{const c=getCanvas();if(!c)return H.toast('ارفع صورة الأول');
  let src=c;if(fmt.querySelector('select').value==='image/jpeg'){src=C(c.width,c.height);const x=ctx2(src);x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(c,0,0)}
  const blob=await H.canvasBlob(src,fmt.querySelector('select').value,H.numVal(q)/100);
  if(!blob)return H.toast('الصيغة دي مش مدعومة في متصفحك');
  const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[fmt.querySelector('select').value];
  H.download(blob,base+'.'+ext);H.toast('اتنزلت ✓ '+H.fmtBytes(blob.size))});
 return H.row(fmt,q,btn)}
const ACCEPT='image/*,.heic,.heif,.avif,.svg,.ico,.bmp';
async function loadFile(file){
 Core.validate.file(file);
 const type=await Core.files.detectFile(file);
 const IMG_OK=['png','jpeg','gif','webp','bmp','xml/svg','unknown'];
 if(!IMG_OK.includes(type))
  throw new Error('الملف مش صورة فعليًا (المحتوى: '+type+') — الامتداد ممكن يكون مضلّل');
 try{return await H.loadImage(file)}catch(e){
 if(/heic|heif/i.test(file.name+file.type))throw new Error('متصفحك مش بيدعم فك HEIC/HEIF — جرّب Chrome حديث أو حوّلها من الآيفون لـ JPG الأول');
 if(/avif/i.test(file.name+file.type))throw new Error('متصفحك مش بيدعم فك AVIF — جرّب Chrome/Edge حديث');
 throw new Error('تعذر قراءة الصورة دي في المتصفح')}}
function single(root,tool,spec){ // spec: {controls,apply(src,v,ctx),accept,fmt,note,multiple?}
 let img=null,file=null,srcCanvas=null,result=null,timer=null;
 const note=spec.note?H.el(`<p class="muted">${spec.note}</p>`):null;
 const preview=H.el('<div style="margin-top:14px"></div>'),info=H.out(),extra=H.el('<div style="margin-top:10px"></div>');
 const ctl=buildControls(spec.controls,()=>{clearTimeout(timer);timer=setTimeout(render,120)});
 const dl=downloadRow(()=>result&&result.canvas||result,tool.slug,spec.fmt);
 async function render(){if(!img)return;try{
   const v=ctl.values();let r=await spec.apply(clone(srcCanvas),v,{img,file});
   if(r&&r.canvas!==undefined||r&&r.text!==undefined||r&&r.info!==undefined){result=r}else result={canvas:r};
   preview.innerHTML='';extra.innerHTML='';
   if(result.canvas){result.canvas.className='preview';preview.append(result.canvas)}
   if(result.text!==undefined){const ta=H.el(`<textarea class="mono" style="min-height:220px">${H.esc(result.text)}</textarea>`);preview.append(ta);
    extra.append(H.row(H.btn('نسخ',()=>H.copy(result.text),'ghost'),H.btn('تنزيل كملف',()=>H.downloadText(result.text,result.textName||tool.slug+'.txt'),'ghost')))}
   info.innerHTML=result.info||'';
   if(result.actions)extra.append(H.row(...result.actions));
   dl.style.display=result.canvas&&!result.noDownload?'':'none';
  }catch(e){info.innerHTML='<span class="err">'+H.esc(e.message)+'</span>'}}
 const drop=H.drop(spec.accept||ACCEPT,false,'اسحب الصورة هنا أو اضغط للاختيار',async files=>{
   file=files[0];try{img=await loadFile(file);srcCanvas=fromImg(img);
    if(spec.onLoad)spec.onLoad(img,file,ctl);
    H.toast(img.naturalWidth+'×'+img.naturalHeight+' — '+H.fmtBytes(file.size));render();
   }catch(e){info.innerHTML='<span class="err">'+H.esc(e.message)+'</span>'}});
 if(note)root.append(note);
 root.append(drop,ctl.wrap,preview,info,extra,dl);dl.style.display='none';
 return{render,ctl,get img(){return img},get file(){return file}}}
function multi(root,tool,spec){ // spec {controls,process(items,v)->{canvas|blob,info,actions},accept,label,btnText}
 let items=[];
 const preview=H.el('<div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:10px"></div>'),info=H.out(),extra=H.el('<div style="margin-top:10px"></div>');
 const ctl=buildControls(spec.controls,()=>{});
 const list=H.el('<p class="muted"></p>');
 const drop=H.drop(spec.accept||ACCEPT,true,spec.label||'اسحب الصور هنا أو اضغط للاختيار (ممكن أكتر من صورة)',async files=>{
   items=[];preview.innerHTML='';let loaded=0;
   for(const f of files){info.textContent='بيحمّل الصور… '+(++loaded)+'/'+files.length;
    try{const img=await loadFile(f);items.push({file:f,img,canvas:fromImg(img)});
     const t=scaled(items[items.length-1].canvas,140,Math.max(1,140*img.naturalHeight/img.naturalWidth));t.className='preview';t.title=f.name;preview.append(t);
    }catch(e){info.innerHTML+='<div class="err">'+H.esc(f.name)+': '+H.esc(e.message)+'</div>'}}
   list.textContent=items.length?('اتحمّل '+items.length+' صورة: '+items.map(i=>i.file.name).join('، ')):'';
 });
 const btn=H.btn(spec.btnText||'نفّذ',async()=>{if(!items.length)return H.toast('ارفع صور الأول');
   btn.disabled=true;btn.textContent='شغال…';
   try{const r=await spec.process(items,ctl.values(),
     frac=>{info.textContent='بيعالج… '+Math.round(frac*100)+'%'});
    if(r.canvas){preview.innerHTML='';r.canvas.className='preview';preview.append(r.canvas)}
    if(r.previews){preview.innerHTML='';r.previews.forEach(c=>{c.className='preview';preview.append(c)})}
    if(r.imgEl){preview.innerHTML='';r.imgEl.className='preview';preview.append(r.imgEl)}
    info.innerHTML=r.info||'';extra.innerHTML='';
    if(r.actions)extra.append(H.row(...r.actions));
    if(r.canvas&&!r.noDownload)extra.append(downloadRow(()=>r.canvas,tool.slug,spec.fmt));
   }catch(e){info.innerHTML='<span class="err">'+H.esc(e.message)+'</span>'}
   btn.disabled=false;btn.textContent=spec.btnText||'نفّذ'});
 if(spec.note)root.append(H.el(`<p class="muted">${spec.note}</p>`));
 root.append(drop,list,ctl.wrap,H.row(btn),preview,info,extra)}
async function zipDownload(files,name){const zip=new JSZip();
 for(const f of files)zip.file(Core.files.safeName(f.name),await f.blob.arrayBuffer());
 H.download(await zip.generateAsync({type:'blob'}),name)}
const baseName=n=>n.replace(/\.[^.]+$/,'');
/* ---------- single-image tool specs ---------- */
function textDraw(src,v,top,bottom){const c=clone(src),x=ctx2(c),fs=Math.max(10,Math.round(c.width*(v.size||8)/100));
 x.font='900 '+fs+'px Arial, sans-serif';x.textAlign='center';x.lineJoin='round';
 const draw=(t,y)=>{if(!t)return;const lines=String(t).split('\n');lines.forEach((ln,i)=>{const yy=y+i*fs*1.15;
   if(v.stroke!==false){x.strokeStyle=v.strokeColor||'#000';x.lineWidth=fs/7;x.strokeText(ln,c.width/2,yy)}
   x.fillStyle=v.color||'#fff';x.fillText(ln,c.width/2,yy)})};
 draw(top,fs*1.25);const bl=String(bottom||'').split('\n').length;draw(bottom,c.height-fs*0.45-(bl-1)*fs*1.15);return c}
function frameMock(src,kind,v){const pad=kind==='phone'?26:kind==='laptop'?30:44,top=kind==='phone'?34:kind==='laptop'?26:44;
 const iw=Math.min(src.width,1400),ih=Math.round(src.height*iw/src.width);
 const W=iw+pad*2,Hh=ih+top+pad+(kind==='laptop'?34:0),c=C(W,Hh),x=ctx2(c);
 if(v&&v.bg){x.fillStyle=v.bg;x.fillRect(0,0,W,Hh)}
 x.shadowColor='rgba(0,0,0,.45)';x.shadowBlur=28;x.shadowOffsetY=10;
 x.fillStyle=kind==='phone'||kind==='laptop'?'#111318':'#f2f3f5';rr(x,pad-8,top-8,iw+16,ih+16,kind==='phone'?36:14);x.fill();x.shadowBlur=0;x.shadowOffsetY=0;
 x.save();rr(x,pad,top,iw,ih,kind==='phone'?28:6);x.clip();x.drawImage(src,pad,top,iw,ih);x.restore();
 if(kind==='browser'||kind==='macos'||kind==='windows'){x.fillStyle=kind==='windows'?'#e8eaed':'#dee1e6';rr(x,pad-8,top-8,iw+16,40,14);x.fill();x.fillRect(pad-8,top+18,iw+16,14);
  if(kind==='windows'){x.fillStyle='#444';x.font='16px Arial';x.textAlign='right';x.fillText('—   ▢   ✕',W-pad-6,top+14);x.textAlign='left';x.fillText(v&&v.title||'نافذة',pad+6,top+14)}
  else{['#ff5f57','#febc2e','#28c840'].forEach((col,i)=>{x.fillStyle=col;x.beginPath();x.arc(pad+14+i*24,top+12,7,0,7);x.fill()});
   if(kind==='browser'){x.fillStyle='#fff';rr(x,pad+92,top-1,Math.max(120,iw-190),26,13);x.fill();x.fillStyle='#555';x.font='14px Arial';x.textAlign='left';x.fillText(''+(v&&v.title||'example.com'),pad+106,top+17)}}}
 if(kind==='phone'){x.fillStyle='#000';rr(x,W/2-52,top-2,104,20,10);x.fill()}
 if(kind==='laptop'){x.fillStyle='#c8ccd2';x.beginPath();x.moveTo(pad-46,Hh-8);x.lineTo(W-pad+46,Hh-8);x.lineTo(W-pad+18,Hh-34);x.lineTo(pad-18,Hh-34);x.closePath();x.fill();
  x.fillStyle='#a9adb5';rr(x,W/2-70,Hh-34,140,8,4);x.fill()}
 return c}
function specFor(slug){
 const R=(k,l,a,b,v,st)=>[k,'range',l,a,b,v,st];
 switch(slug){
 case 'grayscale-image':return{controls:[R('amt','قوة التدرج الرمادي %',0,100,100)],apply:(s,v)=>filtered(s,`grayscale(${v.amt}%)`)};
 case 'sepia-filter':return{controls:[R('amt','قوة السيبيا %',0,100,100)],apply:(s,v)=>filtered(s,`sepia(${v.amt}%)`)};
 case 'invert-image':return{controls:[R('amt','قوة العكس %',0,100,100)],apply:(s,v)=>filtered(s,`invert(${v.amt}%)`)};
 case 'blur-image':return{controls:[R('amt','قوة التمويه (بكسل)',0,40,6)],apply:(s,v)=>{const c=C(s.width,s.height),x=ctx2(c);x.filter=`blur(${v.amt}px)`;x.drawImage(s,-v.amt,-v.amt,s.width+v.amt*2,s.height+v.amt*2);return c}};
 case 'hue-shift':return{controls:[R('amt','إزاحة اللون (درجة)',-180,180,90)],apply:(s,v)=>filtered(s,`hue-rotate(${v.amt}deg)`)};
 case 'gamma-correction':return{controls:[R('g','جاما',0.2,3,1.4,0.05)],apply:(s,v)=>{const lut=[...Array(256)].map((_,i)=>255*Math.pow(i/255,1/v.g));return pixel(s,(r,g,b,a)=>[lut[r],lut[g],lut[b],a])}};
 case 'threshold-image':return{controls:[R('t','العتبة',0,255,128),['inv','check','عكس النتيجة',false]],apply:(s,v)=>pixel(s,(r,g,b,a)=>{let y=(0.299*r+0.587*g+0.114*b)>v.t?255:0;if(v.inv)y=255-y;return[y,y,y,a]})};
 case 'posterize-image':return{controls:[R('levels','عدد المستويات',2,16,4)],apply:(s,v)=>{const step=255/(v.levels-1);return pixel(s,(r,g,b,a)=>[r,g,b].map(x=>Math.round(x/step)*step).concat(a))}};
 case 'solarize-image':return{controls:[R('t','عتبة السولرة',0,255,128)],apply:(s,v)=>pixel(s,(r,g,b,a)=>[r,g,b].map(x=>x>v.t?255-x:x).concat(a))};
 case 'sharpen-image':return{controls:[R('amt','قوة الحدة',0,3,1,0.1)],apply:(s,v)=>conv(s,[0,-v.amt,0,-v.amt,1+4*v.amt,-v.amt,0,-v.amt,0],1)};
 case 'edge-detection':return{controls:[['mode','select','الطريقة',[['sobel','Sobel'],['lap','Laplacian'],['prewitt','Prewitt']],'sobel'],['inv','check','خلفية بيضاء',true]],
  apply:(s,v)=>{const g=pixel(s,(r,gg,b,a)=>{const y=0.299*r+0.587*gg+0.114*b;return[y,y,y,255]});
   if(v.mode==='lap'){const o=conv(g,[-1,-1,-1,-1,8,-1,-1,-1,-1],1);return v.inv?filtered(o,'invert(100%)'):o}
   const kx=v.mode==='sobel'?[-1,0,1,-2,0,2,-1,0,1]:[-1,0,1,-1,0,1,-1,0,1],ky=v.mode==='sobel'?[-1,-2,-1,0,0,0,1,2,1]:[-1,-1,-1,0,0,0,1,1,1];
   const w=g.width,h=g.height,d=ctx2(g).getImageData(0,0,w,h).data,out=C(w,h),ox=ctx2(out),od=ox.createImageData(w,h);
   for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){let gx=0,gy=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const px=Math.min(w-1,Math.max(0,xx+i)),py=Math.min(h-1,Math.max(0,y+j)),val=d[(py*w+px)*4],ki=(j+1)*3+i+1;gx+=val*kx[ki];gy+=val*ky[ki]}
    let m=Math.min(255,Math.hypot(gx,gy));if(v.inv)m=255-m;const o=(y*w+xx)*4;od.data[o]=od.data[o+1]=od.data[o+2]=m;od.data[o+3]=255}
   ox.putImageData(od,0,0);return out}};
 case 'emboss-image':return{controls:[R('amt','القوة',0.5,3,1,0.1)],apply:(s,v)=>conv(s,[-2*v.amt,-v.amt,0,-v.amt,1,v.amt,0,v.amt,2*v.amt],1,0)};
 case 'film-grain':return{controls:[R('amt','قوة الحبيبات',0,80,22),['mono','check','أحادي اللون',true]],
  apply:(s,v)=>pixel(s,(r,g,b,a)=>{const n=(Math.random()-0.5)*2*v.amt;return v.mono?[r+n,g+n,b+n,a]:[r+(Math.random()-0.5)*2*v.amt,g+(Math.random()-0.5)*2*v.amt,b+(Math.random()-0.5)*2*v.amt,a]})};
 case 'vignette-effect':return{controls:[R('amt','قوة التعتيم %',0,100,55),R('rad','نصف القطر %',20,100,72)],
  apply:(s,v)=>{const c=clone(s),x=ctx2(c),r=Math.hypot(s.width,s.height)/2*v.rad/100;
   const g=x.createRadialGradient(s.width/2,s.height/2,r*0.35,s.width/2,s.height/2,r);
   g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${v.amt/100})`);
   x.fillStyle=g;x.fillRect(0,0,s.width,s.height);return c}};
 case 'colorize-image':return{controls:[['color','color','اللون','#2b7de0'],R('amt','القوة %',0,100,60)],
  apply:(s,v)=>{const[tR,tG,tB]=hexRgb(v.color),k=v.amt/100;return pixel(s,(r,g,b,a)=>{const y=0.299*r+0.587*g+0.114*b;return[r+(tR*y/255-r)*k,g+(tG*y/255-g)*k,b+(tB*y/255-b)*k,a]})}};
 case 'image-pixelate':case 'pixel-art-maker':return{controls:[R('px','حجم البكسل',2,80,slug==='pixel-art-maker'?10:16),R('colors','تقليل الألوان (0=لا)',0,32,slug==='pixel-art-maker'?12:0)],
  apply:(s,v)=>{const w=Math.max(1,Math.round(s.width/v.px)),h=Math.max(1,Math.round(s.height/v.px));let small=scaled(s,w,h);
   if(v.colors>=2){const pal=paletteOf(s,v.colors);small=pixel(small,(r,g,b,a)=>{let best=pal[0],bd=1e18;for(const p of pal){const d=(r-p.r)**2+(g-p.g)**2+(b-p.b)**2;if(d<bd){bd=d;best=p}}return[best.r,best.g,best.b,a]})}
   return scaled(small,s.width,s.height,false)}};
 case 'photo-to-sketch':return{controls:[R('blur','نعومة الخطوط',1,40,14),R('contrast','التباين %',50,220,120)],
  apply:(s,v)=>{const g=filtered(s,'grayscale(100%)');const inv=filtered(g,'invert(100%)');
   const bl=C(s.width,s.height),bx=ctx2(bl);bx.filter=`blur(${v.blur}px)`;bx.drawImage(inv,-v.blur,-v.blur,s.width+v.blur*2,s.height+v.blur*2);
   const gd=ctx2(g).getImageData(0,0,s.width,s.height),bd=ctx2(bl).getImageData(0,0,s.width,s.height);
   for(let i=0;i<gd.data.length;i+=4){const denom=255-bd.data[i];let val=denom<=0?255:Math.min(255,gd.data[i]*255/denom);val=clamp((val-128)*v.contrast/100+128);gd.data[i]=gd.data[i+1]=gd.data[i+2]=val;gd.data[i+3]=255}
   const o=C(s.width,s.height);ctx2(o).putImageData(gd,0,0);return o}};
 case 'image-color-blindness':return{controls:[['type','select','نوع عمى الألوان',[['protan','Protanopia — أحمر'],['deutan','Deuteranopia — أخضر'],['tritan','Tritanopia — أزرق'],['achroma','Achromatopsia — كلي']],'deutan']],
  apply:(s,v)=>{const M={protan:[.567,.433,0,.558,.442,0,0,.242,.758],deutan:[.625,.375,0,.7,.3,0,0,.3,.7],tritan:[.95,.05,0,0,.433,.567,0,.475,.525],achroma:[.299,.587,.114,.299,.587,.114,.299,.587,.114]}[v.type];
   return pixel(s,(r,g,b,a)=>[M[0]*r+M[1]*g+M[2]*b,M[3]*r+M[4]*g+M[5]*b,M[6]*r+M[7]*g+M[8]*b,a])}};
 case 'image-filters':case 'image-effects':case 'photo-editor':return{controls:[
   R('bri','السطوع %',0,220,100),R('con','التباين %',0,220,100),R('sat','التشبع %',0,300,100),
   R('hue','اللون (درجة)',-180,180,0),R('sep','سيبيا %',0,100,0),R('gray','رمادي %',0,100,0),
   R('blur','تمويه',0,20,0),R('inv','عكس %',0,100,0),
   ['preset','select','فلتر جاهز',[['none','بدون'],['warm','دافئ'],['cold','بارد'],['bw','أبيض وأسود'],['vintage','قديم'],['vivid','حيوي'],['fade','باهت']],'none']],
  apply:(s,v)=>{let f=`brightness(${v.bri}%) contrast(${v.con}%) saturate(${v.sat}%) hue-rotate(${v.hue}deg) sepia(${v.sep}%) grayscale(${v.gray}%) blur(${v.blur}px) invert(${v.inv}%)`;
   f+={none:'',warm:' sepia(35%) saturate(130%)',cold:' hue-rotate(18deg) saturate(85%) brightness(105%)',bw:' grayscale(100%) contrast(115%)',vintage:' sepia(55%) contrast(90%) brightness(108%)',vivid:' saturate(175%) contrast(112%)',fade:' contrast(78%) brightness(112%) saturate(70%)'}[v.preset];
   const c=C(s.width,s.height),x=ctx2(c);x.filter=f;const p=v.blur;x.drawImage(s,-p,-p,s.width+p*2,s.height+p*2);return c}};
 case 'image-transform':return{controls:[R('rot','التدوير (درجة)',-180,180,0),R('scale','المقياس %',10,300,100),R('skewX','ميل أفقي',-60,60,0),R('skewY','ميل رأسي',-60,60,0),['flipH','check','قلب أفقي',false],['flipV','check','قلب رأسي',false]],
  apply:(s,v)=>{const rad=v.rot*Math.PI/180,sc=v.scale/100,w=Math.ceil((Math.abs(s.width*Math.cos(rad))+Math.abs(s.height*Math.sin(rad)))*sc)+Math.abs(v.skewX)*4,h=Math.ceil((Math.abs(s.width*Math.sin(rad))+Math.abs(s.height*Math.cos(rad)))*sc)+Math.abs(v.skewY)*4;
   const c=C(w,h),x=ctx2(c);x.translate(w/2,h/2);x.rotate(rad);x.transform(1,Math.tan(v.skewY*Math.PI/180),Math.tan(v.skewX*Math.PI/180),1,0,0);x.scale(sc*(v.flipH?-1:1),sc*(v.flipV?-1:1));x.drawImage(s,-s.width/2,-s.height/2);return c}};
 case 'image-rotate':case 'batch-rotate':return{controls:[['deg','select','زاوية التدوير',[['90','90° يمين'],['-90','90° شمال'],['180','180°'],['45','45°'],['-45','-45°']],'90'],['bg','color','لون الخلفية','#000000']],
  apply:(s,v)=>{const d=+v.deg,rad=d*Math.PI/180,swap=Math.abs(d)===90,w=swap?s.height:Math.ceil(Math.abs(s.width*Math.cos(rad))+Math.abs(s.height*Math.sin(rad))),h=swap?s.width:Math.ceil(Math.abs(s.width*Math.sin(rad))+Math.abs(s.height*Math.cos(rad)));
   const c=C(w,h),x=ctx2(c);x.fillStyle=v.bg;x.fillRect(0,0,w,h);x.translate(w/2,h/2);x.rotate(rad);x.drawImage(s,-s.width/2,-s.height/2);return c}};
 case 'image-flip':return{controls:[['dir','select','اتجاه القلب',[['h','أفقي (مرآة)'],['v','رأسي'],['both','الاتنين']],'h']],
  apply:(s,v)=>{const c=C(s.width,s.height),x=ctx2(c);x.translate(v.dir!=='v'?s.width:0,v.dir!=='h'?s.height:0);x.scale(v.dir!=='v'?-1:1,v.dir!=='h'?-1:1);x.drawImage(s,0,0);return c}};
 case 'image-resize':case 'batch-resize':return{controls:[['w','number','العرض (بكسل)',800],['h','number','الارتفاع (0=تلقائي)',0],R('pct','أو نسبة % (0=تجاهل)',0,400,0),['keep','check','الحفاظ على النسبة',true]],
  apply:(s,v)=>{let w,h;if(v.pct>0){w=s.width*v.pct/100;h=s.height*v.pct/100}
   else{w=v.w||s.width;h=v.h>0?v.h:(v.keep?s.height*w/s.width:s.height);if(v.keep&&v.h>0){const sc=Math.min(v.w/s.width,v.h/s.height);w=s.width*sc;h=s.height*sc}}
   if(w>20000||h>20000||w*h>120e6)throw new Error('المقاس المطلوب ضخم جدًا — الحد 20000 بكسل للضلع و120 ميجابكسل');
   const o=scaled(s,Math.max(1,w),Math.max(1,h));return{canvas:o,info:`الأصلي ${s.width}×${s.height} ← الجديد <b>${o.width}×${o.height}</b>`}}};
 case 'image-crop':case 'batch-crop':return{controls:[R('x','من الشمال %',0,90,10),R('y','من فوق %',0,90,10),R('w','العرض %',5,100,80),R('h','الارتفاع %',5,100,80),
   ['ratio','select','نسبة جاهزة (تتجاهل العرض/الارتفاع)',[['free','حرة'],['1:1','1:1 مربع'],['4:3','4:3'],['16:9','16:9'],['9:16','9:16'],['3:4','3:4']],'free']],
  apply:(s,v)=>{let cw,ch;if(v.ratio!=='free'){const[a,b]=v.ratio.split(':').map(Number);cw=Math.min(s.width,s.height*a/b);ch=cw*b/a}
   else{cw=s.width*v.w/100;ch=s.height*v.h/100}
   const x0=Math.min(s.width-cw,s.width*v.x/100),y0=Math.min(s.height-ch,s.height*v.y/100);
   const c=C(cw,ch);ctx2(c).drawImage(s,x0,y0,cw,ch,0,0,c.width,c.height);
   return{canvas:c,info:`المقصوص: <b>${c.width}×${c.height}</b> من (${Math.round(x0)},${Math.round(y0)})`}}};
 case 'circle-crop':return{controls:[R('pad','حشو %',0,30,0),['bg','color','لون الخلفية (للJPG)','#000000']],
  apply:(s,v)=>{const d=Math.min(s.width,s.height),c=C(d,d),x=ctx2(c);x.beginPath();x.arc(d/2,d/2,d/2*(1-v.pad/100),0,7);x.clip();x.drawImage(s,(s.width-d)/2,(s.height-d)/2,d,d,0,0,d,d);return c}};
 case 'rounded-corners':return{controls:[R('rad','نصف قطر الزوايا (بكسل)',0,300,40)],
  apply:(s,v)=>{const c=C(s.width,s.height),x=ctx2(c);rr(x,0,0,s.width,s.height,v.rad);x.clip();x.drawImage(s,0,0);return c}};
 case 'image-border':return{controls:[R('w','سمك الإطار (بكسل)',1,200,24),['color','color','لون الإطار','#2b7de0'],R('rad','استدارة الزوايا',0,120,0)],
  apply:(s,v)=>{const c=C(s.width+v.w*2,s.height+v.w*2),x=ctx2(c);x.fillStyle=v.color;rr(x,0,0,c.width,c.height,v.rad);x.fill();x.drawImage(s,v.w,v.w);return c}};
 case 'image-compress':case 'image-optimizer':case 'batch-compress':return{controls:[R('q','الجودة %',5,100,72),['maxw','number','أقصى عرض (0=الأصلي)',1600],['fmt','select','الصيغة',[['image/jpeg','JPG'],['image/webp','WebP'],['image/png','PNG']],'image/jpeg']],
  fmt:'image/jpeg',
  apply:async(s,v,ctx)=>{const w=v.maxw>0&&s.width>v.maxw?v.maxw:s.width,o=scaled(s,w,s.height*w/s.width);
   const blob=await H.canvasBlob(o,v.fmt,v.q/100);const orig=ctx&&ctx.file?ctx.file.size:0;
   return{canvas:o,info:`الأصلي: <b>${H.fmtBytes(orig)}</b> (${s.width}×${s.height}) ← المضغوطة تقريبًا: <b>${H.fmtBytes(blob?blob.size:0)}</b> (${o.width}×${o.height})${orig&&blob?' — توفير '+Math.max(0,Math.round((1-blob.size/orig)*100))+'%':''}<br><span class="muted">اختار نفس الصيغة والجودة تحت عند التنزيل.</span>`}}};
 case 'image-convert':case 'batch-convert':case 'batch-images':return{controls:[['fmt','select','حوّل إلى',[['image/png','PNG'],['image/jpeg','JPG'],['image/webp','WebP']],'image/png'],R('q','الجودة %',10,100,92),['maxw','number','أقصى عرض (0=الأصلي)',0]],
  apply:(s,v)=>{const w=v.maxw>0&&s.width>v.maxw?v.maxw:s.width,o=scaled(s,w,s.height*w/s.width);
   return{canvas:o,info:`جاهزة للتنزيل بصيغة <b>${v.fmt.split('/')[1].toUpperCase()}</b> — اختارها تحت واضغط تنزيل.`}}};
 case 'jpg-to-png':case 'bmp-to-png':case 'avif-to-png':case 'webp-to-png':case 'gif-to-png':return{fmt:'image/png',note:'ارفع الصورة واضغط «تنزيل الصورة» — هتتنزل PNG (الـ GIF هيتاخد أول فريم).',apply:s=>s};
 case 'png-to-jpg':case 'avif-to-jpg':case 'webp-to-jpg':case 'heic-to-jpg':return{fmt:'image/jpeg',controls:[['bg','color','لون تعبئة الشفافية','#ffffff']],
  apply:(s,v)=>{const c=C(s.width,s.height),x=ctx2(c);x.fillStyle=v.bg;x.fillRect(0,0,c.width,c.height);x.drawImage(s,0,0);return c}};
 case 'jpg-to-webp':case 'png-to-webp':return{fmt:'image/webp',note:'ارفع الصورة واضغط «تنزيل الصورة» — هتتنزل WebP بالجودة اللي تختارها تحت.',apply:s=>s};
 case 'svg-to-png':return{accept:'image/svg+xml,.svg',fmt:'image/png',controls:[['w','number','العرض المطلوب (بكسل)',1024],['bg','color','لون الخلفية','#000000'],['transparent','check','خلفية شفافة',true]],
  apply:(s,v)=>{const w=Math.min(8192,Math.max(16,v.w||1024)),h=Math.min(8192,s.height*w/s.width),c=C(w,h),x=ctx2(c);if(!v.transparent){x.fillStyle=v.bg;x.fillRect(0,0,w,h)}x.drawImage(s,0,0,w,h);return c}};
 case 'remove-background':case 'remove-white-background':case 'green-screen-remover':return{controls:[
   R('tol','حساسية الإزالة',0,160,slug==='green-screen-remover'?70:42),R('feather','تنعيم الحواف',0,80,18),
   ['mode','select','لون الخلفية',[['corners','من زوايا الصورة'],['white','أبيض'],['green','أخضر (كروما)'],['black','أسود']],slug==='remove-white-background'?'white':slug==='green-screen-remover'?'green':'corners']],
  note:'إزالة خلفية بلون الخلفية مع tolerance — تشتغل أحسن مع خلفية موحّدة اللون. النتيجة PNG شفافة.',
  apply:(s,v)=>{let target=[255,255,255];
   if(v.mode==='green')target=[0,200,0];else if(v.mode==='black')target=[0,0,0];
   else if(v.mode==='corners'){const d=ctx2(s).getImageData(0,0,s.width,s.height).data,pts=[[2,2],[s.width-3,2],[2,s.height-3],[s.width-3,s.height-3]];
    target=[0,1,2].map(ch=>pts.reduce((sum,[px,py])=>sum+d[(py*s.width+px)*4+ch],0)/4)}
   return pixel(s,(r,g,b,a)=>{let dist;
    if(v.mode==='green'){const greenness=g-Math.max(r,b);dist=Math.max(0,110-greenness*1.6)}
    else dist=Math.hypot(r-target[0],g-target[1],b-target[2]);
    let alpha=a;if(dist<v.tol)alpha=0;else if(dist<v.tol+v.feather)alpha=a*(dist-v.tol)/Math.max(1,v.feather);
    return[r,g,b,alpha]})}};
 case 'signature-extractor':return{controls:[R('t','عتبة البياض',80,255,200),['color','color','لون التوقيع','#111111'],['keep','check','الحفاظ على اللون الأصلي',false]],
  apply:(s,v)=>{const[tr,tg,tb]=hexRgb(v.color);return pixel(s,(r,g,b,a)=>{const lum=0.299*r+0.587*g+0.114*b;
   const alpha=lum>=v.t?0:Math.min(255,(v.t-lum)/(v.t)*340);
   return v.keep?[r,g,b,alpha]:[tr,tg,tb,alpha]})}};
 case 'add-caption':case 'add-text-to-image':return{controls:[['top','text','النص اللي فوق','','اكتب هنا'],['bottom','text','النص اللي تحت','','اكتب هنا'],R('size','حجم الخط %',2,25,8),['color','color','لون النص','#ffffff'],['strokeColor','color','لون الحدود','#000000']],
  apply:(s,v)=>textDraw(s,v,v.top,v.bottom)};
 case 'meme-generator':return{controls:[['top','text','النص اللي فوق','TOP TEXT'],['bottom','text','النص اللي تحت','BOTTOM TEXT'],R('size','حجم الخط %',3,25,10),['color','color','لون النص','#ffffff']],
  apply:(s,v)=>textDraw(s,{...v,strokeColor:'#000000'},(v.top||'').toUpperCase(),(v.bottom||'').toUpperCase())};
 case 'image-watermark':return{controls:[['text','text','نص العلامة المائية','© اسمي'],R('size','حجم الخط %',1,20,5),R('opacity','الشفافية %',5,100,45),R('angle','الزاوية',-60,60,-24),
   ['pos','select','المكان',[['tile','مكررة على الصورة كلها'],['br','تحت يمين'],['bl','تحت شمال'],['center','في النص'],['tr','فوق يمين']],'tile'],['color','color','اللون','#ffffff']],
  apply:(s,v)=>{const c=clone(s),x=ctx2(c),fs=Math.max(10,s.width*v.size/100);
   x.font='700 '+fs+'px Arial';x.fillStyle=v.color;x.globalAlpha=v.opacity/100;x.textAlign='center';
   if(v.pos==='tile'){x.translate(s.width/2,s.height/2);x.rotate(v.angle*Math.PI/180);
    const stepX=x.measureText(v.text).width+fs*3,stepY=fs*4,diag=Math.hypot(s.width,s.height);
    for(let yy=-diag/2;yy<diag/2;yy+=stepY)for(let xx=-diag/2;xx<diag/2;xx+=stepX)x.fillText(v.text,xx,yy)}
   else{const pos={br:[s.width*0.82,s.height*0.94],bl:[s.width*0.18,s.height*0.94],center:[s.width/2,s.height/2],tr:[s.width*0.82,s.height*0.08]}[v.pos];
    x.translate(pos[0],pos[1]);x.rotate(v.angle*Math.PI/180);x.fillText(v.text,0,0)}
   return c}};
 case 'image-redact':case 'image-watermark-remover':return{controls:[R('x','بداية المنطقة من الشمال %',0,95,60),R('y','بداية المنطقة من فوق %',0,95,80),R('w','عرض المنطقة %',2,100,35),R('h','ارتفاع المنطقة %',2,100,15),
   ['mode','select','طريقة الطمس',[['pixel','بكسلة'],['blur','تمويه قوي'],['fill','تغطية بلون'],['clone','نسخ من منطقة مجاورة']],'pixel'],['color','color','لون التغطية','#000000'],R('amt','قوة الطمس',2,60,18)],
  note:slug==='image-watermark-remover'?'حدّد منطقة العلامة المائية بالمنزلقات وهيتم طمسها/تغطيتها — دي مش إزالة ذكية بالذكاء الاصطناعي.':'حدّد المنطقة الحساسة بالمنزلقات وهيتم طمسها نهائيًا في الصورة المنزّلة.',
  apply:(s,v)=>{const c=clone(s),x=ctx2(c),rx=s.width*v.x/100,ry=s.height*v.y/100,rw=Math.min(s.width-rx,s.width*v.w/100),rh=Math.min(s.height-ry,s.height*v.h/100);
   if(v.mode==='fill'){x.fillStyle=v.color;x.fillRect(rx,ry,rw,rh)}
   else if(v.mode==='clone'){const sx=Math.max(0,rx-rw);x.drawImage(s,sx,ry,rw,rh,rx,ry,rw,rh)}
   else if(v.mode==='blur'){x.save();x.beginPath();x.rect(rx,ry,rw,rh);x.clip();x.filter=`blur(${v.amt}px)`;x.drawImage(s,0,0);x.restore()}
   else{const tw=Math.max(1,Math.round(rw/v.amt)),th=Math.max(1,Math.round(rh/v.amt)),tmp=C(tw,th);ctx2(tmp).drawImage(s,rx,ry,rw,rh,0,0,tw,th);x.imageSmoothingEnabled=false;x.drawImage(tmp,rx,ry,rw,rh)}
   return c}};
 case 'browser-mockup':return{controls:[['title','text','العنوان في الشريط','example.com'],['bg','color','لون خلفية الصورة','#10151c']],apply:(s,v)=>frameMock(s,'browser',v)};
 case 'macos-window-frame':return{controls:[['bg','color','لون خلفية الصورة','#10151c']],apply:(s,v)=>frameMock(s,'macos',v)};
 case 'windows-window-frame':return{controls:[['title','text','عنوان النافذة','نافذة'],['bg','color','لون خلفية الصورة','#10151c']],apply:(s,v)=>frameMock(s,'windows',v)};
 case 'phone-mockup':return{controls:[['bg','color','لون خلفية الصورة','#10151c']],apply:(s,v)=>frameMock(s,'phone',v)};
 case 'laptop-mockup':return{controls:[['bg','color','لون خلفية الصورة','#10151c']],apply:(s,v)=>frameMock(s,'laptop',v)};
 case 'screenshot-studio':return{controls:[R('pad','حشو حول اللقطة (بكسل)',0,240,80),['bg','color','لون الخلفية 1','#2b7de0'],['bg2','color','لون الخلفية 2 (تدرج)','#7b2be0'],R('rad','استدارة الزوايا',0,80,18),R('shadow','قوة الظل',0,80,36)],
  apply:(s,v)=>{const c=C(s.width+v.pad*2,s.height+v.pad*2),x=ctx2(c),gr=x.createLinearGradient(0,0,c.width,c.height);gr.addColorStop(0,v.bg);gr.addColorStop(1,v.bg2);x.fillStyle=gr;x.fillRect(0,0,c.width,c.height);
   x.shadowColor='rgba(0,0,0,.5)';x.shadowBlur=v.shadow;x.shadowOffsetY=v.shadow/3;
   x.save();rr(x,v.pad,v.pad,s.width,s.height,v.rad);x.clip();x.drawImage(s,v.pad,v.pad);x.restore();return c}};
 case 'profile-picture-maker':return{controls:[R('size','المقاس (بكسل)',128,2048,1024),['shape','select','الشكل',[['circle','دائرة'],['rounded','مربع مستدير'],['square','مربع']],'circle'],
   R('border','سمك الإطار',0,60,0),['borderColor','color','لون الإطار','#2b7de0'],['bg','color','لون الخلفية','#10151c'],R('zoom','تقريب %',50,250,100)],
  apply:(s,v)=>{const d=v.size,c=C(d,d),x=ctx2(c);x.fillStyle=v.bg;x.fillRect(0,0,d,d);
   x.save();if(v.shape==='circle'){x.beginPath();x.arc(d/2,d/2,d/2-v.border,0,7);x.clip()}else{rr(x,v.border,v.border,d-v.border*2,d-v.border*2,v.shape==='rounded'?d*0.18:0);x.clip()}
   const z=v.zoom/100,sc=Math.max(d/s.width,d/s.height)*z,w=s.width*sc,h=s.height*sc;x.drawImage(s,(d-w)/2,(d-h)/2,w,h);x.restore();
   if(v.border>0){x.strokeStyle=v.borderColor;x.lineWidth=v.border;if(v.shape==='circle'){x.beginPath();x.arc(d/2,d/2,d/2-v.border/2,0,7);x.stroke()}else{rr(x,v.border/2,v.border/2,d-v.border,d-v.border,v.shape==='rounded'?d*0.18:0);x.stroke()}}
   return c}};
 case 'image-dimensions':case 'image-viewer':return{controls:[R('zoom','التقريب %',10,300,100),['bg','select','الخلفية',[['dark','غامقة'],['checker','شفافة (مربعات)'],['white','بيضاء']],'dark']],
  apply:(s,v,ctx)=>{const c=C(s.width,s.height),x=ctx2(c);
   if(v.bg==='checker'){const t=16;for(let yy=0;yy<s.height;yy+=t)for(let xx=0;xx<s.width;xx+=t){x.fillStyle=((xx+yy)/t)%2?'#bbb':'#fff';x.fillRect(xx,yy,t,t)}}
   else{x.fillStyle=v.bg==='white'?'#fff':'#05080b';x.fillRect(0,0,s.width,s.height)}
   x.drawImage(s,0,0);const disp=scaled(c,Math.round(s.width*v.zoom/100),Math.round(s.height*v.zoom/100));
   const mp=(s.width*s.height/1e6).toFixed(2),ratio=(s.width/s.height).toFixed(3);
   const gcd=(a,b)=>b?gcd(b,a%b):a,g=gcd(s.width,s.height);
   return{canvas:disp,info:`الأبعاد: <b>${s.width} × ${s.height}</b> بكسل — ${mp} ميجابكسل<br>نسبة العرض:الارتفاع ${s.width/g}:${s.height/g} (${ratio})<br>الحجم: ${H.fmtBytes(ctx.file.size)} — النوع: ${H.esc(ctx.file.type||'—')}<br>للطباعة عند 300dpi: ${(s.width/300*2.54).toFixed(1)}×${(s.height/300*2.54).toFixed(1)} سم`}}};
 case 'exif-viewer':case 'image-metadata':return{controls:[],note:'بيانات EXIF والملف — التنزيل تحت بيطلع نسخة نظيفة من غير بيانات وصفية.',
  apply:async(s,v,ctx)=>{const rows=await parseMeta(ctx.file);rows.unshift(['الأبعاد',s.width+' × '+s.height]);
   return{canvas:s,info:metaTable(rows)+`<p class="muted">${rows.length<=5?'مفيش بيانات EXIF في الصورة دي (غالبًا اتشالت قبل كده أو الصيغة مش بتحملها).':''}</p>`}}};
 case 'exif-remover':case 'remove-metadata':return{controls:[],fmt:'image/jpeg',note:'الصورة هتتعاد ترميزها من الصفر — كل بيانات EXIF والموقع والكاميرا هتتشال. نزّلها JPG أو PNG من تحت.',
  apply:async(s,v,ctx)=>{const rows=await parseMeta(ctx.file);
   return{canvas:s,info:`اتلاقى <b>${Math.max(0,rows.length-4)}</b> حقل بيانات وصفية — كلها هتتشال في النسخة المنزّلة لأنها بتتبني من البكسلات بس.`}}};
 case 'color-extractor':case 'palette-generator':case 'image-palette':return{controls:[R('n','عدد الألوان',3,16,8)],
  apply:(s,v)=>{const pal=paletteOf(s,v.n),sw=90,c=C(Math.max(s.width,pal.length*sw),s.height+sw),x=ctx2(c);
   x.fillStyle='#0b0f14';x.fillRect(0,0,c.width,c.height);x.drawImage(s,0,0);
   pal.forEach((p,i)=>{x.fillStyle=p.hex;x.fillRect(i*sw,s.height,sw,sw);x.fillStyle='#fff';x.font='bold 15px monospace';x.textAlign='center';
    x.shadowColor='#000';x.shadowBlur=4;x.fillText(p.hex.toUpperCase(),i*sw+sw/2,s.height+sw/2+5);x.shadowBlur=0});
   const list=pal.map(p=>p.hex.toUpperCase()).join('\n');
   return{canvas:c,info:pal.map(p=>`<span style="display:inline-block;width:16px;height:16px;border-radius:4px;background:${p.hex};vertical-align:-3px"></span> <b dir="ltr">${p.hex.toUpperCase()}</b> rgb(${Math.round(p.r)},${Math.round(p.g)},${Math.round(p.b)})`).join('<br>'),
    actions:[H.btn('نسخ الألوان',()=>H.copy(list),'ghost'),H.btn('تنزيل اللوحة كملف',()=>H.downloadText(list,'palette.txt'),'ghost')]}}};
 case 'image-to-ascii':return{controls:[R('w','العرض (حرف)',20,240,110),['chars','select','مجموعة الرموز',[['std','قياسية @%#*+=-:. '],['blocks','كتل █▓▒░ '],['simple','بسيطة #*+. ']],'std'],['inv','check','عكس الإضاءة',false]],
  apply:(s,v)=>{const sets={std:'@%#*+=-:. ',blocks:'█▓▒░ ',simple:'#*+. '};let chars=sets[v.chars];if(v.inv)chars=[...chars].reverse().join('');
   const w=v.w,h=Math.max(1,Math.round(s.height/s.width*w*0.5)),small=scaled(s,w,h),d=ctx2(small).getImageData(0,0,w,h).data;let out='';
   for(let y=0;y<h;y++){for(let xx=0;xx<w;xx++){const i=(y*w+xx)*4,lum=(0.299*d[i]+0.587*d[i+1]+0.114*d[i+2])/255;out+=chars[Math.min(chars.length-1,Math.floor((1-lum)*chars.length))]}out+='\n'}
   return{text:out,textName:'ascii-art.txt',info:'فن ASCII جاهز — انسخه أو نزّله كملف نصي.'}}};
 case 'image-to-base64':return{controls:[['fmt','select','الصيغة',[['image/png','PNG'],['image/jpeg','JPG'],['image/webp','WebP']],'image/png'],R('q','الجودة %',10,100,90),['dataUrl','check','Data URL كامل',true]],
  apply:async(s,v)=>{const blob=await H.canvasBlob(s,v.fmt,v.q/100);const buf=new Uint8Array(await blob.arrayBuffer());let bin='';
   for(let i=0;i<buf.length;i+=32768)bin+=String.fromCharCode(...buf.subarray(i,i+32768));
   const b64=btoa(bin);return{text:v.dataUrl?`data:${v.fmt};base64,${b64}`:b64,textName:'image-base64.txt',
    info:`الحجم: ${H.fmtBytes(blob.size)} ← Base64: ${b64.length.toLocaleString()} حرف`}}};
 case 'image-to-ico':case 'favicon-generator':return{controls:[['sizes','select','المقاسات',[['multi','16+32+48 (قياسي)'],['all','16 لحد 256'],['single','32 فقط']],'multi']],
  note:'هيتنزّل ملف favicon.ico حقيقي (PNG مضغوط جواه).',
  apply:(s,v)=>{const sizes=v.sizes==='all'?[16,24,32,48,64,128,256]:v.sizes==='single'?[32]:[16,32,48];
   const preview=C(256,256);cover(ctx2(preview),s,0,0,256,256);
   return{canvas:preview,noDownload:true,info:'المقاسات جوّه الـ ICO: '+sizes.join('، '),
    actions:[H.btn('تنزيل favicon.ico',async()=>H.download(await icoBlob(s,sizes),'favicon.ico')),
             H.btn('تنزيل ZIP بكل المقاسات PNG',async()=>{const files=[];for(const z of sizes){const c=C(z,z);cover(ctx2(c),s,0,0,z,z);files.push({name:`icon-${z}x${z}.png`,blob:await H.canvasBlob(c,'image/png')})}zipDownload(files,'favicons.zip')},'ghost')]}}};
 case 'app-icon-generator':return{controls:[R('rad','استدارة الزوايا %',0,50,22),['bg','color','لون الخلفية','#2b7de0'],['pad','range','حشو حول الأيقونة %',0,40,10]],
  apply:(s,v)=>{const d=1024,c=C(d,d),x=ctx2(c);x.fillStyle=v.bg;rr(x,0,0,d,d,d*v.rad/100);x.fill();
   x.save();rr(x,0,0,d,d,d*v.rad/100);x.clip();const p=d*v.pad/100;contain(x,s,p,p,d-p*2,d-p*2);x.restore();
   return{canvas:c,noDownload:true,info:'أيقونة 1024×1024 — نزّل حزمة المقاسات الجاهزة للآيفون والأندرويد والويب.',
    actions:[H.btn('تنزيل ZIP بكل المقاسات',async()=>{const sizes=[1024,512,384,256,192,180,152,144,128,120,96,72,64,48,32,16],files=[];
      for(const z of sizes)files.push({name:`icon-${z}x${z}.png`,blob:await H.canvasBlob(scaled(c,z,z),'image/png')});
      files.push({name:'favicon.ico',blob:await icoBlob(c,[16,32,48])});zipDownload(files,'app-icons.zip')}),
     H.btn('تنزيل 1024 PNG بس',async()=>H.download(await H.canvasBlob(c,'image/png'),'icon-1024.png'),'ghost')]}}};
 default:return null;
 }
}
/* ---------- multi / special image tools ---------- */
function batchTool(root,tool){
 const inner=tool.slug==='batch-images'?'image-convert':tool.slug;
 const spec=specFor(inner)||specFor('image-convert');
 multi(root,tool,{controls:spec.controls,btnText:'عالج الكل ونزّل ZIP',
  note:'ارفع صور كتير، ظبط الإعدادات، وهيتعالجوا كلهم ويتنزلوا في ملف ZIP واحد.',
  process:async(items,v,onProgress)=>{const files=[],previews=[],failed=[];let fmt='image/png',q=0.92;
   if(v.fmt)fmt=v.fmt;if(tool.slug==='batch-compress')fmt=v.fmt||'image/jpeg';if(v.q)q=v.q/100;
   const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[fmt];
   const results=await Core.execution.batch(items,async it=>{
    let r=await spec.apply(clone(it.canvas),v,{img:it.img,file:it.file});
    const c=r.canvas||r;let src=c;
    if(fmt==='image/jpeg'){src=C(c.width,c.height);const x=ctx2(src);x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(c,0,0)}
    const blob=await H.canvasBlob(src,fmt,q);
    if(!blob)throw new Error('الصيغة مش مدعومة في المتصفح');
    return{name:baseName(it.file.name)+'-'+tool.slug.replace('batch-','')+'.'+ext,blob,
      orig:it.file.size,preview:scaled(c,160,Math.max(1,160*c.height/c.width))};
   },{concurrency:2,onProgress});
   results.forEach((r,i)=>{if(r.ok){files.push(r.value);previews.push(r.value.preview)}
    else failed.push(items[i].file.name+': '+r.error.message)});
   if(!files.length)throw new Error('فشلت معالجة كل الصور — '+failed.join('؛ '));
   const tot=files.reduce((a,f)=>a+f.blob.size,0),orig=files.reduce((a,f)=>a+f.orig,0);
   return{previews,info:`اتعالج <b>${files.length}</b> صورة — الحجم قبل ${H.fmtBytes(orig)} وبعد ${H.fmtBytes(tot)}.`+
     (failed.length?`<br><span class="err">فشل ${failed.length}: ${failed.map(x=>H.esc(x)).join('؛ ')}</span>`:''),
    actions:[H.btn('تنزيل الكل ZIP',()=>zipDownload(files,tool.slug+'.zip'))]}}})}
function combineTool(root,tool){
 multi(root,tool,{controls:[['mode','select','طريقة الدمج',[['h','جنب بعض أفقي'],['v','فوق بعض رأسي'],['grid','شبكة'],['overlay','تراكب بشفافية']],'h'],
   ['gap','range','مسافة بين الصور',0,80,8],['bg','color','لون الخلفية','#000000'],['opacity','range','شفافية التراكب %',10,100,60],['cols','number','أعمدة الشبكة',2]],
  btnText:'ادمج الصور',
  process:async(items,v)=>{let c;const x0=v.gap;
   if(v.mode==='overlay'){const w=Math.max(...items.map(i=>i.canvas.width)),h=Math.max(...items.map(i=>i.canvas.height));c=C(w,h);const x=ctx2(c);
    x.fillStyle=v.bg;x.fillRect(0,0,w,h);items.forEach((it,i)=>{x.globalAlpha=i===0?1:v.opacity/100;x.drawImage(it.canvas,(w-it.canvas.width)/2,(h-it.canvas.height)/2)});x.globalAlpha=1}
   else if(v.mode==='grid'){const cols=Math.max(1,v.cols),rows=Math.ceil(items.length/cols),cw=Math.max(...items.map(i=>i.canvas.width)),ch=Math.max(...items.map(i=>i.canvas.height));
    c=C(cols*cw+(cols+1)*x0,rows*ch+(rows+1)*x0);const x=ctx2(c);x.fillStyle=v.bg;x.fillRect(0,0,c.width,c.height);
    items.forEach((it,i)=>{const col=i%cols,row=(i/cols)|0;cover(x,it.canvas,x0+col*(cw+x0),x0+row*(ch+x0),cw,ch)})}
   else if(v.mode==='h'){const h=Math.min(...items.map(i=>i.canvas.height));
    const parts=items.map(it=>scaled(it.canvas,it.canvas.width*h/it.canvas.height,h));
    c=C(parts.reduce((a,p)=>a+p.width,0)+x0*(parts.length+1),h+x0*2);const x=ctx2(c);x.fillStyle=v.bg;x.fillRect(0,0,c.width,c.height);
    let px=x0;parts.forEach(p=>{x.drawImage(p,px,x0);px+=p.width+x0})}
   else{const w=Math.min(...items.map(i=>i.canvas.width));
    const parts=items.map(it=>scaled(it.canvas,w,it.canvas.height*w/it.canvas.width));
    c=C(w+x0*2,parts.reduce((a,p)=>a+p.height,0)+x0*(parts.length+1));const x=ctx2(c);x.fillStyle=v.bg;x.fillRect(0,0,c.width,c.height);
    let py=x0;parts.forEach(p=>{x.drawImage(p,x0,py);py+=p.height+x0})}
   return{canvas:c,info:`النتيجة ${c.width}×${c.height} من ${items.length} صورة.`}}})}
function compareTool(root,tool){
 multi(root,tool,{controls:[['mode','select','طريقة المقارنة',[['side','جنب بعض'],['diff','إظهار الفرق'],['blend','مزج 50%']],'side']],
  btnText:'قارن (أول صورتين)',label:'ارفع صورتين للمقارنة',
  process:async(items,v)=>{if(items.length<2)throw new Error('ارفع صورتين على الأقل');
   const[a,b]=[items[0].canvas,items[1].canvas];
   if(v.mode==='side'){const h=Math.min(a.height,b.height,900),pa=scaled(a,a.width*h/a.height,h),pb=scaled(b,b.width*h/b.height,h);
    const c=C(pa.width+pb.width+12,h+34),x=ctx2(c);x.fillStyle='#0b0f14';x.fillRect(0,0,c.width,c.height);
    x.drawImage(pa,0,34);x.drawImage(pb,pa.width+12,34);x.fillStyle='#fff';x.font='bold 18px Arial';
    x.fillText(items[0].file.name+' — '+a.width+'×'+a.height,8,24);x.fillText(items[1].file.name+' — '+b.width+'×'+b.height,pa.width+20,24);
    return{canvas:c,info:`الأولى ${a.width}×${a.height} (${H.fmtBytes(items[0].file.size)}) — التانية ${b.width}×${b.height} (${H.fmtBytes(items[1].file.size)})`}}
   const w=Math.min(a.width,b.width),h=Math.min(a.height,b.height);
   const ca=scaled(a,w,h),cb=scaled(b,w,h),da=ctx2(ca).getImageData(0,0,w,h),db=ctx2(cb).getImageData(0,0,w,h);
   let diffPx=0,total=0;const out=C(w,h),ox=ctx2(out),od=ox.createImageData(w,h);
   for(let i=0;i<da.data.length;i+=4){const d=Math.max(Math.abs(da.data[i]-db.data[i]),Math.abs(da.data[i+1]-db.data[i+1]),Math.abs(da.data[i+2]-db.data[i+2]));
    total+=d;if(d>24)diffPx++;
    if(v.mode==='diff'){od.data[i]=Math.min(255,d*3);od.data[i+1]=od.data[i+2]=Math.min(255,d*3);od.data[i+3]=255}
    else{od.data[i]=(da.data[i]+db.data[i])/2;od.data[i+1]=(da.data[i+1]+db.data[i+1])/2;od.data[i+2]=(da.data[i+2]+db.data[i+2])/2;od.data[i+3]=255}}
   ox.putImageData(od,0,0);const pct=(diffPx/(w*h)*100).toFixed(2);
   return{canvas:out,info:`نسبة البكسلات المختلفة: <b>${pct}%</b> — متوسط الفرق ${(total/(w*h)).toFixed(1)} من 255.`}}})}
function splitTool(root,tool){
 single(root,tool,{controls:[['rows','number','عدد الصفوف',2],['cols','number','عدد الأعمدة',2]],
  apply:(s,v)=>{const rows=Math.max(1,Math.min(20,v.rows)),cols=Math.max(1,Math.min(20,v.cols));
   const preview=clone(s),x=ctx2(preview);x.strokeStyle='#ff3355';x.lineWidth=Math.max(2,s.width/400);
   for(let i=1;i<cols;i++){x.beginPath();x.moveTo(s.width*i/cols,0);x.lineTo(s.width*i/cols,s.height);x.stroke()}
   for(let i=1;i<rows;i++){x.beginPath();x.moveTo(0,s.height*i/rows);x.lineTo(s.width,s.height*i/rows);x.stroke()}
   return{canvas:preview,noDownload:true,info:`هتتقسم ${rows}×${cols} = ${rows*cols} قطعة.`,
    actions:[H.btn('تنزيل القطع ZIP',async()=>{const files=[],tw=s.width/cols,th=s.height/rows;
      for(let r=0;r<rows;r++)for(let cc=0;cc<cols;cc++){const c=C(tw,th);ctx2(c).drawImage(s,cc*tw,r*th,tw,th,0,0,c.width,c.height);
       files.push({name:`part-${r+1}-${cc+1}.png`,blob:await H.canvasBlob(c,'image/png')})}
      zipDownload(files,'image-parts.zip')})]}}})}
function stitchTool(root,tool,dir){
 multi(root,tool,{controls:[['gap','range','مسافة بين اللقطات',0,60,0],['bg','color','لون الخلفية','#000000']],
  btnText:'خيّط اللقطات',label:'ارفع اللقطات بالترتيب',
  process:async(items,v)=>{let c;
   if(dir==='v'){const w=Math.min(...items.map(i=>i.canvas.width));
    const parts=items.map(it=>scaled(it.canvas,w,it.canvas.height*w/it.canvas.width));
    c=C(w,parts.reduce((a,p)=>a+p.height,0)+v.gap*(parts.length-1));const x=ctx2(c);x.fillStyle=v.bg;x.fillRect(0,0,c.width,c.height);
    let y=0;parts.forEach(p=>{x.drawImage(p,0,y);y+=p.height+v.gap})}
   else{const h=Math.min(...items.map(i=>i.canvas.height));
    const parts=items.map(it=>scaled(it.canvas,it.canvas.width*h/it.canvas.height,h));
    c=C(parts.reduce((a,p)=>a+p.width,0)+v.gap*(parts.length-1),h);const x=ctx2(c);x.fillStyle=v.bg;x.fillRect(0,0,c.width,c.height);
    let px=0;parts.forEach(p=>{x.drawImage(p,px,0);px+=p.width+v.gap})}
   return{canvas:c,info:`اللقطة المدمجة ${c.width}×${c.height} من ${items.length} لقطة.`}}})}
function spriteTool(root,tool){
 multi(root,tool,{controls:[['cols','number','عدد الأعمدة',4],['pad','range','مسافة بين الأيقونات',0,40,4],['cell','number','مقاس الخلية (0=الأكبر)',0]],
  btnText:'اعمل Sprite Sheet',
  process:async(items,v)=>{const cols=Math.max(1,v.cols),rows=Math.ceil(items.length/cols);
   const cell=v.cell>0?v.cell:Math.max(...items.map(i=>Math.max(i.canvas.width,i.canvas.height)));
   const c=C(cols*(cell+v.pad)+v.pad,rows*(cell+v.pad)+v.pad),x=ctx2(c);let css='';
   items.forEach((it,i)=>{const col=i%cols,row=(i/cols)|0,px=v.pad+col*(cell+v.pad),py=v.pad+row*(cell+v.pad);
    contain(x,it.canvas,px,py,cell,cell);
    css+=`.icon-${baseName(it.file.name).replace(/[^a-z0-9-_]/gi,'-')} { width:${cell}px; height:${cell}px; background:url('sprite.png') -${px}px -${py}px; }\n`});
   return{canvas:c,info:`الورقة ${c.width}×${c.height} — ${items.length} أيقونة في شبكة ${cols}×${rows}.`,
    actions:[H.btn('تنزيل CSS',()=>H.downloadText(css,'sprite.css'),'ghost'),H.btn('نسخ CSS',()=>H.copy(css),'ghost')]}}})}
function contactTool(root,tool){
 multi(root,tool,{controls:[['cols','number','عدد الأعمدة',4],['cell','number','عرض الخلية',320],['bg','color','لون الخلفية','#0b0f14'],['labels','check','إظهار أسماء الملفات',true]],
  btnText:'اعمل ورقة الاتصال',
  process:async(items,v)=>{const cols=Math.max(1,v.cols),rows=Math.ceil(items.length/cols),cellW=v.cell,cellH=Math.round(cellW*0.75)+(v.labels?30:8);
   const c=C(cols*cellW+8*(cols+1),rows*cellH+8*(rows+1)),x=ctx2(c);x.fillStyle=v.bg;x.fillRect(0,0,c.width,c.height);
   items.forEach((it,i)=>{const col=i%cols,row=(i/cols)|0,px=8+col*(cellW+8),py=8+row*(cellH+8);
    cover(x,it.canvas,px,py,cellW,cellH-(v.labels?30:8));
    if(v.labels){x.fillStyle='#c6d3df';x.font='14px Arial';x.textAlign='center';x.fillText(it.file.name.slice(0,38),px+cellW/2,py+cellH-8)}});
   return{canvas:c,info:`ورقة ${c.width}×${c.height} فيها ${items.length} صورة.`}}})}
function gifMakerTool(root,tool){
 multi(root,tool,{controls:[['width','number','العرض (بكسل)',480],['delay','range','مدة كل فريم (ms)',40,2000,400],['fps','number','أو FPS (0=استخدم المدة)',0]],
  btnText:'اصنع GIF',label:'ارفع صور الفريمات بالترتيب',
  note:'بيتعمل GIF حقيقي (GIF89a + LZW) محليًا. الألوان بتتقلل لـ 256 لون فممكن تلاحظ تدرج أقل في الصور الفوتوغرافية.',
  process:async(items,v)=>{if(items.length<2)throw new Error('ارفع صورتين على الأقل عشان يبقى فيه حركة');
   if(items.length>200)throw new Error('عدد الفريمات كبير زيادة — الحد 200 صورة');
   const w=Math.max(16,Math.min(1200,v.width||480));
   const h=Math.max(1,Math.min(1200,Math.round(items[0].canvas.height*w/items[0].canvas.width)));
   const frames=items.map(it=>{const c=C(w,h),x=ctx2(c);x.fillStyle='#000';x.fillRect(0,0,w,h);contain(x,it.canvas,0,0,w,h);return c});
   const delay=v.fps>0?1000/v.fps:v.delay;
   const blob=gifEncode(frames,delay);
   const img=document.createElement('img');img.src=Core.resources.objectUrl(blob);img.alt='GIF preview';
   img.onload=()=>Core.resources.revoke(img.src);
   return{imgEl:img,noDownload:true,info:`GIF ${w}×${h} — ${frames.length} فريم — ${H.fmtBytes(blob.size)}`,
    actions:[H.btn('تنزيل GIF',()=>H.download(blob,'animation.gif'))]}}})}
function gifFramesTool(root,tool){
 const preview=H.el('<div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:10px"></div>'),info=H.out(),extra=H.el('<div style="margin-top:10px"></div>');
 const drop=H.drop('image/gif,.gif',false,'اسحب ملف GIF هنا أو اضغط للاختيار',async files=>{
  preview.innerHTML='';extra.innerHTML='';
  try{Core.validate.file(files[0],{maxBytes:64*1024*1024});
   await Core.files.assertType(files[0],['gif'],'GIF');
   const frames=gifDecode(await files[0].arrayBuffer());
   frames.forEach((f,i)=>{const t=scaled(f.canvas,180,Math.max(1,180*f.canvas.height/f.canvas.width));t.className='preview';t.title='فريم '+(i+1)+' — '+f.delay+'ms';preview.append(t)});
   info.innerHTML=`اتستخرج <b>${frames.length}</b> فريم — المقاس ${frames[0].canvas.width}×${frames[0].canvas.height} — المدة الكلية ${(frames.reduce((a,f)=>a+f.delay,0)/1000).toFixed(2)} ثانية.`;
   extra.append(H.row(H.btn('تنزيل كل الفريمات ZIP',async()=>{const fs=[];
     for(let i=0;i<frames.length;i++)fs.push({name:`frame-${String(i+1).padStart(3,'0')}.png`,blob:await H.canvasBlob(frames[i].canvas,'image/png')});
     zipDownload(fs,'gif-frames.zip')}),
    H.btn('تنزيل أول فريم PNG',async()=>H.download(await H.canvasBlob(frames[0].canvas,'image/png'),'frame-001.png'),'ghost')));
  }catch(e){info.innerHTML='<span class="err">'+H.esc(e.message)+'</span>'}});
 root.append(drop,preview,info,extra)}
function textFaviconTool(root,tool){
 const preview=H.el('<div style="margin-top:14px"></div>'),info=H.out();
 const ctl=buildControls([['text','text','النص أو الحرف','T'],['bg','color','لون الخلفية','#2b7de0'],['fg','color','لون النص','#ffffff'],['rad','range','استدارة الزوايا %',0,50,22],['size','range','حجم النص %',30,95,62]],render);
 function make(){const v=ctl.values(),d=512,c=C(d,d),x=ctx2(c);x.fillStyle=v.bg;rr(x,0,0,d,d,d*v.rad/100);x.fill();
  x.fillStyle=v.fg;x.font='900 '+(d*v.size/100)+'px Arial';x.textAlign='center';x.textBaseline='middle';
  x.fillText((v.text||'T').slice(0,3),d/2,d/2+6);return c}
 function render(){preview.innerHTML='';const c=scaled(make(),192,192);c.className='preview';preview.append(c)}
 render();
 root.append(ctl.wrap,preview,info,H.row(
  H.btn('تنزيل favicon.ico',async()=>H.download(await icoBlob(make(),[16,32,48]),'favicon.ico')),
  H.btn('تنزيل ZIP بكل المقاسات',async()=>{const src=make(),files=[];for(const z of[16,32,48,64,128,180,192,512])files.push({name:`icon-${z}x${z}.png`,blob:await H.canvasBlob(scaled(src,z,z),'image/png')});zipDownload(files,'text-favicons.zip')},'ghost'),
  H.btn('نسخ كود HTML',()=>H.copy('<link rel="icon" href="/favicon.ico" sizes="any">\n<link rel="apple-touch-icon" href="/icon-180x180.png">'),'ghost')))}
function webcamTool(root,tool){
 const video=H.el('<video class="preview" autoplay playsinline muted style="max-width:100%"></video>');
 const preview=H.el('<div style="margin-top:14px"></div>'),info=H.out();let stream=null,shot=null;
 const start=H.btn('شغّل الكاميرا',async()=>{try{stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1920},height:{ideal:1080}},audio:false});
   video.srcObject=stream;info.textContent='الكاميرا شغالة — اضغط «التقط صورة».'}catch(e){info.innerHTML='<span class="err">تعذر تشغيل الكاميرا: '+H.esc(e.message)+'</span>'}});
 const snap=H.btn('التقط صورة',()=>{if(!video.videoWidth)return H.toast('شغّل الكاميرا الأول');
  shot=C(video.videoWidth,video.videoHeight);ctx2(shot).drawImage(video,0,0);
  preview.innerHTML='';const p=clone(shot);p.className='preview';preview.append(p);
  info.innerHTML=`اتلقطت صورة ${shot.width}×${shot.height}.`});
 const stop=H.btn('اقفل الكاميرا',()=>{if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;info.textContent='الكاميرا اتقفلت.'},'ghost');
 new MutationObserver((_,obs)=>{if(!document.body.contains(video)){
   if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;obs.disconnect()}})
  .observe(document.body,{childList:true,subtree:true});
 root.append(H.row(start,snap,stop),H.el('<div style="margin-top:14px"></div>'),video,preview,info,
  downloadRow(()=>shot,'webcam-photo','image/png'))}
function dpiTool(root,tool){
 const ctl=buildControls([['w','number','العرض (بكسل)',3000],['h','number','الارتفاع (بكسل)',2000],['dpi','number','DPI',300],
  ['pw','number','أو عرض الطباعة (سم)',25],['pdpi','number','DPI للطباعة',300]],render);
 const info=H.out();
 function render(){const v=ctl.values();
  const iw=v.w/v.dpi,ih=v.h/v.dpi;
  info.innerHTML=`<div class="big-num">${(iw*2.54).toFixed(1)} × ${(ih*2.54).toFixed(1)} سم</div>
   <p>مقاس الطباعة عند ${v.dpi} DPI: ${iw.toFixed(2)}×${ih.toFixed(2)} بوصة (${(iw*2.54).toFixed(1)}×${(ih*2.54).toFixed(1)} سم).</p>
   <p>عشان تطبع بعرض ${v.pw} سم عند ${v.pdpi} DPI محتاج صورة عرضها <b>${Math.round(v.pw/2.54*v.pdpi)}</b> بكسل.</p>
   <table><tr><th>DPI</th><th>مقاس الطباعة</th></tr>${[72,150,300,600].map(d=>`<tr><td>${d}</td><td>${(v.w/d*2.54).toFixed(1)}×${(v.h/d*2.54).toFixed(1)} سم</td></tr>`).join('')}</table>`}
 render();root.append(ctl.wrap,info)}
/* ---------- social image maker ---------- */
const SOCIAL_SIZES={'instagram-post-image':[1080,1080,'منشور إنستجرام'],'instagram-story-image':[1080,1920,'ستوري إنستجرام'],
 'linkedin-banner-image':[1584,396,'بانر لينكدإن'],'linkedin-post-image':[1200,627,'منشور لينكدإن'],'og-image-maker':[1200,630,'صورة OG للمشاركة'],
 'x-header-image':[1500,500,'هيدر X'],'x-post-image':[1600,900,'منشور X'],'youtube-banner-image':[2560,1440,'بانر يوتيوب'],
 'youtube-thumbnail-image':[1280,720,'صورة مصغرة يوتيوب']};
function socialTool(root,tool){
 let img=null;const preview=H.el('<div style="margin-top:14px"></div>'),info=H.out();
 const presets=Object.entries(SOCIAL_SIZES).map(([k,v])=>[k,`${v[2]} ${v[0]}×${v[1]}`]);
 const fixed=SOCIAL_SIZES[tool.slug];
 const ctl=buildControls([
  ...(fixed?[]:[['preset','select','المقاس الرسمي',presets,'og-image-maker']]),
  ['title','text','العنوان الرئيسي','عنوانك هنا'],['sub','text','النص الفرعي',''],
  ['bg','color','لون الخلفية','#0b1220'],['bg2','color','لون التدرج الثاني','#2b7de0'],['fg','color','لون النص','#ffffff'],
  ['size','range','حجم العنوان %',3,22,9],['overlay','range','تعتيم فوق الصورة %',0,90,35],
  ['fit','select','ملء الصورة',[['cover','تغطية كاملة'],['contain','احتواء كامل']],'cover'],
  ['align','select','محاذاة النص',[['center','في النص'],['right','يمين'],['left','شمال']],'center']],render);
 function render(){const v=ctl.values();const[w,h,label]=fixed||SOCIAL_SIZES[v.preset];
  const c=C(w,h),x=ctx2(c),gr=x.createLinearGradient(0,0,w,h);gr.addColorStop(0,v.bg);gr.addColorStop(1,v.bg2);
  x.fillStyle=gr;x.fillRect(0,0,w,h);
  if(img){if(v.fit==='cover')cover(x,img,0,0,w,h);else contain(x,img,0,0,w,h);
   x.fillStyle=`rgba(0,0,0,${v.overlay/100})`;x.fillRect(0,0,w,h)}
  const fs=w*v.size/100;x.fillStyle=v.fg;x.textAlign=v.align==='center'?'center':v.align;
  const tx=v.align==='center'?w/2:v.align==='right'?w*0.94:w*0.06;
  x.shadowColor='rgba(0,0,0,.55)';x.shadowBlur=fs/6;
  const wrap=(text,font,y)=>{x.font=font;const words=String(text||'').split(/\s+/);let line='',yy=y;
   for(const word of words){const test=line?line+' '+word:word;
    if(x.measureText(test).width>w*0.88&&line){x.fillText(line,tx,yy);line=word;yy+=fs*1.25}else line=test}
   if(line)x.fillText(line,tx,yy);return yy};
  let y=h/2-(v.sub?fs*0.4:0);
  y=wrap(v.title,'900 '+fs+'px Arial, sans-serif',y);
  if(v.sub)wrap(v.sub,'500 '+(fs*0.42)+'px Arial, sans-serif',y+fs*0.95);
  preview.innerHTML='';const disp=scaled(c,Math.min(w,900),h*Math.min(w,900)/w);disp.className='preview';preview.append(disp);
  info.innerHTML=`المقاس الرسمي: <b>${w}×${h}</b> (${label})${tool.slug==='youtube-banner-image'?' — المنطقة الآمنة للنص 1235×338 في النص.':''}`;
  render.canvas=c}
 const drop=H.drop(ACCEPT,false,'ارفع صورة خلفية (اختياري) أو اكتفي بالخلفية الملونة',async files=>{
  try{img=await loadFile(files[0]);render()}catch(e){info.innerHTML='<span class="err">'+H.esc(e.message)+'</span>'}});
 render();
 root.append(drop,ctl.wrap,preview,info,H.row(
  H.btn('تنزيل PNG',async()=>H.download(await H.canvasBlob(render.canvas,'image/png'),tool.slug+'.png')),
  H.btn('تنزيل JPG',async()=>H.download(await H.canvasBlob(render.canvas,'image/jpeg',0.92),tool.slug+'.jpg'),'ghost'),
  H.btn('شيل الصورة',()=>{img=null;render()},'ghost')))}
/* ---------- dispatch ---------- */
const BATCH=['batch-compress','batch-convert','batch-crop','batch-images','batch-resize','batch-rotate'];
ENGINES.image=function(root,tool){
 const slug=tool.slug;
 if(BATCH.includes(slug))return batchTool(root,tool);
 if(slug==='image-combine')return combineTool(root,tool);
 if(slug==='image-compare')return compareTool(root,tool);
 if(slug==='image-split')return splitTool(root,tool);
 if(slug==='screenshot-stitch-horizontal')return stitchTool(root,tool,'h');
 if(slug==='screenshot-stitch-vertical')return stitchTool(root,tool,'v');
 if(slug==='sprite-sheet-generator')return spriteTool(root,tool);
 if(slug==='contact-sheet')return contactTool(root,tool);
 if(slug==='gif-maker')return gifMakerTool(root,tool);
 if(slug==='gif-frames')return gifFramesTool(root,tool);
 if(slug==='text-favicon')return textFaviconTool(root,tool);
 if(slug==='webcam-photo')return webcamTool(root,tool);
 if(slug==='dpi-calculator')return dpiTool(root,tool);
 const spec=specFor(slug);
 if(spec)return single(root,tool,spec);
 return single(root,tool,{note:'ارفع الصورة وعدّل ونزّلها بالصيغة اللي تعجبك.',apply:s=>s});
};
ENGINES.social=function(root,tool){socialTool(root,tool)};
})();
