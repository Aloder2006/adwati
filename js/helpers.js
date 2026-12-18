window.ENGINES={};
window.H={
 el(html){const d=document.createElement('div');d.innerHTML=html.trim();return d.firstElementChild},
 esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))},
 toast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),2400)},
 download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)},
 downloadText(text,name,type='text/plain'){H.download(new Blob([text],{type}),name)},
 async copy(text){try{await navigator.clipboard.writeText(text);H.toast('اتنسخ بنجاح')}catch(e){H.toast('النسخ مش متاح هنا')}},
 fmtBytes(n){if(!isFinite(n))return'—';const u=['B','KB','MB','GB','TB'];let i=0;while(n>=1024&&i<4){n/=1024;i++}return n.toFixed(n<10&&i?2:1)+' '+u[i]},
 num(n,d=6){if(!isFinite(n))return'—';return parseFloat(n.toFixed(d)).toLocaleString('en-US',{maximumFractionDigits:d})},
 // builders — each returns element; value via .querySelector('input,textarea,select')
 field(label,inner){return H.el(`<div class="field"><label>${label}</label>${inner}</div>`)},
 text(label,val='',ph=''){return H.field(label,`<input type="text" value="${H.esc(val)}" placeholder="${H.esc(ph)}">`)},
 number(label,val='',step='any'){return H.field(label,`<input type="number" step="${step}" value="${val}">`)},
 area(label,val='',mono=false,ph=''){return H.field(label,`<textarea class="${mono?'mono':''}" placeholder="${H.esc(ph)}">${H.esc(val)}</textarea>`)},
 select(label,opts,val){return H.field(label,`<select>${opts.map(o=>{const[v,t]=Array.isArray(o)?o:[o,o];return`<option value="${H.esc(v)}"${v==val?' selected':''}>${H.esc(t)}</option>`}).join('')}</select>`)},
 range(label,min,max,val,step=1){const f=H.field(label+` <b class="rv">${val}</b>`,`<input type="range" min="${min}" max="${max}" step="${step}" value="${val}">`);const i=f.querySelector('input');i.oninput=()=>f.querySelector('.rv').textContent=i.value;return f},
 color(label,val='#2b7de0'){return H.field(label,`<input type="color" value="${val}">`)},
 check(label,checked=false){return H.el(`<label style="display:flex;gap:7px;align-items:center;color:var(--text);font-size:14px"><input type="checkbox" ${checked?'checked':''}> ${label}</label>`)},
 btn(text,fn,cls=''){const b=H.el(`<button class="btn ${cls}">${text}</button>`);if(fn)b.onclick=fn;return b},
 row(...kids){const r=H.el('<div class="row"></div>');kids.flat().forEach(k=>k&&r.append(k));return r},
 out(){return H.el('<div class="out"></div>')},
 val(f){return f.querySelector('input,textarea,select').value},
 numVal(f){return parseFloat(H.val(f))||0},
 drop(accept,multiple,label,onFiles){
   const d=H.el(`<div class="drop"><span class="drop-ic" aria-hidden="true">${window.ICON?ICON('upload-cloud'):''}</span><div>${label||'اسحب الملف هنا أو اضغط للاختيار'}</div><input type="file" accept="${accept}" ${multiple?'multiple':''}></div>`);
   const inp=d.querySelector('input');
   d.onclick=()=>inp.click();
   inp.onchange=()=>{if(inp.files.length)onFiles([...inp.files])};
   d.ondragover=e=>{e.preventDefault();d.classList.add('over')};
   d.ondragleave=()=>d.classList.remove('over');
   d.ondrop=e=>{e.preventDefault();d.classList.remove('over');const f=[...e.dataTransfer.files];if(f.length)onFiles(f)};
   return d;
 },
 async readText(file){return await file.text()},
 loadImage(file){return new Promise((res,rej)=>{const img=new Image();img.onload=()=>res(img);img.onerror=rej;img.src=URL.createObjectURL(file)})},
 canvasBlob(canvas,type='image/png',q=0.92){return new Promise(r=>canvas.toBlob(r,type,q))},
 resultActions(getText,name){
   return H.row(H.btn('نسخ النتيجة',()=>H.copy(getText()),'ghost'),
                H.btn('تنزيل',()=>H.downloadText(getText(),name||'result.txt'),'ghost'));
 }
};
if(window.pdfjsLib){pdfjsLib.GlobalWorkerOptions.workerSrc='lib/pdf.worker.min.js?v=20261218-2'}
