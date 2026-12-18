/* Data / CSV engines — all client-side */
(function(){
'use strict';
/* ---------- CSV core ---------- */
function detectDelim(text){
  const first=text.split('\n')[0]||'';
  const counts={',':0,'\t':0,';':0,'|':0};let inQ=false;
  for(const ch of first){if(ch==='"')inQ=!inQ;else if(!inQ&&ch in counts)counts[ch]++;}
  return Object.entries(counts).sort((a,b)=>b[1]-a[1])[0][0];
}
function parseCSV(text,delim){
  const parsed=Core.parseCSV(text,{delimiter:delim||detectDelim(text),headers:false});
  return{rows:parsed.rows.filter(r=>!(r.length===1&&r[0]==='')),delim:parsed.delimiter};
}
const escCell=(v,delim,quoteAll)=>{
  let t=v===null||v===undefined?'':String(v);
  if(/^[=+\-@\t\r]/.test(t))t="'"+t; /* formula-injection guard, same as Core */
  return quoteAll||t.includes(delim)||/["\n\r]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t;
};
function serialize(headers,rows,delim=',',quoteAll=false){
  if(quoteAll||new Set(headers).size!==headers.length)
    return[headers,...rows].map(r=>r.map(c=>escCell(c,delim,quoteAll)).join(delim)).join('\n');
  return Core.stringifyCSV(headers,rows,{delimiter:delim});
}
function splitHeader(allRows,hasHeader){
  if(!allRows.length)return{headers:[],rows:[]};
  const width=Math.max(...allRows.map(r=>r.length));
  const padded=allRows.map(r=>{const c=[...r];while(c.length<width)c.push('');return c;});
  if(hasHeader)return{headers:padded[0].map((h,i)=>h.trim()||('col'+(i+1))),rows:padded.slice(1)};
  return{headers:Array.from({length:width},(_,i)=>'col'+(i+1)),rows:padded};
}
function tableHTML(headers,rows,limit=50){
  if(!headers.length)return '<span class="muted">مفيش بيانات</span>';
  return '<table><tr>'+headers.map(h=>'<th>'+H.esc(h)+'</th>').join('')+'</tr>'+
    rows.slice(0,limit).map(r=>'<tr>'+headers.map((_,i)=>'<td>'+H.esc(r[i]??'')+'</td>').join('')+'</tr>').join('')+
    '</table>'+(rows.length>limit?'<div class="muted">عرض أول '+limit+' من '+rows.length+' صف — التنزيل فيه الكل.</div>':'');
}
const SAMPLE='id,name,city,score,active\n1,Ahmed,Mansoura,90,true\n2,Sara,Cairo,85,true\n3,Omar,Mansoura,77,false\n4,Laila,Giza,,true\n2,Sara,Cairo,85,true';
const chk=(label,def)=>{const c=H.check(label,def);return{el:c,get:()=>c.querySelector('input').checked};};
const sel=(label,opts,val)=>{const s=H.select(label,opts,val);return{el:s,get:()=>H.val(s)};};
const txt=(label,val,ph)=>{const t=H.text(label,val||'',ph||'');return{el:t,get:()=>H.val(t)};};
const numF=(label,val)=>{const n=H.number(label,val);return{el:n,get:()=>H.numVal(n)};};
const named=(key,item)=>{item.key=key;return item;};
const colSel=(key,label,headers,prefer)=>named(key,sel(label,
  headers.map((h,i)=>[String(i),h]),
  String(Math.min(prefer||0,Math.max(0,headers.length-1)))));

/* generic CSV tool.
   cfg: {sample, noInput, forceDelim, controls(headers)->[named items],
         run(headers,rows,vals,raw)->{headers,rows,text,file,note,html,delim}} */
function csvTool(root,cfg){
  let resultText='',resultFile=cfg.file||'result.csv';
  const ctlWrap=H.el('<div class="row"></div>');
  const out=H.out();out.style.whiteSpace='normal';
  const note=H.el('<div class="muted" style="margin-top:10px;white-space:pre-wrap"></div>');
  let inp=null,headerChk=null,ctlItems=[],lastSig=null;
  if(!cfg.noInput){
    const drop=H.drop('.csv,.tsv,.txt',false,'اسحب ملف CSV هنا أو اضغط للاختيار',async files=>{
      inp.querySelector('textarea').value=await H.readText(files[0]);run();
    });
    inp=H.area(cfg.label||'بيانات CSV (الصق هنا أو ارفع ملف)',cfg.sample!==undefined?cfg.sample:SAMPLE,true);
    headerChk=H.check('أول سطر عناوين أعمدة',cfg.hasHeader!==false);
    root.append(drop,inp,H.row(headerChk));
    inp.querySelector('textarea').addEventListener('input',run);
    headerChk.querySelector('input').addEventListener('change',()=>{lastSig='';run();});
  }
  root.append(ctlWrap,note,out,H.row(
    H.btn('نسخ النتيجة',()=>H.copy(resultText),'ghost'),
    H.btn('تنزيل النتيجة',()=>H.downloadText(resultText,resultFile),'ghost')));
  function rebuildControls(headers){
    const sig=headers.join('|');
    if(sig===lastSig)return;
    const old={};
    ctlItems.forEach(i=>{try{old[i.key]=i.get();}catch(e){}});
    lastSig=sig;
    ctlItems=cfg.controls?cfg.controls(headers):[];
    ctlWrap.innerHTML='';
    ctlItems.forEach(i=>{
      if(i.key in old){
        const input=i.el.querySelector('input,select,textarea');
        if(input){if(input.type==='checkbox')input.checked=!!old[i.key];
          else if([...(input.options||[])].some(o=>o.value===String(old[i.key]))||input.tagName!=='SELECT')
            input.value=old[i.key];}
      }
      i.el.addEventListener('input',run);
      ctlWrap.append(i.el);
    });
  }
  function run(){
    try{
      let headers=[],rows=[],raw='';
      if(!cfg.noInput){
        raw=H.val(inp);
        const parsed=parseCSV(raw,cfg.forceDelim);
        ({headers,rows}=splitHeader(parsed.rows,headerChk.querySelector('input').checked));
      }
      rebuildControls(headers);
      const vals=Object.fromEntries(ctlItems.map(i=>[i.key,i.get()]));
      const r=cfg.run(headers,rows,vals,raw)||{};
      resultFile=r.file||cfg.file||'result.csv';
      resultText=r.text!==undefined?r.text:serialize(r.headers||headers,r.rows||rows,r.delim||',',r.quoteAll);
      note.textContent=r.note||((r.rows||rows).length+' صف × '+(r.headers||headers).length+' عمود');
      out.innerHTML=(r.html||'')+tableHTML(r.headers||headers,r.rows||rows);
    }catch(e){
      resultText='';note.innerHTML='<span class="err">خطأ: '+H.esc(e.userMessage||e.message)+'</span>';out.innerHTML='';
    }
  }
  run();
}
const inferType=vals=>{
  const v=vals.filter(x=>x!==''&&x!==null&&x!==undefined);
  if(!v.length)return 'فاضي';
  if(v.every(x=>/^-?\d+$/.test(String(x).trim())))return 'عدد صحيح';
  if(v.every(x=>/^-?\d+(\.\d+)?$/.test(String(x).trim())))return 'رقم';
  if(v.every(x=>/^(true|false)$/i.test(String(x).trim())))return 'Boolean';
  if(v.every(x=>!isNaN(Date.parse(x))&&/\d{4}|\//.test(x)))return 'تاريخ';
  return 'نص';
};
const coerce=v=>{
  const t=String(v).trim();
  if(t==='')return null;
  if(/^-?\d+$/.test(t))return parseInt(t);
  if(/^-?\d+\.\d+$/.test(t))return parseFloat(t);
  if(/^true$/i.test(t))return true;
  if(/^false$/i.test(t))return false;
  return v;
};
const TOOLS={};

/* ---------- analysis / validation ---------- */
TOOLS['csv-analyzer']=root=>csvTool(root,{run:(headers,rows)=>{
  const lines=['الصفوف: '+rows.length+' — الأعمدة: '+headers.length,''];
  const statRows=headers.map((h,i)=>{
    const vals=rows.map(r=>r[i]??'');
    const filled=vals.filter(x=>String(x).trim()!=='');
    const nums=filled.map(Number).filter(x=>!isNaN(x));
    const freq={};filled.forEach(x=>freq[x]=(freq[x]||0)+1);
    const top=Object.entries(freq).sort((a,b)=>b[1]-a[1])[0];
    const numStats=nums.length?Core.math.stats(nums):null;
    const st={h,type:inferType(vals),filled:filled.length,missing:vals.length-filled.length,
      unique:new Set(filled).size,
      min:numStats?numStats.min:'',max:numStats?numStats.max:'',
      avg:numStats?numStats.mean.toFixed(2):'',
      top:top?top[0]+' ×'+top[1]:''};
    lines.push(h+': '+st.type+'، مملوء '+st.filled+'/'+vals.length+'، فريد '+st.unique+
      (st.avg!==''?'، متوسط '+st.avg+' ('+st.min+'–'+st.max+')':'')+', الأشهر: '+st.top);
    return[st.h,st.type,st.filled,st.missing,st.unique,st.min,st.max,st.avg,st.top];
  });
  return{headers,rows,text:lines.join('\n'),file:'analysis.txt',
    note:rows.length+' صف × '+headers.length+' عمود — إحصائيات كل عمود تحت، والبيانات الأصلية بعدها',
    html:tableHTML(['العمود','النوع','مملوء','ناقص','فريد','أقل','أكبر','متوسط','الأشهر'],statRows)+'<br>'};
}});
TOOLS['csv-validator']=root=>csvTool(root,{run:(headers,rows,vals,raw)=>{
  const issues=[];
  const parsed=parseCSV(raw);
  const width=parsed.rows[0]?parsed.rows[0].length:0;
  parsed.rows.forEach((r,i)=>{if(r.length!==width)
    issues.push('سطر '+(i+1)+': '+r.length+' خلية بدل '+width);});
  const seen={};
  headers.forEach(h=>{seen[h]=(seen[h]||0)+1;});
  Object.entries(seen).filter(([,c])=>c>1).forEach(([h,c])=>issues.push('عمود مكرر: "'+h+'" ×'+c));
  headers.forEach((h,i)=>{const empty=rows.filter(r=>String(r[i]??'').trim()==='').length;
    if(empty)issues.push('عمود "'+h+'": '+empty+' خلية فاضية');
    const types=new Set(rows.map(r=>inferType([r[i]])).filter(t=>t!=='فاضي'));
    if(types.size>1&&!(types.size===2&&types.has('عدد صحيح')&&types.has('رقم')))
      issues.push('عمود "'+h+'": أنواع مختلطة ('+[...types].join(', ')+')');});
  const report=issues.length?'⚠ '+issues.length+' ملاحظة:\n'+issues.map(x=>'• '+x).join('\n')
    :'✓ CSV سليم: '+rows.length+' صف × '+headers.length+' عمود، مفيش مشاكل.';
  return{headers,rows,text:report,file:'validation.txt',note:report};
}});
TOOLS['csv-missing']=root=>csvTool(root,{
  controls:()=>[named('action',sel('التعامل مع الناقص',[['report','تقرير بس'],['fill','ملء بقيمة'],['drop','حذف الصفوف الناقصة']])),
               named('fill',txt('قيمة الملء','0'))],
  run:(headers,rows,v)=>{
    const perCol=headers.map((h,i)=>h+': '+rows.filter(r=>String(r[i]??'').trim()==='').length+' ناقص');
    const totalMissing=rows.reduce((a,r)=>a+r.filter(c=>String(c).trim()==='').length,0);
    let outRows=rows;
    if(v.action==='fill')outRows=rows.map(r=>r.map(c=>String(c).trim()===''?v.fill:c));
    if(v.action==='drop')outRows=rows.filter(r=>r.every(c=>String(c).trim()!==''));
    return{headers,rows:outRows,
      note:'خلايا ناقصة: '+totalMissing+'\n'+perCol.join('\n')+
        (v.action==='drop'?'\nاتحذف '+(rows.length-outRows.length)+' صف':'')};
  }});
/* ---------- cleaning / formatting ---------- */
TOOLS['csv-cleaner']=root=>csvTool(root,{
  controls:()=>[named('trim',chk('قص مسافات الخلايا',true)),
    named('emptyRows',chk('حذف الصفوف الفاضية',true)),
    named('emptyCols',chk('حذف الأعمدة الفاضية',true)),
    named('dedupe',chk('حذف الصفوف المكررة',true)),
    named('lowerHead',chk('عناوين بحروف صغيرة',false))],
  run:(headers,rows,v)=>{
    let h=[...headers],r=rows.map(x=>[...x]);
    if(v.trim){h=h.map(x=>x.trim());r=r.map(row=>row.map(c=>String(c).trim()));}
    if(v.lowerHead)h=h.map(x=>x.toLowerCase());
    if(v.emptyRows)r=r.filter(row=>row.some(c=>String(c).trim()!==''));
    if(v.emptyCols){const keep=h.map((_,i)=>r.some(row=>String(row[i]??'').trim()!==''));
      h=h.filter((_,i)=>keep[i]);r=r.map(row=>row.filter((_,i)=>keep[i]));}
    let removed=0;
    if(v.dedupe){const seen=new Set();const before=r.length;
      r=r.filter(row=>{const k=row.join('\u0001');if(seen.has(k))return false;seen.add(k);return true;});
      removed=before-r.length;}
    return{headers:h,rows:r,note:rows.length+' ← '+r.length+' صف (اتشال '+removed+' مكرر) — '+h.length+' عمود'};
  }});
TOOLS['csv-formatter']=root=>csvTool(root,{
  controls:()=>[named('quote',sel('الاقتباس',[['min','عند الحاجة بس'],['all','كل الخلايا']])),
    named('delim',sel('الفاصل',[ [',','فاصلة ,'],[';','فاصلة منقوطة ;'],['\t','تاب'],['|','شرطة |'] ])),
    named('trim',chk('قص المسافات',true))],
  run:(headers,rows,v)=>({headers:v.trim?headers.map(h=>h.trim()):headers,
    rows:v.trim?rows.map(r=>r.map(c=>String(c).trim())):rows,
    delim:v.delim,quoteAll:v.quote==='all',
    note:rows.length+' صف — الفاصل: '+(v.delim==='\t'?'تاب':v.delim)})});
TOOLS['csv-delimiter-converter']=root=>csvTool(root,{
  sample:'id;name;city\n1;Ahmed;Mansoura\n2;Sara;Cairo',
  controls:()=>[named('delim',sel('الفاصل الجديد',[ [',','فاصلة ,'],[';','فاصلة منقوطة ;'],['\t','تاب (TSV)'],['|','شرطة |'] ]))],
  run:(headers,rows,v)=>({headers,rows,delim:v.delim,
    file:v.delim==='\t'?'data.tsv':'data.csv',
    note:'اتحوّل الفاصل إلى '+(v.delim==='\t'?'تاب':v.delim)+' — '+rows.length+' صف'})});
TOOLS['csv-duplicates']=root=>csvTool(root,{
  controls:headers=>[named('col',sel('عمود المقارنة',
      [['-1','الصف كله'],...headers.map((h,i)=>[String(i),h])],'-1')),
    named('mode',sel('الوضع',[['remove','حذف المكرر'],['show','عرض المكرر بس']]))],
  run:(headers,rows,v)=>{
    const col=+v.col;
    const keyOf=r=>col<0?r.join('\u0001'):String(r[col]??'');
    const counts={};rows.forEach(r=>{const k=keyOf(r);counts[k]=(counts[k]||0)+1;});
    const dupKeys=Object.keys(counts).filter(k=>counts[k]>1);
    let outRows;
    if(v.mode==='show')outRows=rows.filter(r=>counts[keyOf(r)]>1);
    else{const seen=new Set();outRows=rows.filter(r=>{const k=keyOf(r);
      if(seen.has(k))return false;seen.add(k);return true;});}
    return{headers,rows:outRows,
      note:dupKeys.length+' قيمة مكررة — '+rows.length+' ← '+outRows.length+' صف'};
  }});
/* ---------- transform ---------- */
TOOLS['csv-sort-filter']=root=>csvTool(root,{
  controls:headers=>[colSel('sortCol','رتّب حسب',headers,0),
    named('dir',sel('الاتجاه',[['asc','تصاعدي'],['desc','تنازلي']])),
    colSel('filterCol','فلتر على عمود',headers,0),
    named('op',sel('الشرط',[['contains','يحتوي'],['equals','يساوي'],['gt','أكبر من'],['lt','أصغر من'],['notempty','مش فاضي'],['none','من غير فلتر']])),
    named('filterVal',txt('قيمة الفلتر',''))],
  run:(headers,rows,v)=>{
    let r=[...rows];
    if(v.op!=='none'){
      const fc=+v.filterCol,fv=Core.normalize.forSearch(v.filterVal||'');
      r=r.filter(row=>{const c=String(row[fc]??'');
        switch(v.op){
          case 'contains':return Core.normalize.forSearch(c).includes(fv);
          case 'equals':return Core.normalize.forSearch(c)===fv;
          case 'gt':return parseFloat(c)>parseFloat(fv);
          case 'lt':return parseFloat(c)<parseFloat(fv);
          case 'notempty':return c.trim()!=='';
        }return true;});
    }
    const sc=+v.sortCol;
    r.sort((a,b)=>{const x=a[sc]??'',y=b[sc]??'';
      const nx=parseFloat(x),ny=parseFloat(y);
      const cmp=!isNaN(nx)&&!isNaN(ny)?nx-ny:String(x).localeCompare(String(y),'ar',{numeric:true});
      return v.dir==='desc'?-cmp:cmp;});
    return{headers,rows:r,note:rows.length+' ← '+r.length+' صف بعد الفلترة والترتيب'};
  }});
TOOLS['csv-merge-columns']=root=>csvTool(root,{
  controls:headers=>[colSel('a','العمود الأول',headers,1),colSel('b','العمود التاني',headers,2),
    named('sep',txt('الفاصل بينهم',' - ')),named('name',txt('اسم العمود الجديد','merged')),
    named('keep',chk('الاحتفاظ بالأعمدة الأصلية',true))],
  run:(headers,rows,v)=>{
    const a=+v.a,b=+v.b;
    const merged=rows.map(r=>[String(r[a]??''),String(r[b]??'')].filter(x=>x!=='').join(v.sep));
    if(v.keep)return{headers:[...headers,v.name||'merged'],
      rows:rows.map((r,i)=>[...r,merged[i]]),note:'اتدمج "'+headers[a]+'" + "'+headers[b]+'" في عمود جديد'};
    const keepIdx=headers.map((_,i)=>i).filter(i=>i!==a&&i!==b);
    return{headers:[...keepIdx.map(i=>headers[i]),v.name||'merged'],
      rows:rows.map((r,i)=>[...keepIdx.map(j=>r[j]),merged[i]]),
      note:'اتدمج العمودين وحلّوا محل الأصليين'};
  }});
TOOLS['csv-split-column']=root=>csvTool(root,{
  sample:'id,full_name\n1,Ahmed Atef\n2,Sara Mohamed Ali\n3,Omar Khaled',
  controls:headers=>[colSel('col','العمود',headers,1),
    named('sep',txt('الفاصل',' ')),named('keep',chk('الاحتفاظ بالعمود الأصلي',false))],
  run:(headers,rows,v)=>{
    const col=+v.col,sep=v.sep||' ';
    const parts=rows.map(r=>String(r[col]??'').split(sep));
    const maxParts=Math.max(1,...parts.map(p=>p.length));
    const newHeads=Array.from({length:maxParts},(_,i)=>headers[col]+'_'+(i+1));
    const baseIdx=headers.map((_,i)=>i).filter(i=>v.keep||i!==col);
    return{headers:[...baseIdx.map(i=>headers[i]),...newHeads],
      rows:rows.map((r,i)=>[...baseIdx.map(j=>r[j]),
        ...Array.from({length:maxParts},(_,k)=>parts[i][k]??'')]),
      note:'اتقسم "'+headers[col]+'" إلى '+maxParts+' أعمدة'};
  }});
TOOLS['csv-studio']=root=>csvTool(root,{
  controls:headers=>[named('action',sel('العملية',[['clean','تنظيف (قص + حذف فاضي ومكرر)'],
      ['sort','ترتيب حسب أول عمود'],['dedupe','حذف المكرر'],['json','تحويل JSON'],
      ['stats','إحصائيات سريعة']])),
    colSel('col','عمود الترتيب',headers,0)],
  run:(headers,rows,v)=>{
    if(v.action==='json'){
      const objs=rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,coerce(r[i]??'')])));
      return{headers,rows,text:JSON.stringify(objs,null,2),file:'data.json',
        note:rows.length+' صف اتحوّل JSON'};
    }
    if(v.action==='stats'){
      const text=headers.map((h,i)=>h+': '+inferType(rows.map(r=>r[i]))+
        ' — فريد '+new Set(rows.map(r=>r[i])).size+'/'+rows.length).join('\n');
      return{headers,rows,text,file:'stats.txt',note:text};
    }
    let r=rows.map(x=>[...x]);
    if(v.action==='clean'||v.action==='dedupe'){
      if(v.action==='clean')r=r.map(row=>row.map(c=>String(c).trim()))
        .filter(row=>row.some(c=>c!==''));
      const seen=new Set();
      r=r.filter(row=>{const k=row.join('\u0001');if(seen.has(k))return false;seen.add(k);return true;});
    }
    if(v.action==='sort'){const c=+v.col;
      r.sort((a,b)=>String(a[c]).localeCompare(String(b[c]),'ar',{numeric:true}));}
    return{headers,rows:r,note:rows.length+' ← '+r.length+' صف'};
  }});
/* ---------- convert ---------- */
TOOLS['csv-to-json']=root=>csvTool(root,{file:'data.json',
  controls:()=>[named('types',chk('تحويل الأنواع (أرقام/Boolean)',true)),
    named('pretty',chk('تنسيق مقروء',true))],
  run:(headers,rows,v)=>{
    const objs=rows.map(r=>Object.fromEntries(headers.map((h,i)=>
      [h,v.types?coerce(r[i]??''):r[i]??''])));
    return{headers,rows,text:JSON.stringify(objs,null,v.pretty?2:0),file:'data.json',
      note:rows.length+' كائن JSON'};
  }});
TOOLS['csv-to-sql']=root=>csvTool(root,{file:'data.sql',
  controls:()=>[named('table',txt('اسم الجدول','my_table')),
    named('create',chk('تضمين CREATE TABLE',true))],
  run:(headers,rows,v)=>{
    const table=(v.table||'my_table').replace(/[^\w]/g,'_');
    const sqlVal=x=>{const c=coerce(x);
      return c===null?'NULL':typeof c==='number'?c:typeof c==='boolean'?(c?1:0)
        :"'"+String(x).replace(/'/g,"''")+"'";};
    let text='';
    if(v.create){
      const typeOf=i=>{const t=inferType(rows.map(r=>r[i]));
        return t==='عدد صحيح'?'INT':t==='رقم'?'DECIMAL(12,2)':t==='Boolean'?'BOOLEAN':'VARCHAR(255)';};
      text+='CREATE TABLE '+table+' (\n'+headers.map((h,i)=>'  '+h+' '+typeOf(i)).join(',\n')+'\n);\n\n';
    }
    text+=rows.map(r=>'INSERT INTO '+table+' ('+headers.join(', ')+') VALUES ('+
      r.map(sqlVal).join(', ')+');').join('\n');
    return{headers,rows,text,file:'data.sql',note:rows.length+' جملة INSERT لجدول '+table};
  }});
TOOLS['csv-to-tsv']=root=>csvTool(root,{file:'data.tsv',
  run:(headers,rows)=>({headers,rows,delim:'\t',file:'data.tsv',note:rows.length+' صف بصيغة TSV'})});
TOOLS['tsv-to-csv']=root=>csvTool(root,{forceDelim:'\t',file:'data.csv',
  sample:'id\tname\tcity\n1\tAhmed\tMansoura\n2\tSara\tCairo',
  run:(headers,rows)=>({headers,rows,delim:',',file:'data.csv',note:rows.length+' صف بصيغة CSV'})});

/* ---------- chart ---------- */
TOOLS['csv-chart']=root=>{
  const drop=H.drop('.csv,.tsv,.txt',false,'اسحب ملف CSV هنا أو اضغط للاختيار',async files=>{
    inp.querySelector('textarea').value=await H.readText(files[0]);refreshCols();draw();
  });
  const inp=H.area('بيانات CSV','city,sales\nMansoura,120\nCairo,340\nGiza,210\nAlexandria,180\nTanta,95',true);
  const ctlWrap=H.el('<div class="row"></div>');
  const canvas=document.createElement('canvas');
  canvas.width=900;canvas.height=460;canvas.className='preview';
  canvas.style.cssText='width:100%;background:var(--surface-2);margin-top:14px';
  const note=H.el('<div class="muted" style="margin-top:8px"></div>');
  let labelSel=null,valueSel=null,typeSel=null,lastSig='';
  root.append(drop,inp,ctlWrap,canvas,note,H.row(
    H.btn('تنزيل PNG',async()=>{const b=await H.canvasBlob(canvas);H.download(b,'chart.png');},'ghost')));
  function data(){
    const parsed=parseCSV(H.val(inp));
    return splitHeader(parsed.rows,true);
  }
  function refreshCols(){
    const{headers}=data();const sig=headers.join('|');
    if(sig===lastSig)return;lastSig=sig;
    const numeric=headers.map((h,i)=>i).filter(i=>{
      const{rows}=data();return rows.some(r=>!isNaN(parseFloat(r[i])));});
    labelSel=H.select('عمود التسميات',headers.map((h,i)=>[String(i),h]),'0');
    valueSel=H.select('عمود القيم',headers.map((h,i)=>[String(i),h]),
      String(numeric.find(i=>i!==0)??Math.min(1,headers.length-1)));
    typeSel=H.select('نوع الرسم',[['bar','أعمدة Bar'],['line','خطي Line'],['pie','دائري Pie']]);
    ctlWrap.innerHTML='';ctlWrap.append(labelSel,valueSel,typeSel);
    [labelSel,valueSel,typeSel].forEach(s=>s.querySelector('select').addEventListener('change',draw));
  }
  function draw(){
    try{drawInner();}
    catch(e){note.innerHTML='<span class="err">خطأ: '+H.esc(e.userMessage||e.message)+'</span>';}
  }
  function drawInner(){
    refreshCols();
    const{headers,rows}=data();
    const li=+H.val(labelSel),vi=+H.val(valueSel),type=H.val(typeSel);
    const agg=new Map();
    rows.forEach(r=>{const k=String(r[li]??'');const val=parseFloat(r[vi]);
      if(k&&!isNaN(val))agg.set(k,(agg.get(k)||0)+val);});
    const labels=[...agg.keys()].slice(0,30),vals=labels.map(k=>agg.get(k));
    const ctx=canvas.getContext('2d'),W=canvas.width,Hh=canvas.height;
    ctx.clearRect(0,0,W,Hh);
    ctx.fillStyle='#05080b';ctx.fillRect(0,0,W,Hh);
    if(!labels.length){note.textContent='مفيش قيم رقمية في العمود المختار.';return;}
    note.textContent=headers[vi]+' حسب '+headers[li]+' — '+labels.length+' فئة، المجموع '+
      vals.reduce((a,b)=>a+b,0).toLocaleString('en-US');
    const COLORS=['#2b7de0','#7ee787','#ffa657','#ff7b72','#d2a8ff','#79c0ff','#f2cc60','#56d4dd'];
    if(type==='pie'){
      const total=vals.reduce((a,b)=>a+b,0);let ang=-Math.PI/2;
      const cx=W/2-120,cy=Hh/2,rad=Math.min(Hh,W)/2-50;
      labels.forEach((l,i)=>{const slice=vals[i]/total*Math.PI*2;
        ctx.beginPath();ctx.moveTo(cx,cy);
        ctx.arc(cx,cy,rad,ang,ang+slice);ctx.closePath();
        ctx.fillStyle=COLORS[i%COLORS.length];ctx.fill();ang+=slice;});
      ctx.font='15px system-ui';ctx.textAlign='left';
      labels.forEach((l,i)=>{const y=60+i*26;
        ctx.fillStyle=COLORS[i%COLORS.length];ctx.fillRect(cx+rad+40,y-12,14,14);
        ctx.fillStyle='#e8edf2';
        ctx.fillText(l+' — '+vals[i]+' ('+Math.round(vals[i]/total*100)+'%)',cx+rad+62,y);});
      return;
    }
    const padL=70,padB=64,padT=34,padR=24;
    const chartW=W-padL-padR,chartH=Hh-padT-padB;
    const max=Math.max(...vals,0),min=Math.min(...vals,0);
    const range=(max-min)||1;
    const yOf=v=>padT+chartH-((v-min)/range)*chartH;
    ctx.strokeStyle='#26313e';ctx.fillStyle='#9db4c8';ctx.font='13px system-ui';
    for(let g=0;g<=4;g++){const v=min+range*g/4,y=yOf(v);
      ctx.beginPath();ctx.moveTo(padL,y);ctx.lineTo(W-padR,y);ctx.stroke();
      ctx.textAlign='right';ctx.fillText(H.num(v,2),padL-8,y+4);}
    const step=chartW/labels.length;
    if(type==='line'){
      ctx.beginPath();ctx.strokeStyle='#2b7de0';ctx.lineWidth=3;
      labels.forEach((l,i)=>{const x=padL+step*(i+0.5),y=yOf(vals[i]);
        i?ctx.lineTo(x,y):ctx.moveTo(x,y);});
      ctx.stroke();
      labels.forEach((l,i)=>{const x=padL+step*(i+0.5),y=yOf(vals[i]);
        ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fillStyle='#7ee787';ctx.fill();
        ctx.fillStyle='#e8edf2';ctx.textAlign='center';ctx.fillText(vals[i],x,y-12);});
    }else{
      const bw=Math.min(64,step*0.62);
      labels.forEach((l,i)=>{const x=padL+step*(i+0.5)-bw/2;
        const y=yOf(Math.max(vals[i],0)),y0=yOf(Math.min(vals[i],0));
        ctx.fillStyle=COLORS[i%COLORS.length];
        ctx.beginPath();ctx.roundRect(x,y,bw,Math.max(2,y0-y),[5,5,0,0]);ctx.fill();
        ctx.fillStyle='#e8edf2';ctx.textAlign='center';
        ctx.fillText(vals[i],x+bw/2,y-8);});
    }
    ctx.fillStyle='#c6d3df';ctx.font='13px system-ui';
    labels.forEach((l,i)=>{const x=padL+step*(i+0.5);
      ctx.save();ctx.translate(x,Hh-padB+16);ctx.textAlign='right';
      if(labels.length>8)ctx.rotate(-Math.PI/5);
      ctx.fillText(l.length>16?l.slice(0,15)+'…':l,labels.length>8?0:0,0);
      if(labels.length<=8){ctx.textAlign='center';}
      ctx.restore();});
    ctx.fillStyle='#fff';ctx.font='bold 17px system-ui';ctx.textAlign='center';
    ctx.fillText(headers[vi]+' / '+headers[li],W/2,22);
  }
  inp.querySelector('textarea').addEventListener('input',()=>{refreshCols();draw();});
  draw();
};
/* ---------- mock data ---------- */
const FIRST=['Ahmed','Sara','Omar','Laila','Youssef','Nour','Karim','Mona','Hassan','Dina','Tarek','Heba','Mostafa','Rana','Amr','Salma'];
const LAST=['Atef','Mohamed','Ali','Hassan','Ibrahim','Mahmoud','Osman','Khalil','Farouk','Nasser','Samir','Adel'];
const CITIES=['Mansoura','Cairo','Giza','Alexandria','Tanta','Zagazig','Ismailia','Port Said','Asyut','Luxor'];
const COMPANIES=['TechNova','DataBridge','NileSoft','CloudPeak','AppFactory','WebWorks','CodeLabs','DigitalHub'];
const pick=a=>a[Math.floor(Math.random()*a.length)];
const randInt=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
function mockRows(count,fields){
  const gens={
    id:i=>i+1,
    name:()=>pick(FIRST)+' '+pick(LAST),
    email:(i,row)=>row.name?row.name.toLowerCase().replace(' ','.')+randInt(1,99)+'@example.com':'user'+(i+1)+'@example.com',
    phone:()=>'01'+pick([0,1,2,5])+String(randInt(10000000,99999999)),
    city:()=>pick(CITIES),
    company:()=>pick(COMPANIES),
    age:()=>randInt(18,65),
    amount:()=>(Math.random()*1000).toFixed(2),
    date:()=>new Date(Date.now()-randInt(0,365)*864e5).toISOString().slice(0,10),
    active:()=>pick(['true','false']),
  };
  const rows=[];
  for(let i=0;i<count;i++){const row={};
    fields.forEach(f=>{row[f]=gens[f](i,row);});
    rows.push(fields.map(f=>String(row[f])));}
  return rows;
}
function mockTool(root,defaultFormat){
  csvTool(root,{noInput:true,file:defaultFormat==='json'?'mock.json':'mock.csv',
    controls:()=>[named('count',numF('عدد الصفوف',10)),
      named('format',sel('الصيغة',[['csv','CSV'],['json','JSON'],['sql','SQL']],defaultFormat)),
      ...['id','name','email','phone','city','company','age','amount','date','active']
        .map(f=>named('f_'+f,chk(f,['id','name','email','city'].includes(f)))),
      named('regen',txt('اكتب أي حاجة لإعادة التوليد',''))],
    run:(headers,rows,v)=>{
      const fields=['id','name','email','phone','city','company','age','amount','date','active']
        .filter(f=>v['f_'+f]);
      if(!fields.length)throw new Error('اختر حقل واحد على الأقل');
      const n=Math.max(1,Math.min(5000,v.count||10));
      const data=mockRows(n,fields);
      let text,file;
      if(v.format==='json'){
        text=JSON.stringify(data.map(r=>Object.fromEntries(fields.map((f,i)=>[f,coerce(r[i])]))),null,2);
        file='mock.json';
      }else if(v.format==='sql'){
        text=data.map(r=>'INSERT INTO mock_data ('+fields.join(', ')+') VALUES ('+
          r.map(x=>/^-?\d+(\.\d+)?$/.test(x)?x:"'"+x.replace(/'/g,"''")+"'").join(', ')+');').join('\n');
        file='mock.sql';
      }else{text=serialize(fields,data);file='mock.csv';}
      return{headers:fields,rows:data,text,file,note:n+' صف وهمي × '+fields.length+' حقل'};
    }});
}
TOOLS['mock-csv']=root=>mockTool(root,'csv');
TOOLS['mock-json']=root=>mockTool(root,'json');
TOOLS['mock-data-generator']=root=>mockTool(root,'csv');

TOOLS['json-to-csv']=root=>{
  const drop=H.drop('.json,.txt',false,'اسحب ملف JSON هنا أو اضغط للاختيار',async files=>{
    inp.querySelector('textarea').value=await H.readText(files[0]);run();
  });
  const inp=H.area('JSON (مصفوفة كائنات)','[{"id":1,"name":"Ahmed","city":"Mansoura"},{"id":2,"name":"Sara","city":"Cairo"}]',true);
  const out=H.out();out.style.whiteSpace='normal';
  const note=H.el('<div class="muted" style="margin-top:10px"></div>');
  let result='';
  root.append(drop,inp,note,out,H.resultActions(()=>result,'data.csv'));
  function run(){
    try{
      const info=Core.parseJSON(H.val(inp),{detectDuplicates:true}),o=info.value;
      const arr=Array.isArray(o)?o:[o];
      const headers=[...new Set(arr.flatMap(r=>r&&typeof r==='object'?Object.keys(r):['value']))];
      const rows=arr.map(r=>headers.map(h=>{
        const val=r&&typeof r==='object'?r[h]:r;
        return val===null||val===undefined?'':typeof val==='object'?JSON.stringify(val):String(val);}));
      result=serialize(headers,rows);
      note.textContent=rows.length+' صف × '+headers.length+' عمود'+
        (info.duplicateKeys.length?' — ⚠ مفاتيح JSON مكررة: '+[...new Set(info.duplicateKeys)].join(', '):'');
      out.innerHTML=tableHTML(headers,rows);
    }catch(e){result='';note.innerHTML='<span class="err">'+H.esc(e.userMessage||e.message)+'</span>';out.innerHTML='';}
  }
  inp.querySelector('textarea').addEventListener('input',run);run();
};

window.ENGINES.data=function(root,toolDef){
  const fn=TOOLS[toolDef.slug];
  if(fn)return fn(root);
  csvTool(root,{run:(headers,rows)=>({headers,rows})});
};
})();
