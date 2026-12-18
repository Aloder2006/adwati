/* engines-misc.js — أعمال + خصوصية وأمان، كله client-side */
(function(){
'use strict';
const $=H.esc;
const err=(out,e)=>out.innerHTML='<span class="err">⚠ '+$(e&&e.message||e)+'</span>';
const money=(n,c)=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+(c?' '+c:'');
const today=()=>new Date().toISOString().slice(0,10);

/* ============ BUSINESS ============ */
const BIZ={
 'invoice-generator':{title:'فاتورة',en:'INVOICE',from:'من (البائع / الشركة)',to:'إلى (العميل)',tax:14,items:[['خدمة / منتج',1,1000]]},
 'bill-generator':{title:'فاتورة مطالبة',en:'BILL',from:'مقدم الخدمة',to:'العميل',tax:0,items:[['خدمة',1,500]]},
 'proforma-invoice':{title:'فاتورة مبدئية',en:'PROFORMA INVOICE',from:'من (البائع)',to:'إلى (المشتري)',tax:14,extra:['صالحة حتى',today()],items:[['منتج',10,250]]},
 'quote-generator':{title:'عرض سعر',en:'QUOTATION',from:'من (الشركة)',to:'إلى (العميل)',tax:14,extra:['صالح حتى',today()],items:[['بند العرض',1,5000]]},
 'purchase-order':{title:'أمر شراء',en:'PURCHASE ORDER',from:'المشتري',to:'المورد',tax:14,extra:['تاريخ التسليم المطلوب',today()],items:[['صنف مطلوب',100,50]]},
 'credit-note':{title:'إشعار دائن',en:'CREDIT NOTE',from:'من (البائع)',to:'إلى (العميل)',tax:14,extra:['مرجع الفاتورة الأصلية','INV-001'],items:[['مرتجع / خصم',1,300]]},
 'receipt-generator':{title:'إيصال استلام',en:'RECEIPT',from:'استلمت من',to:'بواسطة / الجهة',tax:0,extra:['طريقة الدفع','نقدًا'],items:[['مقابل',1,1000]],paid:true},
 'invoice-hours':{title:'فاتورة ساعات عمل',en:'HOURLY INVOICE',from:'من (المستقل / الشركة)',to:'إلى (العميل)',tax:0,qtyLabel:'الساعات',priceLabel:'سعر الساعة',items:[['تطوير / استشارة',8,300]]},
 'packing-slip':{title:'قائمة تعبئة',en:'PACKING SLIP',from:'الشاحن',to:'المستلم',tax:0,noPrices:true,qtyLabel:'الكمية',priceLabel:'الوزن (كجم)',extra:['رقم الشحنة',''],items:[['صندوق / صنف',5,2.5]]},
 'expense-report':{title:'تقرير مصروفات',en:'EXPENSE REPORT',from:'الموظف',to:'الشركة / القسم',tax:0,qtyLabel:'الكمية',priceLabel:'المبلغ',extra:['الفترة',''],items:[['مواصلات',1,200],['أدوات مكتبية',1,350]]},
};
function bizDocHTML(d){
  const rows=d.items.map((it,i)=>'<tr><td>'+(i+1)+'</td><td>'+$(it.desc)+'</td><td>'+it.qty+'</td>'+
    (d.noPrices?'<td>'+it.price+'</td>':'<td>'+money(it.price)+'</td><td>'+money(it.qty*it.price)+'</td>')+'</tr>').join('');
  const totals=d.noPrices
    ?'<tr><td colspan="2">إجمالي الكمية</td><td>'+d.items.reduce((s,i)=>s+i.qty,0)+'</td><td>'+d.items.reduce((s,i)=>s+i.qty*i.price,0).toFixed(2)+' كجم</td></tr>'
    :'<tr><td colspan="4">المجموع الفرعي</td><td>'+money(d.sub,d.cur)+'</td></tr>'+
     (d.disc?'<tr><td colspan="4">خصم</td><td>-'+money(d.disc,d.cur)+'</td></tr>':'')+
     (d.taxAmt?'<tr><td colspan="4">ضريبة '+d.taxPct+'%</td><td>'+money(d.taxAmt,d.cur)+'</td></tr>':'')+
     '<tr class="grand"><td colspan="4">الإجمالي المستحق</td><td>'+money(d.total,d.cur)+'</td></tr>'+
     (d.paid!=null?'<tr><td colspan="4">المدفوع</td><td>'+money(d.paid,d.cur)+'</td></tr><tr><td colspan="4">الباقي</td><td>'+money(Math.max(0,d.total-d.paid),d.cur)+'</td></tr>':'');
  return '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>'+$(d.title)+' '+$(d.number)+'</title>'+
  '<style>body{font-family:system-ui,"Segoe UI",Tahoma,sans-serif;color:#111;margin:40px;line-height:1.7}'+
  'h1{margin:0;font-size:30px}.en{color:#666;letter-spacing:2px}.head{display:flex;justify-content:space-between;border-bottom:3px solid #2b7de0;padding-bottom:16px}'+
  '.parties{display:flex;gap:30px;margin:22px 0}.parties div{flex:1;background:#f5f8fb;padding:14px;border-radius:10px;white-space:pre-wrap}'+
  '.parties b{color:#2b7de0;display:block;margin-bottom:6px}table{width:100%;border-collapse:collapse;margin:16px 0}'+
  'th{background:#2b7de0;color:#fff;padding:10px;text-align:right}td{border-bottom:1px solid #dde5ec;padding:9px 10px}'+
  '.grand td{font-weight:800;font-size:18px;background:#eaf2fb}.meta{color:#444}.notes{margin-top:24px;white-space:pre-wrap;color:#333}'+
  '@media print{body{margin:14px}}</style></head><body>'+
  '<div class="head"><div><h1>'+$(d.title)+'</h1><div class="en">'+$(d.en)+'</div></div>'+
  '<div class="meta">رقم: <b>'+$(d.number)+'</b><br>التاريخ: '+$(d.date)+
  (d.due?'<br>الاستحقاق: '+$(d.due):'')+(d.extraVal?'<br>'+$(d.extraLabel)+': '+$(d.extraVal):'')+'</div></div>'+
  '<div class="parties"><div><b>'+$(d.fromLabel)+'</b>'+$(d.from)+'</div><div><b>'+$(d.toLabel)+'</b>'+$(d.to)+'</div></div>'+
  '<table><tr><th>#</th><th>الوصف</th><th>'+$(d.qtyLabel)+'</th><th>'+$(d.priceLabel)+'</th>'+(d.noPrices?'':'<th>الإجمالي</th>')+'</tr>'+
  rows+totals+'</table>'+
  (d.words?'<p>المبلغ بالحروف: <b>'+$(d.words)+'</b></p>':'')+
  (d.notes?'<div class="notes"><b>ملاحظات:</b>\n'+$(d.notes)+'</div>':'')+
  '</body></html>';
}
async function bizDocPDF(d){
  /* رسم المستند على Canvas (يدعم العربية) ثم تضمينه في PDF */
  const W=1240,Hh=1754,M=90;const pages=[];let cv,ctx,y;
  const newPage=()=>{cv=document.createElement('canvas');cv.width=W;cv.height=Hh;ctx=cv.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,W,Hh);ctx.direction='rtl';y=M;pages.push(cv)};
  const txt=(s,x,yy,size,bold,color,align)=>{ctx.font=(bold?'700 ':'')+size+'px system-ui,"Segoe UI",Tahoma,sans-serif';
    ctx.fillStyle=color||'#111';ctx.textAlign=align||'right';ctx.fillText(String(s),x,yy)};
  const wrap=(s,maxW,size,bold)=>{ctx.font=(bold?'700 ':'')+size+'px system-ui,Tahoma,sans-serif';
    const words=String(s).split(/\s+/),lines=[];let cur='';
    for(const w of words){const t=cur?cur+' '+w:w;if(ctx.measureText(t).width>maxW&&cur){lines.push(cur);cur=w}else cur=t}
    if(cur)lines.push(cur);return lines.length?lines:['']};
  newPage();
  txt(d.title,W-M,y+44,52,true,'#111');txt(d.en,W-M,y+86,24,false,'#2b7de0');
  txt('رقم: '+d.number,M,y+30,28,true,'#333','left');txt('التاريخ: '+d.date,M,y+70,26,false,'#333','left');
  if(d.due)txt('الاستحقاق: '+d.due,M,y+108,26,false,'#333','left');
  if(d.extraVal)txt(d.extraLabel+': '+d.extraVal,M,y+(d.due?146:108),26,false,'#333','left');
  y+=170;ctx.fillStyle='#2b7de0';ctx.fillRect(M,y,W-2*M,5);y+=44;
  const colW=(W-2*M-30)/2;
  [[d.fromLabel,d.from,W-M],[d.toLabel,d.to,M+colW]].forEach(([lbl,val,x])=>{
    txt(lbl,x,y,26,true,'#2b7de0');
    String(val||'—').split('\n').forEach((ln,i)=>txt(ln,x,y+38+i*34,27,false,'#222'));
  });
  y+=44+Math.max(...[d.from,d.to].map(v=>String(v||'').split('\n').length))*34+30;
  const cols=d.noPrices?[{t:'#',x:W-M,w:50},{t:'الوصف',x:W-M-60,w:560},{t:d.qtyLabel,x:430,w:140},{t:d.priceLabel,x:260,w:160}]
    :[{t:'#',x:W-M,w:50},{t:'الوصف',x:W-M-60,w:500},{t:d.qtyLabel,x:520,w:110},{t:d.priceLabel,x:390,w:120},{t:'الإجمالي',x:M+170,w:170}];
  const header=()=>{ctx.fillStyle='#2b7de0';ctx.fillRect(M,y-36,W-2*M,52);
    cols.forEach(c=>txt(c.t,c.x,y,26,true,'#fff',c.t==='الإجمالي'||c===cols[cols.length-1]?'left':'right'));y+=44};
  header();
  d.items.forEach((it,i)=>{
    const lines=wrap(it.desc,cols[1].w-16,27);
    const rowH=Math.max(44,lines.length*36+12);
    if(y+rowH>Hh-M-260){newPage();y=M+40;header()}
    txt(i+1,cols[0].x,y,27);
    lines.forEach((ln,j)=>txt(ln,cols[1].x,y+j*36,27));
    txt(it.qty,cols[2].x,y,27);
    if(d.noPrices)txt(it.price,cols[3].x,y,27,false,'#111','left');
    else{txt(money(it.price),cols[3].x,y,27);txt(money(it.qty*it.price),cols[4].x,y,27,true,'#111','left')}
    y+=rowH;ctx.fillStyle='#dde5ec';ctx.fillRect(M,y-30,W-2*M,2);
  });
  y+=16;
  const totRow=(lbl,val,big)=>{if(y>Hh-M-60){newPage();y=M+50}
    if(big){ctx.fillStyle='#eaf2fb';ctx.fillRect(M,y-38,W-2*M,58)}
    txt(lbl,W-M-60,y,big?34:28,big,big?'#0b3d6e':'#333');
    txt(val,M+260,y,big?34:28,true,'#111','left');y+=big?66:48};
  if(d.noPrices){totRow('إجمالي الكمية',String(d.items.reduce((s,i)=>s+i.qty,0)));
    totRow('إجمالي الوزن',d.items.reduce((s,i)=>s+i.qty*i.price,0).toFixed(2)+' كجم',true)}
  else{totRow('المجموع الفرعي',money(d.sub,d.cur));
    if(d.disc)totRow('خصم','-'+money(d.disc,d.cur));
    if(d.taxAmt)totRow('ضريبة '+d.taxPct+'%',money(d.taxAmt,d.cur));
    totRow('الإجمالي المستحق',money(d.total,d.cur),true);
    if(d.paid!=null){totRow('المدفوع',money(d.paid,d.cur));totRow('الباقي',money(Math.max(0,d.total-d.paid),d.cur))}}
  if(d.words){y+=10;wrap('المبلغ بالحروف: '+d.words,W-2*M,27,true).forEach(ln=>{txt(ln,W-M,y,27,true);y+=38})}
  if(d.notes){y+=16;txt('ملاحظات:',W-M,y,27,true,'#2b7de0');y+=40;
    String(d.notes).split('\n').forEach(ln=>wrap(ln,W-2*M,26).forEach(w=>{if(y>Hh-M){newPage();y=M+40}txt(w,W-M,y,26,false,'#333');y+=36}))}
  const doc=await PDFLib.PDFDocument.create();
  doc.setTitle(d.title+' '+d.number);
  for(const p of pages){
    const blob=await H.canvasBlob(p,'image/jpeg',0.92);
    const img=await doc.embedJpg(await blob.arrayBuffer());
    const page=doc.addPage([595.28,841.89]);page.drawImage(img,{x:0,y:0,width:595.28,height:841.89});
  }
  return new Blob([await doc.save()],{type:'application/pdf'});
}
function businessTool(root,tool){
  const cfg=BIZ[tool.slug]||BIZ['invoice-generator'];
  const numF=H.text('الرقم',cfg.en.split(' ').map(w=>w[0]).join('')+'-'+String(Date.now()).slice(-6));
  const dateF=H.field('التاريخ','<input type="date" value="'+today()+'">');
  const dueF=H.field('تاريخ الاستحقاق (اختياري)','<input type="date">');
  const curF=H.select('العملة',[['ج.م','جنيه مصري (ج.م)'],['ر.س','ريال سعودي'],['د.إ','درهم إماراتي'],['$','دولار $'],['€','يورو €'],['','بدون عملة']],'ج.م');
  const fromF=H.area(cfg.from,'اسم الشركة\nالعنوان\nالهاتف / البريد');
  const toF=H.area(cfg.to,'اسم العميل\nالعنوان\nالهاتف');
  const taxF=H.number('الضريبة %',cfg.tax),discF=H.number('خصم (مبلغ ثابت)',0);
  const extraF=cfg.extra?H.text(cfg.extra[0],cfg.extra[1]):null;
  const paidF=cfg.paid?H.number('المبلغ المدفوع',0):null;
  const wordsF=cfg.noPrices?null:H.text('المبلغ بالحروف (اختياري)','','مثال: ألف جنيه مصري فقط لا غير');
  const notesF=H.area('ملاحظات / شروط الدفع','');
  const itemsBox=H.el('<div></div>'),out=H.out();
  const addItem=(desc,qty,price)=>{
    const row=H.el('<div class="row" style="margin-bottom:8px"></div>');
    const d=H.text('الوصف',desc||''),q=H.number(cfg.qtyLabel||'الكمية',qty==null?1:qty),
          p=H.number(cfg.priceLabel||'السعر',price==null?0:price);
    d.style.flex='2.4';
    const del=H.btn('✕',()=>{row.remove();refresh()},'danger');
    [d,q,p].forEach(f=>f.querySelector('input').oninput=refresh);
    row.append(d,q,p,del);row._get=()=>({desc:H.val(d),qty:H.numVal(q),price:H.numVal(p)});
    itemsBox.append(row);
  };
  const collect=()=>{
    const items=[...itemsBox.children].map(r=>r._get()).filter(i=>i.desc||i.price);
    const sub=Number(items.reduce((acc,i)=>
      Core.math.decimal('add',acc,Core.math.decimal('mul',String(i.qty),String(i.price))),'0'));
    const disc=Math.min(H.numVal(discF),sub),taxPct=H.numVal(taxF);
    const taxAmt=(sub-disc)*taxPct/100,total=sub-disc+taxAmt;
    return{title:cfg.title,en:cfg.en,number:H.val(numF),date:H.val(dateF),due:H.val(dueF),
      fromLabel:cfg.from,toLabel:cfg.to,from:H.val(fromF),to:H.val(toF),items,sub,disc,taxPct,taxAmt,total,
      cur:H.val(curF),noPrices:!!cfg.noPrices,qtyLabel:cfg.qtyLabel||'الكمية',priceLabel:cfg.priceLabel||'سعر الوحدة',
      extraLabel:cfg.extra?cfg.extra[0]:'',extraVal:extraF?H.val(extraF):'',
      paid:paidF?H.numVal(paidF):null,words:wordsF?H.val(wordsF):'',notes:H.val(notesF)};
  };
  function refresh(){
    const d=collect();
    out.innerHTML=cfg.noPrices
      ?'إجمالي الكمية: <b>'+d.items.reduce((s,i)=>s+i.qty,0)+'</b> — إجمالي الوزن: <b>'+d.items.reduce((s,i)=>s+i.qty*i.price,0).toFixed(2)+' كجم</b>'
      :'الفرعي: <b>'+money(d.sub,d.cur)+'</b>'+(d.disc?' — خصم: '+money(d.disc,d.cur):'')+
       (d.taxAmt?' — ضريبة: '+money(d.taxAmt,d.cur):'')+' — <span class="big-num" style="font-size:24px">'+money(d.total,d.cur)+'</span>'+
       (d.paid!=null?' — الباقي: <b>'+money(Math.max(0,d.total-d.paid),d.cur)+'</b>':'');
  }
  (cfg.items||[['',1,0]]).forEach(it=>addItem(...it));
  [taxF,discF,curF,...(paidF?[paidF]:[])].forEach(f=>f.querySelector('input,select').oninput=refresh);
  root.append(H.row(numF,dateF,dueF,curF),H.row(fromF,toF),
    H.el('<h3 style="color:var(--text);margin:14px 0 8px">البنود</h3>'),itemsBox,
    H.row(H.btn('+ أضف بند',()=>addItem('',1,0),'ghost')),
    H.row(taxF,discF,...(extraF?[extraF]:[]),...(paidF?[paidF]:[])),
    ...(wordsF?[H.row(wordsF)]:[]),notesF,out,
    H.row(
      H.btn('تنزيل PDF',async()=>{try{H.download(await bizDocPDF(collect()),tool.slug+'-'+H.val(numF)+'.pdf')}catch(e){err(out,e)}}),
      H.btn('تنزيل HTML',()=>H.downloadText(bizDocHTML(collect()),tool.slug+'-'+H.val(numF)+'.html','text/html'),'ghost'),
      H.btn('معاينة وطباعة',()=>{
        const d=collect(),fr=document.createElement('iframe');
        fr.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;background:#fff;z-index:999';
        fr.setAttribute('sandbox','allow-scripts allow-modals');
        fr.srcdoc=bizDocHTML(d)+'<script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script>';
        const close=H.btn('إغلاق المعاينة ✕',()=>{fr.remove();close.remove()},'danger');
        close.style.cssText='position:fixed;top:14px;left:14px;z-index:1000';
        document.body.append(fr,close);
      },'ghost')));
  refresh();
}

/* ============ PRIVACY & SECURITY ============ */
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf instanceof ArrayBuffer?buf:buf.buffer||buf)));
const b64big=bytes=>{let s='';for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0));
const hexOf=bytes=>[...bytes].map(b=>b.toString(16).padStart(2,'0')).join('');
function randBytes(n){const a=new Uint8Array(n);crypto.getRandomValues(a);return a}
function randInt(max){const lim=Math.floor(4294967296/max)*max;let v;do{v=crypto.getRandomValues(new Uint32Array(1))[0]}while(v>=lim);return v%max}
function md5(bytes){ /* نسخة مختصرة — نفس تنفيذ engines-file */
  const S=[7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  const K=[];for(let i=0;i<64;i++)K[i]=Math.floor(Math.abs(Math.sin(i+1))*4294967296);
  const len=bytes.length,total=((len+9+63)>>6)<<6,msg=new Uint8Array(total);msg.set(bytes);msg[len]=0x80;
  const dv=new DataView(msg.buffer);dv.setUint32(total-8,(len<<3)>>>0,true);dv.setUint32(total-4,Math.floor(len/536870912),true);
  let a0=0x67452301,b0=0xefcdab89,c0=0x98badcfe,d0=0x10325476;const M=new Int32Array(16);
  for(let off=0;off<total;off+=64){for(let i=0;i<16;i++)M[i]=dv.getInt32(off+i*4,true);
    let A=a0,B=b0,C=c0,D=d0;
    for(let i=0;i<64;i++){let F,g;
      if(i<16){F=(B&C)|(~B&D);g=i}else if(i<32){F=(D&B)|(~D&C);g=(5*i+1)%16}
      else if(i<48){F=B^C^D;g=(3*i+5)%16}else{F=C^(B|~D);g=(7*i)%16}
      F=(F+A+K[i]+M[g])|0;A=D;D=C;C=B;B=(B+((F<<S[i])|(F>>>(32-S[i]))))|0}
    a0=(a0+A)|0;b0=(b0+B)|0;c0=(c0+C)|0;d0=(d0+D)|0}
  return[a0,b0,c0,d0].map(v=>[0,8,16,24].map(s=>((v>>s)&255).toString(16).padStart(2,'0')).join('')).join('');
}
/* صيغة التشفير الموحدة في الموقع: "ENC1" + salt(16) + iv(12) + AES-GCM ciphertext
   المفتاح: PBKDF2-SHA256 بـ 210000 دورة. تُستخدم هنا وفي pdf-protect. */
async function deriveKey(password,salt){
  const km=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:210000,hash:'SHA-256'},km,
    {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function encryptBytes(data,password){
  const salt=randBytes(16),iv=randBytes(12),key=await deriveKey(password,salt);
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,data));
  const out=new Uint8Array(4+16+12+ct.length);
  out.set(enc.encode('ENC1'));out.set(salt,4);out.set(iv,20);out.set(ct,32);return out;
}
async function decryptBytes(data,password){
  if(data.length<48||dec.decode(data.slice(0,4))!=='ENC1')
    throw new Error('الصيغة مش مدعومة — لازم ملف مشفر بأدوات الموقع دي (يبدأ بـ ENC1)');
  const key=await deriveKey(password,data.slice(4,20));
  try{return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(20,32)},key,data.slice(32)))}
  catch(e){throw new Error('كلمة السر غلط أو البيانات اتعدلت — فك التشفير فشل')}
}
function pwField(label){return H.field(label,'<input type="password" autocomplete="new-password">')}
function strength(pw){
  let bits=0;const sets=[/[a-z]/,/[A-Z]/,/[0-9]/,/[^A-Za-z0-9]/];
  const pool=sets.reduce((s,r,i)=>s+(r.test(pw)?[26,26,10,33][i]:0),0);
  bits=pool?pw.length*Math.log2(pool):0;
  const lbl=bits<40?'ضعيفة ':bits<65?'متوسطة ':bits<90?'قوية ':'قوية جدًا ';
  return{bits:Math.round(bits),lbl};
}
function textCryptoTool(root,encrypt){
  const area=H.area(encrypt?'النص اللي عايز تشفره':'النص المشفر (يبدأ بـ ENC1:)','',!encrypt);
  const pw=pwField('كلمة السر'),pw2=encrypt?pwField('تأكيد كلمة السر'):null;
  const out=H.out();let result='';
  root.append(area,H.row(pw,...(pw2?[pw2]:[])),
    H.el('<p class="muted">AES-256-GCM + PBKDF2 (210 ألف دورة) — كله محليًا. لو نسيت كلمة السر مفيش استرجاع.</p>'),
    H.row(H.btn(encrypt?'شفّر':'فك التشفير',async()=>{
      try{
        const p=H.val(pw);if(!p)throw new Error('اكتب كلمة السر');
        if(encrypt&&H.val(pw2)!==p)throw new Error('تأكيد كلمة السر مش مطابق');
        Core.validate.text(H.val(area),'النص');
        out.textContent='جارٍ العمل…';
        if(encrypt){result='ENC1:'+b64big(await encryptBytes(enc.encode(H.val(area)),p))}
        else{const s=H.val(area).trim().replace(/^ENC1:/,'');result=dec.decode(await decryptBytes(unb64(s),p))}
        out.innerHTML='<div class="mono" style="white-space:pre-wrap">'+$(result)+'</div>'+
          (encrypt?'<div class="muted">قوة كلمة السر: '+strength(p).lbl+' (~'+strength(p).bits+' بت)</div>':'');
      }catch(e){err(out,e)}
    }),
    H.btn('نسخ النتيجة',()=>result&&H.copy(result),'ghost'),
    H.btn('تنزيل',()=>result&&H.downloadText(result,encrypt?'encrypted.txt':'decrypted.txt'),'ghost')),out);
}
function fileCryptoTool(root,encrypt){
  let file=null;const out=H.out(),info=H.el('<div class="muted"></div>');
  const pw=pwField('كلمة السر'),pw2=encrypt?pwField('تأكيد كلمة السر'):null;
  root.append(H.drop('',false,encrypt?'اسحب ملف لتشفيره':'اسحب ملف .enc لفك تشفيره',fs=>{
      file=fs[0];info.textContent=file.name+' — '+H.fmtBytes(file.size)}),info,
    H.row(pw,...(pw2?[pw2]:[])),
    H.el('<p class="muted">AES-256-GCM + PBKDF2 محليًا. الملف المشفر بيبدأ بـ ENC1 وبيتفك بأداة فك تشفير الملفات هنا'+
      (encrypt?' — وده نفس تنسيق حماية PDF في الموقع.':'')+' لو نسيت كلمة السر مفيش استرجاع.</p>'),
    H.row(H.btn(encrypt?'شفّر ونزّل':'فك ونزّل',async()=>{
      try{
        if(!file)throw new Error('اختر ملف الأول');
        const p=H.val(pw);if(!p)throw new Error('اكتب كلمة السر');
        if(encrypt&&H.val(pw2)!==p)throw new Error('تأكيد كلمة السر مش مطابق');
        Core.validate.file(file);
        out.textContent='جارٍ العمل… (الملفات الكبيرة بتاخد وقت)';
        const data=new Uint8Array(await file.arrayBuffer());
        if(encrypt){const ct=await encryptBytes(data,p);
          H.download(new Blob([ct],{type:'application/octet-stream'}),file.name+'.enc');
          out.innerHTML='✓ اتشفر: '+H.fmtBytes(file.size)+' ← '+H.fmtBytes(ct.length)+' — قوة كلمة السر '+strength(p).lbl;
        }else{const pt=await decryptBytes(data,p);
          H.download(new Blob([pt]),file.name.replace(/\.enc$/i,'')||'decrypted');
          out.innerHTML='✓ اتفك التشفير: '+H.fmtBytes(pt.length)}
      }catch(e){err(out,e)}
    })),out);
}
const PRIV={};
PRIV['encrypt-text']=root=>textCryptoTool(root,true);
PRIV['decrypt-text']=root=>textCryptoTool(root,false);
PRIV['encrypt-file']=root=>fileCryptoTool(root,true);
PRIV['decrypt-file']=root=>fileCryptoTool(root,false);
PRIV['hash-generator']=root=>{
  const area=H.area('النص',''),out=H.out();let last='';
  const run=async bytes=>{
    const rows=[];
    for(const a of['SHA-1','SHA-256','SHA-384','SHA-512'])
      rows.push([a,hexOf(new Uint8Array(await crypto.subtle.digest(a,bytes)))]);
    rows.push(['MD5',md5(bytes)]);
    last=rows.map(r=>r[0]+': '+r[1]).join('\n');
    out.innerHTML='<table>'+rows.map(r=>'<tr><th>'+r[0]+'</th><td class="mono">'+r[1]+'</td></tr>').join('')+'</table>';
  };
  root.append(area,H.drop('',false,'أو اسحب ملف لحساب بصماته',async fs=>{
      try{Core.validate.file(fs[0]);
        out.textContent='جارٍ الحساب…';await run(new Uint8Array(await fs[0].arrayBuffer()));
        out.innerHTML='<b>'+$(fs[0].name)+'</b> — '+H.fmtBytes(fs[0].size)+out.innerHTML}catch(e){err(out,e)}}),
    H.row(H.btn('احسب بصمات النص',async()=>{try{await run(enc.encode(H.val(area)))}catch(e){err(out,e)}}),
      H.btn('نسخ الكل',()=>last&&H.copy(last),'ghost')),out);
};
PRIV['jwt-generator']=root=>{
  const payload=H.area('Payload (JSON)',JSON.stringify({sub:'1234567890',name:'Abdulrahman',iat:Math.floor(Date.now()/1000)},null,2),true);
  const secret=H.field('السر (Secret)','<input type="password" value="your-256-bit-secret" autocomplete="off">');
  const expMin=H.number('ينتهي بعد (دقيقة، 0 = بدون exp)',60);
  const out=H.out();let token='';
  const b64url=bytes=>b64big(bytes).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  root.append(payload,H.row(secret,expMin),
    H.row(H.btn('أنشئ JWT (HS256)',async()=>{
      try{
        const p=JSON.parse(H.val(payload));
        const mins=H.numVal(expMin);if(mins>0)p.exp=Math.floor(Date.now()/1000)+mins*60;
        const head=b64url(enc.encode(JSON.stringify({alg:'HS256',typ:'JWT'})));
        const body=b64url(enc.encode(JSON.stringify(p)));
        const key=await crypto.subtle.importKey('raw',enc.encode(H.val(secret)),{name:'HMAC',hash:'SHA-256'},false,['sign']);
        const sig=new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(head+'.'+body)));
        token=head+'.'+body+'.'+b64url(sig);
        out.innerHTML='<div class="mono" style="word-break:break-all">'+$(token)+'</div>'+
          '<div class="muted">Header: {"alg":"HS256","typ":"JWT"} — Payload: '+$(JSON.stringify(p))+
          (p.exp?'<br>ينتهي: '+new Date(p.exp*1000).toLocaleString('ar-EG'):'')+'</div>';
      }catch(e){err(out,e)}
    }),H.btn('نسخ التوكن',()=>token&&H.copy(token),'ghost')),out);
};
async function pemExport(key,format,label){
  const der=new Uint8Array(await crypto.subtle.exportKey(format,key));
  return '-----BEGIN '+label+'-----\n'+b64big(der).match(/.{1,64}/g).join('\n')+'\n-----END '+label+'-----';
}
function keyOut(out,pub,priv,note){
  out.innerHTML=(note?'<div class="muted">'+note+'</div>':'')+
    '<b>المفتاح العام (Public)</b><div class="mono" style="white-space:pre-wrap">'+$(pub)+'</div>'+
    '<b>المفتاح الخاص (Private) — احفظه سرًا</b><div class="mono" style="white-space:pre-wrap">'+$(priv)+'</div>';
  out.append(H.row(H.btn('تنزيل العام',()=>H.downloadText(pub,'public.pem'),'ghost'),
    H.btn('تنزيل الخاص',()=>H.downloadText(priv,'private.pem'),'ghost'),
    H.btn('نسخ العام',()=>H.copy(pub),'ghost')));
}
PRIV['key-pair-generator']=root=>{
  const type=H.select('نوع المفاتيح',[['ecdsa','ECDSA P-256 (توقيع)'],['rsa-oaep','RSA-OAEP 2048 (تشفير)'],
    ['rsa-pss','RSA-PSS 2048 (توقيع)'],['ed25519','Ed25519 (توقيع، لو مدعوم)']],'ecdsa');
  const out=H.out();
  root.append(H.row(type),H.row(H.btn('ولّد زوج مفاتيح',async()=>{
    try{out.textContent='جارٍ التوليد…';const t=H.val(type);let pair;
      if(t==='ecdsa')pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
      else if(t==='ed25519')pair=await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
      else if(t==='rsa-oaep')pair=await crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['encrypt','decrypt']);
      else pair=await crypto.subtle.generateKey({name:'RSA-PSS',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
      keyOut(out,await pemExport(pair.publicKey,'spki','PUBLIC KEY'),
        await pemExport(pair.privateKey,'pkcs8','PRIVATE KEY'),'اتولد محليًا بـ WebCrypto — المفتاح الخاص ما بيطلعش من جهازك.');
    }catch(e){err(out,e)}
  })),out);
};
PRIV['rsa-key-generator']=root=>{
  const size=H.select('حجم المفتاح',[['2048','2048 بت (سريع)'],['3072','3072 بت'],['4096','4096 بت (أقوى، أبطأ)']],'2048');
  const usage=H.select('الاستخدام',[['sign','توقيع (RSASSA-PKCS1-v1_5)'],['encrypt','تشفير (RSA-OAEP)']],'sign');
  const out=H.out();
  root.append(H.row(size,usage),H.row(H.btn('ولّد مفاتيح RSA',async()=>{
    try{out.textContent='جارٍ التوليد… (4096 ممكن ياخد ثواني)';
      const encUse=H.val(usage)==='encrypt';
      const pair=await crypto.subtle.generateKey(
        {name:encUse?'RSA-OAEP':'RSASSA-PKCS1-v1_5',modulusLength:+H.val(size),
         publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,
        encUse?['encrypt','decrypt']:['sign','verify']);
      keyOut(out,await pemExport(pair.publicKey,'spki','PUBLIC KEY'),
        await pemExport(pair.privateKey,'pkcs8','PRIVATE KEY'),'RSA-'+H.val(size)+' — PEM (SPKI/PKCS#8).');
    }catch(e){err(out,e)}
  })),out);
};
function sshString(bytes){const o=new Uint8Array(4+bytes.length);
  new DataView(o.buffer).setUint32(0,bytes.length);o.set(bytes,4);return o}
function sshMpint(b64urlStr){
  let b=unb64(b64urlStr.replaceAll('-','+').replaceAll('_','/'));
  while(b.length>1&&b[0]===0&&!(b[1]&0x80))b=b.slice(1);
  if(b[0]&0x80){const t=new Uint8Array(b.length+1);t.set(b,1);b=t}
  return sshString(b);
}
PRIV['ssh-key-generator']=root=>{
  const type=H.select('نوع مفتاح SSH',[['ed25519','Ed25519 (الأحدث)'],['ecdsa','ECDSA P-256'],['rsa','RSA 3072']],'ed25519');
  const comment=H.text('تعليق (إيميل مثلًا)','user@device');
  const out=H.out();
  root.append(H.row(type,comment),
    H.el('<p class="muted">المفتاح العام بصيغة OpenSSH جاهز للصق في GitHub/السيرفر. المفتاح الخاص بصيغة PKCS#8 PEM — حوّله بـ <span class="mono">ssh-keygen -p -m OpenSSH -f private.pem</span> لو أداتك محتاجة صيغة OpenSSH الخاصة.</p>'),
    H.row(H.btn('ولّد مفتاح SSH',async()=>{
      try{out.textContent='جارٍ التوليد…';const t=H.val(type);let pair,blob;
        if(t==='rsa'){
          pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:3072,
            publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
          const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);
          blob=new Uint8Array([...sshString(enc.encode('ssh-rsa')),...sshMpint(jwk.e),...sshMpint(jwk.n)]);
        }else if(t==='ecdsa'){
          pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
          const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);
          const x=unb64(jwk.x.replaceAll('-','+').replaceAll('_','/')),y=unb64(jwk.y.replaceAll('-','+').replaceAll('_','/'));
          const point=new Uint8Array(65);point[0]=4;point.set(x,1);point.set(y,33);
          blob=new Uint8Array([...sshString(enc.encode('ecdsa-sha2-nistp256')),
            ...sshString(enc.encode('nistp256')),...sshString(point)]);
        }else{
          pair=await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
          const raw=new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey));
          blob=new Uint8Array([...sshString(enc.encode('ssh-ed25519')),...sshString(raw)]);
        }
        const algo=t==='rsa'?'ssh-rsa':t==='ecdsa'?'ecdsa-sha2-nistp256':'ssh-ed25519';
        const pub=algo+' '+b64big(blob)+(H.val(comment)?' '+H.val(comment):'');
        const fp='SHA256:'+b64big(new Uint8Array(await crypto.subtle.digest('SHA-256',blob))).replace(/=+$/,'');
        const priv=await pemExport(pair.privateKey,'pkcs8','PRIVATE KEY');
        out.innerHTML='<div class="muted">البصمة: <span class="mono">'+fp+'</span></div>';
        const inner=H.out();out.append(inner);keyOut(inner,pub,priv,'');
      }catch(e){err(out,e)}
    })),out);
};
const WORDS=('apple river stone cloud tiger ocean maple silver garden rocket velvet harbor crystal meadow falcon amber breeze canyon delta ember forest glacier honey island jungle kettle lemon marble nectar onyx pearl quartz raven solar tundra urban violet walnut xenon yellow zephyr anchor beacon cobalt dolphin eclipse feather granite horizon ivory juniper koala lagoon magnet nebula orchid penguin quiver ripple saffron timber umbrella voyage willow yellow2 zinnia atlas birch cedar dune elm fjord grove heron indigo jasper krill lotus mistral nutmeg opal pollen quill rowan sorrel thistle umber vervain wisteria yarrow zocalo almond basil clover damson elder fennel ginger hazel iris jonquil kiwi laurel mint nutmeg2 olive poppy quince rosemary sage thyme ursinia vanilla wasabi xigua yam zucchini').split(' ');
PRIV['passphrase-generator']=root=>{
  const count=H.range('عدد الكلمات',3,10,5),sep=H.select('الفاصل',[['-','شرطة -'],[' ','مسافة'],['_','_'],['.','نقطة .']],'-');
  const cap=H.check('أول حرف كبير',true),num=H.check('أضف رقم في الآخر',true);
  const many=H.number('عدد العبارات',5),out=H.out();let last='';
  const gen=()=>{const ws=[];for(let i=0;i<H.numVal(count);i++){let w=WORDS[randInt(WORDS.length)].replace(/\d+$/,'');
      if(cap.querySelector('input').checked)w=w[0].toUpperCase()+w.slice(1);ws.push(w)}
    return ws.join(H.val(sep))+(num.querySelector('input').checked?H.val(sep)+randInt(100):'')};
  root.append(count,H.row(sep,many),H.el('<div class="checks"></div>'),
    H.row(H.btn('ولّد',()=>{const n=Math.max(1,Math.min(50,H.numVal(many)||1));
      const list=Array.from({length:n},gen);last=list.join('\n');
      const bits=Math.round(H.numVal(count)*Math.log2(WORDS.length));
      out.innerHTML=list.map(s=>'<div class="mono" style="font-size:17px">'+$(s)+'</div>').join('')+
        '<div class="muted">الإنتروبيا التقريبية: ~'+bits+' بت (من قائمة '+WORDS.length+' كلمة)</div>'})
      ,H.btn('نسخ الكل',()=>last&&H.copy(last),'ghost')),out);
  root.querySelector('.checks').append(cap,num);
};
PRIV['password-generator']=root=>{
  const len=H.range('الطول',6,64,16),many=H.number('العدد',5);
  const lower=H.check('a-z',true),upper=H.check('A-Z',true),digits=H.check('0-9',true),
        sym=H.check('رموز !@#$',true),noAmb=H.check('استبعد المتشابه (0O1lI)',false);
  const out=H.out();let last='';
  const gen=()=>{
    let pool='';const req=[];
    const add=(set,on)=>{if(on){pool+=set;req.push(set[randInt(set.length)])}};
    const amb='0O1lI';
    const clean=s=>noAmb.querySelector('input').checked?[...s].filter(c=>!amb.includes(c)).join(''):s;
    add(clean('abcdefghijklmnopqrstuvwxyz'),lower.querySelector('input').checked);
    add(clean('ABCDEFGHIJKLMNOPQRSTUVWXYZ'),upper.querySelector('input').checked);
    add(clean('0123456789'),digits.querySelector('input').checked);
    add('!@#$%^&*()-_=+[]{};:,.<>?',sym.querySelector('input').checked);
    if(!pool)throw new Error('اختر نوع أحرف واحد على الأقل');
    const L=Math.max(req.length,H.numVal(len)),chars=[...req];
    while(chars.length<L)chars.push(pool[randInt(pool.length)]);
    for(let i=chars.length-1;i>0;i--){const j=randInt(i+1);[chars[i],chars[j]]=[chars[j],chars[i]]}
    return{pw:chars.join(''),pool:pool.length};
  };
  root.append(len,H.row(many),H.el('<div class="checks"></div>'),
    H.row(H.btn('ولّد كلمات سر',()=>{try{
        const n=Math.max(1,Math.min(50,H.numVal(many)||1)),list=[];let pool=0;
        for(let i=0;i<n;i++){const g=gen();list.push(g.pw);pool=g.pool}
        last=list.join('\n');
        out.innerHTML=list.map(s=>'<div class="mono" style="font-size:16px">'+$(s)+'</div>').join('')+
          '<div class="muted">الإنتروبيا: ~'+Math.round(H.numVal(len)*Math.log2(pool))+' بت — '+strength(list[0]).lbl+'</div>';
      }catch(e){err(out,e)}}),
      H.btn('نسخ الكل',()=>last&&H.copy(last),'ghost')),out);
  root.querySelector('.checks').append(lower,upper,digits,sym,noAmb);
};
PRIV['pin-generator']=root=>{
  const len=H.range('عدد الأرقام',4,12,6),many=H.number('العدد',10);
  const noSeq=H.check('تجنب التسلسل والتكرار (1234 / 1111)',true);
  const out=H.out();let last='';
  const bad=s=>/^(.)\1+$/.test(s)||'01234567890'.includes(s)||'09876543210'.includes(s);
  root.append(len,H.row(many),H.el('<div class="checks"></div>'),
    H.row(H.btn('ولّد PIN',()=>{
        const list=[];let guard=0;
        while(list.length<Math.max(1,Math.min(100,H.numVal(many)||1))&&guard++<10000){
          let s='';for(let i=0;i<H.numVal(len);i++)s+=randInt(10);
          if(noSeq.querySelector('input').checked&&bad(s))continue;list.push(s)}
        last=list.join('\n');
        out.innerHTML=list.map(s=>'<span class="mono" style="font-size:20px;margin-inline-end:18px">'+s+'</span>').join('');
      }),H.btn('نسخ الكل',()=>last&&H.copy(last),'ghost')),out);
  root.querySelector('.checks').append(noSeq);
};
function qrTool(root,getText,extra,label){
  const size=H.range('الحجم (بكسل)',160,640,320,20);
  const fg=H.color('لون الكود','#000000'),bg=H.color('الخلفية','#ffffff');
  const ecc=H.select('تصحيح الخطأ',[['M','M — متوسط'],['L','L — منخفض'],['Q','Q — عالٍ'],['H','H — أقصى']],'M');
  const box=H.el('<div style="display:flex;justify-content:center;padding:16px;background:#fff;border-radius:12px;margin-top:12px"></div>');
  const out=H.out();let payload='';
  root.append(...(extra||[]),size,H.row(fg,bg,ecc),
    H.row(H.btn(label||'أنشئ QR',()=>{
      try{payload=getText();if(!payload)throw new Error('اكتب المحتوى الأول');
        box.innerHTML='';
        new QRCode(box,{text:payload,width:H.numVal(size),height:H.numVal(size),
          colorDark:H.val(fg),colorLight:H.val(bg),correctLevel:QRCode.CorrectLevel[H.val(ecc)]});
        out.innerHTML='<div class="mono" style="word-break:break-all">'+$(payload)+'</div>';
      }catch(e){err(out,e)}
    }),
    H.btn('تنزيل PNG',()=>{
      const cv=box.querySelector('canvas'),img=box.querySelector('img');
      if(cv)cv.toBlob(b=>H.download(b,'qr.png'),'image/png');
      else if(img){const a=document.createElement('a');a.href=img.src;a.download='qr.png';a.click()}
      else H.toast('أنشئ الكود الأول');
    },'ghost'),
    H.btn('نسخ المحتوى',()=>payload&&H.copy(payload),'ghost')),box,out);
  return{box,generate:()=>root.querySelector('.btn').click()};
}
PRIV['qr-generator']=root=>{
  const text=H.area('النص أو الرابط','https://wasel.dpdns.org');
  qrTool(root,()=>H.val(text).trim(),[text]);
};
PRIV['wifi-qr']=root=>{
  const ssid=H.text('اسم الشبكة (SSID)',''),pw=H.text('كلمة سر الواي فاي','');
  const sec=H.select('الحماية',[['WPA','WPA/WPA2'],['WEP','WEP'],['nopass','بدون كلمة سر']],'WPA');
  const hidden=H.check('شبكة مخفية',false);
  const escW=s=>s.replace(/([\\;,:"])/g,'\\$1');
  qrTool(root,()=>{
    if(!H.val(ssid))throw new Error('اكتب اسم الشبكة');
    return 'WIFI:T:'+H.val(sec)+';S:'+escW(H.val(ssid))+';'+
      (H.val(sec)==='nopass'?'':'P:'+escW(H.val(pw))+';')+(hidden.querySelector('input').checked?'H:true;':'')+';';
  },[H.row(ssid,pw),H.row(sec),H.el('<div class="checks"></div>')],'أنشئ QR الواي فاي');
  root.querySelector('.checks').append(hidden);
};
PRIV['vcard-qr']=root=>{
  const name=H.text('الاسم الكامل',''),phone=H.text('الهاتف',''),email=H.text('البريد',''),
        org=H.text('الشركة / الجهة',''),title=H.text('المسمى الوظيفي',''),url=H.text('الموقع',''),
        addr=H.text('العنوان','');
  const escV=s=>String(s).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
  const build=()=>{
    if(!H.val(name))throw new Error('اكتب الاسم');
    const L=['BEGIN:VCARD','VERSION:3.0','FN:'+escV(H.val(name)),'N:'+escV(H.val(name))+';;;;'];
    if(H.val(org))L.push('ORG:'+escV(H.val(org)));
    if(H.val(title))L.push('TITLE:'+escV(H.val(title)));
    if(H.val(phone))L.push('TEL;TYPE=CELL:'+escV(H.val(phone)));
    if(H.val(email))L.push('EMAIL:'+escV(H.val(email)));
    if(H.val(url))L.push('URL:'+escV(H.val(url)));
    if(H.val(addr))L.push('ADR:;;'+escV(H.val(addr))+';;;;');
    L.push('END:VCARD');return L.join('\n');
  };
  qrTool(root,build,[H.row(name,phone),H.row(email,org),H.row(title,url),H.row(addr)],'أنشئ QR بطاقة الاتصال');
  root.append(H.row(H.btn('تنزيل ملف .vcf',()=>{try{H.downloadText(build(),'contact.vcf','text/vcard')}catch(e){H.toast(e.message)}},'ghost')));
};
PRIV['qr-scanner']=root=>{
  const out=H.out(),video=H.el('<video class="preview" style="display:none" playsinline></video>');
  let stream=null,timer=null;
  const stop=()=>{if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;clearInterval(timer);video.style.display='none'};
  const show=res=>{
    if(!res.length){out.innerHTML='مش لاقي كود في الصورة — جرّب صورة أوضح وأقرب.';return}
    out.innerHTML=res.map(r=>'<div style="margin-bottom:8px"><b>'+$(r.format||'QR')+'</b><div class="mono" style="word-break:break-all">'+$(r.rawValue)+'</div>'+
      (/^https?:\/\//.test(r.rawValue)?'<a href="'+$(r.rawValue)+'" target="_blank" rel="noopener">فتح الرابط ↗</a>':'')+'</div>').join('');
    out.append(H.row(H.btn('نسخ النتيجة',()=>H.copy(res[0].rawValue),'ghost')));
  };
  if(!('BarcodeDetector'in window)){
    out.innerHTML='<span class="err">⚠ متصفحك لا يدعم BarcodeDetector (متاح في Chrome/Edge على أندرويد وسطح المكتب).</span>'+
      '<div class="muted">جرّب تفتح الصفحة في Chrome، أو استخدم تطبيق كاميرا الهاتف لمسح الكود.</div>';
    root.append(out);return;
  }
  const detector=new BarcodeDetector({formats:['qr_code','ean_13','ean_8','upc_a','code_128','code_39','data_matrix','aztec','pdf417']});
  root.append(H.drop('image/*',false,'اسحب صورة فيها QR / باركود',async fs=>{
      try{Core.validate.file(fs[0]);
        const type=await Core.files.detectFile(fs[0]);
        if(!['png','jpeg','gif','webp','bmp','unknown'].includes(type))
          throw new Error('الملف مش صورة فعليًا (المحتوى: '+type+')');
        out.textContent='جارٍ المسح…';
        const bmp=await createImageBitmap(fs[0]);
        try{show(await detector.detect(bmp))}finally{if(bmp.close)bmp.close()}}
      catch(e){err(out,e)}}),
    H.row(H.btn('مسح بالكاميرا',async()=>{
        try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});
          video.srcObject=stream;video.style.display='block';await video.play();
          out.textContent='وجّه الكاميرا للكود…';
          timer=setInterval(async()=>{
            if(!document.body.contains(video)){stop();return}
            try{const r=await detector.detect(video);
            if(r.length){stop();show(r);H.toast('اتمسح ✓')}}catch(e){}},400);
        }catch(e){err(out,new Error('تعذر فتح الكاميرا: '+e.message))}
      }),H.btn('إيقاف الكاميرا',stop,'ghost')),video,out);
};
function barcodeTool(root,formats,defVal,validate){
  const val=H.text('القيمة',defVal);
  const fmt=Array.isArray(formats)&&formats.length>1?H.select('الصيغة',formats.map(f=>[f,f]),formats[0]):null;
  const h=H.range('الارتفاع',40,200,100,5),w=H.range('عرض الخط',1,4,2,0.5);
  const fg=H.color('لون الخطوط','#000000'),bg=H.color('الخلفية','#ffffff');
  const showNum=H.check('إظهار الرقم تحت الباركود',true);
  const box=H.el('<div style="display:flex;justify-content:center;padding:16px;background:#fff;border-radius:12px;margin-top:12px"></div>');
  const out=H.out();let svgEl=null;
  root.append(H.row(val,...(fmt?[fmt]:[])),h,w,H.row(fg,bg),H.el('<div class="checks"></div>'),
    H.row(H.btn('أنشئ الباركود',()=>{
      try{
        let v=H.val(val).trim();const f=fmt?H.val(fmt):(typeof formats==='function'?formats():formats[0]);
        if(validate)v=validate(v,f);
        box.innerHTML='';svgEl=document.createElementNS('http://www.w3.org/2000/svg','svg');box.append(svgEl);
        JsBarcode(svgEl,v,{format:f,height:H.numVal(h),width:H.numVal(w),lineColor:H.val(fg),
          background:H.val(bg),displayValue:showNum.querySelector('input').checked,fontSize:18,margin:12});
        out.innerHTML='✓ <span class="mono">'+$(v)+'</span> ('+f+')';
      }catch(e){err(out,new Error('القيمة غير صالحة للصيغة دي: '+(e.message||e)))}
    }),
    H.btn('تنزيل PNG',()=>{
      if(!svgEl)return H.toast('أنشئ الباركود الأول');
      const xml=new XMLSerializer().serializeToString(svgEl);
      const img=new Image();
      img.onload=()=>{const cv=document.createElement('canvas');
        cv.width=img.naturalWidth*2;cv.height=img.naturalHeight*2;
        const c=cv.getContext('2d');c.fillStyle=H.val(bg);c.fillRect(0,0,cv.width,cv.height);
        c.drawImage(img,0,0,cv.width,cv.height);cv.toBlob(b=>H.download(b,'barcode.png'),'image/png')};
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
    },'ghost'),
    H.btn('تنزيل SVG',()=>{if(svgEl)H.downloadText(new XMLSerializer().serializeToString(svgEl),'barcode.svg','image/svg+xml')},'ghost')),
    box,out);
  root.querySelector('.checks').append(showNum);
}
function eanCheck(digits){let s=0;const rev=[...digits].reverse();
  rev.forEach((d,i)=>s+=+d*(i%2?1:3));return String((10-s%10)%10)}
PRIV['barcode-generator']=root=>barcodeTool(root,['CODE128','EAN13','EAN8','UPC','CODE39','ITF14','MSI','pharmacode'],'123456789012');
PRIV['ean-barcode']=root=>{
  const kind=H.select('النوع',[['EAN13','EAN-13 (12 رقم + تحقق)'],['EAN8','EAN-8 (7 أرقام + تحقق)']],'EAN13');
  root.append(H.row(kind),H.el('<p class="muted">اكتب الأرقام من غير رقم التحقق وهنحسبه، أو اكتب الرقم كامل وهنتحقق منه.</p>'));
  barcodeTool(root,()=>H.val(kind),'590123412345',(v)=>{
    const f=H.val(kind),need=f==='EAN13'?12:7;
    v=v.replace(/\D/g,'');
    if(v.length===need)return v+eanCheck(v);
    if(v.length===need+1){if(eanCheck(v.slice(0,need))!==v[need])throw new Error('رقم التحقق غلط، الصح '+eanCheck(v.slice(0,need)));return v}
    throw new Error('لازم '+need+' أو '+(need+1)+' رقم');
  });
};
PRIV['upc-barcode']=root=>{
  root.append(H.el('<p class="muted">UPC-A: اكتب 11 رقم وهنحسب رقم التحقق، أو 12 رقم للتحقق منه.</p>'));
  barcodeTool(root,['UPC'],'03600029145',v=>{
    v=v.replace(/\D/g,'');
    const chk=s=>{let t=0;[...s].forEach((d,i)=>t+=+d*(i%2?1:3));return String((10-t%10)%10)};
    if(v.length===11)return v+chk(v);
    if(v.length===12){if(chk(v.slice(0,11))!==v[11])throw new Error('رقم التحقق غلط، الصح '+chk(v.slice(0,11)));return v}
    throw new Error('لازم 11 أو 12 رقم');
  });
};
PRIV['random-base64']=root=>{
  const bytes=H.range('عدد البايتات العشوائية',8,128,32);
  const fmt=H.select('الصيغة',[['b64','Base64'],['b64url','Base64URL'],['hex','Hex']],'b64');
  const many=H.number('العدد',5),out=H.out();let last='';
  root.append(bytes,H.row(fmt,many),
    H.row(H.btn('ولّد',()=>{
      const list=Array.from({length:Math.max(1,Math.min(50,H.numVal(many)||1))},()=>{
        const b=randBytes(H.numVal(bytes));
        return H.val(fmt)==='hex'?hexOf(b):H.val(fmt)==='b64url'
          ?b64big(b).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''):b64big(b)});
      last=list.join('\n');
      out.innerHTML=list.map(s=>'<div class="mono" style="word-break:break-all">'+$(s)+'</div>').join('')+
        '<div class="muted">'+(H.numVal(bytes)*8)+' بت إنتروبيا لكل قيمة (crypto.getRandomValues)</div>';
    }),H.btn('نسخ الكل',()=>last&&H.copy(last),'ghost')),out);
};
PRIV['secret-generator']=root=>{
  const prefix=H.text('بادئة (اختياري)','sk-'),len=H.range('طول الجزء العشوائي',16,96,40);
  const charset=H.select('الأحرف',[['alnum','حروف وأرقام'],['hex','Hex'],['b64url','Base64URL']],'alnum');
  const many=H.number('العدد',5),out=H.out();let last='';
  root.append(H.row(prefix,many),len,H.row(charset),
    H.row(H.btn('ولّد أسرار / API Keys',()=>{
      const sets={alnum:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
        hex:'0123456789abcdef',b64url:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_-'};
      const set=sets[H.val(charset)];
      const list=Array.from({length:Math.max(1,Math.min(50,H.numVal(many)||1))},()=>
        H.val(prefix)+Array.from({length:H.numVal(len)},()=>set[randInt(set.length)]).join(''));
      last=list.join('\n');
      out.innerHTML=list.map(s=>'<div class="mono" style="word-break:break-all">'+$(s)+'</div>').join('')+
        '<div class="muted">إنتروبيا ~'+Math.round(H.numVal(len)*Math.log2(set.length))+' بت — احفظها في مدير أسرار، ما تحطهاش في الكود.</div>';
    }),H.btn('نسخ الكل',()=>last&&H.copy(last),'ghost')),out);
};
const B32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32encode(bytes){let bits=0,val=0,out='';
  for(const b of bytes){val=(val<<8)|b;bits+=8;while(bits>=5){out+=B32[(val>>>(bits-5))&31];bits-=5}}
  if(bits>0)out+=B32[(val<<(5-bits))&31];return out}
function b32decode(s){s=s.toUpperCase().replace(/[\s=-]/g,'');let bits=0,val=0;const out=[];
  for(const c of s){const i=B32.indexOf(c);if(i<0)throw new Error('حرف غير صالح في سر Base32: '+c);
    val=(val<<5)|i;bits+=5;if(bits>=8){out.push((val>>>(bits-8))&255);bits-=8}}
  return new Uint8Array(out)}
async function totpCode(secretBytes,period,digits,algo,atMs){
  const counter=Math.floor((atMs||Date.now())/1000/period);
  const msg=new Uint8Array(8);new DataView(msg.buffer).setUint32(4,counter>>>0);
  new DataView(msg.buffer).setUint32(0,Math.floor(counter/4294967296));
  const key=await crypto.subtle.importKey('raw',secretBytes,{name:'HMAC',hash:algo},false,['sign']);
  const sig=new Uint8Array(await crypto.subtle.sign('HMAC',key,msg));
  const off=sig[sig.length-1]&15;
  const code=((sig[off]&127)<<24|(sig[off+1]<<16)|(sig[off+2]<<8)|sig[off+3])%10**digits;
  return String(code).padStart(digits,'0');
}
PRIV['totp-generator']=root=>{
  const secret=H.text('السر (Base32) — سيبه فاضي لتوليد جديد','');
  const issuer=H.text('الجهة (Issuer)','MyApp'),account=H.text('الحساب','user@example.com');
  const period=H.select('الفترة',[['30','30 ثانية'],['60','60 ثانية']],'30');
  const digits=H.select('الأرقام',[['6','6'],['8','8']],'6');
  const algo=H.select('الخوارزمية',[['SHA-1','SHA-1 (القياسي)'],['SHA-256','SHA-256'],['SHA-512','SHA-512']],'SHA-1');
  const out=H.out(),qrBox=H.el('<div style="display:flex;justify-content:center;padding:14px;background:#fff;border-radius:12px;margin-top:12px"></div>');
  let timer=null;
  const stop=()=>{if(timer)clearInterval(timer);timer=null};
  root.append(H.row(secret),H.row(issuer,account),H.row(period,digits,algo),
    H.el('<p class="muted">الكود الحالي بيتحدث كل ثانية. امسح QR بتطبيق المصادقة (Google Authenticator / Authy) لربط الحساب.</p>'),
    H.row(H.btn('ابدأ / حدّث',async()=>{
      try{
        stop();
        let sec=H.val(secret).trim();
        if(!sec){sec=b32encode(randBytes(20));secret.querySelector('input').value=sec}
        const bytes=b32decode(sec),per=+H.val(period),dig=+H.val(digits);
        const uri='otpauth://totp/'+encodeURIComponent(H.val(issuer))+':'+encodeURIComponent(H.val(account))+
          '?secret='+sec+'&issuer='+encodeURIComponent(H.val(issuer))+'&period='+per+'&digits='+dig+
          '&algorithm='+H.val(algo).replace('-','');
        qrBox.innerHTML='';new QRCode(qrBox,{text:uri,width:220,height:220,correctLevel:QRCode.CorrectLevel.M});
        const tick=async()=>{
          if(!document.body.contains(out)){stop();return}
          const code=await totpCode(bytes,per,dig,H.val(algo));
          const remain=per-Math.floor(Date.now()/1000)%per;
          out.innerHTML='<div class="big-num" style="letter-spacing:6px">'+code+'</div>'+
            '<div class="muted">بيتغير بعد '+remain+' ثانية — السر: <span class="mono">'+$(sec)+'</span></div>'+
            '<div class="mono muted" style="word-break:break-all">'+$(uri)+'</div>';
        };
        await tick();timer=setInterval(tick,1000);
      }catch(e){err(out,e)}
    }),H.btn('إيقاف',stop,'ghost')),out,qrBox);
};

window.ENGINES.business=(root,tool)=>businessTool(root,tool);
window.ENGINES.privacy=(root,tool)=>{
  const fn=PRIV[tool.slug];
  if(fn)fn(root,tool);
  else root.innerHTML='<p class="err">الأداة دي لسه مش جاهزة.</p>';
};
window.ENGINES.privacy._internals={md5,b32encode,b32decode,totpCode,eanCheck,encryptBytes,decryptBytes,
  bizSlugs:Object.keys(BIZ),privSlugs:Object.keys(PRIV)};
})();
