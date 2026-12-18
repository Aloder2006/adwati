(function(){
'use strict';
const C=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const baseName=n=>n.replace(/\.[^.]+$/,'');
const fmtDur=s=>{if(!isFinite(s))return'—';const m=Math.floor(s/60),ss=(s%60).toFixed(1);return m+':'+String(ss).padStart(4,'0')+' ('+s.toFixed(2)+' ث)'};
let AC=null;const audioCtx=()=>AC||(AC=new(window.AudioContext||window.webkitAudioContext)());
/* ---------- WAV encoder (8/16/24-bit PCM) ---------- */
function wavBlob(buffer,bits){bits=bits||16;const nCh=buffer.numberOfChannels,sr=buffer.sampleRate,len=buffer.length;
 const bytesPer=bits/8,block=nCh*bytesPer,dataLen=len*block;
 const buf=new ArrayBuffer(44+dataLen),dv=new DataView(buf);
 const ws=(o,s)=>{for(let i=0;i<s.length;i++)dv.setUint8(o+i,s.charCodeAt(i))};
 ws(0,'RIFF');dv.setUint32(4,36+dataLen,true);ws(8,'WAVE');ws(12,'fmt ');
 dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,nCh,true);
 dv.setUint32(24,sr,true);dv.setUint32(28,sr*block,true);dv.setUint16(32,block,true);dv.setUint16(34,bits,true);
 ws(36,'data');dv.setUint32(40,dataLen,true);
 const chans=[];for(let c=0;c<nCh;c++)chans.push(buffer.getChannelData(c));
 let off=44;
 for(let i=0;i<len;i++)for(let c=0;c<nCh;c++){let v=Math.max(-1,Math.min(1,chans[c][i]));
  if(bits===8){dv.setUint8(off,Math.round((v+1)*127.5));off+=1}
  else if(bits===16){dv.setInt16(off,Math.round(v*32767),true);off+=2}
  else{const n=Math.round(v*8388607);dv.setUint8(off,n&255);dv.setUint8(off+1,(n>>8)&255);dv.setUint8(off+2,(n>>16)&255);off+=3}}
 return new Blob([buf],{type:'audio/wav'})}
window.__wavBlob=wavBlob;
function makeBuffer(channels,sr){const len=channels[0].length;const b=new OfflineAudioContext(channels.length,len,sr);
 const buf=b.createBuffer(channels.length,len,sr);channels.forEach((ch,i)=>buf.copyToChannel(ch,i));return buf}
async function decodeFile(file){
 // فك الترميز بيحمّل الملف كله + PCM في الذاكرة — حد صريح بدل تجميد التبويب
 Core.validate.file(file,{maxBytes:500*1024*1024});
 const ctx=audioCtx();if(ctx.state==='suspended')await ctx.resume();
 return await ctx.decodeAudioData(await file.arrayBuffer())}
async function renderOffline(buffer,opts){opts=opts||{};
 const start=opts.start||0,end=opts.end!==undefined?Math.min(opts.end,buffer.duration):buffer.duration;
 const rate=opts.rate||1,dur=Math.max(0.01,(end-start)/rate);
 const nCh=opts.mono?1:buffer.numberOfChannels,sr=opts.sampleRate||buffer.sampleRate;
 const oc=new OfflineAudioContext(nCh,Math.ceil(dur*sr),sr);
 const src=oc.createBufferSource();src.buffer=buffer;src.playbackRate.value=rate;
 const gain=oc.createGain();const g=opts.gain!==undefined?opts.gain:1;
 const t0=0,t1=dur;
 if(opts.fadeIn>0){gain.gain.setValueAtTime(0,t0);gain.gain.linearRampToValueAtTime(g,Math.min(t1,opts.fadeIn))}
 else gain.gain.setValueAtTime(g,t0);
 if(opts.fadeOut>0){gain.gain.setValueAtTime(g,Math.max(t0,t1-opts.fadeOut));gain.gain.linearRampToValueAtTime(0,t1)}
 src.connect(gain);gain.connect(oc.destination);
 src.start(0,start,end-start);
 return await oc.startRendering()}
function reverseBuffer(buffer){const chans=[];for(let c=0;c<buffer.numberOfChannels;c++){const d=buffer.getChannelData(c),o=new Float32Array(d.length);
  for(let i=0;i<d.length;i++)o[i]=d[d.length-1-i];chans.push(o)}return makeBuffer(chans,buffer.sampleRate)}
function peakRms(buffer){let peak=0,sum=0,n=0;for(let c=0;c<buffer.numberOfChannels;c++){const d=buffer.getChannelData(c);
  for(let i=0;i<d.length;i+=7){const a=Math.abs(d[i]);if(a>peak)peak=a;sum+=d[i]*d[i];n++}}
 return{peak,rms:Math.sqrt(sum/Math.max(1,n))}}
/* OLA time-stretch: factor>1 longer (slower), pitch preserved */
function stretchBuffer(buffer,factor){if(Math.abs(factor-1)<0.01)return buffer;
 const grain=2048,hopOut=512,hopIn=hopOut/factor,sr=buffer.sampleRate,outChans=[];
 for(let c=0;c<buffer.numberOfChannels;c++){const input=buffer.getChannelData(c);
  const outLen=Math.ceil(input.length*factor)+grain,out=new Float32Array(outLen),norm=new Float32Array(outLen);
  const win=new Float32Array(grain);for(let i=0;i<grain;i++)win[i]=0.5-0.5*Math.cos(2*Math.PI*i/(grain-1));
  for(let posOut=0,posIn=0;posIn+grain<input.length;posOut+=hopOut,posIn+=hopIn){
   const pi=Math.round(posIn);
   for(let i=0;i<grain;i++){out[posOut+i]+=input[pi+i]*win[i];norm[posOut+i]+=win[i]}}
  const finalLen=Math.round(input.length*factor),res=new Float32Array(finalLen);
  for(let i=0;i<finalLen;i++)res[i]=norm[i]>0.001?out[i]/norm[i]:out[i];
  outChans.push(res)}
 return makeBuffer(outChans,sr)}
function concatBuffers(buffers,crossfadeSec){const sr=buffers[0].sampleRate,nCh=Math.max(...buffers.map(b=>b.numberOfChannels));
 const cf=Math.round((crossfadeSec||0)*sr);
 let total=buffers.reduce((a,b)=>a+b.length,0)-cf*(buffers.length-1);
 const chans=Array.from({length:nCh},()=>new Float32Array(total));
 let pos=0;buffers.forEach((b,bi)=>{for(let c=0;c<nCh;c++){const d=b.getChannelData(Math.min(c,b.numberOfChannels-1));
   for(let i=0;i<d.length;i++){const idx=pos+i;if(idx>=total)break;
    if(bi>0&&cf>0&&i<cf){const t=i/cf;chans[c][idx]=chans[c][idx]*(1-t)+d[i]*t}
    else chans[c][idx]=d[i]}}
  pos+=b.length-cf});
 return makeBuffer(chans,sr)}
function removeSilence(buffer,thresholdDb,minSilenceSec,padSec){const sr=buffer.sampleRate;
 const thresh=Math.pow(10,thresholdDb/20),win=Math.round(sr*0.02),nCh=buffer.numberOfChannels;
 const mono=new Float32Array(buffer.length);
 for(let c=0;c<nCh;c++){const d=buffer.getChannelData(c);for(let i=0;i<d.length;i++)mono[i]+=Math.abs(d[i])/nCh}
 const keep=[];let segStart=null,silenceRun=0;
 for(let i=0;i<mono.length;i+=win){let mx=0;for(let j=i;j<Math.min(mono.length,i+win);j++)mx=Math.max(mx,mono[j]);
  if(mx>thresh){if(segStart===null)segStart=i;silenceRun=0}
  else if(segStart!==null){silenceRun+=win;
   if(silenceRun>minSilenceSec*sr){keep.push([segStart,i-silenceRun]);segStart=null;silenceRun=0}}}
 if(segStart!==null)keep.push([segStart,mono.length]);
 if(!keep.length)throw new Error('الصوت كله تحت عتبة الصمت — قلّل الحساسية');
 const pad=Math.round(padSec*sr);
 const segs=keep.map(([a,b])=>[Math.max(0,a-pad),Math.min(mono.length,b+pad)]);
 const total=segs.reduce((a,[s,e])=>a+(e-s),0);
 const chans=[];for(let c=0;c<nCh;c++){const d=buffer.getChannelData(c),o=new Float32Array(total);let p=0;
  segs.forEach(([s,e])=>{o.set(d.subarray(s,e),p);p+=e-s});chans.push(o)}
 return{buffer:makeBuffer(chans,sr),segments:segs.length,removed:buffer.duration-total/sr}}
/* ---------- GIF encoder (for video-to-gif) ---------- */
function gifEncode(frames,delayMs){const w=frames[0].width,h=frames[0].height,delay=Math.max(2,Math.round(delayMs/10)),bytes=[];
 const push=(...a)=>bytes.push(...a),pushStr=s=>{for(const ch of s)bytes.push(ch.charCodeAt(0))};
 pushStr('GIF89a');push(w&255,w>>8,h&255,h>>8,0xF7,0,0);
 for(let i=0;i<256;i++){const r=(i>>5)&7,g=(i>>2)&7,b=i&3;push(r*255/7|0,g*255/7|0,b*255/3|0)}
 push(0x21,0xFF,11);pushStr('NETSCAPE2.0');push(3,1,0,0,0);
 for(const fr of frames){push(0x21,0xF9,4,0,delay&255,delay>>8,0,0);
  push(0x2C,0,0,0,0,w&255,w>>8,h&255,h>>8,0);
  const d=fr.getContext('2d').getImageData(0,0,w,h).data,idx=new Uint8Array(w*h);
  for(let i=0,p=0;i<d.length;i+=4,p++)idx[p]=((d[i]>>5)<<5)|((d[i+1]>>5)<<2)|(d[i+2]>>6);
  push(8);let dict=new Map(),next=258,codeSize=9;const out=[];let cur=0,bits=0;
  const emit=code=>{cur|=code<<bits;bits+=codeSize;while(bits>=8){out.push(cur&255);cur>>=8;bits-=8}};
  emit(256);let prefix=idx[0];
  for(let i=1;i<idx.length;i++){const k=idx[i],key=(prefix<<8)|k;
   if(dict.has(key))prefix=dict.get(key);
   else{emit(prefix);if(next<4096){dict.set(key,next++);if(next-1>=(1<<codeSize)&&codeSize<12)codeSize++}
    else{emit(256);dict=new Map();next=258;codeSize=9}prefix=k}}
  emit(prefix);emit(257);if(bits>0)out.push(cur&255);
  for(let i=0;i<out.length;i+=255){const chunk=out.slice(i,i+255);push(chunk.length,...chunk)}
  push(0)}
 push(0x3B);return new Blob([new Uint8Array(bytes)],{type:'image/gif'})}
/* ---------- controls builder (same DSL as image engine) ---------- */
function buildControls(specs,onChange){const wrap=H.el('<div></div>'),fields={};let cur=[];const rows=[];
 const flush=()=>{if(cur.length){rows.push(H.row(...cur));cur=[]}};
 for(const s of specs||[]){const[key,type,label,a,b,c]=s;let f;
  if(type==='range')f=H.range(label,a,b,c,s[6]||1);
  else if(type==='select')f=H.select(label,a,b);
  else if(type==='color')f=H.color(label,a);
  else if(type==='text')f=H.text(label,a||'',b||'');
  else if(type==='number')f=H.number(label,a);
  else if(type==='check'){f=H.check(label,!!a);fields[key]=f;cur.push(f);f.querySelector('input').onchange=onChange;continue}
  fields[key]=f;cur.push(f);f.querySelector('input,select,textarea').addEventListener('input',onChange);
  if(cur.length>=3)flush()}
 flush();rows.forEach(r=>wrap.append(r));
 const values=()=>{const v={};for(const k in fields){const inp=fields[k].querySelector('input,select,textarea');
   v[k]=inp.type==='checkbox'?inp.checked:(inp.type==='range'||inp.type==='number'?parseFloat(inp.value)||0:inp.value)}return v};
 return{wrap,values,fields}}
function audioResult(area,buffer,name,infoHtml){
 if(area._url)Core.resources.revoke(area._url);
 area.innerHTML='';
 const blob=wavBlob(buffer,16),url=Core.resources.objectUrl(blob);area._url=url;
 const audio=H.el(`<audio controls src="${url}" style="width:100%"></audio>`);
 area.append(audio,H.row(
  H.btn('تنزيل WAV',()=>H.download(blob,name+'.wav')),
  H.btn('تنزيل WAV 24-bit',()=>H.download(wavBlob(buffer,24),name+'-24bit.wav'),'ghost')));
 const info=H.out();info.innerHTML=(infoHtml||'')+`<br>النتيجة: ${fmtDur(buffer.duration)} — ${buffer.sampleRate}Hz — ${buffer.numberOfChannels===1?'مونو':'ستيريو'} — WAV ${H.fmtBytes(blob.size)}`;
 area.append(info);return blob}
function audioTool(root,tool,spec){ // spec {controls,process(buffer,v,file)->{buffer,info}|{canvas,info},multiple,accept,note,btnText}
 let buffers=[],files=[];
 const area=H.el('<div style="margin-top:14px"></div>'),info=H.out();
 const ctl=buildControls(spec.controls,()=>{});
 const drop=H.drop(spec.accept||'audio/*,video/mp4,video/webm,.mp3,.wav,.ogg,.m4a,.flac,.aac',!!spec.multiple,
  spec.label||(spec.multiple?'اسحب ملفات الصوت هنا أو اضغط للاختيار':'اسحب ملف الصوت هنا أو اضغط للاختيار'),
  async fs=>{files=fs;buffers=[];
   try{for(let i=0;i<fs.length;i++){
     info.textContent='بيفك ترميز الصوت… '+(i+1)+'/'+fs.length+' — '+fs[i].name;
     try{buffers.push(await decodeFile(fs[i]))}
     catch(e){throw new Error(fs[i].name+': '+e.message)}}
    const b=buffers[0];
    info.innerHTML=fs.map((f,i)=>`${H.esc(f.name)} — ${fmtDur(buffers[i].duration)} — ${buffers[i].sampleRate}Hz — ${buffers[i].numberOfChannels} قناة — ${H.fmtBytes(f.size)}`).join('<br>');
    if(spec.onLoad)spec.onLoad(buffers,files,ctl);
   }catch(e){info.innerHTML='<span class="err">تعذر فك ترميز الصوت: '+H.esc(e.message)+' (جرّب MP3/WAV/OGG/M4A)</span>'}});
 const btn=H.btn(spec.btnText||'نفّذ',async()=>{if(!buffers.length)return H.toast('ارفع ملف صوت الأول');
  btn.disabled=true;btn.textContent='شغال…';
  try{const r=await spec.process(spec.multiple?buffers:buffers[0],ctl.values(),spec.multiple?files:files[0]);
   if(r.canvas){area.innerHTML='';r.canvas.className='preview';area.append(r.canvas);
    const inf=H.out();inf.innerHTML=r.info||'';area.append(inf,H.row(
     H.btn('تنزيل الصورة PNG',async()=>H.download(await H.canvasBlob(r.canvas,'image/png'),tool.slug+'.png'),'ghost')))}
   else audioResult(area,r.buffer,tool.slug,r.info||'');
  }catch(e){area.innerHTML='<p class="err">'+H.esc(e.message)+'</p>'}
  btn.disabled=false;btn.textContent=spec.btnText||'نفّذ'});
 if(spec.note)root.append(H.el(`<p class="muted">${spec.note}</p>`));
 root.append(drop,info,ctl.wrap,H.row(btn),area)}
function drawWaveform(buffer,w,h,color){const c=C(w,h),x=c.getContext('2d');
 x.fillStyle='#05080b';x.fillRect(0,0,w,h);
 const nCh=buffer.numberOfChannels,chH=h/nCh;
 for(let ch=0;ch<nCh;ch++){const d=buffer.getChannelData(ch),mid=chH*ch+chH/2;
  x.strokeStyle='#26313e';x.beginPath();x.moveTo(0,mid);x.lineTo(w,mid);x.stroke();
  x.fillStyle=color||'#2b7de0';
  const per=Math.max(1,Math.floor(d.length/w));
  for(let px=0;px<w;px++){let mn=1,mx=-1;const start=px*per;
   for(let i=start;i<Math.min(d.length,start+per);i+=Math.max(1,per>>4)){if(d[i]<mn)mn=d[i];if(d[i]>mx)mx=d[i]}
   const y1=mid-mx*chH*0.46,y2=mid-mn*chH*0.46;x.fillRect(px,y1,1,Math.max(1,y2-y1))}}
 return c}
function fft(re,im){const n=re.length;
 for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;
  if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let len=2;len<=n;len<<=1){const ang=-2*Math.PI/len,wr=Math.cos(ang),wi=Math.sin(ang);
  for(let i=0;i<n;i+=len){let cwr=1,cwi=0;
   for(let j=0;j<len/2;j++){const ur=re[i+j],ui=im[i+j];
    const vr=re[i+j+len/2]*cwr-im[i+j+len/2]*cwi,vi=re[i+j+len/2]*cwi+im[i+j+len/2]*cwr;
    re[i+j]=ur+vr;im[i+j]=ui+vi;re[i+j+len/2]=ur-vr;im[i+j+len/2]=ui-vi;
    const nwr=cwr*wr-cwi*wi;cwi=cwr*wi+cwi*wr;cwr=nwr}}}}
