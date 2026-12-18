// engines-calc.js — ENGINES.calc / ENGINES.unit / ENGINES.timer
(function(){
'use strict';
const N=H.num, esc=H.esc;
const money=n=>isFinite(n)?n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
const pct=n=>isFinite(n)?N(n,4)+'%':'—';
const big=(v,label='')=>`<div class="big-num">${v}</div>${label?`<div class="muted">${label}</div>`:''}`;
const kv=rows=>rows.map(r=>`<div style="display:flex;justify-content:space-between;gap:14px;padding:5px 0;border-bottom:1px solid var(--border)"><span style="color:var(--text-2)">${r[0]}</span><b dir="ltr" style="color:var(--text);text-align:left">${r[1]}</b></div>`).join('');
const today=()=>new Date().toISOString().slice(0,10);
const parseNums=s=>String(s).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  .split(/[\s,;،]+/).filter(t=>t!=='').map(Number).filter(x=>isFinite(x));
const gcd2=(a,b)=>b?gcd2(b,a%b):Math.abs(a);

/* ---------- generic instant-form framework ----------
   field spec: [type,label,default,extra]
   types: n number | t text | s select(opts) | d date | dt datetime | tm time
          a textarea | c color | r range[min,max,step] | k check
   run(values) -> html string. values: numbers for n/r, bool for k, else string */
function formTool(root,spec){
  const fields=spec.f.map(f=>{
    const[type,label,def,extra]=f;
    if(type==='n')return H.number(label,def??'');
    if(type==='t')return H.text(label,def??'',extra||'');
    if(type==='s')return H.select(label,extra,def);
    if(type==='d')return H.field(label,`<input type="date" value="${def||today()}">`);
    if(type==='dt')return H.field(label,`<input type="datetime-local" value="${def||''}">`);
    if(type==='tm')return H.field(label,`<input type="time" value="${def||'12:00'}">`);
    if(type==='a')return H.area(label,def??'',false,extra||'');
    if(type==='c')return H.color(label,def||'#2b7de0');
    if(type==='r')return H.range(label,extra[0],extra[1],def,extra[2]||1);
    if(type==='k')return H.check(label,!!def);
    return H.text(label,def??'');
  });
  const out=H.out();
  const wrap=H.row(fields);
  root.append(wrap);
  if(spec.note)root.append(H.el(`<p class="muted">${spec.note}</p>`));
  const run=()=>{
    const v=fields.map((f,i)=>{
      const t=spec.f[i][0];
      if(t==='n'||t==='r')return H.numVal(f);
      if(t==='k')return f.querySelector('input').checked;
      return H.val(f);
    });
    try{out.innerHTML=spec.run(v)||''}catch(e){out.innerHTML='<span class="err">'+esc(e.message)+'</span>'}
  };
  if(spec.btn){
    root.append(H.row(H.btn(spec.btn,run)));
    root.append(out); run();
  }else{
    root.append(out);
    fields.forEach(f=>{f.addEventListener('input',run);f.addEventListener('change',run)});
    run();
  }
  if(spec.after)spec.after(root,run);
}

/* ---------- number to words (Arabic + English) ---------- */
const AR_ONES=['','واحد','اثنان','ثلاثة','أربعة','خمسة','ستة','سبعة','ثمانية','تسعة','عشرة','أحد عشر','اثنا عشر','ثلاثة عشر','أربعة عشر','خمسة عشر','ستة عشر','سبعة عشر','ثمانية عشر','تسعة عشر'];
const AR_TENS=['','','عشرون','ثلاثون','أربعون','خمسون','ستون','سبعون','ثمانون','تسعون'];
const AR_HUND=['','مائة','مائتان','ثلاثمائة','أربعمائة','خمسمائة','ستمائة','سبعمائة','ثمانمائة','تسعمائة'];
function arUnder1000(n){
  const parts=[],h=Math.floor(n/100),r=n%100;
  if(h)parts.push(AR_HUND[h]);
  if(r){const t=Math.floor(r/10),o=r%10;
    if(r<20)parts.push(AR_ONES[r]);
    else if(o===0)parts.push(AR_TENS[t]);
    else parts.push(AR_ONES[o]+' و'+AR_TENS[t]);}
  return parts.join(' و');
}
function arWords(n){
  n=Math.floor(Math.abs(n)); if(n===0)return'صفر';
  const scales=[['',''],['ألف','ألفان','آلاف'],['مليون','مليونان','ملايين'],['مليار','ملياران','مليارات'],['تريليون','تريليونان','تريليونات']];
  const groups=[]; let g=0;
  while(n>0){const cur=n%1000;
    if(cur){let s;
      if(g===0)s=arUnder1000(cur);
      else if(cur===1)s=scales[g][0];
      else if(cur===2)s=scales[g][1];
      else if(cur>=3&&cur<=10)s=arUnder1000(cur)+' '+scales[g][2];
      else s=arUnder1000(cur)+' '+scales[g][0];
      groups.unshift(s);}
    n=Math.floor(n/1000);g++;}
  return groups.join(' و');
}
const EN_ONES=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const EN_TENS=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
function enUnder1000(n){const p=[],h=Math.floor(n/100),r=n%100;
  if(h)p.push(EN_ONES[h]+' hundred');
  if(r){const t=Math.floor(r/10),o=r%10;
    p.push(r<20?EN_ONES[r]:(EN_TENS[t]+(o?'-'+EN_ONES[o]:'')));}
  return p.join(' ');}
function enWords(n){n=Math.floor(Math.abs(n));if(n===0)return'zero';
  const sc=['','thousand','million','billion','trillion'],g=[];let i=0;
  while(n>0){const c=n%1000;if(c)g.unshift(enUnder1000(c)+(sc[i]?' '+sc[i]:''));n=Math.floor(n/1000);i++;}
  return g.join(' ');}

/* ---------- calculator specs ---------- */
const SPECS={
'add-days':{f:[['d','التاريخ'],['n','عدد الأيام (سالب للطرح)',30],['k','تخطّي عطلات نهاية الأسبوع',false]],
  run([d,days,skip]){let dt=new Date(d+'T12:00:00');if(isNaN(dt))return'اختر تاريخًا';
    if(Math.abs(days)>365000)return'المدى كبير زيادة (الحد 1000 سنة)';
    if(skip){let left=Math.abs(days),step=days<0?-1:1;
      while(left>0){dt.setDate(dt.getDate()+step);if(dt.getDay()!==5&&dt.getDay()!==6)left--;}}
    else dt.setDate(dt.getDate()+days);
    return big(dt.toLocaleDateString('ar-EG',{weekday:'long',year:'numeric',month:'long',day:'numeric'}),dt.toISOString().slice(0,10));}},
'age-calculator':{f:[['d','تاريخ الميلاد','2000-01-01'],['d','حتى تاريخ']],
  run([b,t]){const B=new Date(b),T=new Date(t);if(isNaN(B)||isNaN(T)||T<B)return'تأكد من التواريخ';
    let y=T.getFullYear()-B.getFullYear(),m=T.getMonth()-B.getMonth(),d=T.getDate()-B.getDate();
    if(d<0){m--;d+=new Date(T.getFullYear(),T.getMonth(),0).getDate();}
    if(m<0){y--;m+=12;}
    const days=Math.floor((T-B)/864e5);
    const next=new Date(T.getFullYear(),B.getMonth(),B.getDate());
    if(next<T)next.setFullYear(next.getFullYear()+1);
    return big(`${y} سنة و${m} شهر و${d} يوم`)+kv([['إجمالي الأيام',N(days,0)],['إجمالي الأسابيع',N(days/7,1)],['إجمالي الساعات',N(days*24,0)],['عيد الميلاد الجاي',next.toLocaleDateString('ar-EG')+' (بعد '+Math.ceil((next-T)/864e5)+' يوم)']]);}},
'amount-in-words':{f:[['n','المبلغ',1250.75],['s','العملة','جنيه',[['جنيه','جنيه مصري'],['دولار','دولار'],['ريال','ريال'],['درهم','درهم'],['يورو','يورو']]]],
  run([amt,cur]){const sub={'جنيه':'قرش','دولار':'سنت','ريال':'هللة','درهم':'فلس','يورو':'سنت'}[cur];
    let whole=Math.floor(Math.abs(amt)),frac=Math.round((Math.abs(amt)-whole)*100);
    if(frac===100){whole+=1;frac=0}
    let s=arWords(whole)+' '+cur; if(frac)s+=' و'+arWords(frac)+' '+sub;
    return big(esc(s),'فقط لا غير')+kv([['بالإنجليزية',esc(enWords(whole))+' '+cur]]);}},
'number-to-words':{f:[['n','الرقم',1234567]],
  run([n]){const neg=n<0?'سالب ':'';
    return kv([['بالعربية',neg+arWords(n)],['بالإنجليزية',neg+enWords(n)],['الرقم',N(n,0)]]);}},
'average-calculator':{f:[['a','الأرقام (مفصولة بمسافة أو فاصلة)','10 20 30 40 50']],
  run([s]){const a=parseNums(s);if(!a.length)return'اكتب أرقامًا';
    const st=Core.math.stats(a);
    return big(N(st.mean),'المتوسط الحسابي')+kv([['العدد',st.count],['المجموع',N(st.sum)],['الوسيط',N(st.median)],['الأصغر',N(st.min)],['الأكبر',N(st.max)],['المدى',N(st.range)]]);}},
'statistics-calculator':{f:[['a','الأرقام','4 8 15 16 23 42']],
  run([s]){const a=parseNums(s);if(a.length<2)return'اكتب رقمين على الأقل';
    const st=Core.math.stats(a); // Welford — ثابت عدديًا مع القيم الكبيرة المتقاربة
    return kv([['العدد',st.count],['المجموع',N(st.sum)],['المتوسط',N(st.mean)],['الوسيط',N(st.median)],
      ['المنوال',st.mode.length<st.count?st.mode.join(', '):'لا يوجد'],['الأصغر / الأكبر',N(st.min)+' / '+N(st.max)],
      ['المدى',N(st.range)],['الربع الأول Q1',N(st.q1)],['الربع الثالث Q3',N(st.q3)],
      ['التباين (مجتمع)',N(st.populationVariance)],['الانحراف المعياري (مجتمع)',N(st.populationStd)],
      ['الانحراف المعياري (عينة)',N(st.sampleStd)]]);}},
'standard-deviation':{f:[['a','الأرقام','2 4 4 4 5 5 7 9'],['s','النوع','pop',[['pop','مجتمع كامل (÷ n)'],['sample','عينة (÷ n-1)']]]],
  run([s,type]){const a=parseNums(s);if(a.length<2)return'اكتب رقمين على الأقل';
    const st=Core.math.stats(a);
    const variance=type==='pop'?st.populationVariance:st.sampleVariance;
    const sd=Math.sqrt(variance);
    return big(N(sd),'الانحراف المعياري')+kv([['المتوسط',N(st.mean)],['التباين',N(variance)],['العدد',st.count],['معامل الاختلاف',pct(sd/st.mean*100)]]);}},
'weighted-average':{f:[['a','القيم','80 90 70'],['a','الأوزان (نفس العدد)','2 3 1']],
  run([vs,ws]){const v=parseNums(vs),w=parseNums(ws);
    if(!v.length||v.length!==w.length)return'عدد القيم لازم يساوي عدد الأوزان';
    const tw=w.reduce((a,b)=>a+b,0),wa=v.reduce((s,x,i)=>s+x*w[i],0)/tw;
    return big(N(wa),'المتوسط المرجح')+kv([['مجموع الأوزان',N(tw)],['المتوسط البسيط',N(v.reduce((a,b)=>a+b,0)/v.length)]]);}},
'percentile-calculator':{f:[['a','الأرقام','12 15 18 22 25 30 35 40 45 50'],['n','المئوي المطلوب (0-100)',75]],
  run([s,p]){const a=parseNums(s).sort((x,y)=>x-y);if(!a.length)return'اكتب أرقامًا';
    p=Math.min(100,Math.max(0,p));const i=(a.length-1)*p/100,lo=Math.floor(i);
    const val=a[lo]+(a[Math.ceil(i)]-a[lo])*(i-lo);
    return big(N(val),'المئوي '+p)+kv([['الأدنى',N(a[0])],['الوسيط (P50)',N(Core.math.stats(a).median)],['الأعلى',N(a[a.length-1])],['عدد القيم',a.length]]);}},
'bmi-calculator':{f:[['n','الوزن (كجم)',70],['n','الطول (سم)',175],['n','العمر (اختياري)',25],['s','الجنس','m',[['m','ذكر'],['f','أنثى']]]],
  run([w,h,age,sex]){if(!w||!h)return'ادخل الوزن والطول';
    const bmi=w/(h/100)**2;
    const cat=bmi<18.5?'نحافة':bmi<25?'وزن طبيعي ✓':bmi<30?'زيادة وزن':bmi<35?'سمنة درجة أولى':bmi<40?'سمنة درجة ثانية':'سمنة مفرطة';
    const idealLo=18.5*(h/100)**2,idealHi=24.9*(h/100)**2;
    return big(N(bmi,1),cat)+kv([['الوزن الصحي لطولك',N(idealLo,1)+' – '+N(idealHi,1)+' كجم'],
      ['معدل الأيض الأساسي BMR',age?N(10*w+6.25*h-5*age+(sex==='m'?5:-161),0)+' سعرة/يوم':'ادخل العمر']]);}},
'calorie-calculator':{f:[['n','الوزن (كجم)',70],['n','الطول (سم)',175],['n','العمر',25],['s','الجنس','m',[['m','ذكر'],['f','أنثى']]],
    ['s','النشاط اليومي','1.55',[['1.2','خامل (مكتب)'],['1.375','خفيف (1-3 أيام رياضة)'],['1.55','متوسط (3-5 أيام)'],['1.725','نشيط (6-7 أيام)'],['1.9','رياضي محترف']]]],
  run([w,h,age,sex,act]){const bmr=10*w+6.25*h-5*age+(sex==='m'?5:-161),tdee=bmr*parseFloat(act);
    return big(N(tdee,0)+' سعرة','احتياجك اليومي للحفاظ على الوزن (TDEE)')+kv([
      ['معدل الأيض الأساسي BMR',N(bmr,0)+' سعرة'],
      ['لخسارة 0.5 كجم/أسبوع',N(tdee-500,0)+' سعرة'],
      ['لخسارة 1 كجم/أسبوع',N(tdee-1000,0)+' سعرة'],
      ['لزيادة 0.5 كجم/أسبوع',N(tdee+500,0)+' سعرة'],
      ['بروتين مقترح (1.6 جم/كجم)',N(w*1.6,0)+' جم/يوم']]);}},
'break-even-calculator':{f:[['n','التكاليف الثابتة',50000],['n','سعر بيع الوحدة',200],['n','التكلفة المتغيرة للوحدة',120]],
  run([fixed,price,vc]){const cm=price-vc;if(cm<=0)return'<span class="err">سعر البيع لازم يكون أكبر من التكلفة المتغيرة</span>';
    const units=fixed/cm;
    return big(N(Math.ceil(units),0)+' وحدة','نقطة التعادل')+kv([['هامش المساهمة للوحدة',money(cm)],['إيراد التعادل',money(units*price)],['نسبة هامش المساهمة',pct(cm/price*100)]]);}},
'cagr-calculator':{f:[['n','القيمة الابتدائية',10000],['n','القيمة النهائية',25000],['n','عدد السنوات',5]],
  run([a,b,y]){if(a<=0||y<=0)return'تأكد من القيم';
    const cagr=(b/a)**(1/y)-1;
    return big(pct(cagr*100),'معدل النمو السنوي المركب CAGR')+kv([['إجمالي النمو',pct((b/a-1)*100)],['المضاعف',N(b/a,3)+'×']]);}},
'commission-calculator':{f:[['n','قيمة المبيعات',100000],['n','نسبة العمولة %',5],['n','راتب أساسي (اختياري)',0]],
  run([sales,rate,base]){return big(money(sales*rate/100),'العمولة')+kv([['الإجمالي مع الراتب',money(base+sales*rate/100)],['صافي المبيعات بعد العمولة',money(sales-sales*rate/100)]])}},
'compound-interest':{f:[['n','المبلغ الأساسي',10000],['n','الفائدة السنوية %',10],['n','عدد السنوات',10],['n','إضافة شهرية',0],
    ['s','تركيب الفائدة','12',[['1','سنويًا'],['2','نصف سنوي'],['4','ربع سنوي'],['12','شهريًا'],['365','يوميًا']]]],
  run([p,r,y,monthly,n]){n=parseFloat(n);const i=r/100/n,periods=n*y;
    let fv=p*(1+i)**periods;
    if(monthly){const mi=r/100/12;fv+=monthly*((1+mi)**(12*y)-1)/mi*(1+mi);}
    const invested=p+monthly*12*y;
    return big(money(fv),'القيمة المستقبلية')+kv([['إجمالي المدفوع',money(invested)],['الفائدة المكتسبة',money(fv-invested)],['العائد الكلي',pct((fv/invested-1)*100)]]);}},
'simple-interest':{f:[['n','المبلغ الأساسي',10000],['n','الفائدة السنوية %',10],['n','عدد السنوات',3]],
  run([p,r,y]){const i=p*r/100*y;
    return big(money(p+i),'الإجمالي')+kv([['الفائدة',money(i)],['الفائدة الشهرية',money(i/(y*12||1))]]);}},
'conversion-rate':{f:[['n','عدد الزوار / المحاولات',5000],['n','عدد التحويلات (شراء/تسجيل)',150]],
  run([vis,conv]){return vis?big(pct(conv/vis*100),'معدل التحويل')+kv([['غير المحوَّلين',N(vis-conv,0)],['تحويلات لكل 1000 زائر',N(conv/vis*1000,1)]]):'ادخل عدد الزوار'}},
'cpc-calculator':{f:[['n','إجمالي تكلفة الإعلانات',5000],['n','عدد النقرات',2500]],
  run([cost,clicks]){return clicks?big(money(cost/clicks),'تكلفة النقرة CPC')+kv([['نقرات لكل 1000 جنيه',N(clicks/cost*1000,0)]]):'ادخل النقرات'}},
'cpm-calculator':{f:[['n','إجمالي تكلفة الإعلانات',5000],['n','عدد مرات الظهور',400000]],
  run([cost,imp]){return imp?big(money(cost/imp*1000),'تكلفة الألف ظهور CPM')+kv([['تكلفة الظهور الواحد',money(cost/imp)]]):'ادخل مرات الظهور'}},
'ctr-calculator':{f:[['n','عدد النقرات',2500],['n','عدد مرات الظهور',400000]],
  run([clicks,imp]){return imp?big(pct(clicks/imp*100),'نسبة النقر CTR')+kv([['نقرات لكل 1000 ظهور',N(clicks/imp*1000,2)]]):'ادخل مرات الظهور'}},
'roas-calculator':{f:[['n','إيرادات الإعلانات',30000],['n','تكلفة الإعلانات',5000]],
  run([rev,cost]){return cost?big(N(rev/cost,2)+'×','العائد على الإنفاق الإعلاني ROAS')+kv([['كنسبة',pct(rev/cost*100)],['الربح قبل التكاليف الأخرى',money(rev-cost)]]):'ادخل التكلفة'}},
'roi-calculator':{f:[['n','المبلغ المستثمر',10000],['n','العائد / القيمة النهائية',13500],['n','الفترة (سنوات، اختياري)',1]],
  run([inv,ret,y]){if(!inv)return'ادخل الاستثمار';const roi=(ret-inv)/inv*100;
    return big(pct(roi),'العائد على الاستثمار ROI')+kv([['صافي الربح',money(ret-inv)],
      ['ROI سنوي تقريبي',y?pct(((ret/inv)**(1/y)-1)*100):'—']]);}},
'revenue-calculator':{f:[['n','سعر الوحدة',250],['n','عدد الوحدات المباعة',400],['n','تكلفة الوحدة',140],['n','مصروفات ثابتة',10000]],
  run([price,qty,cost,fixed]){const rev=price*qty,profit=rev-cost*qty-fixed;
    return big(money(rev),'إجمالي الإيرادات')+kv([['تكلفة البضاعة',money(cost*qty)],['مجمل الربح',money(rev-cost*qty)],['صافي الربح',money(profit)],['هامش صافي الربح',pct(profit/rev*100)]]);}},
'profit-margin':{f:[['n','سعر البيع',250],['n','التكلفة',140]],
  run([price,cost]){if(!price)return'ادخل السعر';const profit=price-cost;
    return big(pct(profit/price*100),'هامش الربح')+kv([['الربح للوحدة',money(profit)],['نسبة الزيادة على التكلفة (Markup)',cost?pct(profit/cost*100):'—']]);}},
'markup-calculator':{f:[['n','التكلفة',140],['n','نسبة الزيادة %',40]],
  run([cost,m]){const price=cost*(1+m/100);
    return big(money(price),'سعر البيع')+kv([['الربح',money(price-cost)],['هامش الربح من السعر',pct((price-cost)/price*100)]]);}},
'discount-calculator':{f:[['n','السعر الأصلي',1000],['n','نسبة الخصم %',25],['n','خصم إضافي % (اختياري)',0]],
  run([price,d1,d2]){const final=price*(1-d1/100)*(1-d2/100);
    return big(money(final),'السعر بعد الخصم')+kv([['وفّرت',money(price-final)],['إجمالي نسبة الخصم',pct((1-final/price)*100)]]);}},
'vat-calculator':{f:[['n','المبلغ',1000],['n','نسبة الضريبة %',14],['s','المبلغ','ex',[['ex','قبل الضريبة (أضفها)'],['in','شامل الضريبة (استخرجها)']]]],
  run([amt,rate,mode]){if(mode==='ex'){const tax=amt*rate/100;
      return big(money(amt+tax),'الإجمالي شامل الضريبة')+kv([['قبل الضريبة',money(amt)],['قيمة الضريبة',money(tax)]]);}
    const net=amt/(1+rate/100);
    return big(money(net),'المبلغ قبل الضريبة')+kv([['شامل الضريبة',money(amt)],['قيمة الضريبة',money(amt-net)]]);}},
'date-difference':{f:[['d','من تاريخ','2026-01-01'],['d','إلى تاريخ']],
  run([a,b]){let A=new Date(a),B=new Date(b);if(isNaN(A)||isNaN(B))return'اختر تاريخين';
    if(B<A)[A,B]=[B,A];
    const ms=Math.abs(B-A),days=Math.round(ms/864e5);
    let y=B.getFullYear()-A.getFullYear(),m=B.getMonth()-A.getMonth(),d=B.getDate()-A.getDate();
    if(d<0){m--;d+=new Date(B.getFullYear(),B.getMonth(),0).getDate();}
    if(m<0){y--;m+=12;}
    return big(N(days,0)+' يوم')+kv([['بالسنوات والشهور',`${y} سنة و${m} شهر و${d} يوم`],
      ['أسابيع',N(days/7,1)],['ساعات',N(days*24,0)],['دقائق',N(days*1440,0)],['شهور تقريبًا',N(days/30.44,1)]]);}},
'dpi-calculator':{f:[['n','عرض الشاشة (بكسل)',1920],['n','ارتفاع الشاشة (بكسل)',1080],['n','قطر الشاشة (بوصة)',15.6]],
  run([w,h,d]){return d?big(N(Math.hypot(w,h)/d,1)+' PPI','كثافة البكسلات')+kv([['إجمالي البكسلات',N(w*h,0)],['نسبة العرض',N(w/h,3)+':1']]):'ادخل القطر'}},
'duration-calculator':{f:[['dt','وقت البداية'],['dt','وقت النهاية']],
  run([a,b]){if(!a||!b)return'اختر الوقتين';let ms=new Date(b)-new Date(a);
    const sign=ms<0?'−':'';ms=Math.abs(ms);
    const s=Math.floor(ms/1000),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),sec=s%60;
    return big(`${sign}${d} يوم ${h} ساعة ${m} دقيقة ${sec} ثانية`)+kv([['إجمالي الساعات',N(ms/36e5,2)],['إجمالي الدقائق',N(ms/6e4,1)],['إجمالي الثواني',N(s,0)]]);}},
'time-calculator':{f:[['n','ساعات',2],['n','دقائق',45],['n','ثوانٍ',30],['s','العملية','add',[['add','أضف وقتًا ثانيًا'],['sub','اطرح وقتًا ثانيًا']]],
    ['n','ساعات ٢',1],['n','دقائق ٢',30],['n','ثوانٍ ٢',0]],
  run([h1,m1,s1,op,h2,m2,s2]){let total=h1*3600+m1*60+s1+(op==='add'?1:-1)*(h2*3600+m2*60+s2);
    const sign=total<0?'−':'';total=Math.abs(total);
    const h=Math.floor(total/3600),m=Math.floor(total%3600/60),s=total%60;
    return big(`${sign}${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`)+kv([['بالدقائق',N(total/60,2)],['بالثواني',N(total,0)],['كساعات عشرية',N(total/3600,3)]]);}},
'electricity-cost-calculator':{f:[['n','قدرة الجهاز (واط)',1500],['n','ساعات الاستخدام يوميًا',6],['n','أيام في الشهر',30],['n','سعر الكيلوواط/ساعة',2.5]],
  run([w,h,days,price]){const kwhDay=w/1000*h,kwhMonth=kwhDay*days;
    return big(money(kwhMonth*price),'التكلفة الشهرية التقريبية')+kv([['استهلاك يومي',N(kwhDay,2)+' kWh'],['استهلاك شهري',N(kwhMonth,1)+' kWh'],['تكلفة اليوم',money(kwhDay*price)],['تكلفة السنة',money(kwhMonth*price*12)]]);}},
'fuel-cost-calculator':{f:[['n','المسافة (كم)',300],['n','استهلاك السيارة (لتر/100كم)',8],['n','سعر لتر البنزين',15],['n','عدد الركاب لتقسيم التكلفة',1]],
  run([dist,cons,price,people]){const liters=dist*cons/100,cost=liters*price;
    return big(money(cost),'تكلفة الرحلة')+kv([['البنزين المطلوب',N(liters,2)+' لتر'],['تكلفة الكيلومتر',money(cost/(dist||1))],['نصيب الفرد',money(cost/(people||1))]]);}},
'emi-calculator':{f:[['n','مبلغ القرض',500000],['n','الفائدة السنوية %',18],['n','المدة (سنوات)',5]],
  run([p,r,y]){const i=r/100/12,n=y*12;if(!n)return'ادخل المدة';
    const emi=i?p*i*(1+i)**n/((1+i)**n-1):p/n;
    return big(money(emi),'القسط الشهري')+kv([['إجمالي المدفوع',money(emi*n)],['إجمالي الفائدة',money(emi*n-p)],['عدد الأقساط',n]]);}},
'loan-calculator':{f:[['n','مبلغ القرض',200000],['n','الفائدة السنوية %',20],['n','المدة (شهور)',36],['n','دفعة أولى / مقدم',0]],
  run([p,r,months,down]){const principal=p-down,i=r/100/12;
    const pay=i?principal*i*(1+i)**months/((1+i)**months-1):principal/months;
    return big(money(pay),'القسط الشهري')+kv([['المبلغ المموَّل',money(principal)],['إجمالي الفائدة',money(pay*months-principal)],['الإجمالي المدفوع',money(down+pay*months)]]);}},
'mortgage-calculator':{f:[['n','سعر العقار',3000000],['n','المقدم %',20],['n','الفائدة السنوية %',22],['n','المدة (سنوات)',20],['n','تأمين وضرائب شهريًا',0]],
  run([price,downPct,r,y,extra]){const down=price*downPct/100,principal=price-down,i=r/100/12,n=y*12;
    const pay=i?principal*i*(1+i)**n/((1+i)**n-1):principal/n;
    return big(money(pay+extra),'القسط الشهري الإجمالي')+kv([['المقدم',money(down)],['مبلغ التمويل',money(principal)],
      ['قسط التمويل وحده',money(pay)],['إجمالي الفائدة',money(pay*n-principal)],['الإجمالي على مدار المدة',money(down+(pay+extra)*n)]]);}},
'sip-calculator':{f:[['n','الاستثمار الشهري',5000],['n','العائد السنوي المتوقع %',15],['n','عدد السنوات',10]],
  run([monthly,r,y]){const i=r/100/12,n=y*12;
    const fv=i?monthly*((1+i)**n-1)/i*(1+i):monthly*n,invested=monthly*n;
    return big(money(fv),'القيمة المتوقعة')+kv([['إجمالي المستثمر',money(invested)],['المكسب المتوقع',money(fv-invested)],['العائد الكلي',pct((fv/invested-1)*100)]]);}},
'savings-goal':{f:[['n','الهدف',100000],['n','المدخر حاليًا',10000],['n','الادخار الشهري',3000],['n','عائد سنوي % (اختياري)',0]],
  run([goal,current,monthly,r]){if(current>=goal)return big('وصلت للهدف!','المدخر الحالي يكفي');
    if(!monthly)return'ادخل الادخار الشهري';
    const i=r/100/12;let bal=current,months=0;
    while(bal<goal&&months<1200){bal=bal*(1+i)+monthly;months++;}
    const date=new Date();date.setMonth(date.getMonth()+months);
    return big(months+' شهر',`توصل لهدفك حوالي ${date.toLocaleDateString('ar-EG',{month:'long',year:'numeric'})}`)+
      kv([['المتبقي',money(goal-current)],['بالسنوات',N(months/12,1)],['إجمالي ما ستدخره',money(monthly*months)]]);}},
'inflation-calculator':{f:[['n','المبلغ',10000],['n','نسبة التضخم السنوية %',15],['n','عدد السنوات',5],['s','الاتجاه','future',[['future','قيمته الشرائية بعد المدة'],['past','ما يعادله قبل المدة']]]],
  run([amt,rate,y,dir]){const f=(1+rate/100)**y;
    const val=dir==='future'?amt/f:amt*f;
    return big(money(val),dir==='future'?'القوة الشرائية بعد '+y+' سنة':'ما كان يعادل هذا المبلغ قبل '+y+' سنة')+
      kv([['سعر سلعة بـ'+money(amt)+' بعد المدة',money(amt*f)],['فقدان القيمة',pct((1-1/f)*100)]]);}},
'rule-of-72':{f:[['n','العائد السنوي %',12]],
  run([r]){return r?big(N(72/r,1)+' سنة','الوقت اللازم لمضاعفة مالك (قاعدة 72)')+kv([['الدقيق رياضيًا',N(Math.log(2)/Math.log(1+r/100),2)+' سنة'],['لمضاعفته 4 مرات',N(144/r,1)+' سنة تقريبًا']]):'ادخل العائد'}},
'salary-calculator':{f:[['n','الراتب الشهري',15000],['n','ساعات العمل أسبوعيًا',40],['n','أسابيع إجازة سنويًا',4],['n','خصومات / تأمينات %',11]],
  run([monthly,hpw,vac,deductions]){const yearly=monthly*12,hoursYear=hpw*(52-vac);
    const net=monthly*(1-deductions/100);
    return big(money(net),'الصافي الشهري بعد الخصومات')+kv([['السنوي قبل الخصم',money(yearly)],
      ['الصافي السنوي',money(net*12)],['أجر الساعة',money(yearly/hoursYear)],['أجر اليوم (÷22)',money(monthly/22)],['أجر الأسبوع',money(yearly/52)]]);}},
'freelance-rate-calculator':{f:[['n','الدخل الشهري المستهدف',30000],['n','ساعات قابلة للفوترة أسبوعيًا',25],['n','مصروفات شهرية',2000],['n','ضرائب واحتياطي %',20]],
  run([target,hpw,expenses,tax]){const gross=(target+expenses)/(1-tax/100),hoursMonth=hpw*4.33;
    return big(money(gross/hoursMonth),'سعر ساعتك المطلوب')+kv([['إجمالي الفوترة الشهرية المطلوب',money(gross)],
      ['سعر اليوم (8 ساعات)',money(gross/hoursMonth*8)],['ساعات فوترة شهريًا',N(hoursMonth,0)]]);}},
'split-bill':{f:[['n','إجمالي الفاتورة',850],['n','عدد الأشخاص',4],['n','إكرامية %',10],['n','ضريبة %',14]],
  run([bill,people,tip,tax]){const total=bill*(1+tax/100)*(1+tip/100);
    return big(money(total/(people||1)),'نصيب الفرد')+kv([['الإجمالي النهائي',money(total)],['قيمة الضريبة',money(bill*tax/100)],['قيمة الإكرامية',money(bill*(1+tax/100)*tip/100)]]);}},
'tip-calculator':{f:[['n','قيمة الفاتورة',500],['r','الإكرامية %',15,[0,50,1]],['n','عدد الأشخاص',2]],
  run([bill,tip,people]){const tipAmt=bill*tip/100,total=bill+tipAmt;
    return big(money(total/(people||1)),'نصيب الفرد')+kv([['قيمة الإكرامية',money(tipAmt)],['الإجمالي',money(total)]]);}},
'unit-price':{f:[['n','سعر المنتج الأول',120],['n','كمية الأول',500],['t','الوحدة','جم'],['n','سعر المنتج الثاني',200],['n','كمية الثاني',1000]],
  run([p1,q1,unit,p2,q2]){const u1=p1/(q1||1),u2=p2/(q2||1);
    const winner=u1<u2?'الأول أوفر ✓':u2<u1?'الثاني أوفر ✓':'متساويان';
    return big(winner)+kv([[`سعر ${esc(unit)} — الأول`,money(u1)],[`سعر ${esc(unit)} — الثاني`,money(u2)],
      ['الفرق النسبي',pct(Math.abs(u1-u2)/Math.max(u1,u2)*100)]]);}},
};

Object.assign(SPECS,{
'exponent-calculator':{f:[['n','الأساس',2],['n','الأس',10]],
  run([a,b]){return big(N(a**b,10),`${a} ^ ${b}`)+kv([['الجذر من نفس الدرجة',b?N(a**(1/b),8):'—'],['لوغاريتم النتيجة (أساس 10)',N(Math.log10(a**b),6)]])}},
'factorial-calculator':{f:[['n','العدد (0 – 170)',10]],
  run([n]){n=Math.floor(n);if(n<0)return'المضروب لعدد سالب غير معرّف';
    if(n>170)return'أكبر من 170 يتجاوز حدود الأرقام (Infinity)';
    let f=1n;for(let i=2n;i<=BigInt(n);i++)f*=i;
    return big(f.toString(),n+'!')+kv([['عدد الخانات',f.toString().length]]);}},
'fraction-calculator':{f:[['n','بسط ١',1],['n','مقام ١',2],['s','العملية','+',[['+','جمع +'],['-','طرح −'],['*','ضرب ×'],['/','قسمة ÷']]],['n','بسط ٢',3],['n','مقام ٢',4]],
  run([a,b,op,c,d]){if(!b||!d||(op==='/'&&!c))return'المقام لا يكون صفرًا';
    let num,den;
    if(op==='+'){num=a*d+c*b;den=b*d}else if(op==='-'){num=a*d-c*b;den=b*d}
    else if(op==='*'){num=a*c;den=b*d}else{num=a*d;den=b*c}
    const g=gcd2(num,den)||1;num/=g;den/=g;if(den<0){num=-num;den=-den}
    const whole=Math.trunc(num/den),rem=Math.abs(num%den);
    return big(den===1?String(num):num+'/'+den,'النتيجة مبسطة')+kv([
      ['كعدد عشري',N(num/den,8)],['كعدد كسري مختلط',whole&&rem?whole+' و'+rem+'/'+den:'—'],['كنسبة',pct(num/den*100)]]);}},
'gcd-lcm':{f:[['a','الأعداد (مفصولة بمسافة)','24 36 60']],
  run([s]){const a=parseNums(s).map(x=>Math.abs(Math.round(x))).filter(x=>x>0);
    if(a.length<2)return'اكتب عددين على الأقل';
    const g=a.reduce(gcd2),l=a.reduce((x,y)=>x/gcd2(x,y)*y);
    return kv([['القاسم المشترك الأكبر GCD',N(g,0)],['المضاعف المشترك الأصغر LCM',N(l,0)],['الأعداد',a.join('، ')]]);}},
'golden-ratio':{f:[['n','الطول الكلي (أو الجزء الأكبر)',1000],['s','القيمة المدخلة','total',[['total','الطول الكلي'],['big','الجزء الأكبر'],['small','الجزء الأصغر']]]],
  run([v,mode]){const phi=(1+Math.sqrt(5))/2;let total,bigPart,small;
    if(mode==='total'){total=v;bigPart=v/phi;small=v-bigPart}
    else if(mode==='big'){bigPart=v;small=v/phi;total=v+small}
    else{small=v;bigPart=v*phi;total=v+bigPart}
    return kv([['الطول الكلي',N(total,3)],['الجزء الأكبر',N(bigPart,3)],['الجزء الأصغر',N(small,3)],['النسبة الذهبية φ',N(phi,6)]]);}},
'logarithm-calculator':{f:[['n','العدد',1000],['n','الأساس',10]],
  run([x,base]){if(x<=0||base<=0||base===1)return'العدد والأساس موجبان، والأساس ≠ 1';
    return big(N(Math.log(x)/Math.log(base),8),`log${base}(${x})`)+kv([
      ['اللوغاريتم الطبيعي ln',N(Math.log(x),8)],['log10',N(Math.log10(x),8)],['log2',N(Math.log2(x),8)]]);}},
'modulo-calculator':{f:[['n','العدد',100],['n','المقسوم عليه',7]],
  run([a,b]){return b?big(N(((a%b)+b)%b),'باقي القسمة')+kv([['ناتج القسمة الصحيح',N(Math.floor(a/b),0)],['القسمة العشرية',N(a/b,6)],['التحقق',`${Math.floor(a/b)} × ${b} + ${((a%b)+b)%b} = ${Math.floor(a/b)*b+(((a%b)+b)%b)}`]]):'المقسوم عليه لا يكون صفرًا'}},
'percentage-calculator':{f:[['s','نوع الحساب','of',[['of','كم % من رقم؟'],['is','رقم هو كم % من رقم؟'],['change','التغير بين رقمين']]],
    ['n','الرقم الأول / النسبة',25],['n','الرقم الثاني / الكل',200]],
  run([mode,a,b]){if(mode==='of')return big(N(a/100*b),`${a}% من ${b}`);
    if(mode==='is')return big(pct(b?a/b*100:NaN),`${a} من ${b}`);
    return big(pct(a?(b-a)/a*100:NaN),'نسبة التغير')+kv([['الفرق',N(b-a)]]);}},
'percentage-change':{f:[['n','القيمة القديمة',200],['n','القيمة الجديدة',250]],
  run([a,b]){return big(pct(a?(b-a)/a*100:NaN),b>=a?'زيادة':'نقصان')+kv([['الفرق',N(b-a)],['المضاعف',N(b/a,4)+'×']])}},
'prime-checker':{f:[['n','العدد',97]],
  run([n]){n=Math.floor(n);if(n<2)return big('مش أولي','الأعداد الأولية تبدأ من 2');
    if(n>1e12)return'العدد كبير زيادة للفحص المباشر في المتصفح (الحد 10^12)';
    let prime=true,divisor=null;
    if(n>2&&n%2===0){prime=false;divisor=2}
    else for(let i=3;i*i<=n;i+=2)if(n%i===0){prime=false;divisor=i;break}
    if(prime)return big('✓ عدد أولي',n+' لا يقبل القسمة إلا على 1 ونفسه');
    const factors=[];let x=n;
    while(x%2===0){factors.push(2);x/=2}
    for(let i=3;i*i<=x;i+=2)while(x%i===0){factors.push(i);x/=i}
    if(x>1)factors.push(x);
    return big('مش أولي',`يقبل القسمة على ${divisor}`)+kv([['التحليل لعوامل أولية',factors.join(' × ')]]);}},
'proportion-calculator':{f:[['n','A',3],['n','B',4],['n','C',9],['s','المجهول','x',[['x','A : B = C : X']]]],
  run([a,b,c]){return a?big(N(b*c/a),'X — لأن A:B = C:X'):'A لا تكون صفرًا'}},
'quadratic-solver':{f:[['n','a (معامل x²)',1],['n','b (معامل x)',-5],['n','c (الثابت)',6]],
  run([a,b,c]){if(!a)return'معامل x² لا يكون صفرًا (معادلة خطية)';
    const d=b*b-4*a*c,vertex=-b/(2*a);
    let roots;
    if(d>0)roots=`x₁ = ${N((-b+Math.sqrt(d))/(2*a),6)} ، x₂ = ${N((-b-Math.sqrt(d))/(2*a),6)}`;
    else if(d===0)roots='x = '+N(vertex,6)+' (جذر مكرر)';
    else roots=`x = ${N(vertex,4)} ± ${N(Math.sqrt(-d)/(2*a),4)}i (جذران مركبان)`;
    return big(esc(roots),'حلول '+a+'x² + '+b+'x + '+c+' = 0')+kv([
      ['المميز Δ',N(d)],['رأس القطع المكافئ',`(${N(vertex,4)} , ${N(a*vertex*vertex+b*vertex+c,4)})`],
      ['مجموع الجذرين',N(-b/a)],['حاصل ضرب الجذرين',N(c/a)]]);}},
'ratio-calculator':{f:[['n','A',12],['n','B',18],['n','مجموع تريد تقسيمه (اختياري)',0]],
  run([a,b,total]){const g=gcd2(Math.round(a),Math.round(b))||1;
    const rows=[['النسبة مبسطة',`${N(a/g,2)} : ${N(b/g,2)}`],['A كنسبة من الكل',pct(a/(a+b)*100)],['B كنسبة من الكل',pct(b/(a+b)*100)]];
    if(total)rows.push(['نصيب A من '+N(total,0),N(total*a/(a+b),2)],['نصيب B',N(total*b/(a+b),2)]);
    return kv(rows);}},
'roman-numerals':{f:[['t','رقم (1-3999) أو أرقام رومانية','2026']],
  run([s]){s=String(s).trim().toUpperCase();
    const table=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
    if(/^\d+$/.test(s)){let n=parseInt(s);if(n<1||n>3999)return'المدى المدعوم 1 – 3999';
      let r='';for(const[v,sym]of table)while(n>=v){r+=sym;n-=v}
      return big(r,s+' بالأرقام الرومانية');}
    if(/^[IVXLCDM]+$/.test(s)){const val={I:1,V:5,X:10,L:50,C:100,D:500,M:1000};let n=0;
      for(let i=0;i<s.length;i++)n+=val[s[i]]<(val[s[i+1]]||0)?-val[s[i]]:val[s[i]];
      return big(N(n,0),s+' = '+n);}
    return'اكتب رقمًا أو حروفًا رومانية (IVXLCDM)';}},
'pace-calculator':{f:[['n','المسافة (كم)',10],['n','الوقت (دقائق)',50]],
  run([dist,mins]){if(!dist||!mins)return'ادخل المسافة والوقت';
    const pace=mins/dist,pm=Math.floor(pace),ps=Math.round((pace-pm)*60);
    return big(`${pm}:${String(ps).padStart(2,'0')} د/كم`,'إيقاع الجري')+kv([
      ['السرعة',N(dist/(mins/60),2)+' كم/ساعة'],['زمن الماراثون (42.2كم) بهذا الإيقاع',
        Math.floor(pace*42.195/60)+' ساعة '+Math.round(pace*42.195%60)+' دقيقة'],
      ['زمن نصف الماراثون',Math.floor(pace*21.1/60)+' ساعة '+Math.round(pace*21.1%60)+' دقيقة']]);}},
'aspect-ratio':{f:[['n','العرض',1920],['n','الارتفاع',1080],['n','عرض جديد (اختياري)',1280]],
  run([w,h,newW]){if(!w||!h)return'ادخل الأبعاد';
    const g=gcd2(Math.round(w),Math.round(h))||1;
    return big(`${N(w/g,2)} : ${N(h/g,2)}`,'نسبة العرض للارتفاع')+kv([
      ['كنسبة عشرية',N(w/h,4)],['الارتفاع المناسب لعرض '+newW,N(newW*h/w,1)],
      ['أشهر النسب','16:9 فيديو · 4:3 كلاسيك · 1:1 مربع · 9:16 ريلز · 21:9 سينمائي']]);}},
'resolution-calculator':{f:[['n','العرض (بكسل)',3840],['n','الارتفاع (بكسل)',2160]],
  run([w,h]){const mp=w*h/1e6;
    const name=w>=7680?'8K':w>=3840?'4K UHD':w>=2560?'QHD / 2K':w>=1920?'Full HD':w>=1280?'HD':w>=854?'SD':'أقل من SD';
    return big(name)+kv([['الميجابكسل',N(mp,2)+' MP'],['إجمالي البكسلات',N(w*h,0)],
      ['نسبة العرض',N(w/h,3)+':1'],['حجم صورة RGB غير مضغوطة',H.fmtBytes(w*h*3)]]);}},
'px-to-rem':{f:[['n','القيمة بالبكسل',24],['n','حجم خط الجذر (px)',16],['s','الاتجاه','px2rem',[['px2rem','px ← rem'],['rem2px','rem ← px']]]],
  run([v,base,dir]){if(dir==='px2rem')return big(N(v/base,4)+'rem',v+'px ÷ '+base);
    return big(N(v*base,2)+'px',v+'rem × '+base);}},
'responsive-font-calculator':{f:[['n','أصغر حجم خط (px)',16],['n','أكبر حجم خط (px)',32],['n','أصغر عرض شاشة (px)',360],['n','أكبر عرض شاشة (px)',1440]],
  run([minF,maxF,minW,maxW]){const slope=(maxF-minF)/(maxW-minW),intercept=minF-slope*minW;
    const css=`font-size: clamp(${(minF/16).toFixed(3)}rem, ${(intercept/16).toFixed(3)}rem + ${(slope*100).toFixed(3)}vw, ${(maxF/16).toFixed(3)}rem);`;
    return `<div class="mono" style="direction:ltr;text-align:left">${esc(css)}</div>`+
      kv([['عند '+minW+'px',minF+'px'],['عند '+Math.round((minW+maxW)/2)+'px',N(minF+slope*((minW+maxW)/2-minW),1)+'px'],['عند '+maxW+'px',maxF+'px']]);}},
'clamp-generator':{f:[['n','القيمة الدنيا (px)',16],['n','القيمة القصوى (px)',48],['n','أصغر عرض شاشة (px)',360],['n','أكبر عرض شاشة (px)',1440],['s','الخاصية','font-size',[['font-size','font-size'],['padding','padding'],['margin','margin'],['width','width'],['gap','gap'],['height','height']]]],
  run([minV,maxV,minW,maxW,prop]){const slope=(maxV-minV)/(maxW-minW),intercept=minV-slope*minW;
    const css=`${prop}: clamp(${(minV/16).toFixed(3)}rem, ${(intercept/16).toFixed(3)}rem + ${(slope*100).toFixed(3)}vw, ${(maxV/16).toFixed(3)}rem);`;
    const preview=Math.min(maxV,Math.max(minV,intercept+slope*window.innerWidth));
    return `<div style="font-size:${prop==='font-size'?preview:20}px;color:var(--text);line-height:1.3;margin-bottom:10px">معاينة حية — جرّب تصغير النافذة</div>
      <div class="mono" style="direction:ltr;text-align:left">${esc(css)}</div>`+
      kv([['القيمة الحالية عند عرض '+window.innerWidth+'px',N(preview,1)+'px']]);}},
'grid-calculator':{f:[['n','عرض الحاوية (px)',1200],['n','عدد الأعمدة',12],['n','المسافة بين الأعمدة gap (px)',24]],
  run([w,cols,gap]){const col=(w-gap*(cols-1))/cols;
    return big(N(col,1)+'px','عرض العمود الواحد')+kv([
      ['CSS',`<span class="mono">display:grid;grid-template-columns:repeat(${cols},1fr);gap:${gap}px</span>`],
      ['عرض عمودين + فجوة',N(col*2+gap,1)+'px'],['عرض 3 أعمدة',N(col*3+gap*2,1)+'px'],
      ['نصف الحاوية (6 أعمدة)',N(col*6+gap*5,1)+'px']]);}},
'spacing-calculator':{f:[['n','وحدة الأساس (px)',4],['n','عدد الخطوات',10],['n','نسبة النمو (1 = خطي)',1]],
  run([base,steps,ratio]){steps=Math.min(100,Math.max(1,Math.floor(steps)||1));let rows='';
    for(let i=0;i<steps;i++){const v=ratio===1?base*(i+1):base*ratio**i;
      rows+=`<div style="display:flex;align-items:center;gap:12px;padding:3px 0"><span class="mono" style="width:110px">space-${i+1}: ${N(v,1)}px</span><span style="height:14px;width:${Math.min(v,400)}px;background:#2b7de0;border-radius:3px"></span><span class="muted">${N(v/16,3)}rem</span></div>`;}
    return rows;}},
'viewport-calculator':{f:[['n','عرض الشاشة الحالي يُقرأ تلقائيًا — أو اكتب عرضًا',0]],
  run([w]){const vw=w||window.innerWidth,vh=window.innerHeight;
    return kv([['عرض النافذة',vw+'px'],['ارتفاع النافذة',vh+'px'],
      ['1vw',N(vw/100,2)+'px'],['1vh',N(vh/100,2)+'px'],
      ['50vw',N(vw/2,0)+'px'],['نسبة العرض',N(vw/vh,3)+':1'],
      ['الجهاز التقريبي',vw<768?'موبايل':vw<1024?'تابلت':'كمبيوتر'],
      ['كثافة البكسل DPR',window.devicePixelRatio||1]]);}},
'relative-time':{f:[['dt','التاريخ والوقت']],
  run([dt]){if(!dt)return'اختر تاريخًا ووقتًا';
    const diff=new Date(dt)-Date.now(),abs=Math.abs(diff),past=diff<0;
    const units=[[31536e6,'سنة','سنوات'],[2592e6,'شهر','شهور'],[864e5,'يوم','أيام'],[36e5,'ساعة','ساعات'],[6e4,'دقيقة','دقائق'],[1e3,'ثانية','ثوانٍ']];
    for(const[ms,one,many]of units){if(abs>=ms){const v=Math.floor(abs/ms);
      return big(past?`منذ ${v} ${v===1?one:many}`:`بعد ${v} ${v===1?one:many}`)+
        kv([['التاريخ',new Date(dt).toLocaleString('ar-EG')]]);}}
    return big('الآن');}},
'week-number':{f:[['d','التاريخ']],
  run([d]){const dt=new Date(d+'T12:00:00');if(isNaN(dt))return'اختر تاريخًا';
    const target=new Date(dt.valueOf());const dayNr=(dt.getDay()+6)%7;
    target.setDate(target.getDate()-dayNr+3);
    const firstThursday=new Date(target.getFullYear(),0,4);
    const week=1+Math.round(((target-firstThursday)/864e5-3+((firstThursday.getDay()+6)%7))/7);
    const monday=new Date(dt);monday.setDate(dt.getDate()-dayNr);
    const sunday=new Date(monday);sunday.setDate(monday.getDate()+6);
    return big('الأسبوع '+week,'من سنة '+target.getFullYear()+' (ISO 8601)')+kv([
      ['بداية الأسبوع (الإثنين)',monday.toLocaleDateString('ar-EG')],
      ['نهاية الأسبوع (الأحد)',sunday.toLocaleDateString('ar-EG')],
      ['يوم السنة رقم',Math.floor((dt-new Date(dt.getFullYear(),0,0))/864e5)]]);}},
'working-days':{f:[['d','من تاريخ'],['d','إلى تاريخ'],['s','العطلة الأسبوعية','eg',[['eg','الجمعة والسبت (مصر)'],['intl','السبت والأحد'],['fri','الجمعة فقط']]]],
  run([a,b,mode]){let A=new Date(a+'T12:00:00'),B=new Date(b+'T12:00:00');
    if(isNaN(A)||isNaN(B))return'اختر التاريخين';
    if(B<A)[A,B]=[B,A];
    const weekend=mode==='eg'?[5,6]:mode==='intl'?[0,6]:[5];
    let work=0,total=0;const cur=new Date(A);
    while(cur<=B){total++;if(!weekend.includes(cur.getDay()))work++;cur.setDate(cur.getDate()+1);}
    return big(N(work,0)+' يوم عمل')+kv([['إجمالي الأيام',total],['أيام العطلة',total-work],['أسابيع عمل تقريبًا',N(work/5,1)]]);}},
'timestamp-converter':{f:[['t','Unix timestamp (ثوانٍ أو مللي ثانية)','']],
  run([s]){s=String(s).trim();if(!s)return'اكتب timestamp — أو استخدم أداة Unix Timestamp للوقت الحالي';
    let n=Number(s);if(!isFinite(n))return'رقم غير صالح';
    if(Math.abs(n)<1e12)n*=1000;
    const d=new Date(n);
    return kv([['بالتوقيت المحلي',d.toLocaleString('ar-EG')],['UTC',d.toUTCString()],
      ['ISO 8601',d.toISOString()],['بالثواني',Math.floor(n/1000)],['بالمللي ثانية',n]]);}},
'unix-timestamp':{f:[['dt','حوّل تاريخًا إلى timestamp (اتركه فارغًا للآن)','']],
  run([dt]){const now=Date.now();
    const rows=[['الآن — بالثواني',Math.floor(now/1000)],['الآن — بالمللي ثانية',now],
      ['الآن ISO',new Date(now).toISOString()]];
    if(dt){const t=new Date(dt).getTime();
      rows.push(['التاريخ المختار — ثوانٍ',Math.floor(t/1000)],['التاريخ المختار — مللي',t]);}
    return kv(rows);}},
'timezone-converter':{f:[['dt','التاريخ والوقت'],['s','من منطقة زمنية','Africa/Cairo',[]],['s','إلى منطقة زمنية','UTC',[]]],
  run([dt,from,to]){if(!dt)return'اختر التاريخ والوقت';
    // interpret dt as wall-clock in `from` zone; iterate so DST edges settle
    const base=new Date(dt+'Z');
    const offsetAt=(zone,at)=>{const parts=new Intl.DateTimeFormat('en-US',{timeZone:zone,hour12:false,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(at);
      const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
      return new Date(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`)-at;};
    let instant=new Date(base-offsetAt(from,base));
    instant=new Date(base-offsetAt(from,instant));
    const fmt=zone=>new Intl.DateTimeFormat('ar-EG',{timeZone:zone,dateStyle:'full',timeStyle:'medium'}).format(instant);
    return kv([[from,fmt(from)],[to,fmt(to)],['UTC',instant.toUTCString()],['Unix',Math.floor(instant/1000)]]);}},
});

/* timezone options */
(function(){const zones=['Africa/Cairo','UTC','Asia/Riyadh','Asia/Dubai','Asia/Qatar','Asia/Kuwait','Europe/London','Europe/Paris','Europe/Berlin','America/New_York','America/Chicago','America/Los_Angeles','Asia/Tokyo','Asia/Shanghai','Asia/Kolkata','Australia/Sydney'];
  const opts=zones.map(z=>[z,z]);
  SPECS['timezone-converter'].f[1][3]=opts;SPECS['timezone-converter'].f[2][3]=opts;})();

/* ---------- custom calc tools ---------- */
function randInt(a,b){return a+Math.floor(Math.random()*(b-a+1))}
const CUSTOM={
'random-number'(root){
  const min=H.number('من',1),max=H.number('إلى',100),count=H.number('عدد الأرقام',1),uniq=H.check('بدون تكرار');
  const out=H.out();
  const gen=()=>{let a=Math.ceil(H.numVal(min)),b=Math.floor(H.numVal(max));if(b<a)[a,b]=[b,a];
    const n=Math.min(1000,Math.max(1,H.numVal(count)||1));const res=[];
    if(uniq.querySelector('input').checked){const pool=new Set();
      if(b-a+1<n){out.innerHTML='<span class="err">المدى أصغر من العدد المطلوب بدون تكرار</span>';return}
      while(pool.size<n)pool.add(randInt(a,b));res.push(...pool);}
    else for(let i=0;i<n;i++)res.push(randInt(a,b));
    out.innerHTML=big(res.join(' ، '))+
      kv([['المجموع',N(res.reduce((x,y)=>x+y,0),0)],['المتوسط',N(res.reduce((x,y)=>x+y,0)/res.length,2)]]);};
  root.append(H.row(min,max,count),uniq,H.row(H.btn('توليد',gen),H.btn('نسخ',()=>H.copy(out.textContent.trim()),'ghost')),out);gen();
},
'random-string'(root){
  const len=H.number('الطول',16),count=H.number('عدد النصوص',5);
  const lower=H.check('حروف صغيرة a-z',true),upper=H.check('حروف كبيرة A-Z',true),
        digits=H.check('أرقام 0-9',true),sym=H.check('رموز !@#$');
  const out=H.out();
  const gen=()=>{let chars='';
    if(lower.querySelector('input').checked)chars+='abcdefghijklmnopqrstuvwxyz';
    if(upper.querySelector('input').checked)chars+='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if(digits.querySelector('input').checked)chars+='0123456789';
    if(sym.querySelector('input').checked)chars+='!@#$%^&*_-+=?';
    if(!chars){out.innerHTML='اختر نوع حروف واحد على الأقل';return}
    const L=Math.min(256,Math.max(1,H.numVal(len)||16)),n=Math.min(100,Math.max(1,H.numVal(count)||1));
    const lines=[];
    const lim=Math.floor(4294967296/chars.length)*chars.length;
    const pick=()=>{let v;do{v=crypto.getRandomValues(new Uint32Array(1))[0]}while(v>=lim);return chars[v%chars.length]};
    for(let i=0;i<n;i++){let s='';for(let j=0;j<L;j++)s+=pick();lines.push(s);}
    out.innerHTML='<div class="mono">'+lines.map(esc).join('<br>')+'</div>';};
  root.append(H.row(len,count),H.el('<div class="checks"></div>'));
  root.querySelector('.checks').append(lower,upper,digits,sym);
  root.append(H.row(H.btn('توليد',gen),H.btn('نسخ الكل',()=>H.copy(out.innerText),'ghost')),out);gen();
},
'random-name'(root){
  const male=['أحمد','محمد','عمر','يوسف','كريم','حسن','علي','خالد','طارق','سامي','زياد','مازن','آدم','نور','فارس','بلال','حمزة','سيف','رامي','هاني'];
  const female=['فاطمة','مريم','نور','سارة','هبة','ريم','دينا','منى','ليلى','هنا','جنى','رنا','سلمى','آية','دنيا','فرح','ملك','شهد','روان','حبيبة'];
  const last=['حسن','إبراهيم','السيد','محمود','عبد الله','الشاذلي','حسين','عثمان','النجار','سالم','رضوان','الخطيب','منصور','حبيب','فرحات'];
  const gender=H.select('الجنس',[['any','أي'],['m','ذكر'],['f','أنثى']],'any');
  const count=H.number('العدد',5),out=H.out();
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const gen=()=>{const g=H.val(gender),n=Math.min(50,Math.max(1,H.numVal(count)||1)),lines=[];
    for(let i=0;i<n;i++){const first=g==='m'?pick(male):g==='f'?pick(female):pick(Math.random()<.5?male:female);
      lines.push(first+' '+pick(last));}
    out.innerHTML=lines.map(l=>'<div style="font-size:18px;padding:3px 0">'+esc(l)+'</div>').join('');};
  root.append(H.row(gender,count),H.row(H.btn('توليد أسماء',gen),H.btn('نسخ',()=>H.copy(out.innerText),'ghost')),out);gen();
},
'random-picker'(root){
  const area=H.area('الاختيارات (كل اختيار في سطر)','بيتزا\nبرجر\nسوشي\nكشري\nمشويات');
  const out=H.out();let timer=null;
  const pick=()=>{const items=H.val(area).split('\n').map(s=>s.trim()).filter(Boolean);
    if(items.length<2){out.innerHTML='اكتب اختيارين على الأقل';return}
    clearInterval(timer);let ticks=0;
    timer=setInterval(()=>{out.innerHTML=big(esc(items[Math.floor(Math.random()*items.length)]),'جاري الاختيار…');
      if(++ticks>18){clearInterval(timer);
        out.innerHTML=big(''+esc(items[Math.floor(Math.random()*items.length)]),'الاختيار النهائي');}},80);};
  root.append(area,H.row(H.btn('اختر لي',pick)),out);
},
'random-color'(root){
  const out=H.out(),count=H.number('عدد الألوان',6);
  const gen=()=>{const n=Math.min(48,Math.max(1,H.numVal(count)||1));let html='<div style="display:flex;flex-wrap:wrap;gap:10px">';
    for(let i=0;i<n;i++){const hex='#'+Math.floor(Math.random()*0xffffff).toString(16).padStart(6,'0').toUpperCase();
      html+=`<div style="text-align:center;cursor:pointer" onclick="navigator.clipboard&&navigator.clipboard.writeText('${hex}');document.getElementById('toast').textContent='اتنسخ ${hex}';document.getElementById('toast').hidden=false;setTimeout(()=>document.getElementById('toast').hidden=true,1800)">
        <div style="width:92px;height:92px;border-radius:12px;background:${hex};border:1px solid var(--border)"></div>
        <div class="mono" style="font-size:13px;margin-top:5px">${hex}</div></div>`;}
    out.innerHTML=html+'</div><p class="muted">اضغط أي لون لنسخ الكود.</p>';};
  root.append(H.row(count),H.row(H.btn('ألوان جديدة',gen)),out);gen();
},
'random-hex'(root){
  const bytes=H.number('عدد البايتات',16),upper=H.check('حروف كبيرة'),out=H.out();
  const gen=()=>{const n=Math.min(512,Math.max(1,H.numVal(bytes)||16));
    const buf=new Uint8Array(n);crypto.getRandomValues(buf);
    let hex=[...buf].map(b=>b.toString(16).padStart(2,'0')).join('');
    if(upper.querySelector('input').checked)hex=hex.toUpperCase();
    out.innerHTML='<div class="mono" style="word-break:break-all;font-size:16px">'+hex+'</div>'+
      kv([['الطول',hex.length+' حرف'],['البايتات',n+' بايت = '+(n*8)+' بت']]);};
  root.append(H.row(bytes),upper,H.row(H.btn('توليد',gen),H.btn('نسخ',()=>H.copy(out.querySelector('.mono').textContent),'ghost')),out);gen();
},
};

function scientific(root,pro){
  let expr='',ans=0,memory=0,deg=true;
  const display=H.el(`<div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:12px;direction:ltr;text-align:right">
    <div class="muted" id="sc-expr" style="min-height:20px;word-break:break-all"></div>
    <div class="big-num" id="sc-result" style="text-align:right">0</div></div>`);
  const exprEl=display.querySelector('#sc-expr'),resEl=display.querySelector('#sc-result');
  const history=H.out();
  function evaluate(e){
    let s=e.replace(/π/g,'pi').replace(/√/g,'sqrt').replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');
    if(!/^[0-9.+\-*/%^(),\s a-z]+$/.test(s))throw new Error('رموز غير صالحة');
    const ALLOWED=new Set(['sin','cos','tan','asin','acos','atan','log','ln','sqrt','abs','exp','fact','pi','e','ans']);
    for(const id of s.match(/[a-z]+/g)||[])if(!ALLOWED.has(id))throw new Error('دالة غير معروفة: '+id);
    const fns={sin:x=>Math.sin(deg?x*Math.PI/180:x),cos:x=>Math.cos(deg?x*Math.PI/180:x),
      tan:x=>Math.tan(deg?x*Math.PI/180:x),
      asin:x=>deg?Math.asin(x)*180/Math.PI:Math.asin(x),
      acos:x=>deg?Math.acos(x)*180/Math.PI:Math.acos(x),
      atan:x=>deg?Math.atan(x)*180/Math.PI:Math.atan(x),
      log:Math.log10,ln:Math.log,sqrt:Math.sqrt,abs:Math.abs,exp:Math.exp,
      fact:n=>{if(n<0||n>170)throw new Error('مضروب خارج المدى');let f=1;for(let i=2;i<=n;i++)f*=i;return f}};
    s=s.replace(/\^/g,'**')
       .replace(/(\d|\))(\()/g,'$1*$2').replace(/(\))(\d)/g,'$1*$2')
       .replace(/(\d)(pi|e\b|ans|sin|cos|tan|log|ln|sqrt|abs|exp)/g,'$1*$2');
    const names=Object.keys(fns);
    const fn=new Function(...names,'pi','e','ans','"use strict";return('+s+')');
    const val=fn(...names.map(n=>fns[n]),Math.PI,Math.E,ans);
    if(typeof val!=='number'||!isFinite(val))throw new Error('نتيجة غير صالحة');
    return val;
  }
  function press(key){
    if(key==='C'){expr='';resEl.textContent='0';}
    else if(key==='⌫'){expr=expr.slice(0,-1);}
    else if(key==='='){if(!expr)return;
      try{const v=evaluate(expr);ans=v;
        history.innerHTML=`<div class="mono">${esc(expr)} = <b>${N(v,10)}</b></div>`+history.innerHTML;
        resEl.textContent=N(v,10);expr=String(v);}
      catch(e){resEl.textContent='خطأ';exprEl.textContent=e.message;return}}
    else if(key==='DEG'){deg=!deg;degBtn.textContent=deg?'DEG':'RAD';return}
    else if(key==='MC'){memory=0;return}
    else if(key==='MR'){expr+=String(memory);}
    else if(key==='M+'){try{memory+=evaluate(expr||'0')}catch(e){}return}
    else if(key==='M−'){try{memory-=evaluate(expr||'0')}catch(e){}return}
    else expr+=key;
    exprEl.textContent=expr;
    if(expr){try{resEl.textContent=N(evaluate(expr),10)}catch(e){/* keep typing */}}
    else resEl.textContent='0';
  }
  const degBtn=H.btn('DEG',()=>press('DEG'),'ghost');
  const keys=pro
    ?['sin(','cos(','tan(','asin(','acos(','atan(','log(','ln(','sqrt(','^','π','e','fact(','abs(','exp(','(',')','%','⌫','C',
      '7','8','9','÷','MC','4','5','6','×','MR','1','2','3','−','M+','0','.','ans','+','M−','=','00']
    :['sin(','cos(','tan(','log(','ln(','sqrt(','^','π','(',')','%','⌫','C',
      '7','8','9','÷','4','5','6','×','1','2','3','−','0','.','ans','+','='];
  const grid=H.el('<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:8px;direction:ltr"></div>');
  keys.forEach(k=>{
    const b=H.btn(k,()=>press(k),k==='='?'':'ghost');
    if(k==='=')b.style.gridColumn='span 2';
    grid.append(b);
  });
  const input=H.text('أو اكتب المعادلة واضغط Enter','','مثال: sin(30)+sqrt(16)*2^3');
  input.querySelector('input').addEventListener('keydown',e=>{
    if(e.key==='Enter'){expr=H.val(input);press('=');}});
  root.append(display,H.row(degBtn),grid,H.el('<div style="height:12px"></div>'),input,
    H.el('<p class="muted">الدوال: sin cos tan log ln sqrt — الثوابت π و e — ans للنتيجة السابقة'+(pro?' — ذاكرة MC/MR/M+/M− ودوال عكسية ومضروب fact()':'')+'</p>'),history);
}
CUSTOM['scientific-calculator']=root=>scientific(root,false);
CUSTOM['scientific-calculator-pro']=root=>scientific(root,true);

ENGINES.calc=function(root,tool){
  if(CUSTOM[tool.slug])return CUSTOM[tool.slug](root,tool);
  const spec=SPECS[tool.slug];
  if(spec)return formTool(root,spec);
  root.innerHTML='<p class="err">الأداة دي لسه مش جاهزة.</p>';
};

/* ---------- unit converters ---------- */
const UNIT_TABLES={
'length-converter':{title:'الطول',base:'متر',units:[
  ['ملليمتر',0.001],['سنتيمتر',0.01],['ديسيمتر',0.1],['متر',1],['كيلومتر',1000],
  ['بوصة (إنش)',0.0254],['قدم',0.3048],['ياردة',0.9144],['ميل',1609.344],
  ['ميل بحري',1852],['سنة ضوئية',9.4607e15],['وحدة فلكية AU',1.496e11]]},
'weight-converter':{title:'الوزن / الكتلة',base:'كيلوجرام',units:[
  ['ملليجرام',1e-6],['جرام',0.001],['كيلوجرام',1],['طن',1000],['قنطار',45.359],
  ['أونصة',0.0283495],['رطل (باوند)',0.453592],['ستون',6.35029],['قيراط',0.0002]]},
'area-converter':{title:'المساحة',base:'متر مربع',units:[
  ['سنتيمتر مربع',0.0001],['متر مربع',1],['كيلومتر مربع',1e6],['هكتار',10000],
  ['فدان مصري',4200.83],['قيراط (مساحة)',175.035],['سهم',7.293],
  ['قدم مربع',0.092903],['ياردة مربعة',0.836127],['فدان إنجليزي acre',4046.86],['ميل مربع',2589988.11]]},
'volume-converter':{title:'الحجم',base:'لتر',units:[
  ['ملليلتر',0.001],['سنتيمتر مكعب',0.001],['لتر',1],['متر مكعب',1000],
  ['جالون أمريكي',3.78541],['جالون إنجليزي',4.54609],['كوب',0.236588],
  ['ملعقة كبيرة',0.0147868],['ملعقة صغيرة',0.00492892],['قدم مكعب',28.3168],['برميل نفط',158.987]]},
'speed-converter':{title:'السرعة',base:'متر/ثانية',units:[
  ['متر/ثانية',1],['كيلومتر/ساعة',1/3.6],['ميل/ساعة',0.44704],['قدم/ثانية',0.3048],
  ['عقدة بحرية',0.514444],['ماخ (سرعة الصوت)',343],['سرعة الضوء',299792458]]},
'bytes-converter':{title:'حجم البيانات',base:'بايت',units:[
  ['بت',1/8],['بايت',1],['كيلوبايت KB',1000],['ميجابايت MB',1e6],['جيجابايت GB',1e9],
  ['تيرابايت TB',1e12],['بيتابايت PB',1e15],
  ['كيبي بايت KiB',1024],['ميبي بايت MiB',1048576],['جيبي بايت GiB',1073741824],['تيبي بايت TiB',1099511627776]]},
};
function unitConverter(root,table,defFrom,defTo){
  const opts=table.units.map((u,i)=>[i,u[0]]);
  const amount=H.number('القيمة',1);
  const from=H.select('من',opts,defFrom??table.units.findIndex(u=>u[1]===1));
  const to=H.select('إلى',opts,defTo??0);
  const out=H.out();
  const run=()=>{
    const v=H.numVal(amount),f=table.units[+H.val(from)],t=table.units[+H.val(to)];
    const dim=table.title;
    const result=Core.math.convertUnit(v,{dimension:dim,factor:f[1]},{dimension:dim,factor:t[1]});
    const base=v*f[1];
    let html=big(N(result,10)+' '+esc(t[0]),`${N(v)} ${esc(f[0])} =`);
    html+='<table><tr><th>الوحدة</th><th>القيمة</th></tr>'+
      table.units.map(u=>`<tr${u===t?' style="background:var(--primary-soft)"':''}><td>${esc(u[0])}</td><td>${N(base/u[1],10)}</td></tr>`).join('')+'</table>';
    out.innerHTML=html;
  };
  const swap=H.btn('⇄ تبديل',()=>{const a=H.val(from);
    from.querySelector('select').value=H.val(to);to.querySelector('select').value=a;run();},'ghost');
  [amount,from,to].forEach(f=>{f.addEventListener('input',run);f.addEventListener('change',run)});
  root.append(H.row(amount,from,to),H.row(swap),out);run();
}
function temperatureConverter(root){
  const amount=H.number('درجة الحرارة',100);
  const from=H.select('من',[['c','مئوية °C'],['f','فهرنهايت °F'],['k','كلفن K'],['r','رانكين °R']],'c');
  const out=H.out();
  const run=()=>{const v=H.numVal(amount),u=H.val(from);
    // إزاحة الحرارة عبر Core.convertUnit: الأساس كلفن (factor/offset)
    const T={c:{dimension:'temp',factor:1,offset:273.15},
             f:{dimension:'temp',factor:5/9,offset:273.15-32*5/9},
             k:{dimension:'temp',factor:1,offset:0},
             r:{dimension:'temp',factor:5/9,offset:0}};
    const c=Core.math.convertUnit(v,T[u],T.c);
    out.innerHTML=kv([['مئوية °C',N(c,4)],['فهرنهايت °F',N(Core.math.convertUnit(c,T.c,T.f),4)],
      ['كلفن K',N(Core.math.convertUnit(c,T.c,T.k),4)],['رانكين °R',N(Core.math.convertUnit(c,T.c,T.r),4)],
      ['وصف',c<0?'تحت الصفر ':c<15?'بارد':c<25?'معتدل':c<35?'حار':'حار جدًا ']]);};
  [amount,from].forEach(f=>{f.addEventListener('input',run);f.addEventListener('change',run)});
  root.append(H.row(amount,from),out);run();
}
ENGINES.unit=function(root,tool){
  if(tool.slug==='temperature-converter')return temperatureConverter(root);
  if(tool.slug==='unit-converter'){
    const cat=H.select('نوع الوحدة',Object.keys(UNIT_TABLES).map(k=>[k,UNIT_TABLES[k].title]).concat([['temperature-converter','درجة الحرارة']]),'length-converter');
    const holder=H.el('<div></div>');
    const render=()=>{holder.innerHTML='';
      if(H.val(cat)==='temperature-converter')temperatureConverter(holder);
      else unitConverter(holder,UNIT_TABLES[H.val(cat)]);};
    cat.addEventListener('change',render);
    root.append(H.row(cat),holder);render();return;
  }
  const table=UNIT_TABLES[tool.slug];
  if(table)return unitConverter(root,table);
  root.innerHTML='<p class="err">الأداة دي لسه مش جاهزة.</p>';
};

/* ---------- timers ---------- */
function beep(freq=880,dur=0.18,vol=0.25){
  try{const ctx=beep._ctx||(beep._ctx=new(window.AudioContext||window.webkitAudioContext)());
    if(ctx.state==='suspended')ctx.resume();
    const o=ctx.createOscillator(),g=ctx.createGain();
    o.frequency.value=freq;o.type='sine';
    g.gain.setValueAtTime(vol,ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+dur);
    o.connect(g).connect(ctx.destination);o.start();o.stop(ctx.currentTime+dur);
  }catch(e){}
}
const fmtClock=ms=>{ms=Math.max(0,ms);const s=Math.ceil(ms/1000);
  const h=Math.floor(s/3600),m=Math.floor(s%3600/60),sec=s%60;
  return (h?h+':':'')+String(m).padStart(2,'0')+':'+String(sec).padStart(2,'0');};
const clockFace=(id='')=>H.el(`<div ${id?`id="${id}"`:''} style="font-size:clamp(44px,10vw,84px);font-weight:800;color:var(--text);text-align:center;direction:ltr;font-variant-numeric:tabular-nums;padding:14px 0">00:00</div>`);

const TIMERS={
'timer'(root){
  const mins=H.number('دقائق',5),secs=H.number('ثوانٍ',0),label=H.text('اسم المؤقت (اختياري)','','مثال: البيض');
  const face=clockFace();let endAt=null,remain=0,iv=null;
  const total=()=> (H.numVal(mins)*60+H.numVal(secs))*1000;
  const draw=()=>{face.textContent=fmtClock(endAt?endAt-Date.now():remain||total());};
  const stop=()=>{clearInterval(iv);iv=null;};
  const start=()=>{if(!remain)remain=total();if(remain<=0)return;
    endAt=Date.now()+remain;stop();
    iv=setInterval(()=>{const left=endAt-Date.now();
      if(left<=0){stop();remain=0;endAt=null;face.textContent='00:00';
        face.style.color='#4caf50';beep(880,.3);setTimeout(()=>beep(880,.3),350);setTimeout(()=>beep(1174,.5),700);
        H.toast('⏰ انتهى الوقت'+(H.val(label)?': '+H.val(label):''));return;}
      draw();},100);};
  const pause=()=>{if(endAt){remain=endAt-Date.now();endAt=null;stop();draw();}};
  const reset=()=>{stop();remain=0;endAt=null;face.style.color='#fff';draw();};
  [mins,secs].forEach(f=>f.addEventListener('input',()=>{if(!iv){remain=0;draw();}}));
  root.append(H.row(mins,secs,label),face,
    H.row(H.btn('▶ بدء',start),H.btn('⏸ إيقاف مؤقت',pause,'ghost'),H.btn('↺ إعادة',reset,'ghost'),
      ...[1,5,10,15,30].map(m=>H.btn(m+'د',()=>{mins.querySelector('input').value=m;secs.querySelector('input').value=0;reset();start();},'ghost'))));
  draw();
},
'countdown-timer'(root){
  const when=H.field('العد التنازلي حتى',`<input type="datetime-local">`);
  const title=H.text('المناسبة','','مثال: رأس السنة');
  const face=clockFace();const detail=H.out();let iv=null;
  const start=()=>{const target=new Date(H.val(when)).getTime();
    if(!target){H.toast('اختر التاريخ والوقت');return}
    clearInterval(iv);
    const tick=()=>{let diff=target-Date.now();
      if(diff<=0){clearInterval(iv);face.textContent='00:00:00';
        detail.innerHTML=big('وصلنا! '+(esc(H.val(title))||''));beep(880,.4);return;}
      const d=Math.floor(diff/864e5),h=Math.floor(diff%864e5/36e5),
            m=Math.floor(diff%36e5/6e4),s=Math.floor(diff%6e4/1e3);
      face.textContent=(d?d+'d ':'')+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
      detail.innerHTML=kv([['أيام',d],['ساعات',h],['دقائق',m],['ثوانٍ',s],
        ['إجمالي الساعات',N(diff/36e5,1)],['الهدف',new Date(target).toLocaleString('ar-EG')]]);};
    tick();iv=setInterval(tick,250);};
  root.append(H.row(when,title),face,H.row(H.btn('▶ ابدأ العد',start)),detail);
},
'stopwatch'(root){
  const face=clockFace();face.textContent='00:00.00';
  const laps=H.out();let startAt=0,elapsed=0,iv=null,lapCount=0,lastLap=0;
  const fmt=ms=>{const m=Math.floor(ms/60000),s=Math.floor(ms%60000/1000),cs=Math.floor(ms%1000/10);
    return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+String(cs).padStart(2,'0');};
  const now=()=>elapsed+(iv?Date.now()-startAt:0);
  const draw=()=>{face.textContent=fmt(now());};
  const startBtn=H.btn('▶ بدء',()=>{
    if(iv){elapsed=now();clearInterval(iv);iv=null;startBtn.textContent='▶ استئناف';}
    else{startAt=Date.now();iv=setInterval(draw,31);startBtn.textContent='⏸ إيقاف';}
    draw();});
  const lap=()=>{const t=now();if(!t)return;lapCount++;
    laps.innerHTML=`<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--border)">
      <span>لفة ${lapCount}</span><b dir="ltr">${fmt(t-lastLap)}</b><span class="muted" dir="ltr">${fmt(t)}</span></div>`+laps.innerHTML;
    lastLap=t;};
  const reset=()=>{clearInterval(iv);iv=null;elapsed=0;lapCount=0;lastLap=0;
    laps.innerHTML='';startBtn.textContent='▶ بدء';draw();};
  root.append(face,H.row(startBtn,H.btn('لفة',lap,'ghost'),H.btn('↺ إعادة',reset,'ghost')),laps);
},
'pomodoro-timer'(root){
  const workM=H.number('تركيز (دقائق)',25),breakM=H.number('استراحة قصيرة (دقائق)',5),
        longM=H.number('استراحة طويلة (دقائق)',15),cycles=H.number('جلسات قبل الاستراحة الطويلة',4);
  const phase=H.el('<div style="text-align:center;font-size:20px;font-weight:700;color:var(--primary)">جاهز للتركيز </div>');
  const face=clockFace();const stats=H.out();
  let mode='work',session=1,endAt=null,remain=0,iv=null,doneSessions=0;
  const phaseMs=()=>(mode==='work'?H.numVal(workM):mode==='break'?H.numVal(breakM):H.numVal(longM))*60000;
  const draw=()=>{face.textContent=fmtClock(endAt?endAt-Date.now():remain||phaseMs());
    stats.innerHTML=kv([['الجلسة الحالية',session+' من '+H.numVal(cycles)],
      ['جلسات منجزة',doneSessions],['دقائق تركيز منجزة',doneSessions*H.numVal(workM)]]);};
  const nextPhase=()=>{
    if(mode==='work'){doneSessions++;
      if(session>=H.numVal(cycles)){mode='long';session=1;}
      else{mode='break';session++;}
    }else mode='work';
    phase.textContent=mode==='work'?' وقت التركيز':mode==='break'?'استراحة قصيرة':'استراحة طويلة';
    phase.style.color=mode==='work'?'#5ea8f0':'#4caf50';
    remain=phaseMs();endAt=Date.now()+remain;draw();
  };
  const start=()=>{if(iv)return;if(!remain)remain=phaseMs();
    endAt=Date.now()+remain;
    iv=setInterval(()=>{if(endAt-Date.now()<=0){beep(880,.35);setTimeout(()=>beep(1174,.45),400);
        H.toast(mode==='work'?'خلصت جلسة التركيز ':'خلصت الاستراحة، يلا نركز ');nextPhase();}
      draw();},200);draw();};
  const pause=()=>{if(endAt)remain=endAt-Date.now();endAt=null;clearInterval(iv);iv=null;draw();};
  const reset=()=>{pause();mode='work';session=1;doneSessions=0;remain=0;
    phase.textContent='جاهز للتركيز ';phase.style.color='#5ea8f0';draw();};
  root.append(H.row(workM,breakM,longM,cycles),phase,face,
    H.row(H.btn('▶ بدء',start),H.btn('⏸ إيقاف مؤقت',pause,'ghost'),
          H.btn('⏭ تخطي المرحلة',()=>{if(iv)nextPhase();},'ghost'),H.btn('↺ إعادة',reset,'ghost')),stats);
  draw();
},
'metronome'(root){
  const bpm=H.range('السرعة BPM',30,240,90,1);
  const beats=H.select('نبضات في المازورة',[['2','2/4'],['3','3/4'],['4','4/4'],['6','6/8']],'4');
  const dots=H.el('<div style="display:flex;gap:12px;justify-content:center;padding:18px 0"></div>');
  let iv=null,beat=0;
  const renderDots=active=>{const n=+H.val(beats);dots.innerHTML='';
    for(let i=0;i<n;i++){const d=H.el(`<div style="width:26px;height:26px;border-radius:50%;background:${i===active?(i===0?'#e05252':'#2b7de0'):'#1c242e'};transition:background .05s"></div>`);
      dots.append(d);}};
  const tick=()=>{const n=+H.val(beats);
    beep(beat===0?1200:800,0.07,0.3);renderDots(beat);beat=(beat+1)%n;};
  const startBtn=H.btn('▶ تشغيل',()=>{
    if(iv){clearInterval(iv);iv=null;startBtn.textContent='▶ تشغيل';renderDots(-1);return;}
    beat=0;tick();
    iv=setInterval(tick,60000/H.numVal(bpm));startBtn.textContent='⏹ إيقاف';});
  bpm.addEventListener('input',()=>{if(iv){clearInterval(iv);iv=setInterval(tick,60000/H.numVal(bpm));}});
  beats.addEventListener('change',()=>renderDots(-1));
  const tapTimes=[];
  const tap=H.btn('Tap Tempo',()=>{const t=Date.now();
    if(tapTimes.length&&t-tapTimes[tapTimes.length-1]>2000)tapTimes.length=0;
    tapTimes.push(t);if(tapTimes.length>8)tapTimes.shift();
    if(tapTimes.length>1){const avg=(t-tapTimes[0])/(tapTimes.length-1);
      const val=Math.round(60000/avg);
      bpm.querySelector('input').value=Math.min(240,Math.max(30,val));
      bpm.querySelector('.rv').textContent=bpm.querySelector('input').value;
      bpm.dispatchEvent(new Event('input'));}},'ghost');
  root.append(H.row(bpm,beats),dots,H.row(startBtn,tap),
    H.el('<p class="muted">النبضة الأولى أعلى صوتًا ولونها أحمر. اضغط Tap Tempo على إيقاع الأغنية لضبط السرعة.</p>'));
  renderDots(-1);
},
'world-clock'(root){
  const cities=[['القاهرة','Africa/Cairo'],['الرياض','Asia/Riyadh'],['دبي','Asia/Dubai'],
    ['الكويت','Asia/Kuwait'],['لندن','Europe/London'],['باريس','Europe/Paris'],
    ['نيويورك','America/New_York'],['لوس أنجلوس','America/Los_Angeles'],
    ['طوكيو','Asia/Tokyo'],['سيدني','Australia/Sydney'],['UTC','UTC']];
  const grid=H.el('<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px"></div>');
  const cards=cities.map(([name,zone])=>{
    const card=H.el(`<div style="background:var(--surface-2);border:1px solid #1c242e;border-radius:12px;padding:14px;text-align:center">
      <div style="color:var(--text-2);font-size:14px">${name}</div>
      <div class="t" style="font-size:26px;font-weight:800;color:var(--text);direction:ltr;font-variant-numeric:tabular-nums">--:--:--</div>
      <div class="d muted"></div></div>`);
    grid.append(card);return{zone,card};
  });
  const tick=()=>{const now=new Date();
    cards.forEach(({zone,card})=>{
      card.querySelector('.t').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(now);
      card.querySelector('.d').textContent=new Intl.DateTimeFormat('ar-EG',{timeZone:zone,weekday:'long',day:'numeric',month:'long'}).format(now);
    });};
  tick();const iv=setInterval(tick,1000);
  new MutationObserver(()=>{if(!document.body.contains(grid)){clearInterval(iv);}}).observe(document.body,{childList:true,subtree:true});
  root.append(grid);
},
'dice-roller'(root){
  const count=H.number('عدد النردات',2),sides=H.select('عدد الأوجه',
    [['4','D4'],['6','D6'],['8','D8'],['10','D10'],['12','D12'],['20','D20'],['100','D100']],'6');
  const modifier=H.number('معدِّل (+/-)',0);
  const stage=H.el('<div style="display:flex;gap:14px;flex-wrap:wrap;justify-content:center;padding:20px 0"></div>');
  const out=H.out();
  const pips={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
  const dieFace=v=>{if(+H.val(sides)===6&&pips[v]){
      let cells='';for(let i=0;i<9;i++)cells+=`<span style="width:14px;height:14px;border-radius:50%;background:${pips[v].includes(i)?'#fff':'transparent'}"></span>`;
      return `<div style="width:84px;height:84px;background:var(--primary-soft);border:2px solid var(--primary);border-radius:16px;display:grid;grid-template-columns:repeat(3,1fr);place-items:center;padding:12px">${cells}</div>`;}
    return `<div style="width:84px;height:84px;background:var(--primary-soft);border:2px solid var(--primary);border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:800;color:var(--text)">${v}</div>`;};
  const roll=()=>{const n=Math.min(20,Math.max(1,H.numVal(count)||1)),s=+H.val(sides),mod=H.numVal(modifier);
    let ticks=0;const iv=setInterval(()=>{
      stage.innerHTML=Array.from({length:n},()=>dieFace(randInt(1,s))).join('');
      if(++ticks>10){clearInterval(iv);
        const rolls=Array.from({length:n},()=>randInt(1,s));
        stage.innerHTML=rolls.map(dieFace).join('');
        const sum=rolls.reduce((a,b)=>a+b,0);
        out.innerHTML=big(N(sum+mod,0),'المجموع'+(mod?` (${sum} ${mod>0?'+':'−'} ${Math.abs(mod)})`:''))+
          kv([['النردات',rolls.join(' + ')],['الأعلى',Math.max(...rolls)],['الأدنى',Math.min(...rolls)]]);
      }},70);};
  root.append(H.row(count,sides,modifier),stage,H.row(H.btn('ارمِ النرد',roll)),out);
  stage.innerHTML=dieFace(6)+dieFace(6);
},
};
ENGINES.timer=function(root,tool){
  const fn=TIMERS[tool.slug];
  if(fn)return fn(root,tool);
  root.innerHTML='<p class="err">الأداة دي لسه مش جاهزة.</p>';
};
// countdown-timer may arrive under kind=calc too
CUSTOM['countdown-timer']=(root,tool)=>TIMERS['countdown-timer'](root,tool);

})();
