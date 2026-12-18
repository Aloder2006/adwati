(function(){
'use strict';
const app=document.getElementById('app');
const CATS=[
 ['Images','الصور','معالجة وتعديل وتحويل الصور'],
 ['PDF','PDF والملفات','تحرير ودمج وتقسيم وضغط ملفات PDF'],
 ['Data','البيانات','تنظيف وتحويل وتحليل CSV وJSON'],
 ['Developer','المطورين','أدوات برمجة وتنسيق وترميز يومية'],
 ['Text','النصوص','معالجة وتنسيق وتحليل النصوص'],
 ['Design','التصميم','ألوان وتدرجات وتوليد CSS'],
 ['Files','الملفات','فحص وضغط وتحويل الملفات'],
 ['Utilities','أدوات عامة','حاسبات ومحولات وأدوات عملية'],
 ['Business','الأعمال','فواتير ومستندات وحسابات الأعمال'],
 ['Social','سوشيال ميديا','صور ومحتوى منصات التواصل'],
 ['Privacy & Security','الخصوصية والأمان','تشفير وكلمات مرور وحماية البيانات'],
 ['Media','الوسائط','معالجة الصوت والفيديو'],
];
const catAr=Object.fromEntries(CATS.map(c=>[c[0],c[1]]));
const catDesc=Object.fromEntries(CATS.map(c=>[c[0],c[2]]));
const catCount={};TOOLS.forEach(t=>catCount[t.cat]=(catCount[t.cat]||0)+1);
const FEATURED=['pdf-editor','pdf-merge','pdf-compress','photo-editor','image-compress','remove-background','json-formatter','regex-tester','qr-generator','password-generator','word-counter','unit-converter'];
const bySlug=Object.fromEntries(TOOLS.map(t=>[t.slug,t]));

/* ---------- search normalization (Arabic + English) ---------- */
const norm=s=>String(s||'').toLowerCase()
  .replace(/[ً-ٰٟ]/g,'').replace(/[إأآا]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
  .replace(/[-_]/g,' ').replace(/\s+/g,' ').trim().split(' ').map(w=>w.startsWith('ال')&&w.length>3?w.slice(2):w).join(' ');
const AR_SYN=[
 [/compress/,'ضغط تصغير حجم'],[/merge|combine/,'دمج جمع'],[/split/,'تقسيم فصل'],[/convert|to-/,'تحويل'],
 [/resize|scale/,'تصغير تكبير حجم ابعاد'],[/crop/,'قص اقتصاص'],[/rotate|flip/,'تدوير قلب'],
 [/password/,'كلمة سر مرور باسورد'],[/qr|barcode/,'رمز باركود'],[/image|photo|picture/,'صورة صور'],
 [/video/,'فيديو'],[/audio|sound|music|mp3|wav/,'صوت اغنية'],[/text|word|letter/,'نص كلمات حروف'],
 [/calculat|calc/,'حاسبة حساب'],[/color|palette|gradient/,'لون الوان تدرج'],[/background/,'خلفية'],
 [/watermark/,'علامة مائية'],[/sign/,'توقيع'],[/encrypt/,'تشفير'],[/decrypt/,'فك تشفير'],
 [/hash|checksum/,'بصمة تجزئة'],[/random|dice|coin/,'عشوائي قرعة'],[/invoice|receipt|bill/,'فاتورة ايصال'],
 [/unit|length|weight|temperature/,'وحدات قياس تحويل'],[/timer|clock|stopwatch|pomodoro|countdown/,'مؤقت ساعة عد تنازلي'],
 [/calendar|date|age/,'تاريخ تقويم عمر'],[/csv|excel|xlsx|table|spreadsheet/,'جدول بيانات اكسل'],
 [/regex/,'تعبير نمطي'],[/download/,'تنزيل تحميل'],[/upload/,'رفع'],[/editor|edit/,'محرر تعديل'],
 [/generator|generate/,'مولد توليد انشاء'],[/checker|check|validator|validate|test/,'فحص تحقق اختبار'],
 [/format|formatter|beautify|minify/,'تنسيق تجميل تصغير'],[/counter|count/,'عداد عد'],
 [/lock|protect|redact|blur/,'حماية اخفاء تمويه'],[/extract/,'استخراج'],[/remove|delete|eraser/,'ازالة حذف'],
 [/add|insert/,'اضافة'],[/pdf/,'ملف بي دي اف'],[/json/,'جيسون'],[/markdown/,'ماركداون'],
 [/link|url/,'رابط'],[/font/,'خط خطوط'],[/icon|favicon/,'ايقونة'],[/gif/,'متحرك'],
 [/record/,'تسجيل'],[/camera|webcam|screenshot/,'كاميرا لقطة شاشة'],[/zip|archive/,'ارشيف مضغوط'],
 [/loan|interest|salary|tax|budget|discount|percent|price/,'مال قرض فائدة راتب ضريبة خصم نسبة'],
 [/name/,'اسم اسماء'],[/translate|language/,'ترجمة لغة'],[/chart|graph/,'رسم بياني'],
];
const CAT_SYN={Images:'صور صورة',PDF:'ملفات مستندات',Data:'بيانات جداول',Developer:'برمجة مطور كود',Text:'نصوص كتابة',Design:'تصميم الوان',Files:'ملفات',Utilities:'حاسبات ادوات عامة',Business:'اعمال فواتير',Social:'سوشيال ميديا تواصل', 'Privacy & Security':'خصوصية امان تشفير',Media:'وسائط صوت فيديو'};
TOOLS.forEach(t=>{
  let extra=CAT_SYN[t.cat]||'';
  const s=(t.slug+' '+t.title).toLowerCase();
  for(const[r,kw]of AR_SYN)if(r.test(s))extra+=' '+kw;
  t._q=norm(t.title+' '+t.slug+' '+t.cat+' '+(catAr[t.cat]||'')+' '+t.desc+' '+extra);
  /* weighted fields for Core.search.rank; norm() above keeps the existing
     Arabic synonyms + definite-article stripping, Core adds fuzzy ranking */
  t._fields=[{text:norm(t.title),weight:3},{text:norm(t.slug),weight:2},{text:t._q,weight:1}];
});
function searchTools(q,limit){
  const nq=norm(q);if(!nq)return[];
  /* threshold 20 keeps every old substring match (min score 40) while
     dropping weak trigram-only fuzzy noise from the full grid */
  return Core.search.rank(nq,TOOLS,t=>t._fields,limit||30)
    .filter(t=>Core.search.score(nq,t._fields)>=20);
}

/* ---------- chrome: header / footer / theme ---------- */
document.getElementById('logo-icon').innerHTML=ICON('wrench');
document.getElementById('logo-icon-2').innerHTML=ICON('wrench');
document.getElementById('search-btn').innerHTML=ICON('search');
document.getElementById('menu-btn').innerHTML=ICON('menu');
document.getElementById('overlay-search-icon').innerHTML=ICON('search');
document.getElementById('overlay-close').innerHTML=ICON('x');
document.getElementById('tool-count').textContent=TOOLS.length+' أداة';
document.getElementById('year').textContent=new Date().getFullYear();
document.getElementById('footer-cats').innerHTML=CATS.map(c=>
  `<a href="#/cat/${encodeURIComponent(c[0])}">${c[1]}</a>`).join('');
const mobileNav=document.getElementById('mobile-nav');
mobileNav.innerHTML=[['#/','home','الرئيسية'],['#/tools','grid','جميع الأدوات'],['#/categories','shapes','التصنيفات'],['#/about','info','حول الموقع']]
  .map(l=>`<a href="${l[0]}">${ICON(l[1])}${l[2]}</a>`).join('');
const menuBtn=document.getElementById('menu-btn');
menuBtn.addEventListener('click',()=>{
  const open=mobileNav.classList.toggle('open');
  menuBtn.innerHTML=ICON(open?'x':'menu');
  menuBtn.setAttribute('aria-expanded',open);
});
mobileNav.addEventListener('click',e=>{if(e.target.closest('a')){mobileNav.classList.remove('open');menuBtn.innerHTML=ICON('menu');menuBtn.setAttribute('aria-expanded','false');}});

const themeBtn=document.getElementById('theme-btn');
function paintThemeBtn(){
  const dark=document.documentElement.dataset.theme==='dark';
  themeBtn.innerHTML=ICON(dark?'sun':'moon');
  themeBtn.setAttribute('aria-label',dark?'التبديل إلى الوضع الفاتح':'التبديل إلى الوضع الداكن');
  themeBtn.title=dark?'الوضع الفاتح':'الوضع الداكن';
}
paintThemeBtn();
themeBtn.addEventListener('click',()=>{
  const next=document.documentElement.dataset.theme==='dark'?'light':'dark';
  document.documentElement.dataset.theme=next;
  try{localStorage.setItem('adwati-theme',next)}catch(e){}
  paintThemeBtn();
});

/* ---------- cards ---------- */
function card(t){
  return `<a class="card" data-cat="${H.esc(t.cat)}" href="#/tool/${t.slug}" aria-label="${H.esc(t.title)}">
    <span class="card-top"><span class="card-ic">${ICON(toolIcon(t))}</span><span class="go">${ICON('arrow-left')}</span></span>
    <b>${H.esc(t.title)}</b>
    <span class="desc">${H.esc(t.desc)}</span>
    <span class="badge">${H.esc(catAr[t.cat]||t.cat)}</span>
  </a>`;
}
function suggestItem(t){
  return `<a href="#/tool/${t.slug}" data-cat="${H.esc(t.cat)}">
    <span class="s-ic">${ICON(toolIcon(t))}</span>
    <span><b>${H.esc(t.title)}</b><small>${H.esc(t.desc)}</small></span>
    <span class="s-cat">${H.esc(catAr[t.cat]||t.cat)}</span></a>`;
}
function emptyState(title,msg,action){
  return `<div class="empty-state">${ICON('search')}<h3>${title}</h3><p>${msg}</p>${action||''}</div>`;
}

/* ---------- keyboard-navigable suggestion list ---------- */
function wireSuggest(input,box,onPick){
  let sel=-1;
  const items=()=>[...box.querySelectorAll('a')];
  function paint(){items().forEach((a,i)=>a.classList.toggle('sel',i===sel));}
  input.addEventListener('keydown',e=>{
    const list=items();
    if(e.key==='ArrowDown'){e.preventDefault();sel=Math.min(sel+1,list.length-1);paint();list[sel]&&list[sel].scrollIntoView({block:'nearest'});}
    else if(e.key==='ArrowUp'){e.preventDefault();sel=Math.max(sel-1,-1);paint();}
    else if(e.key==='Enter'&&sel>=0&&list[sel]){e.preventDefault();location.hash=list[sel].getAttribute('href');onPick&&onPick();}
    else if(e.key==='Escape'){box.hidden=true;input.blur();}
  });
  input.addEventListener('input',()=>{sel=-1;});
  box.addEventListener('click',()=>onPick&&onPick());
}

/* ---------- home ---------- */
const allState={q:'',cat:'all',sort:'default'};
function filteredTools(){
  let list=TOOLS.slice();
  if(allState.cat!=='all')list=list.filter(t=>t.cat===allState.cat);
  if(allState.q.trim()){
    const hits=new Set(searchTools(allState.q,10000).map(t=>t.slug));
    list=list.filter(t=>hits.has(t.slug));
  }
  if(allState.sort==='alpha')list.sort((a,b)=>a.title.localeCompare(b.title));
  else if(allState.sort==='cat')list.sort((a,b)=>CATS.findIndex(c=>c[0]===a.cat)-CATS.findIndex(c=>c[0]===b.cat)||a.title.localeCompare(b.title));
  else if(allState.sort==='featured')list.sort((a,b)=>{
    const ia=FEATURED.indexOf(a.slug),ib=FEATURED.indexOf(b.slug);
    return (ia<0?999:ia)-(ib<0?999:ib);
  });
  return list;
}
function renderAllGrid(){
  const grid=document.getElementById('all-grid');
  if(!grid)return;
  const list=filteredTools();
  document.getElementById('results-count').innerHTML='عرض <b>'+list.length+'</b> من '+TOOLS.length+' أداة';
  grid.innerHTML=list.length?list.map(card).join(''):
    emptyState('لا توجد نتائج مطابقة','جرّب كلمة بحث مختلفة أو غيّر التصنيف المحدد.',
      '<button class="btn ghost" id="reset-filters" type="button">إعادة تعيين الفلاتر</button>');
  const rb=document.getElementById('reset-filters');
  if(rb)rb.addEventListener('click',()=>{
    allState.q='';allState.cat='all';
    document.getElementById('all-search').value='';
    document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('active',c.dataset.cat==='all'));
    renderAllGrid();
  });
}
function home(scrollTo){
  document.title='أدواتي — كل أدواتك الرقمية في مكان واحد';
  const featured=FEATURED.map(s=>bySlug[s]).filter(Boolean);
  app.innerHTML=`
  <section class="hero">
    <span class="hero-badge">${ICON('sparkles')} ${TOOLS.length} أداة مجانية في مكان واحد</span>
    <h1>كل أدواتك الرقمية<br><span class="grad">في مكان واحد</span></h1>
    <p>اكتشف مجموعة متكاملة من الأدوات الذكية التي تساعدك على إنجاز مهامك اليومية بسهولة وسرعة، دون تعقيد ودون الحاجة إلى تثبيت برامج.</p>
    <div class="search-box">
      <div class="search-field">
        ${ICON('search')}
        <input id="hero-search" type="search" placeholder="ابحث عن أداة… مثل تحويل PDF أو JSON أو ضغط الصور" autocomplete="off" aria-label="بحث عن أداة">
        <button class="search-clear" id="hero-clear" type="button" aria-label="مسح البحث">${ICON('x')}</button>
        <span class="kbd">Ctrl K</span>
      </div>
      <div class="suggest" id="hero-suggest" hidden role="listbox" aria-label="اقتراحات البحث"></div>
    </div>
    <div class="hero-points">
      <span>${ICON('check')} أدوات مجانية بالكامل</span>
      <span>${ICON('shield-check')} معالجة محلية داخل متصفحك</span>
      <span>${ICON('lock')} بدون رفع ملفات إلى السيرفر</span>
      <span>${ICON('zap')} بدون حساب أو تسجيل</span>
    </div>
  </section>

  <div class="container">
    <section class="section reveal" aria-labelledby="featured-h">
      <div class="section-head">
        <div><h2 id="featured-h">${ICON('sparkles')} أدوات تستحق التجربة</h2>
        <p>مجموعة من الأدوات التي تساعدك على إنجاز مهامك بسرعة.</p></div>
        <a class="section-link" href="#/tools">عرض جميع الأدوات ${ICON('arrow-left')}</a>
      </div>
      <div class="grid">${featured.map(card).join('')}</div>
    </section>

    <section class="section reveal" id="categories" aria-labelledby="cats-h">
      <div class="section-head">
        <div><h2 id="cats-h">${ICON('shapes')} تصنيفات الأدوات</h2>
        <p>تصفح الأدوات حسب نوع المهمة التي تريد إنجازها.</p></div>
      </div>
      <div class="cat-grid">
        ${CATS.map(c=>`<a class="cat-card" data-cat="${H.esc(c[0])}" href="#/cat/${encodeURIComponent(c[0])}">
          <span class="card-ic">${ICON(CAT_ICON[c[0]])}</span>
          <span><b>${c[1]}</b><small>${catDesc[c[0]]} — ${catCount[c[0]]||0} أداة</small></span>
          <span class="go">${ICON('chevron-left')}</span></a>`).join('')}
      </div>
    </section>

    <section class="section reveal" id="all-tools" aria-labelledby="all-h">
      <div class="section-head">
        <div><h2 id="all-h">${ICON('grid')} جميع الأدوات</h2>
        <p>تصفح جميع الأدوات المتاحة واختر ما تحتاج إليه.</p></div>
        <span class="results-count" id="results-count"></span>
      </div>
      <div class="toolbar">
        <div class="toolbar-row">
          <div class="toolbar-search">${ICON('search')}
            <input id="all-search" type="search" placeholder="ابحث باسم الأداة أو وظيفتها…" autocomplete="off" aria-label="بحث في جميع الأدوات">
          </div>
          <label class="sort-wrap">ترتيب:
            <select id="sort-select" aria-label="ترتيب الأدوات">
              <option value="default">الافتراضي</option>
              <option value="featured">المميزة أولًا</option>
              <option value="alpha">أبجديًا</option>
              <option value="cat">حسب التصنيف</option>
            </select>
          </label>
        </div>
        <div class="chips" role="group" aria-label="فلترة حسب التصنيف">
          <button class="chip${allState.cat==='all'?' active':''}" data-cat="all" type="button">${ICON('grid')} الكل <span class="n">${TOOLS.length}</span></button>
          ${CATS.map(c=>`<button class="chip${allState.cat===c[0]?' active':''}" data-cat="${H.esc(c[0])}" type="button">${ICON(CAT_ICON[c[0]])} ${c[1]} <span class="n">${catCount[c[0]]||0}</span></button>`).join('')}
        </div>
      </div>
      <div class="grid" id="all-grid"></div>
    </section>

    <section class="privacy reveal" id="about" aria-labelledby="privacy-h">
      <span class="privacy-ic">${ICON('shield-check')}</span>
      <div>
        <h2 id="privacy-h">خصوصيتك أولويتنا</h2>
        <p>صُممت أدواتنا لتعمل محليًا داخل متصفحك، مما يساعد على إبقاء ملفاتك على جهازك دون الحاجة إلى رفعها إلى خوادم خارجية. أدواتي منصة عربية تجمع ${TOOLS.length} أداة للصور وPDF والبيانات والنصوص والمطورين والوسائط وغيرها، وكلها مجانية ودون حساب.</p>
        <div class="privacy-points">
          <span>${ICON('check')} معالجة محلية بالكامل</span>
          <span>${ICON('check')} لا تتبع ولا ملفات تعريف إعلانية</span>
          <span>${ICON('check')} يعمل دون اتصال بعد التحميل</span>
        </div>
      </div>
    </section>
  </div>`;

  /* hero search */
  const hs=document.getElementById('hero-search'),sg=document.getElementById('hero-suggest'),hc=document.getElementById('hero-clear');
  hs.addEventListener('input',()=>{
    const q=hs.value.trim();
    hc.classList.toggle('show',!!q);
    if(q.length<1){sg.hidden=true;return;}
    const res=searchTools(q,12);
    sg.innerHTML=res.length?res.map(suggestItem).join(''):
      '<div class="suggest-empty">لا توجد أدوات مطابقة لبحثك. جرّب كلمة أخرى.</div>';
    sg.hidden=false;
  });
  hs.addEventListener('focus',()=>{if(hs.value.trim()&&sg.innerHTML)sg.hidden=false;});
  hc.addEventListener('click',()=>{hs.value='';hc.classList.remove('show');sg.hidden=true;hs.focus();});
  wireSuggest(hs,sg,()=>{sg.hidden=true;});
  document.addEventListener('click',e=>{if(!e.target.closest('.search-box'))sg.hidden=true;});

  /* all-tools controls */
  const as=document.getElementById('all-search');
  as.value=allState.q;
  let debounce;
  as.addEventListener('input',()=>{clearTimeout(debounce);debounce=setTimeout(()=>{allState.q=as.value;renderAllGrid();},120);});
  const ss=document.getElementById('sort-select');
  ss.value=allState.sort;
  ss.addEventListener('change',()=>{allState.sort=ss.value;renderAllGrid();});
  document.querySelectorAll('.chip').forEach(ch=>ch.addEventListener('click',()=>{
    allState.cat=ch.dataset.cat;
    document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('active',c===ch));
    renderAllGrid();
  }));
  renderAllGrid();

  if(scrollTo){
    const el=document.getElementById(scrollTo);
    if(el)requestAnimationFrame(()=>el.scrollIntoView({behavior:'smooth',block:'start'}));
  }else window.scrollTo(0,0);
}

/* ---------- category page ---------- */
function catPage(cat){
  const meta=CATS.find(c=>c[0]===cat);
  const list=TOOLS.filter(t=>t.cat===cat);
  if(!meta||!list.length){
    app.innerHTML=`<div class="container page">${emptyState('التصنيف غير موجود','ربما تم نقل هذا التصنيف أو حذفه.','<a class="btn ghost" href="#/">العودة إلى الرئيسية</a>')}</div>`;
    return;
  }
  document.title=meta[1]+' — أدواتي';
  app.innerHTML=`<div class="container page">
    <nav class="breadcrumbs" aria-label="مسار التنقل">
      <a href="#/">الرئيسية</a>${ICON('chevron-left')}
      <a href="#/categories">التصنيفات</a>${ICON('chevron-left')}
      <span class="cur" style="direction:rtl">${meta[1]}</span>
    </nav>
    <div class="cat-hero" data-cat="${H.esc(cat)}">
      <span class="card-ic">${ICON(CAT_ICON[cat])}</span>
      <div><h1>أدوات ${meta[1]}</h1><p>${meta[2]} — ${list.length} أداة تعمل محليًا في متصفحك.</p></div>
    </div>
    <div class="grid">${list.map(card).join('')}</div>
  </div>`;
  window.scrollTo(0,0);
}

/* ---------- tool page ---------- */
function toolPage(slug){
  const t=bySlug[slug];
  if(!t){
    app.innerHTML=`<div class="container page"><div class="panel"><div class="error-state">${ICON('search')}
      <h3>الأداة غير موجودة</h3><p>ربما تم نقل هذه الأداة أو تغيير رابطها.</p>
      <a class="btn" href="#/tools">تصفح جميع الأدوات</a></div></div></div>`;
    return;
  }
  document.title=t.title+' — أدواتي';
  const similar=TOOLS.filter(x=>x.cat===t.cat&&x.slug!==t.slug).slice(0,8);
  app.innerHTML=`<div class="container page">
    <nav class="breadcrumbs" aria-label="مسار التنقل">
      <a href="#/">الرئيسية</a>${ICON('chevron-left')}
      <a href="#/cat/${encodeURIComponent(t.cat)}">${catAr[t.cat]||t.cat}</a>${ICON('chevron-left')}
      <span class="cur">${H.esc(t.title)}</span>
    </nav>
    <div class="tool-head" data-cat="${H.esc(t.cat)}">
      <span class="card-ic">${ICON(toolIcon(t))}</span>
      <div class="tool-head-text">
        <h1>${H.esc(t.title)}</h1>
        <p>${H.esc(t.desc)} — تعمل هذه الأداة محليًا بالكامل، وملفاتك لا تغادر جهازك.</p>
        <div class="tool-meta">
          <span class="badge">${H.esc(catAr[t.cat]||t.cat)}</span>
          <span class="meta-chip">${ICON('shield-check')} معالجة محلية</span>
          <span class="meta-chip">${ICON('zap')} مجانية ودون حساب</span>
        </div>
      </div>
    </div>
    <div class="panel" id="tool-root">
      <div class="loading-state"><span class="spinner" aria-hidden="true"></span><span>جارٍ تجهيز الأداة…</span></div>
    </div>
    ${similar.length?`<section class="section" aria-labelledby="similar-h">
      <div class="section-head"><div><h2 id="similar-h">${ICON('layers')} أدوات مشابهة</h2></div>
      <a class="section-link" href="#/cat/${encodeURIComponent(t.cat)}">كل أدوات ${catAr[t.cat]||t.cat} ${ICON('arrow-left')}</a></div>
      <div class="grid">${similar.map(card).join('')}</div></section>`:''}
  </div>`;
  window.scrollTo(0,0);
  const root=document.getElementById('tool-root');
  requestAnimationFrame(()=>{
    root.innerHTML='';
    const eng=ENGINES[t.kind];
    try{
      if(eng)eng(root,t);
      else root.innerHTML=`<div class="error-state">${ICON('wrench')}<h3>الأداة غير متاحة حاليًا</h3><p>هذه الأداة قيد التجهيز، جرّب أداة مشابهة من الأسفل.</p></div>`;
    }catch(e){
      root.innerHTML=`<div class="error-state">${ICON('info')}<h3>حدث خطأ أثناء تشغيل الأداة</h3><p>${H.esc(e.message||e)}</p></div>`;
    }
  });
}

/* ---------- search overlay ---------- */
const overlay=document.getElementById('search-overlay');
const oInput=document.getElementById('overlay-input');
const oResults=document.getElementById('overlay-results');
function renderOverlay(){
  const q=oInput.value.trim();
  const res=q?searchTools(q,14):FEATURED.map(s=>bySlug[s]).filter(Boolean).slice(0,8);
  oResults.innerHTML=(q?'':'<div class="muted" style="padding:8px 12px 4px;font-weight:600">أدوات مميزة</div>')+
    (res.length?res.map(suggestItem).join(''):'<div class="suggest-empty">لا توجد أدوات مطابقة لبحثك.</div>');
}
function openOverlay(){overlay.hidden=false;oInput.value='';renderOverlay();setTimeout(()=>oInput.focus(),30);}
function closeOverlay(){overlay.hidden=true;}
document.getElementById('search-btn').addEventListener('click',openOverlay);
document.getElementById('overlay-close').addEventListener('click',closeOverlay);
overlay.addEventListener('click',e=>{if(e.target===overlay)closeOverlay();});
oInput.addEventListener('input',renderOverlay);
wireSuggest(oInput,oResults,closeOverlay);
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();overlay.hidden?openOverlay():closeOverlay();}
  else if(e.key==='Escape'&&!overlay.hidden)closeOverlay();
});

/* ---------- router ---------- */
function setActiveNav(key){
  document.querySelectorAll('.main-nav a').forEach(a=>a.classList.toggle('active',a.dataset.nav===key));
}
function route(){
  const h=location.hash||'#/';
  closeOverlay();
  if(h.startsWith('#/tool/')){setActiveNav('tools');toolPage(decodeURIComponent(h.slice(7)));}
  else if(h.startsWith('#/cat/')){setActiveNav('categories');catPage(decodeURIComponent(h.slice(6)));}
  else if(h==='#/tools'){setActiveNav('tools');home('all-tools');}
  else if(h==='#/categories'){setActiveNav('categories');home('categories');}
  else if(h==='#/about'){setActiveNav('about');home('about');}
  else{setActiveNav('home');home();}
}
window.addEventListener('hashchange',route);
route();
window.__ADWATI_READY__=true;
})();