function drawSpectrogram(buffer,w,h){const c=C(w,h),x=c.getContext('2d');
 x.fillStyle='#000';x.fillRect(0,0,w,h);
 const N=2048,d=buffer.getChannelData(0),hop=Math.max(256,Math.floor((d.length-N)/w));
 const img=x.createImageData(w,h);
 for(let px=0;px<w;px++){const start=px*hop;if(start+N>d.length)break;
  const re=new Float64Array(N),im=new Float64Array(N);
  for(let i=0;i<N;i++){const win=0.5-0.5*Math.cos(2*Math.PI*i/(N-1));re[i]=d[start+i]*win}
  fft(re,im);
  for(let py=0;py<h;py++){const frac=1-py/h; // log frequency scale
   const bin=Math.min(N/2-1,Math.floor(Math.pow(frac,2.2)*(N/2)));
   const mag=Math.hypot(re[bin],im[bin])/N,db=20*Math.log10(mag+1e-9);
   const t=Math.max(0,Math.min(1,(db+90)/70));
   const idx=(py*w+px)*4;
   img.data[idx]=Math.min(255,t*3*255);img.data[idx+1]=Math.min(255,Math.max(0,t*3-1)*255);
   img.data[idx+2]=Math.min(255,Math.max(0,t*3-2)*255);img.data[idx+3]=255}}
 x.putImageData(img,0,0);
 x.fillStyle='rgba(255,255,255,.85)';x.font='13px Arial';
 x.fillText((buffer.sampleRate/2/1000).toFixed(1)+'kHz',6,16);x.fillText('0Hz',6,h-8);
 x.fillText(buffer.duration.toFixed(1)+'s',w-52,h-8);
 return c}
