window.ENGINES={};
window.H={
 el(html){const d=document.createElement('div');d.innerHTML=html.trim();return d.firstElementChild},
 esc(s){return window.Core?Core.encoding.htmlEscape(s):String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))},
 toast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),2400)},
 /* التنزيل عبر Core.resources: اسم آمن (safeName) + revoke تلقائي للـ Blob URL */
 download(blob,name){
   if(window.Core)return Core.resources.download(blob,name);
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);
   a.download=String(name||'file').replace(/[\\/:*?"<>|]/g,'_');
   document.body.appendChild(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(a.href),4000)},
 downloadText(text,name,type='text/plain'){H.download(new Blob([text],{type}),name)},
 async copy(text){try{await navigator.clipboard.writeText(text);H.toast('اتنسخ بنجاح')}catch(e){H.toast('النسخ مش متاح هنا')}},
 fmtBytes(n){if(!isFinite(n))return'—';const u=['B','KB','MB','GB','TB'];let i=0;while(n>=1024&&i<4){n/=1024;i++}return n.toFixed(n<10&&i?2:1)+' '+u[i]},
 num(n,d=6){if(!isFinite(n))return'—';return parseFloat(n.toFixed(d)).toLocaleString('en-US',{maximumFractionDigits:d})},
 // builders — each returns element; value via .querySelector('input,textarea,select')
 // التسميات نص خام دائمًا (تُهرب) — لا HTML داخل label/btn/check
 field(label,inner){return H.el(`<div class="field"><label>${H.esc(label)}</label>${inner}</div>`)},
 text(label,val='',ph=''){return H.field(label,`<input type="text" value="${H.esc(val)}" placeholder="${H.esc(ph)}">`)},
 number(label,val='',step='any'){return H.field(label,`<input type="number" step="${H.esc(step)}" value="${H.esc(val)}">`)},
 area(label,val='',mono=false,ph=''){return H.field(label,`<textarea class="${mono?'mono':''}" placeholder="${H.esc(ph)}">${H.esc(val)}</textarea>`)},
 select(label,opts,val){return H.field(label,`<select>${opts.map(o=>{const[v,t]=Array.isArray(o)?o:[o,o];return`<option value="${H.esc(v)}"${v==val?' selected':''}>${H.esc(t)}</option>`}).join('')}</select>`)},
 range(label,min,max,val,step=1){const f=H.field(label,`<input type="range" min="${H.esc(min)}" max="${H.esc(max)}" step="${H.esc(step)}" value="${H.esc(val)}">`);
   const b=document.createElement('b');b.className='rv';b.textContent=val;
   f.querySelector('label').append(' ',b);
   const i=f.querySelector('input');i.oninput=()=>b.textContent=i.value;return f},
 color(label,val='#2b7de0'){return H.field(label,`<input type="color" value="${H.esc(val)}">`)},
 check(label,checked=false){const l=H.el(`<label style="display:flex;gap:7px;align-items:center;color:var(--text);font-size:14px"><input type="checkbox" ${checked?'checked':''}></label>`);
   l.append(' '+String(label??''));return l},
 btn(text,fn,cls=''){const b=H.el(`<button class="btn ${H.esc(cls)}"></button>`);
   b.textContent=String(text??'');if(fn)b.onclick=fn;return b},
 row(...kids){const r=H.el('<div class="row"></div>');kids.flat().forEach(k=>k&&r.append(k));return r},
 out(){return H.el('<div class="out"></div>')},
 val(f){return f.querySelector('input,textarea,select').value},
 numVal(f){return parseFloat(H.val(f))||0},
 drop(accept,multiple,label,onFiles){
   const d=H.el(`<div class="drop"><span class="drop-ic" aria-hidden="true">${window.ICON?ICON('upload-cloud'):''}</span><div>${H.esc(label||'اسحب الملف هنا أو اضغط للاختيار')}</div><input type="file" accept="${H.esc(accept||'')}" ${multiple?'multiple':''}></div>`);
   const inp=d.querySelector('input');
   d.onclick=()=>inp.click();
   inp.onchange=()=>{if(inp.files.length)onFiles([...inp.files]);inp.value=''};
   d.ondragover=e=>{e.preventDefault();d.classList.add('over')};
   d.ondragleave=()=>d.classList.remove('over');
   d.ondrop=e=>{e.preventDefault();d.classList.remove('over');const f=[...e.dataTransfer.files];if(f.length)onFiles(f)};
   return d;
 },
 async readText(file){if(window.Core)Core.validate.file(file);return await file.text()},
 /* تحميل صورة مع حد حجم/أبعاد (حماية من decompression bomb) وrevoke للـ URL بعد الفك.
    ملحوظة: img.src بعد التحميل يشير لـ URL مُلغى — استخدم العنصر نفسه للرسم لا src. */
 loadImage(file){return new Promise((res,rej)=>{
   try{if(window.Core)Core.validate.file(file)}catch(e){rej(e);return}
   const img=new Image();
   const url=window.Core?Core.resources.objectUrl(file):URL.createObjectURL(file);
   const done=fn=>v=>{if(window.Core)Core.resources.revoke(url);else URL.revokeObjectURL(url);fn(v)};
   img.onload=done(()=>{
     const px=(img.naturalWidth||0)*(img.naturalHeight||0);
     if(px>120e6)rej(new Error('أبعاد الصورة ضخمة جدًا ('+img.naturalWidth+'×'+img.naturalHeight+') — الحد 120 ميجابكسل'));
     else res(img)});
   img.onerror=done(()=>rej(new Error('تعذر قراءة الصورة')));
   img.src=url})},
 canvasBlob(canvas,type='image/png',q=0.92){return new Promise(r=>canvas.toBlob(r,type,q))},
 resultActions(getText,name){
   return H.row(H.btn('نسخ النتيجة',()=>H.copy(getText()),'ghost'),
                H.btn('تنزيل',()=>H.downloadText(getText(),name||'result.txt'),'ghost'));
 }
};
if(window.pdfjsLib){pdfjsLib.GlobalWorkerOptions.workerSrc='lib/pdf.worker.min.js?v=20261218-4'}