/* ---------- audio tool specs ---------- */
function audioSpec(slug){
 const R=(k,l,a,b,v,st)=>[k,'range',l,a,b,v,st];
 switch(slug){
 case 'audio-trimmer':return{controls:[['start','number','من (ثانية)',0],['end','number','إلى (ثانية، 0=النهاية)',0],R('fade','تلاشي عند الطرفين (ث)',0,3,0.05,0.05)],
  process:async(b,v)=>{const end=v.end>0?v.end:b.duration;
   if(v.start>=end)throw new Error('وقت البداية لازم يكون قبل النهاية');
   return{buffer:await renderOffline(b,{start:v.start,end,fadeIn:v.fade,fadeOut:v.fade}),info:`اتقص من ${v.start}ث إلى ${end.toFixed(2)}ث.`}}};
 case 'audio-volume':return{controls:[R('db','تغيير مستوى الصوت (dB)',-30,30,6,0.5)],
  process:async(b,v)=>{const g=Math.pow(10,v.db/20);const out=await renderOffline(b,{gain:g});
   const p=peakRms(out);return{buffer:out,info:`الكسب ${v.db>0?'+':''}${v.db}dB — أعلى مستوى بعد: ${(20*Math.log10(p.peak||1e-9)).toFixed(1)}dBFS${p.peak>1?' ⚠ فيه تشويش (clipping)':''}`}}};
 case 'normalize-audio':return{controls:[R('target','المستوى المستهدف (dBFS)',-12,-0.1,-1,0.1)],
  process:async(b,v)=>{const{peak}=peakRms(b);if(peak===0)throw new Error('الصوت صامت تمامًا');
   const g=Math.pow(10,v.target/20)/peak;
   return{buffer:await renderOffline(b,{gain:g}),info:`الأعلى كان ${(20*Math.log10(peak)).toFixed(1)}dBFS — اتطبق كسب ${(20*Math.log10(g)).toFixed(1)}dB عشان يوصل ${v.target}dBFS.`}}};
 case 'audio-fade':return{controls:[R('fin','تلاشي الدخول (ثانية)',0,15,2,0.1),R('fout','تلاشي الخروج (ثانية)',0,15,2,0.1)],
  process:async(b,v)=>({buffer:await renderOffline(b,{fadeIn:v.fin,fadeOut:v.fout}),info:`Fade in ${v.fin}ث — Fade out ${v.fout}ث.`})};
 case 'audio-speed':return{controls:[R('rate','السرعة ×',0.25,4,1.5,0.05)],
  note:'تغيير السرعة بيغيّر طبقة الصوت معاه (زي تسريع شريط). لو عايز السرعة بس استخدم «تغيير الإيقاع».',
  process:async(b,v)=>({buffer:await renderOffline(b,{rate:v.rate}),info:`السرعة ${v.rate}× — المدة من ${b.duration.toFixed(1)}ث إلى ${(b.duration/v.rate).toFixed(1)}ث.`})};
 case 'audio-tempo':return{controls:[R('rate','الإيقاع × (من غير تغيير الطبقة)',0.5,2,1.25,0.05)],
  note:'تغيير إيقاع حقيقي بتقنية OLA — الطبقة بتفضل زي ما هي. النطاقات المتطرفة ممكن تعمل صدى خفيف.',
  process:async(b,v)=>({buffer:stretchBuffer(b,1/v.rate),info:`الإيقاع ${v.rate}× — المدة من ${b.duration.toFixed(1)}ث إلى ${(b.duration/v.rate).toFixed(1)}ث من غير تغيير الطبقة.`})};
 case 'audio-pitch':return{controls:[R('semi','تغيير الطبقة (نصف نغمة)',-12,12,4,0.5)],
  note:'تغيير طبقة مع الحفاظ على المدة (إعادة عيّنة + تمديد زمني OLA).',
  process:async(b,v)=>{const rate=Math.pow(2,v.semi/12);
   const resampled=await renderOffline(b,{rate});
   return{buffer:stretchBuffer(resampled,rate),info:`الطبقة ${v.semi>0?'+':''}${v.semi} نصف نغمة — المدة ثابتة تقريبًا (${b.duration.toFixed(1)}ث).`}}};
 case 'reverse-audio':return{controls:[],process:async b=>({buffer:reverseBuffer(b),info:'اتعكس الصوت بالكامل.'})};
 case 'stereo-to-mono':return{controls:[['mode','select','الطريقة',[['mix','دمج القناتين'],['left','القناة الشمال بس'],['right','القناة اليمين بس']],'mix']],
  process:async(b,v)=>{if(b.numberOfChannels===1)return{buffer:b,info:'الصوت أصلًا مونو.'};
   const L=b.getChannelData(0),Rr=b.getChannelData(1),o=new Float32Array(b.length);
   for(let i=0;i<b.length;i++)o[i]=v.mode==='left'?L[i]:v.mode==='right'?Rr[i]:(L[i]+Rr[i])/2;
   return{buffer:makeBuffer([o],b.sampleRate),info:'بقى مونو ('+v.mode+').'}}};
 case 'audio-joiner':return{multiple:true,controls:[R('cf','تلاشي متقاطع بين المقاطع (ث)',0,5,0,0.1)],
  note:'ارفع ملفات الصوت بالترتيب اللي عايز توصّلهم بيه.',
  process:async(buffers,v)=>{if(buffers.length<2)throw new Error('ارفع ملفين على الأقل');
   const sr=buffers[0].sampleRate;const norm=[];
   for(const b of buffers)norm.push(b.sampleRate===sr?b:await renderOffline(b,{sampleRate:sr}));
   return{buffer:concatBuffers(norm,v.cf),info:`اتوصل ${buffers.length} مقطع.`}}};
 case 'remove-silence':return{controls:[R('thresh','عتبة الصمت (dB)',-70,-15,-42,1),R('min','أقل مدة صمت تتشال (ث)',0.1,5,0.6,0.1),R('pad','هامش حول الكلام (ث)',0,1,0.12,0.02)],
  process:async(b,v)=>{const r=removeSilence(b,v.thresh,v.min,v.pad);
   return{buffer:r.buffer,info:`اتشال ${r.removed.toFixed(1)}ث صمت — فضل ${r.segments} مقطع كلام.`}}};
 case 'audio-converter':return{controls:[['sr','select','معدل العينة',[['0','زي الأصلي'],['8000','8000 Hz'],['16000','16000 Hz'],['22050','22050 Hz'],['44100','44100 Hz'],['48000','48000 Hz']],'44100'],
   ['ch','select','القنوات',[['keep','زي الأصلي'],['mono','مونو'],['stereo','ستيريو']],'keep'],
   ['bits','select','عمق البت (WAV)',[['16','16-bit'],['24','24-bit'],['8','8-bit']],'16']],
  note:'التصدير WAV (بدون فقد) بمعدل العينة والقنوات اللي تختارها — المتصفح مش بيقدر يرمّز MP3 محليًا من غير مكتبة خارجية، فـ WAV هو الصيغة المضمونة. أزرار التنزيل تحت بتطلع 16/24-bit.',
  process:async(b,v)=>{let out=await renderOffline(b,{sampleRate:v.sr>0?+v.sr:b.sampleRate,mono:v.ch==='mono'});
   if(v.ch==='stereo'&&out.numberOfChannels===1){const d=out.getChannelData(0);out=makeBuffer([d,d],out.sampleRate)}
   return{buffer:out,info:`اتحوّل إلى WAV ${out.sampleRate}Hz — ${out.numberOfChannels===1?'مونو':'ستيريو'}.`}}};
 case 'audio-inspector':return{controls:[],btnText:'افحص الصوت',
  process:async(b,v,file)=>{const{peak,rms}=peakRms(b);
   const bitrate=file?Math.round(file.size*8/b.duration/1000):0;
   const c=drawWaveform(b,1100,260);
   return{canvas:c,info:`<table>
    <tr><th>المدة</th><td>${fmtDur(b.duration)}</td></tr>
    <tr><th>معدل العينة</th><td>${b.sampleRate} Hz</td></tr>
    <tr><th>القنوات</th><td>${b.numberOfChannels===1?'مونو':b.numberOfChannels===2?'ستيريو':b.numberOfChannels}</td></tr>
    <tr><th>عدد العينات</th><td>${b.length.toLocaleString()}</td></tr>
    <tr><th>أعلى مستوى</th><td>${(20*Math.log10(peak||1e-9)).toFixed(1)} dBFS</td></tr>
    <tr><th>RMS</th><td>${(20*Math.log10(rms||1e-9)).toFixed(1)} dBFS</td></tr>
    <tr><th>حجم الملف</th><td>${file?H.fmtBytes(file.size):'—'} (≈${bitrate} kbps)</td></tr></table>`}}};
 case 'audio-waveform':return{controls:[['color','color','لون الموجة','#2b7de0'],['w','number','العرض',1400],['h','number','الارتفاع',420]],
  btnText:'ارسم الموجة',
  process:async(b,v)=>({canvas:drawWaveform(b,Math.min(3000,v.w||1400),Math.min(1200,v.h||420),v.color),
   info:`موجة ${fmtDur(b.duration)} — ${b.numberOfChannels} قناة.`})};
 case 'audio-spectrogram':return{controls:[['w','number','العرض',1400],['h','number','الارتفاع',560]],
  btnText:'ارسم الطيف',note:'تحليل FFT حقيقي (2048 نقطة) بمقياس تردد لوغاريتمي.',
  process:async(b,v)=>({canvas:drawSpectrogram(b,Math.min(2000,v.w||1400),Math.min(1000,v.h||560)),
   info:`طيف ترددي لصوت مدته ${fmtDur(b.duration)} — المحور الرأسي تردد لحد ${(b.sampleRate/2000).toFixed(1)}kHz.`})};
 case 'extract-audio':return{accept:'video/*,.mp4,.webm,.mov,.mkv',btnText:'استخرج الصوت',
  label:'اسحب ملف الفيديو هنا أو اضغط للاختيار',
  note:'بيفك ترميز المسار الصوتي من الفيديو مباشرة (MP4/WebM) ويصدّره WAV.',
  process:async(b,v,file)=>({buffer:b,info:`اتستخرج الصوت من ${H.esc(file.name)}.`})};
 default:return null;
 }
}
/* ---------- generators ---------- */
function generatorTool(root,tool){
 const slug=tool.slug,area=H.el('<div style="margin-top:14px"></div>');
 const capDur=v=>{v.dur=Math.min(600,Math.max(0.1,v.dur||1));return v};
 let specs=[],gen=null;
 if(slug==='tone-generator'){specs=[['freq','number','التردد (Hz)',440],['dur','number','المدة (ثانية)',3],
   ['wave','select','شكل الموجة',[['sine','جيبية'],['square','مربعة'],['sawtooth','منشارية'],['triangle','مثلثة']],'sine'],
   ['vol','range','مستوى الصوت %',1,100,60],['fade','check','تلاشي عند الطرفين',true]];
  gen=v=>{capDur(v);v.freq=Math.min(20000,Math.max(1,v.freq||440));const sr=44100,len=Math.round(sr*v.dur),o=new Float32Array(len);
   for(let i=0;i<len;i++){const t=i/sr,ph=(v.freq*t)%1;let s;
    if(v.wave==='sine')s=Math.sin(2*Math.PI*v.freq*t);
    else if(v.wave==='square')s=ph<0.5?1:-1;
    else if(v.wave==='sawtooth')s=2*ph-1;
    else s=ph<0.5?4*ph-1:3-4*ph;
    let env=1;if(v.fade){const f=Math.min(len/2,sr*0.05);env=Math.min(1,i/f,(len-i)/f)}
    o[i]=s*v.vol/100*env}
   return{buffer:makeBuffer([o],sr),info:`نغمة ${v.freq}Hz ${v.wave} لمدة ${v.dur}ث.`}}}
 else if(slug==='dtmf-generator'){specs=[['digits','text','الأرقام (0-9 * #)','0123456789'],['toneMs','number','مدة كل نغمة (ms)',180],['gapMs','number','فاصل (ms)',90],['vol','range','مستوى الصوت %',1,100,60]];
  gen=v=>{const map={'1':[697,1209],'2':[697,1336],'3':[697,1477],'4':[770,1209],'5':[770,1336],'6':[770,1477],'7':[852,1209],'8':[852,1336],'9':[852,1477],'*':[941,1209],'0':[941,1336],'#':[941,1477]};
   const digits=[...String(v.digits)].filter(d=>map[d]).slice(0,500);
   v.toneMs=Math.min(5000,Math.max(10,v.toneMs||180));v.gapMs=Math.min(5000,Math.max(0,v.gapMs||90));
   if(!digits.length)throw new Error('اكتب أرقام صالحة');
   const sr=44100,toneLen=Math.round(sr*v.toneMs/1000),gapLen=Math.round(sr*v.gapMs/1000);
   const o=new Float32Array(digits.length*(toneLen+gapLen));
   digits.forEach((d,di)=>{const[f1,f2]=map[d],base=di*(toneLen+gapLen);
    for(let i=0;i<toneLen;i++){const t=i/sr,env=Math.min(1,i/(sr*0.01),(toneLen-i)/(sr*0.01));
     o[base+i]=(Math.sin(2*Math.PI*f1*t)+Math.sin(2*Math.PI*f2*t))/2*v.vol/100*env}});
   return{buffer:makeBuffer([o],sr),info:`نغمات DTMF للأرقام: ${digits.join(' ')}`}}}
 else if(slug==='binaural-beats'){specs=[['base','number','التردد الأساسي (Hz)',200],['beat','number','فرق النبض (Hz)',10],['dur','number','المدة (ثانية)',30],['vol','range','مستوى الصوت %',1,100,50]];
  gen=v=>{capDur(v);const sr=44100,len=Math.round(sr*v.dur),L=new Float32Array(len),Rr=new Float32Array(len);
   for(let i=0;i<len;i++){const t=i/sr,env=Math.min(1,i/(sr*0.5),(len-i)/(sr*0.5));
    L[i]=Math.sin(2*Math.PI*v.base*t)*v.vol/100*env;
    Rr[i]=Math.sin(2*Math.PI*(v.base+v.beat)*t)*v.vol/100*env}
   return{buffer:makeBuffer([L,Rr],sr),info:`نبض ثنائي ${v.beat}Hz (شمال ${v.base}Hz — يمين ${v.base+v.beat}Hz). اسمع بسماعات.`}}}
 else if(slug==='noise-generator'){specs=[['type','select','نوع الضوضاء',[['white','بيضاء'],['pink','وردية'],['brown','بنية']],'white'],['dur','number','المدة (ثانية)',5],['vol','range','مستوى الصوت %',1,100,50],['stereo','check','ستيريو',false]];
  gen=v=>{capDur(v);const sr=44100,len=Math.round(sr*v.dur);
   const make=()=>{const o=new Float32Array(len);let b0=0,b1=0,b2=0,last=0;
    for(let i=0;i<len;i++){const w=Math.random()*2-1;let s;
     if(v.type==='white')s=w;
     else if(v.type==='pink'){b0=0.997*b0+0.029591*w;b1=0.985*b1+0.032534*w;b2=0.95*b2+0.048056*w;s=(b0+b1+b2+w*0.05)*3.2}
     else{last=(last+0.02*w)/1.02;s=last*3.5}
     o[i]=Math.max(-1,Math.min(1,s))*v.vol/100}
    return o};
   return{buffer:makeBuffer(v.stereo?[make(),make()]:[make()],sr),info:`ضوضاء ${v.type} لمدة ${v.dur}ث.`}}}
 else if(slug==='frequency-sweep'){specs=[['from','number','من (Hz)',20],['to','number','إلى (Hz)',20000],['dur','number','المدة (ثانية)',10],
   ['mode','select','النوع',[['log','لوغاريتمي'],['lin','خطي']],'log'],['vol','range','مستوى الصوت %',1,100,50]];
  gen=v=>{capDur(v);v.from=Math.min(20000,Math.max(1,v.from||20));v.to=Math.min(20000,Math.max(1,v.to||20000));const sr=44100,len=Math.round(sr*v.dur),o=new Float32Array(len);let phase=0;
   for(let i=0;i<len;i++){const t=i/len;
    const f=v.mode==='log'?v.from*Math.pow(v.to/v.from,t):v.from+(v.to-v.from)*t;
    phase+=2*Math.PI*f/sr;const env=Math.min(1,i/(sr*0.05),(len-i)/(sr*0.05));
    o[i]=Math.sin(phase)*v.vol/100*env}
   return{buffer:makeBuffer([o],sr),info:`مسح ترددي ${v.from}Hz ← ${v.to}Hz (${v.mode}). خلي بالك من مستوى الصوت عند الترددات العالية.`}}}
 const ctl=buildControls(specs,()=>{});
 const btn=H.btn('ولّد الصوت',()=>{try{const r=gen(ctl.values());audioResult(area,r.buffer,slug,r.info)}
  catch(e){area.innerHTML='<p class="err">'+H.esc(e.message)+'</p>'}});
 root.append(ctl.wrap,H.row(btn),area)}
/* ---------- recorders ---------- */
function recorderTool(root,tool){
 const slug=tool.slug,isScreen=slug==='screen-recorder',isWebcam=slug==='webcam-recorder';
 const video=H.el('<video class="preview" autoplay playsinline muted style="max-width:100%;margin-top:12px"></video>');
 const area=H.el('<div style="margin-top:14px"></div>'),info=H.out();
 let stream=null,rec=null,chunks=[],timerInt=null,startT=0;
 const status=H.el('<p class="muted">جاهز للتسجيل.</p>');
 async function start(){try{
   if(isScreen)stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:30},audio:true});
   else if(isWebcam)stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720}},audio:true});
   else stream=await navigator.mediaDevices.getUserMedia({audio:true});
   if(isScreen||isWebcam)video.srcObject=stream;
   const mime=(isScreen||isWebcam
     ?['video/mp4','video/webm;codecs=vp9,opus','video/webm']
     :['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus'])
    .find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m));
   rec=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);chunks=[];
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   rec.onstop=()=>{clearInterval(timerInt);
    const blob=new Blob(chunks,{type:rec.mimeType||'video/webm'});
    const ext=blob.type.includes('mp4')?'mp4':'webm';
    if(area._url)Core.resources.revoke(area._url);
    area.innerHTML='';
    const el=document.createElement(isScreen||isWebcam?'video':'audio');
    el.controls=true;el.src=Core.resources.objectUrl(blob);area._url=el.src;
    el.className='preview';el.style.maxWidth='100%';
    area.append(el,H.row(H.btn('تنزيل التسجيل ('+ext.toUpperCase()+')',()=>H.download(blob,slug+'.'+ext))));
    if(slug==='voice-recorder')area.append(H.row(H.btn('تحويل لـ WAV وتنزيله',async()=>{
      try{const buf=await decodeFile(new File([blob],'rec.'+ext));H.download(wavBlob(buf,16),'voice-recording.wav')}
      catch(e){H.toast('تعذر التحويل: '+e.message)}},'ghost')));
    info.innerHTML=`التسجيل جاهز — ${H.fmtBytes(blob.size)} — الصيغة ${ext.toUpperCase()} (حسب دعم المتصفح).`;
    if(stream)stream.getTracks().forEach(t=>t.stop());video.srcObject=null};
   rec.start(250);startT=Date.now();
   timerInt=setInterval(()=>{status.textContent='بيسجّل… '+((Date.now()-startT)/1000).toFixed(1)+' ثانية'},100);
   if(isScreen)stream.getVideoTracks()[0].onended=()=>{if(rec&&rec.state!=='inactive')rec.stop()};
  }catch(e){info.innerHTML='<span class="err">تعذر بدء التسجيل: '+H.esc(e.message)+'</span>'}}
 new MutationObserver((_,obs)=>{if(!document.body.contains(status)){
   clearInterval(timerInt);
   if(rec&&rec.state!=='inactive')try{rec.stop()}catch(e){}
   if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;obs.disconnect()}})
  .observe(document.body,{childList:true,subtree:true});
 root.append(H.row(H.btn(isScreen?'ابدأ تسجيل الشاشة':isWebcam?'ابدأ تسجيل الكاميرا':'ابدأ التسجيل الصوتي',start),
   H.btn('أوقف التسجيل',()=>{if(rec&&rec.state!=='inactive')rec.stop();else H.toast('مفيش تسجيل شغال')},'danger')),
  status,isScreen||isWebcam?video:H.el('<span></span>'),area,info)}
/* ---------- video tools ---------- */
function pickMime(){return['video/mp4;codecs=avc1,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']
 .find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m))||''}
function loadVideoFile(file){
 Core.validate.file(file,{maxBytes:1024*1024*1024});
 return new Promise((res,rej)=>{const v=document.createElement('video');
 v.preload='auto';v.playsInline=true;v.src=Core.resources.objectUrl(file);v._url=v.src;
 const timer=setTimeout(()=>rej(new Error('انتهت مهلة قراءة الفيديو')),20000);
 v.onloadedmetadata=()=>{clearTimeout(timer);res(v)};
 v.onerror=()=>{clearTimeout(timer);rej(new Error('تعذر قراءة الفيديو في المتصفح ده'))}})}
function seekVideo(v,t){return new Promise(res=>{const done=()=>{v.removeEventListener('seeked',done);res()};
 v.addEventListener('seeked',done);v.currentTime=Math.min(t,Math.max(0,v.duration-0.05));
 setTimeout(done,3000)})}
function videoTool(root,tool){
 const slug=tool.slug;
 const preview=H.el('<div style="margin-top:14px"></div>'),info=H.out(),area=H.el('<div style="margin-top:14px"></div>');
 let video=null,file=null;
 const R=(k,l,a,b,v,st)=>[k,'range',l,a,b,v,st];
 let specs=[];
 if(slug==='video-trim')specs=[['start','number','من (ثانية)',0],['end','number','إلى (ثانية، 0=النهاية)',0]];
 else if(slug==='video-speed')specs=[R('rate','السرعة ×',0.25,4,1.5,0.05)];
 else if(slug==='video-resize')specs=[['w','number','العرض (بكسل)',854],['h','number','الارتفاع (0=تلقائي)',0]];
 else if(slug==='video-crop')specs=[R('x','من الشمال %',0,90,10),R('y','من فوق %',0,90,10),R('w','العرض %',5,100,80),R('h','الارتفاع %',5,100,80)];
 else if(slug==='video-rotate')specs=[['deg','select','التدوير',[['90','90° يمين'],['-90','90° شمال'],['180','180°']],'90']];
 else if(slug==='video-compress')specs=[R('scale','المقياس %',10,100,50),R('mbps','معدل البت (Mbps)',0.2,12,1.5,0.1)];
 else if(slug==='video-converter')specs=[['fmt','select','الصيغة المستهدفة',[['auto','الأفضل المتاح (MP4 لو مدعوم)'],['webm','WebM'],['mp4','MP4']],'auto'],R('mbps','معدل البت (Mbps)',0.5,16,4,0.5)];
 else if(slug==='mute-video')specs=[];
 else if(slug==='video-frames'||slug==='video-thumbnails')specs=[['count','number','عدد الصور',8],['w','number','عرض كل صورة (بكسل)',640]];
 else if(slug==='video-to-gif'||slug==='gif-maker-media')specs=[['start','number','من (ثانية)',0],['dur','number','المدة (ثانية)',3],['fps','number','FPS',10],['w','number','العرض (بكسل)',420]];
 else if(slug==='video-inspector')specs=[];
 const ctl=buildControls(specs,()=>{});
 const drop=H.drop('video/*,.mp4,.webm,.mov,.mkv,.avi',false,'اسحب ملف الفيديو هنا أو اضغط للاختيار',async fs=>{
  file=fs[0];try{if(video&&video._url)Core.resources.revoke(video._url);
   video=await loadVideoFile(file);video.controls=true;video.className='preview';video.style.maxWidth='100%';
   preview.innerHTML='';preview.append(video);
   info.innerHTML=`${H.esc(file.name)} — ${video.videoWidth}×${video.videoHeight} — المدة ${fmtDur(video.duration)} — ${H.fmtBytes(file.size)}`;
  }catch(e){info.innerHTML='<span class="err">'+H.esc(e.message)+'</span>'}});
 async function processRealtime(v){ // returns {blob,ext,w,h}
  const vw=video.videoWidth,vh=video.videoHeight;
  let outW=vw,outH=vh,sx=0,sy=0,sw=vw,sh=vh,rate=1,start=0,end=video.duration,bitrate=4000000,rotate=0;
  if(slug==='video-trim'){start=v.start||0;end=v.end>0?Math.min(v.end,video.duration):video.duration}
  if(slug==='video-speed')rate=v.rate;
  if(slug==='video-resize'){outW=Math.min(3840,Math.max(16,v.w||vw));
   outH=Math.min(2160,v.h>0?v.h:Math.round(vh*outW/vw))}
  if(slug==='video-crop'){sx=vw*v.x/100;sy=vh*v.y/100;sw=Math.min(vw-sx,vw*v.w/100);sh=Math.min(vh-sy,vh*v.h/100);outW=Math.round(sw);outH=Math.round(sh)}
  if(slug==='video-rotate'){rotate=+v.deg;if(Math.abs(rotate)===90){outW=vh;outH=vw}}
  if(slug==='video-compress'){outW=Math.round(vw*v.scale/100);outH=Math.round(vh*v.scale/100);bitrate=v.mbps*1e6}
  if(slug==='video-converter')bitrate=v.mbps*1e6;
  outW=Math.max(2,outW-outW%2);outH=Math.max(2,outH-outH%2);
  const canvas=C(outW,outH),cx=canvas.getContext('2d');
  const stream=canvas.captureStream(30);
  if(slug!=='mute-video'){try{
    if(!video._audioDest){const actx=audioCtx();await actx.resume();
     const srcNode=actx.createMediaElementSource(video);
     video._audioDest=actx.createMediaStreamDestination();
     const silent=actx.createGain();silent.gain.value=0;
     srcNode.connect(video._audioDest);srcNode.connect(silent);silent.connect(actx.destination)}
    video._audioDest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
   }catch(_){try{const vs=video.captureStream&&video.captureStream();
     if(vs)vs.getAudioTracks().forEach(t=>stream.addTrack(t))}catch(__){}}}
  let mime=pickMime();
  if(slug==='video-converter'&&v.fmt==='webm')mime=['video/webm;codecs=vp9,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))||mime;
  if(slug==='video-converter'&&v.fmt==='mp4'&&!mime.includes('mp4'))
   throw new Error('متصفحك مش بيدعم ترميز MP4 (MediaRecorder) — اختار WebM أو جرّب Chrome حديث على ويندوز/ماك');
  const rec=new MediaRecorder(stream,{mimeType:mime||undefined,videoBitsPerSecond:bitrate});
  const chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  const stopped=new Promise(r=>rec.onstop=r);
  video.muted=false;video.volume=1;video.playbackRate=rate;
  await seekVideo(video,start);
  rec.start(250);
  const t0=performance.now();
  await video.play();
  await new Promise(resolve=>{let done=false;
   const finish=()=>{if(done)return;done=true;video.pause();resolve()};
   const draw=()=>{if(done)return;
    cx.fillStyle='#000';cx.fillRect(0,0,outW,outH);
    if(rotate){cx.save();cx.translate(outW/2,outH/2);cx.rotate(rotate*Math.PI/180);cx.drawImage(video,-vw/2,-vh/2,vw,vh);cx.restore()}
    else cx.drawImage(video,sx,sy,sw,sh,0,0,outW,outH);
    const pct=Math.min(100,(video.currentTime-start)/Math.max(0.01,end-start)*100);
    info.innerHTML=`بيعالج في الزمن الحقيقي… ${pct.toFixed(0)}% (${(video.currentTime).toFixed(1)}ث من ${end.toFixed(1)}ث) — سيب التبويب مفتوح.`;
    if(video.currentTime>=end-0.03||video.ended)finish();
    else if(video.requestVideoFrameCallback)video.requestVideoFrameCallback(draw);
    else requestAnimationFrame(draw)};
   draw();
   setTimeout(finish,((end-start)/rate)*1000+8000)});
  rec.stop();await stopped;video.playbackRate=1;
  const blob=new Blob(chunks,{type:rec.mimeType||mime||'video/webm'});
  return{blob,ext:blob.type.includes('mp4')?'mp4':'webm',w:outW,h:outH,took:(performance.now()-t0)/1000}}
 const btn=H.btn(slug==='video-inspector'?'افحص الفيديو':slug==='video-frames'||slug==='video-thumbnails'?'استخرج الصور':slug.includes('gif')?'اصنع GIF':'عالج الفيديو',
  async()=>{if(!video)return H.toast('ارفع فيديو الأول');
   const v=ctl.values();btn.disabled=true;
   try{
    if(slug==='video-inspector'){
     const canMp4=document.createElement('video').canPlayType('video/mp4');
     area.innerHTML='';const inf=H.out();
     inf.innerHTML=`<table>
      <tr><th>الملف</th><td>${H.esc(file.name)}</td></tr>
      <tr><th>الأبعاد</th><td>${video.videoWidth} × ${video.videoHeight}</td></tr>
      <tr><th>المدة</th><td>${fmtDur(video.duration)}</td></tr>
      <tr><th>الحجم</th><td>${H.fmtBytes(file.size)}</td></tr>
      <tr><th>معدل البت التقريبي</th><td>${(file.size*8/video.duration/1e6).toFixed(2)} Mbps</td></tr>
      <tr><th>نسبة العرض</th><td>${(video.videoWidth/video.videoHeight).toFixed(3)}</td></tr>
      <tr><th>ترميز MP4 في المتصفح</th><td>${pickMime().includes('mp4')?'مدعوم':'مش مدعوم — التصدير هيبقى WebM'}</td></tr></table>`;
     area.append(inf);
    }else if(slug==='video-frames'||slug==='video-thumbnails'){
     const count=Math.max(1,Math.min(60,v.count||8)),w=Math.min(1920,Math.max(64,v.w||640)),h=Math.round(video.videoHeight*w/video.videoWidth);
     const files=[],thumbs=[];video.pause();
     for(let i=0;i<count;i++){const t=video.duration*(i+0.5)/count;
      await seekVideo(video,t);const c=C(w,h);c.getContext('2d').drawImage(video,0,0,w,h);
      files.push({name:`frame-${String(i+1).padStart(2,'0')}-${t.toFixed(1)}s.png`,blob:await H.canvasBlob(c,'image/png')});
      const th=C(220,Math.round(220*h/w));th.getContext('2d').drawImage(c,0,0,th.width,th.height);th.className='preview';th.title=t.toFixed(1)+'ث';thumbs.push(th);
      info.textContent=`بيستخرج… ${i+1}/${count}`}
     area.innerHTML='';const grid=H.el('<div style="display:flex;flex-wrap:wrap;gap:10px"></div>');
     thumbs.forEach(t=>grid.append(t));area.append(grid,H.row(
      H.btn('تنزيل كل الصور ZIP',async()=>{const zip=new JSZip();for(const f of files)zip.file(f.name,await f.blob.arrayBuffer());
       H.download(await zip.generateAsync({type:'blob'}),slug+'.zip')})));
     info.innerHTML=`اتستخرج <b>${count}</b> صورة بمقاس ${w}×${h}.`;
    }else if(slug==='video-to-gif'||slug==='gif-maker-media'){
     const start=v.start||0,dur=Math.min(v.dur||3,30,video.duration-start),fps=Math.max(1,Math.min(24,v.fps||10));
     if(dur<=0)throw new Error('نقطة البداية بعد نهاية الفيديو');
     const w=Math.max(64,Math.min(800,v.w||420)),h=Math.round(video.videoHeight*w/video.videoWidth);
     const n=Math.max(2,Math.round(dur*fps)),frames=[];video.pause();
     for(let i=0;i<n;i++){await seekVideo(video,start+i/fps);
      const c=C(w,h);c.getContext('2d').drawImage(video,0,0,w,h);frames.push(c);
      info.textContent=`بيجمع فريمات GIF… ${i+1}/${n}`}
     const blob=gifEncode(frames,1000/fps);
     if(area._url)Core.resources.revoke(area._url);
     area.innerHTML='';const img=document.createElement('img');
     img.src=Core.resources.objectUrl(blob);area._url=img.src;img.className='preview';img.alt='GIF';
     area.append(img,H.row(H.btn('تنزيل GIF',()=>H.download(blob,baseName(file.name)+'.gif'))));
     info.innerHTML=`GIF ${w}×${h} — ${n} فريم عند ${fps}fps — ${H.fmtBytes(blob.size)}. الألوان 256 لون كحد أقصى لصيغة GIF.`;
    }else{
     const r=await processRealtime(v);
     if(area._url)Core.resources.revoke(area._url);
     area.innerHTML='';const out=document.createElement('video');
     out.controls=true;out.src=Core.resources.objectUrl(r.blob);area._url=out.src;
     out.className='preview';out.style.maxWidth='100%';
     area.append(out,H.row(H.btn(`تنزيل الفيديو (${r.ext.toUpperCase()})`,()=>H.download(r.blob,baseName(file.name)+'-'+slug+'.'+r.ext))));
     info.innerHTML=`خلص في ${r.took.toFixed(1)}ث — النتيجة ${r.w}×${r.h} — ${H.fmtBytes(r.blob.size)} (الأصلي ${H.fmtBytes(file.size)}) — الصيغة <b>${r.ext.toUpperCase()}</b>${r.ext==='webm'?' لأن متصفحك مش بيدعم ترميز MP4 محليًا':''}. المعالجة بتتم في الزمن الحقيقي أثناء التشغيل.`;
    }
   }catch(e){info.innerHTML='<span class="err">'+H.esc(e.message)+'</span>'}
   btn.disabled=false});
 const note=slug.startsWith('video-')||slug==='mute-video'
  ?'<p class="muted">معالجة الفيديو بتتم محليًا في الزمن الحقيقي (Canvas + MediaRecorder) — يعني فيديو دقيقة بياخد حوالي دقيقة. التصدير MP4 لو المتصفح يدعمه وإلا WebM.</p>':'';
 if(note)root.append(H.el(note));
 root.append(drop,preview,info,ctl.wrap,H.row(btn),area)}
/* ---------- dispatch ---------- */
ENGINES.media=function(root,tool){
 const slug=tool.slug;
 if(['tone-generator','dtmf-generator','binaural-beats','noise-generator','frequency-sweep'].includes(slug))
  return generatorTool(root,tool);
 if(['voice-recorder','screen-recorder','webcam-recorder'].includes(slug))
  return recorderTool(root,tool);
 if(slug.startsWith('video-')||slug==='mute-video'||slug==='gif-maker-media')
  return videoTool(root,tool);
 const spec=audioSpec(slug);
 if(spec)return audioTool(root,tool,spec);
 return audioTool(root,tool,{controls:[],process:async b=>({buffer:b,info:'الصوت جاهز للتنزيل WAV.'})});
};
})();
