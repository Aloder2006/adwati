// engines-design.js — ENGINES.design
(function(){
'use strict';
const N=H.num,esc=H.esc;
const kv=rows=>rows.map(r=>`<div style="display:flex;justify-content:space-between;gap:14px;padding:5px 0;border-bottom:1px solid var(--border)"><span style="color:var(--text-2)">${r[0]}</span><b dir="ltr" style="color:var(--text);text-align:left">${r[1]}</b></div>`).join('');

/* ---------- color utils ---------- */
function hexToRgb(hex){hex=hex.replace('#','');
  if(hex.length===3)hex=hex.split('').map(c=>c+c).join('');
  const n=parseInt(hex,16);return{r:(n>>16)&255,g:(n>>8)&255,b:n&255};}
function rgbToHex(r,g,b){return'#'+[r,g,b].map(x=>Math.max(0,Math.min(255,Math.round(x))).toString(16).padStart(2,'0')).join('').toUpperCase();}
function rgbToHsl(r,g,b){r/=255;g/=255;b/=255;
  const max=Math.max(r,g,b),min=Math.min(r,g,b);let h=0,s=0;const l=(max+min)/2;
  if(max!==min){const d=max-min;s=l>0.5?d/(2-max-min):d/(max+min);
    if(max===r)h=(g-b)/d+(g<b?6:0);else if(max===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;}
  return{h:Math.round(h),s:Math.round(s*100),l:Math.round(l*100)};}
function hslToHex(h,s,l){h=((h%360)+360)%360;s/=100;l/=100;
  const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
  let r,g,b;
  if(h<60)[r,g,b]=[c,x,0];else if(h<120)[r,g,b]=[x,c,0];else if(h<180)[r,g,b]=[0,c,x];
  else if(h<240)[r,g,b]=[0,x,c];else if(h<300)[r,g,b]=[x,0,c];else[r,g,b]=[c,0,x];
  return rgbToHex((r+m)*255,(g+m)*255,(b+m)*255);}
function luminance(hex){const{r,g,b}=hexToRgb(hex);
  const f=c=>{c/=255;return c<=0.03928?c/12.92:((c+0.055)/1.055)**2.4};
  return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b);}
function contrastRatio(a,b){const l1=luminance(a),l2=luminance(b);
  return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);}
function mix(hex1,hex2,t){const a=hexToRgb(hex1),b=hexToRgb(hex2);
  return rgbToHex(a.r+(b.r-a.r)*t,a.g+(b.g-a.g)*t,a.b+(b.b-a.b)*t);}
const randHex=()=>'#'+Math.floor(Math.random()*0xffffff).toString(16).padStart(6,'0').toUpperCase();
function swatch(hex,size=76){
  return `<div style="text-align:center;cursor:pointer" data-copy="${hex}">
    <div style="width:${size}px;height:${size}px;border-radius:12px;background:${hex};border:1px solid var(--border)"></div>
    <div class="mono" style="font-size:12.5px;margin-top:4px">${hex}</div></div>`;
}
function wireCopy(container){
  container.querySelectorAll('[data-copy]').forEach(el=>{
    el.onclick=()=>H.copy(el.dataset.copy);});
}
function codeBlock(root,getCode,filename='style.css'){
  const out=H.out();
  const render=()=>{out.innerHTML='<div class="mono" style="white-space:pre-wrap">'+esc(getCode())+'</div>';};
  root.append(H.row(H.btn('نسخ الكود',()=>H.copy(getCode()),'ghost'),
    H.btn('تنزيل',()=>H.downloadText(getCode(),filename),'ghost')),out);
  return render;
}
const previewBox=(height=220)=>H.el(`<div style="height:${height}px;border-radius:14px;border:1px solid var(--border);margin:14px 0;overflow:hidden;display:flex;align-items:center;justify-content:center;transition:all .15s"></div>`);

/* ---------- tools ---------- */
const TOOLS={};

TOOLS['color-tools']=root=>{
  const color=H.color('اللون','#2B7DE0');
  const hexIn=H.text('أو اكتب HEX','#2B7DE0');
  const out=H.out();
  const render=hex=>{
    const{r,g,b}=hexToRgb(hex),hsl=rgbToHsl(r,g,b);
    const max=Math.max(r,g,b),min=Math.min(r,g,b);
    const hsvS=max?Math.round((max-min)/max*100):0,hsvV=Math.round(max/255*100);
    const cmyk=max===255?[0,0,0,0]:[0,0,0,0].map((_,i)=>{
      const k=1-max/255;if(i===3)return Math.round(k*100);
      return Math.round((1-[r,g,b][i]/255-k)/(1-k)*100);});
    const shades=[0,.15,.3,.45,.6,.75,.9].map(t=>mix(hex,'#000000',t));
    const tints=[0,.15,.3,.45,.6,.75,.9].map(t=>mix(hex,'#FFFFFF',t));
    const harmony=(name,angles)=>`<div style="margin-top:12px"><b style="color:var(--text)">${name}</b>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${angles.map(a=>swatch(hslToHex(hsl.h+a,hsl.s,hsl.l),56)).join('')}</div></div>`;
    out.innerHTML=`<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
        <div style="width:110px;height:110px;border-radius:14px;background:${hex};border:1px solid var(--border)"></div>
        <div style="flex:1;min-width:220px">${kv([
          ['HEX',hex.toUpperCase()],['RGB',`rgb(${r}, ${g}, ${b})`],
          ['HSL',`hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`],
          ['HSV',`hsv(${hsl.h}, ${hsvS}%, ${hsvV}%)`],
          ['CMYK',cmyk.join('%, ')+'%'],
          ['التباين مع الأبيض',N(contrastRatio(hex,'#FFFFFF'),2)+':1'],
          ['التباين مع الأسود',N(contrastRatio(hex,'#000000'),2)+':1'],
          ['لون نص مناسب',contrastRatio(hex,'#FFFFFF')>contrastRatio(hex,'#000000')?'أبيض':'أسود']])}</div></div>
      <div style="margin-top:12px"><b style="color:var(--text)">تدرجات غامقة Shades</b>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${shades.map(c=>swatch(c,56)).join('')}</div></div>
      <div style="margin-top:12px"><b style="color:var(--text)">تدرجات فاتحة Tints</b>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${tints.map(c=>swatch(c,56)).join('')}</div></div>
      ${harmony('مكمّلة Complementary',[0,180])}
      ${harmony('ثلاثية Triadic',[0,120,240])}
      ${harmony('متناظرة Analogous',[-30,0,30,60])}
      <p class="muted">اضغط أي لون لنسخه.</p>`;
    wireCopy(out);
  };
  color.addEventListener('input',()=>{hexIn.querySelector('input').value=H.val(color).toUpperCase();render(H.val(color));});
  hexIn.addEventListener('input',()=>{let v=H.val(hexIn).trim();
    if(!v.startsWith('#'))v='#'+v;
    if(/^#[0-9a-fA-F]{6}$/.test(v)){color.querySelector('input').value=v;render(v);}});
  root.append(H.row(color,hexIn),out);render('#2B7DE0');
};

TOOLS['palette-generator']=root=>{
  const base=H.color('اللون الأساسي','#2B7DE0');
  const type=H.select('نوع التناسق',[['analogous','متناظرة'],['complementary','مكمّلة'],
    ['triadic','ثلاثية'],['tetradic','رباعية'],['monochrome','أحادية'],['random','عشوائية']],'analogous');
  const out=H.out();let palette=[];
  const gen=()=>{
    const{r,g,b}=hexToRgb(H.val(base)),{h,s,l}=rgbToHsl(r,g,b),t=H.val(type);
    if(t==='analogous')palette=[-40,-20,0,20,40].map(a=>hslToHex(h+a,s,l));
    else if(t==='complementary')palette=[hslToHex(h,s,l+18),hslToHex(h,s,l),hslToHex(h,s,Math.max(12,l-18)),hslToHex(h+180,s,l),hslToHex(h+180,s,Math.max(12,l-18))];
    else if(t==='triadic')palette=[0,120,240].flatMap(a=>[hslToHex(h+a,s,l),hslToHex(h+a,s,Math.max(14,l-20))]).slice(0,5);
    else if(t==='tetradic')palette=[0,90,180,270].map(a=>hslToHex(h+a,s,l)).concat(hslToHex(h,s,Math.min(88,l+28)));
    else if(t==='monochrome')palette=[16,32,48,64,80].map(ll=>hslToHex(h,s,ll));
    else palette=Array.from({length:5},()=>hslToHex(Math.random()*360,55+Math.random()*35,40+Math.random()*25));
    out.innerHTML=`<div style="display:flex;border-radius:14px;overflow:hidden;border:1px solid var(--border)">
      ${palette.map(c=>`<div data-copy="${c}" style="flex:1;height:170px;background:${c};cursor:pointer;display:flex;align-items:flex-end;justify-content:center;padding-bottom:12px">
        <span class="mono" style="background:rgba(0,0,0,.45);color:#fff;padding:3px 8px;border-radius:6px;font-size:13px">${c}</span></div>`).join('')}
      </div><p class="muted">اضغط أي لون لنسخه.</p>`;
    wireCopy(out);
  };
  const cssVars=()=>':root{\n'+palette.map((c,i)=>`  --color-${i+1}: ${c};`).join('\n')+'\n}';
  [base,type].forEach(f=>f.addEventListener('input',gen));
  root.append(H.row(base,type),
    H.row(H.btn('توليد',()=>{base.querySelector('input').value=randHex();gen();}),
      H.btn('نسخ CSS Variables',()=>H.copy(cssVars()),'ghost'),
      H.btn('نسخ JSON',()=>H.copy(JSON.stringify(palette)),'ghost'),
      H.btn('تنزيل CSS',()=>H.downloadText(cssVars(),'palette.css'),'ghost')),out);
  gen();
};

TOOLS['random-color']=root=>{
  const count=H.number('عدد الألوان',6),out=H.out();
  const gen=()=>{const n=Math.min(48,Math.max(1,H.numVal(count)||1));
    out.innerHTML='<div style="display:flex;flex-wrap:wrap;gap:10px">'+
      Array.from({length:n},()=>swatch(randHex(),92)).join('')+
      '</div><p class="muted">اضغط أي لون لنسخ الكود.</p>';
    wireCopy(out);};
  root.append(H.row(count),H.row(H.btn('ألوان جديدة',gen)),out);gen();
};

TOOLS['contrast-checker']=root=>{
  const fg=H.color('لون النص','#FFFFFF'),bg=H.color('لون الخلفية','#2B7DE0');
  const preview=previewBox(170);const out=H.out();
  const render=()=>{
    const f=H.val(fg),b=H.val(bg),ratio=contrastRatio(f,b);
    preview.style.background=b;
    preview.innerHTML=`<div style="color:${f};text-align:center;padding:16px">
      <div style="font-size:26px;font-weight:800">عنوان تجريبي — Sample Heading</div>
      <div style="font-size:15px;margin-top:8px">نص عادي بحجم طبيعي لاختبار قابلية القراءة على هذه الخلفية.</div></div>`;
    const badge=(label,ok)=>`<span style="padding:4px 12px;border-radius:999px;font-size:13px;font-weight:700;background:${ok?'#14532d':'#5b1a1a'};color:${ok?'#86efac':'#fca5a5'}">${label} ${ok?'✓':'✗'}</span>`;
    let fix='';
    if(ratio<4.5){let c=f;
      for(let i=0;i<40&&contrastRatio(c,b)<4.5;i++)c=mix(c,luminance(b)>0.4?'#000000':'#FFFFFF',0.08);
      fix=`<p class="muted">اقتراح للوصول لمعيار AA: غيّر لون النص إلى <b class="mono" data-copy="${c.toUpperCase()}" style="cursor:pointer;color:var(--text)">${c.toUpperCase()}</b> (اضغط للنسخ) — تباين ${N(contrastRatio(c,b),2)}:1</p>`;}
    out.innerHTML=`<div class="big-num">${N(ratio,2)} : 1</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0">
        ${badge('AA نص عادي (4.5)',ratio>=4.5)}${badge('AA نص كبير (3)',ratio>=3)}
        ${badge('AAA نص عادي (7)',ratio>=7)}${badge('AAA نص كبير (4.5)',ratio>=4.5)}</div>${fix}`;
    wireCopy(out);
  };
  [fg,bg].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(fg,bg,H.btn('⇄ تبديل',()=>{const a=H.val(fg);
    fg.querySelector('input').value=H.val(bg);bg.querySelector('input').value=a;render();},'ghost')),
    preview,out);
  render();
};

TOOLS['gradient-generator']=root=>{
  const type=H.select('النوع',[['linear','خطي Linear'],['radial','دائري Radial'],['conic','مخروطي Conic']],'linear');
  const angle=H.range('الزاوية',0,360,135,1);
  const c1=H.color('لون ١','#2B7DE0'),c2=H.color('لون ٢','#7C3AED'),c3=H.color('لون ٣ (اختياري)','#EC4899');
  const use3=H.check('استخدم لونًا ثالثًا');
  const preview=previewBox(240);
  const css=()=>{
    const colors=[H.val(c1),H.val(c2)];if(use3.querySelector('input').checked)colors.push(H.val(c3));
    const t=H.val(type);
    if(t==='linear')return`linear-gradient(${H.numVal(angle)}deg, ${colors.join(', ')})`;
    if(t==='radial')return`radial-gradient(circle, ${colors.join(', ')})`;
    return`conic-gradient(from ${H.numVal(angle)}deg, ${colors.join(', ')})`;
  };
  const renderCode=codeBlock(root,()=>`background: ${css()};`,'gradient.css');
  const render=()=>{preview.style.background=css();renderCode();};
  const download=async()=>{const canvas=document.createElement('canvas');
    canvas.width=1920;canvas.height=1080;const ctx=canvas.getContext('2d');
    const colors=[H.val(c1),H.val(c2)];if(use3.querySelector('input').checked)colors.push(H.val(c3));
    let grad;
    if(H.val(type)==='radial')grad=ctx.createRadialGradient(960,540,0,960,540,1100);
    else{const a=(H.numVal(angle)-90)*Math.PI/180;
      grad=ctx.createLinearGradient(960-Math.cos(a)*960,540-Math.sin(a)*540,960+Math.cos(a)*960,540+Math.sin(a)*540);}
    colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));
    ctx.fillStyle=grad;ctx.fillRect(0,0,1920,1080);
    H.download(await H.canvasBlob(canvas),'gradient.png');};
  [type,angle,c1,c2,c3,use3].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(type,angle),H.row(c1,c2,c3),use3,preview,
    H.row(H.btn('عشوائي',()=>{[c1,c2,c3].forEach(c=>c.querySelector('input').value=randHex());
        angle.querySelector('input').value=Math.floor(Math.random()*360);
        angle.querySelector('.rv').textContent=angle.querySelector('input').value;render();},'ghost'),
      H.btn('تنزيل PNG 1920×1080',download,'ghost')));
  render();
};

TOOLS['mesh-gradient-generator']=root=>{
  const base=H.color('لون الخلفية','#0B1026');
  const preview=previewBox(280);let blobs=[];
  const gen=()=>{blobs=Array.from({length:5},()=>({
      color:hslToHex(Math.random()*360,75,55),
      x:Math.round(Math.random()*100),y:Math.round(Math.random()*100),
      size:40+Math.round(Math.random()*45)}));
    render();};
  const css=()=>blobs.map(b=>`radial-gradient(at ${b.x}% ${b.y}%, ${b.color} 0px, transparent ${b.size}%)`).join(',\n  ')+`,\n  ${H.val(base)}`;
  const renderCode=codeBlock(root,()=>`background:\n  ${css()};`,'mesh-gradient.css');
  const render=()=>{preview.style.background=css();renderCode();};
  const download=async()=>{const canvas=document.createElement('canvas');
    canvas.width=1920;canvas.height=1080;const ctx=canvas.getContext('2d');
    ctx.fillStyle=H.val(base);ctx.fillRect(0,0,1920,1080);
    blobs.forEach(b=>{const x=b.x/100*1920,y=b.y/100*1080,r=b.size/100*1400;
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,b.color);g.addColorStop(1,'transparent');
      ctx.fillStyle=g;ctx.fillRect(0,0,1920,1080);});
    H.download(await H.canvasBlob(canvas),'mesh-gradient.png');};
  base.addEventListener('input',render);
  root.append(H.row(base),preview,
    H.row(H.btn('توليد جديد',gen),H.btn('تنزيل PNG',download,'ghost')));
  gen();
};

TOOLS['background-generator']=root=>{
  const type=H.select('نوع الخلفية',[['gradient','تدرج'],['dots','نقاط'],['grid','شبكة'],
    ['diagonal','خطوط قطرية'],['checker','مربعات شطرنج'],['solid','لون ثابت']],'gradient');
  const c1=H.color('اللون الأساسي','#0B1026'),c2=H.color('اللون الثاني','#2B7DE0');
  const size=H.range('الحجم / التكرار',8,120,40,1);
  const angle=H.range('الزاوية',0,360,135,1);
  const preview=previewBox(260);
  preview.innerHTML='<div style="color:#fff;font-weight:800;font-size:24px;text-shadow:0 2px 12px rgba(0,0,0,.6)">معاينة الخلفية</div>';
  const css=()=>{const a=H.val(c1),b=H.val(c2),s=H.numVal(size),t=H.val(type);
    switch(t){
      case 'gradient':return`background: linear-gradient(${H.numVal(angle)}deg, ${a}, ${b});`;
      case 'solid':return`background: ${a};`;
      case 'dots':return`background-color: ${a};\nbackground-image: radial-gradient(${b} 2px, transparent 2px);\nbackground-size: ${s}px ${s}px;`;
      case 'grid':return`background-color: ${a};\nbackground-image: linear-gradient(${b}33 1px, transparent 1px), linear-gradient(90deg, ${b}33 1px, transparent 1px);\nbackground-size: ${s}px ${s}px;`;
      case 'diagonal':return`background: repeating-linear-gradient(${H.numVal(angle)}deg, ${a} 0 ${s}px, ${b} ${s}px ${s*2}px);`;
      case 'checker':return`background-color: ${a};\nbackground-image: conic-gradient(${b} 25%, transparent 0 50%, ${b} 0 75%, transparent 0);\nbackground-size: ${s*2}px ${s*2}px;`;
    }};
  const renderCode=codeBlock(root,css,'background.css');
  const baseCss=preview.style.cssText;
  const render=()=>{preview.style.cssText=baseCss+';'+css();renderCode();};
  [type,c1,c2,size,angle].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(type,c1,c2),H.row(size,angle),preview);
  render();
};

TOOLS['border-radius']=root=>{
  const tl=H.range('أعلى يسار',0,200,24),tr=H.range('أعلى يمين',0,200,24),
        br=H.range('أسفل يمين',0,200,24),bl=H.range('أسفل يسار',0,200,24);
  const unit=H.select('الوحدة',[['px','px'],['%','%']],'px');
  const color=H.color('لون العنصر','#2B7DE0');
  const preview=previewBox(240);preview.style.background='#05080B';
  const box=H.el('<div style="width:220px;height:160px;transition:all .12s"></div>');
  preview.append(box);
  const css=()=>`border-radius: ${[tl,tr,br,bl].map(f=>H.numVal(f)+H.val(unit)).join(' ')};`;
  const renderCode=codeBlock(root,css,'border-radius.css');
  const render=()=>{box.style.background=H.val(color);
    box.style.borderRadius=[tl,tr,br,bl].map(f=>H.numVal(f)+H.val(unit)).join(' ');
    renderCode();};
  [tl,tr,br,bl,unit,color].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(tl,tr),H.row(br,bl),H.row(unit,color),preview,
    H.row(H.btn('دائرة كاملة',()=>{[tl,tr,br,bl].forEach(f=>{f.querySelector('input').value=100;f.querySelector('.rv').textContent=100;});
      unit.querySelector('select').value='%';render();},'ghost'),
      H.btn('عشوائي',()=>{[tl,tr,br,bl].forEach(f=>{const v=Math.floor(Math.random()*120);
        f.querySelector('input').value=v;f.querySelector('.rv').textContent=v;});render();},'ghost')));
  render();
};

TOOLS['css-blob-generator']=root=>{
  const c1=H.color('لون ١','#2B7DE0'),c2=H.color('لون ٢','#7C3AED');
  const preview=previewBox(300);preview.style.background='#05080B';
  const blob=H.el('<div style="width:240px;height:240px;transition:all .4s"></div>');
  preview.append(blob);let radius='';
  const gen=()=>{const r=()=>30+Math.floor(Math.random()*45);
    radius=`${r()}% ${100-r()}% ${100-r()}% ${r()}% / ${r()}% ${r()}% ${100-r()}% ${100-r()}%`;
    render();};
  const css=()=>`.blob {\n  width: 300px;\n  height: 300px;\n  background: linear-gradient(135deg, ${H.val(c1)}, ${H.val(c2)});\n  border-radius: ${radius};\n}`;
  const renderCode=codeBlock(root,css,'blob.css');
  const render=()=>{blob.style.background=`linear-gradient(135deg, ${H.val(c1)}, ${H.val(c2)})`;
    blob.style.borderRadius=radius;renderCode();};
  const downloadSvg=()=>{
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${H.val(c1)}"/><stop offset="1" stop-color="${H.val(c2)}"/></linearGradient></defs><path fill="url(#g)" d="M100,10 C150,10 190,50 190,100 C190,150 150,190 100,190 C50,190 10,150 10,100 C10,50 50,10 100,10 Z"/></svg>`;
    H.downloadText(svg,'blob.svg','image/svg+xml');};
  [c1,c2].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(c1,c2),preview,
    H.row(H.btn('شكل جديد',gen),H.btn('تنزيل SVG',downloadSvg,'ghost')));
  gen();
};

TOOLS['css-button-generator']=root=>{
  const text=H.text('نص الزر','اضغط هنا');
  const bg=H.color('لون الخلفية','#2B7DE0'),fg=H.color('لون النص','#FFFFFF');
  const radius=H.range('استدارة الحواف',0,50,12),padX=H.range('حشو أفقي',8,60,28),
        padY=H.range('حشو عمودي',4,30,12),fontSize=H.range('حجم الخط',12,28,16);
  const shadow=H.check('ظل',true),gradient=H.check('تدرج لوني');
  const preview=previewBox(170);preview.style.background='#05080B';
  const btnEl=H.el('<button style="border:0;cursor:pointer;font-family:inherit;font-weight:700;transition:all .15s"></button>');
  preview.append(btnEl);
  const bgCss=()=>gradient.querySelector('input').checked
    ?`linear-gradient(135deg, ${H.val(bg)}, ${mix(H.val(bg),'#000000',0.35)})`:H.val(bg);
  const css=()=>`.btn {\n  background: ${bgCss()};\n  color: ${H.val(fg)};\n  padding: ${H.numVal(padY)}px ${H.numVal(padX)}px;\n  border: none;\n  border-radius: ${H.numVal(radius)}px;\n  font-size: ${H.numVal(fontSize)}px;\n  font-weight: 700;\n  cursor: pointer;\n  transition: transform .15s, box-shadow .15s;${shadow.querySelector('input').checked?`\n  box-shadow: 0 6px 18px ${H.val(bg)}66;`:''}\n}\n.btn:hover {\n  transform: translateY(-2px);${shadow.querySelector('input').checked?`\n  box-shadow: 0 10px 24px ${H.val(bg)}88;`:''}\n}\n.btn:active { transform: translateY(0); }`;
  const renderCode=codeBlock(root,()=>css()+'\n\n<!-- HTML -->\n<button class="btn">'+esc(H.val(text))+'</button>','button.css');
  const render=()=>{btnEl.textContent=H.val(text);
    btnEl.style.cssText=`border:0;cursor:pointer;font-family:inherit;font-weight:700;transition:all .15s;background:${bgCss()};color:${H.val(fg)};padding:${H.numVal(padY)}px ${H.numVal(padX)}px;border-radius:${H.numVal(radius)}px;font-size:${H.numVal(fontSize)}px;${shadow.querySelector('input').checked?`box-shadow:0 6px 18px ${H.val(bg)}66;`:''}`;
    renderCode();};
  [text,bg,fg,radius,padX,padY,fontSize,shadow,gradient].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(text,bg,fg),H.row(radius,padX),H.row(padY,fontSize),
    H.el('<div class="checks"></div>'),preview);
  root.querySelector('.checks').append(shadow,gradient);
  render();
};

TOOLS['css-shadow']=root=>{
  const x=H.range('إزاحة X',-50,50,0),y=H.range('إزاحة Y',-50,50,10),
        blur=H.range('التمويه Blur',0,100,30),spread=H.range('الانتشار Spread',-30,50,0),
        opacity=H.range('الشفافية %',0,100,35);
  const color=H.color('لون الظل','#000000'),inset=H.check('ظل داخلي Inset');
  const preview=previewBox(240);preview.style.background='#0D1218';
  const box=H.el('<div style="width:200px;height:130px;background:#16202B;border-radius:16px;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700">عنصر تجريبي</div>');
  preview.append(box);
  const rgba=()=>{const{r,g,b}=hexToRgb(H.val(color));
    return`rgba(${r}, ${g}, ${b}, ${H.numVal(opacity)/100})`;};
  const css=()=>`box-shadow: ${inset.querySelector('input').checked?'inset ':''}${H.numVal(x)}px ${H.numVal(y)}px ${H.numVal(blur)}px ${H.numVal(spread)}px ${rgba()};`;
  const renderCode=codeBlock(root,css,'shadow.css');
  const render=()=>{box.style.boxShadow=css().replace('box-shadow: ','').replace(';','');renderCode();};
  [x,y,blur,spread,opacity,color,inset].forEach(f=>f.addEventListener('input',render));
  const presets={'ناعم':'0 4px 14px rgba(0,0,0,.25)','عميق':'0 20px 45px rgba(0,0,0,.5)',
    'متوهج':'0 0 32px rgba(43,125,224,.65)','مزدوج':'0 2px 4px rgba(0,0,0,.3), 0 14px 34px rgba(0,0,0,.4)'};
  root.append(H.row(x,y),H.row(blur,spread),H.row(opacity,color),inset,preview,
    H.row(Object.entries(presets).map(([name,val])=>
      H.btn(name,()=>{box.style.boxShadow=val;H.toast('اتطبق: '+name+' — انسخه: '+val);},'ghost'))));
  render();
};

TOOLS['text-shadow-generator']=root=>{
  const text=H.text('النص','ظل النص');
  const x=H.range('إزاحة X',-30,30,3),y=H.range('إزاحة Y',-30,30,3),blur=H.range('التمويه',0,40,6);
  const color=H.color('لون الظل','#2B7DE0'),fg=H.color('لون النص','#FFFFFF');
  const preview=previewBox(190);preview.style.background='#05080B';
  const el=H.el('<div style="font-size:52px;font-weight:800"></div>');
  preview.append(el);
  const css=()=>`text-shadow: ${H.numVal(x)}px ${H.numVal(y)}px ${H.numVal(blur)}px ${H.val(color)};`;
  const renderCode=codeBlock(root,css,'text-shadow.css');
  const render=()=>{el.textContent=H.val(text);el.style.color=H.val(fg);
    el.style.textShadow=css().replace('text-shadow: ','').replace(';','');renderCode();};
  [text,x,y,blur,color,fg].forEach(f=>f.addEventListener('input',render));
  const presets={
    'نيون':()=>{el.style.textShadow=`0 0 6px ${H.val(color)}, 0 0 18px ${H.val(color)}, 0 0 42px ${H.val(color)}`;},
    'ثلاثي الأبعاد':()=>{el.style.textShadow=Array.from({length:6},(_,i)=>`${i+1}px ${i+1}px 0 ${mix(H.val(color),'#000000',i*0.12)}`).join(', ');},
    'ناعم':()=>{el.style.textShadow='0 4px 18px rgba(0,0,0,.55)';}};
  root.append(H.row(text,color,fg),H.row(x,y,blur),preview,
    H.row(Object.keys(presets).map(name=>H.btn(name,()=>{presets[name]();
      H.toast('اتطبق تأثير '+name);},'ghost'))));
  render();
};

TOOLS['glassmorphism-generator']=root=>{
  const blur=H.range('التمويه Blur',0,40,14),opacity=H.range('شفافية الخلفية %',0,60,14),
        radius=H.range('استدارة الحواف',0,48,20),border=H.range('شفافية الحدود %',0,80,30);
  const tint=H.color('لون الزجاج','#FFFFFF');
  const preview=previewBox(300);
  preview.style.background='linear-gradient(135deg,#2B7DE0,#7C3AED 55%,#EC4899)';
  const card=H.el(`<div style="padding:28px 34px;text-align:center;color:#fff;max-width:78%">
    <div style="font-size:24px;font-weight:800;margin-bottom:6px">بطاقة زجاجية</div>
    <div style="opacity:.9;font-size:14.5px">تأثير Glassmorphism بتمويه الخلفية وحدود شفافة</div></div>`);
  preview.append(card);
  const rgba=(hex,a)=>{const{r,g,b}=hexToRgb(hex);return`rgba(${r}, ${g}, ${b}, ${a})`;};
  const css=()=>`.glass {\n  background: ${rgba(H.val(tint),H.numVal(opacity)/100)};\n  backdrop-filter: blur(${H.numVal(blur)}px);\n  -webkit-backdrop-filter: blur(${H.numVal(blur)}px);\n  border: 1px solid ${rgba(H.val(tint),H.numVal(border)/100)};\n  border-radius: ${H.numVal(radius)}px;\n  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.25);\n}`;
  const renderCode=codeBlock(root,css,'glass.css');
  const render=()=>{card.style.background=rgba(H.val(tint),H.numVal(opacity)/100);
    card.style.backdropFilter=`blur(${H.numVal(blur)}px)`;
    card.style.border=`1px solid ${rgba(H.val(tint),H.numVal(border)/100)}`;
    card.style.borderRadius=H.numVal(radius)+'px';
    card.style.boxShadow='0 8px 32px rgba(0,0,0,.25)';
    renderCode();};
  [blur,opacity,radius,border,tint].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(blur,opacity),H.row(radius,border),H.row(tint),preview);
  render();
};

TOOLS['neumorphism-generator']=root=>{
  const bg=H.color('لون الخلفية','#1A2433');
  const radius=H.range('استدارة الحواف',0,60,24),distance=H.range('المسافة',2,40,12),
        blur=H.range('التمويه',0,80,24),intensity=H.range('الشدة %',5,60,28);
  const shape=H.select('الشكل',[['flat','مسطح'],['pressed','مضغوط'],['concave','مقعر'],['convex','محدب']],'flat');
  const preview=previewBox(280);
  const box=H.el('<div style="width:210px;height:150px;display:flex;align-items:center;justify-content:center;color:var(--text);font-weight:700">Neumorphism</div>');
  preview.append(box);
  const shadows=()=>{const base=H.val(bg),t=H.numVal(intensity)/100;
    const dark=mix(base,'#000000',t),light=mix(base,'#FFFFFF',t*0.7);
    const d=H.numVal(distance),b=H.numVal(blur),inset=H.val(shape)==='pressed'?'inset ':'';
    return`${inset}${d}px ${d}px ${b}px ${dark}, ${inset}-${d}px -${d}px ${b}px ${light}`;};
  const bgCss=()=>{const base=H.val(bg);
    if(H.val(shape)==='concave')return`linear-gradient(145deg, ${mix(base,'#000000',0.12)}, ${mix(base,'#FFFFFF',0.1)})`;
    if(H.val(shape)==='convex')return`linear-gradient(145deg, ${mix(base,'#FFFFFF',0.1)}, ${mix(base,'#000000',0.12)})`;
    return base;};
  const css=()=>`.neumorphic {\n  background: ${bgCss()};\n  border-radius: ${H.numVal(radius)}px;\n  box-shadow: ${shadows()};\n}`;
  const renderCode=codeBlock(root,css,'neumorphism.css');
  const render=()=>{preview.style.background=H.val(bg);
    box.style.background=bgCss();box.style.borderRadius=H.numVal(radius)+'px';
    box.style.boxShadow=shadows();renderCode();};
  [bg,radius,distance,blur,intensity,shape].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(bg,shape),H.row(radius,distance),H.row(blur,intensity),preview);
  render();
};

TOOLS['neo-brutalism-generator']=root=>{
  const bg=H.color('لون البطاقة','#FFD02E'),fg=H.color('لون النص','#000000'),
        shadowColor=H.color('لون الظل','#000000');
  const border=H.range('سمك الحدود',1,8,3),offset=H.range('إزاحة الظل',0,24,8),
        radius=H.range('استدارة الحواف',0,32,0);
  const title=H.text('العنوان','Neo-Brutalism');
  const preview=previewBox(280);preview.style.background='#F4F1EA';
  const card=H.el('<div style="padding:24px 28px;max-width:80%"></div>');
  preview.append(card);
  const css=()=>`.brutal-card {\n  background: ${H.val(bg)};\n  color: ${H.val(fg)};\n  border: ${H.numVal(border)}px solid #000;\n  border-radius: ${H.numVal(radius)}px;\n  box-shadow: ${H.numVal(offset)}px ${H.numVal(offset)}px 0 ${H.val(shadowColor)};\n  padding: 24px 28px;\n}`;
  const renderCode=codeBlock(root,css,'neo-brutalism.css');
  const render=()=>{card.innerHTML=`<div style="font-size:26px;font-weight:900">${esc(H.val(title))}</div>
      <p style="margin:8px 0 14px;font-size:14.5px">حدود سميكة، ظل صلب، ألوان صريحة.</p>
      <span style="display:inline-block;background:#fff;color:#000;border:${H.numVal(border)}px solid #000;padding:8px 18px;font-weight:800;box-shadow:${Math.max(2,H.numVal(offset)-3)}px ${Math.max(2,H.numVal(offset)-3)}px 0 #000">زر تجريبي</span>`;
    card.style.background=H.val(bg);card.style.color=H.val(fg);
    card.style.border=`${H.numVal(border)}px solid #000`;
    card.style.borderRadius=H.numVal(radius)+'px';
    card.style.boxShadow=`${H.numVal(offset)}px ${H.numVal(offset)}px 0 ${H.val(shadowColor)}`;
    renderCode();};
  [bg,fg,shadowColor,border,offset,radius,title].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(title,bg,fg),H.row(shadowColor,border),H.row(offset,radius),preview);
  render();
};

function noiseSvgUri(freq,octaves,opacity){
  const svg=`<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='${octaves}' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='${opacity}'/></svg>`;
  return `url("data:image/svg+xml,${svg.replace(/#/g,'%23')}")`;
}
TOOLS['css-noise-generator']=root=>{
  const freq=H.range('خشونة الضجيج ×100',10,200,80),octaves=H.range('طبقات التفاصيل',1,6,3),
        opacity=H.range('الشفافية %',5,100,55);
  const bg=H.color('لون الخلفية','#0B0F14');
  const preview=previewBox(260);
  preview.innerHTML='<div style="color:#fff;font-weight:800;font-size:24px">ملمس ضجيج فوق الخلفية</div>';
  const css=()=>`.noise {\n  background-color: ${H.val(bg)};\n  background-image: ${noiseSvgUri(H.numVal(freq)/100,H.numVal(octaves),H.numVal(opacity)/100)};\n}`;
  const renderCode=codeBlock(root,css,'noise.css');
  const render=()=>{preview.style.backgroundColor=H.val(bg);
    preview.style.backgroundImage=noiseSvgUri(H.numVal(freq)/100,H.numVal(octaves),H.numVal(opacity)/100);
    renderCode();};
  [freq,octaves,opacity,bg].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(freq,octaves),H.row(opacity,bg),preview);
  render();
};
TOOLS['noise-generator']=TOOLS['css-noise-generator'];

TOOLS['noise-texture-generator']=root=>{
  const size=H.select('حجم الصورة',[['256','256×256'],['512','512×512'],['1024','1024×1024']],'512');
  const grain=H.range('حجم الحبيبات',1,8,1),opacity=H.range('قوة الضجيج %',10,100,70);
  const bg=H.color('لون الأساس','#10161F');
  const colored=H.check('ضجيج ملون');
  const canvas=document.createElement('canvas');canvas.className='preview';
  canvas.style.maxWidth='320px';
  const gen=()=>{const s=+H.val(size),g=H.numVal(grain);
    canvas.width=s;canvas.height=s;const ctx=canvas.getContext('2d');
    ctx.fillStyle=H.val(bg);ctx.fillRect(0,0,s,s);
    const img=ctx.createImageData(s,s),alpha=H.numVal(opacity)/100*255;
    for(let y=0;y<s;y++)for(let x=0;x<s;x++){
      const i=(y*s+x)*4;
      if(colored.querySelector('input').checked){
        img.data[i]=Math.random()*255;img.data[i+1]=Math.random()*255;img.data[i+2]=Math.random()*255;
      }else{const v=Math.random()*255;img.data[i]=img.data[i+1]=img.data[i+2]=v;}
      img.data[i+3]=alpha;
      if(g>1&&x%g!==0){const p=(y*s+x-(x%g))*4;
        img.data[i]=img.data[p];img.data[i+1]=img.data[p+1];img.data[i+2]=img.data[p+2];}
    }
    const tmp=document.createElement('canvas');tmp.width=s;tmp.height=s;
    tmp.getContext('2d').putImageData(img,0,0);
    ctx.drawImage(tmp,0,0);};
  [size,grain,opacity,bg,colored].forEach(f=>f.addEventListener('input',gen));
  root.append(H.row(size,grain),H.row(opacity,bg),colored,
    H.el('<div style="margin:14px 0"></div>'));
  root.lastElementChild.append(canvas);
  root.append(H.row(H.btn('توليد جديد',gen),
    H.btn('تنزيل PNG',async()=>H.download(await H.canvasBlob(canvas),'noise-texture.png'),'ghost')));
  gen();
};

TOOLS['css-pattern-generator']=root=>{
  const type=H.select('النقشة',[['dots','نقاط'],['grid','شبكة'],['diagonal','قطرية'],
    ['checker','شطرنج'],['zigzag','زجزاج'],['cross','صلبان']],'dots');
  const bg=H.color('الخلفية','#0B1026'),fg=H.color('لون النقشة','#2B7DE0');
  const size=H.range('الحجم',10,90,36);
  const preview=previewBox(260);
  const css=()=>{const a=H.val(bg),b=H.val(fg),s=H.numVal(size);
    switch(H.val(type)){
      case 'dots':return`background-color: ${a};\nbackground-image: radial-gradient(${b} 18%, transparent 19%);\nbackground-size: ${s}px ${s}px;`;
      case 'grid':return`background-color: ${a};\nbackground-image: linear-gradient(${b}55 1.5px, transparent 1.5px), linear-gradient(90deg, ${b}55 1.5px, transparent 1.5px);\nbackground-size: ${s}px ${s}px;`;
      case 'diagonal':return`background: repeating-linear-gradient(45deg, ${a} 0 ${s/2}px, ${b} ${s/2}px ${s}px);`;
      case 'checker':return`background-color: ${a};\nbackground-image: conic-gradient(${b} 25%, transparent 0 50%, ${b} 0 75%, transparent 0);\nbackground-size: ${s*2}px ${s*2}px;`;
      case 'zigzag':return`background-color: ${a};\nbackground-image: linear-gradient(135deg, ${b} 25%, transparent 25%), linear-gradient(225deg, ${b} 25%, transparent 25%), linear-gradient(45deg, ${b} 25%, transparent 25%), linear-gradient(315deg, ${b} 25%, transparent 25%);\nbackground-size: ${s}px ${s}px;`;
      case 'cross':return`background-color: ${a};\nbackground-image: radial-gradient(circle, ${b} 2px, transparent 2.5px), radial-gradient(circle, ${b} 2px, transparent 2.5px);\nbackground-size: ${s}px ${s}px;\nbackground-position: 0 0, ${s/2}px ${s/2}px;`;
    }};
  const renderCode=codeBlock(root,css,'pattern.css');
  const baseCss=preview.style.cssText;
  const render=()=>{preview.style.cssText=baseCss+';'+css();renderCode();};
  [type,bg,fg,size].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(type,bg,fg),H.row(size),preview);
  render();
};

TOOLS['pattern-generator']=root=>{
  const type=H.select('الشكل',[['circles','دوائر'],['triangles','مثلثات'],['squares','مربعات'],
    ['lines','خطوط'],['waves','موجات'],['stars','نجوم']],'circles');
  const bg=H.color('الخلفية','#0B1026'),fg=H.color('لون الشكل','#2B7DE0');
  const size=H.range('حجم الخلية',24,120,56);
  const preview=previewBox(280);
  const shape=(t,s,c)=>{const h=s/2;
    switch(t){
      case 'circles':return`<circle cx='${h}' cy='${h}' r='${s*0.28}' fill='${c}'/>`;
      case 'triangles':return`<polygon points='${h},${s*0.18} ${s*0.82},${s*0.82} ${s*0.18},${s*0.82}' fill='${c}'/>`;
      case 'squares':return`<rect x='${s*0.24}' y='${s*0.24}' width='${s*0.52}' height='${s*0.52}' fill='${c}' transform='rotate(45 ${h} ${h})'/>`;
      case 'lines':return`<rect x='0' y='${h-2}' width='${s}' height='4' fill='${c}'/>`;
      case 'waves':return`<path d='M0 ${h} Q ${s*0.25} ${h-s*0.3} ${h} ${h} T ${s} ${h}' stroke='${c}' stroke-width='4' fill='none'/>`;
      case 'stars':return`<polygon points='${h},${s*0.12} ${h+s*0.09},${h-s*0.09} ${s*0.88},${h-s*0.09} ${h+s*0.15},${h+s*0.06} ${h+s*0.22},${s*0.88} ${h},${h+s*0.2} ${h-s*0.22},${s*0.88} ${h-s*0.15},${h+s*0.06} ${s*0.12},${h-s*0.09} ${h-s*0.09},${h-s*0.09}' fill='${c}'/>`;
    }};
  const svgTile=()=>{const s=H.numVal(size);
    return`<svg xmlns='http://www.w3.org/2000/svg' width='${s}' height='${s}'><rect width='${s}' height='${s}' fill='${H.val(bg)}'/>${shape(H.val(type),s,H.val(fg))}</svg>`;};
  const css=()=>`background-color: ${H.val(bg)};\nbackground-image: url("data:image/svg+xml,${encodeURIComponent(svgTile())}");`;
  const renderCode=codeBlock(root,css,'pattern.css');
  const render=()=>{preview.style.backgroundColor=H.val(bg);
    preview.style.backgroundImage=`url("data:image/svg+xml,${encodeURIComponent(svgTile())}")`;
    renderCode();};
  [type,bg,fg,size].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(type,bg,fg),H.row(size),preview,
    H.row(H.btn('تنزيل بلاطة SVG',()=>H.downloadText(svgTile(),'pattern-tile.svg','image/svg+xml'),'ghost')));
  render();
};

TOOLS['clamp-generator']=root=>{
  const minV=H.number('القيمة الدنيا (px)',16),maxV=H.number('القيمة القصوى (px)',48),
        minW=H.number('أصغر عرض شاشة (px)',360),maxW=H.number('أكبر عرض شاشة (px)',1440);
  const prop=H.select('الخاصية',[['font-size','font-size'],['padding','padding'],['margin','margin'],
    ['width','width'],['gap','gap'],['height','height']],'font-size');
  const preview=previewBox(150);preview.style.background='#05080B';
  preview.innerHTML='<div style="color:#fff;font-weight:800">نص معاينة مرن</div>';
  const clampVal=()=>{const span=(H.numVal(maxW)-H.numVal(minW))||1;
    const slope=(H.numVal(maxV)-H.numVal(minV))/span;
    const intercept=H.numVal(minV)-slope*H.numVal(minW);
    return`clamp(${(H.numVal(minV)/16).toFixed(3)}rem, ${(intercept/16).toFixed(3)}rem + ${(slope*100).toFixed(3)}vw, ${(H.numVal(maxV)/16).toFixed(3)}rem)`;};
  const renderCode=codeBlock(root,()=>`${H.val(prop)}: ${clampVal()};`,'clamp.css');
  const render=()=>{const el=preview.firstElementChild;
    if(H.val(prop)==='font-size')el.style.fontSize=clampVal();
    renderCode();};
  [minV,maxV,minW,maxW,prop].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(minV,maxV),H.row(minW,maxW),H.row(prop),preview,
    H.el('<p class="muted">جرّب تغيير عرض نافذة المتصفح لتشاهد القيمة تتدرج بسلاسة بين الحدين.</p>'));
  render();
};

TOOLS['type-scale']=root=>{
  const base=H.number('حجم الخط الأساسي (px)',16);
  const ratio=H.select('نسبة التدرج',[['1.125','1.125 — Major Second'],['1.2','1.2 — Minor Third'],
    ['1.25','1.25 — Major Third'],['1.333','1.333 — Perfect Fourth'],['1.5','1.5 — Perfect Fifth'],
    ['1.618','1.618 — Golden Ratio']],'1.25');
  const out=H.out();
  const names=['h6 / صغير','h5','h4','h3','h2','h1','عرض Display'];
  const render=()=>{const b=H.numVal(base)||16,r=parseFloat(H.val(ratio));
    const sizes=names.map((_,i)=>b*r**(i-1));
    out.innerHTML=sizes.map((s,i)=>`<div style="display:flex;align-items:baseline;gap:16px;padding:6px 0;border-bottom:1px solid var(--border);overflow:hidden">
        <span class="mono muted" style="width:170px;flex-shrink:0">${names[i]} · ${N(s,1)}px · ${N(s/16,3)}rem</span>
        <span style="font-size:${Math.min(s,64)}px;font-weight:700;color:var(--text);white-space:nowrap">عنوان تجريبي Aa</span></div>`).reverse().join('')+
      `<div class="mono" style="margin-top:12px;white-space:pre-wrap">:root{\n${sizes.map((s,i)=>`  --text-${i}: ${N(s/16,3)}rem;`).join('\n')}\n}</div>`;
  };
  [base,ratio].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(base,ratio),
    H.row(H.btn('نسخ CSS Variables',()=>{
      const b=H.numVal(base)||16,r=parseFloat(H.val(ratio));
      H.copy(':root{\n'+names.map((_,i)=>`  --text-${i}: ${N(b*r**(i-1)/16,3)}rem;`).join('\n')+'\n}');},'ghost')),out);
  render();
};

TOOLS['color-extractor']=root=>{
  const count=H.number('عدد الألوان',8);
  const out=H.out();let lastImg=null;
  const extract=img=>{
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,160/img.width);
    canvas.width=Math.max(1,img.width*scale);canvas.height=Math.max(1,img.height*scale);
    const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const buckets={};
    for(let i=0;i<data.length;i+=16){
      if(data[i+3]<128)continue;
      const key=[data[i],data[i+1],data[i+2]].map(v=>v>>5).join(',');
      if(!buckets[key])buckets[key]={n:0,r:0,g:0,b:0};
      const bk=buckets[key];bk.n++;bk.r+=data[i];bk.g+=data[i+1];bk.b+=data[i+2];
    }
    const colors=Object.values(buckets).sort((a,b)=>b.n-a.n)
      .slice(0,Math.min(24,Math.max(2,H.numVal(count)||8)))
      .map(bk=>rgbToHex(bk.r/bk.n,bk.g/bk.n,bk.b/bk.n));
    out.innerHTML=`<img class="preview" src="${canvas.toDataURL('image/png')}" style="max-height:240px;margin-bottom:14px">
      <div style="display:flex;flex-wrap:wrap;gap:10px">${colors.map(c=>swatch(c,84)).join('')}</div>
      <p class="muted">اضغط أي لون لنسخه.</p>
      <div class="mono" style="margin-top:8px">:root{ ${colors.map((c,i)=>`--c${i+1}: ${c};`).join(' ')} }</div>`;
    wireCopy(out);
    out.dataset.colors=JSON.stringify(colors);
  };
  const drop=H.drop('image/*',false,'اسحب صورة هنا لاستخراج ألوانها',async files=>{
    try{Core.validate.file(files[0]);
      const type=await Core.files.detectFile(files[0]);
      if(!['png','jpeg','gif','webp','bmp','xml/svg','unknown'].includes(type))
        throw new Error('الملف مش صورة فعليًا (المحتوى: '+type+')');
      lastImg=await H.loadImage(files[0]);extract(lastImg);
    }catch(e){out.innerHTML='<span class="err">'+esc(e.message)+'</span>'}});
  count.addEventListener('input',()=>{if(lastImg)extract(lastImg);});
  root.append(H.row(count),drop,
    H.row(H.btn('نسخ CSS Variables',()=>{const colors=JSON.parse(out.dataset.colors||'[]');
      if(colors.length)H.copy(':root{\n'+colors.map((c,i)=>`  --c${i+1}: ${c};`).join('\n')+'\n}');},'ghost')),out);
};

const BLIND_MATRICES={
  protanopia:[0.567,0.433,0, 0.558,0.442,0, 0,0.242,0.758],
  deuteranopia:[0.625,0.375,0, 0.7,0.3,0, 0,0.3,0.7],
  tritanopia:[0.95,0.05,0, 0,0.433,0.567, 0,0.475,0.525],
  achromatopsia:[0.299,0.587,0.114, 0.299,0.587,0.114, 0.299,0.587,0.114],
};
function simulateBlind(hex,type){
  const{r,g,b}=hexToRgb(hex),m=BLIND_MATRICES[type];
  return rgbToHex(m[0]*r+m[1]*g+m[2]*b, m[3]*r+m[4]*g+m[5]*b, m[6]*r+m[7]*g+m[8]*b);
}
TOOLS['color-blindness-simulator']=root=>{
  const type=H.select('نوع عمى الألوان',[['protanopia','Protanopia — لا أحمر'],
    ['deuteranopia','Deuteranopia — لا أخضر'],['tritanopia','Tritanopia — لا أزرق'],
    ['achromatopsia','Achromatopsia — أبيض وأسود']],'deuteranopia');
  const palette=['#E05252','#F59E0B','#FACC15','#22C55E','#14B8A6','#2B7DE0','#7C3AED','#EC4899'];
  const out=H.out();let img=null;
  const canvas=document.createElement('canvas');canvas.className='preview';canvas.style.maxWidth='100%';
  const render=()=>{
    const t=H.val(type);
    out.innerHTML=`<div style="display:flex;gap:8px;flex-wrap:wrap">${palette.map(c=>swatch(c,64)).join('')}</div>
      <div style="text-align:center;color:var(--text-2);margin:8px 0">↓ كما يراها المصاب ↓</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${palette.map(c=>swatch(simulateBlind(c,t),64)).join('')}</div>
      <div style="margin-top:16px;height:44px;border-radius:10px;background:linear-gradient(90deg,${palette.join(',')})"></div>
      <div style="margin-top:8px;height:44px;border-radius:10px;background:linear-gradient(90deg,${palette.map(c=>simulateBlind(c,t)).join(',')})"></div>`;
    wireCopy(out);
    if(img){const scale=Math.min(1,720/img.width);
      canvas.width=img.width*scale;canvas.height=img.height*scale;
      const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const id=ctx.getImageData(0,0,canvas.width,canvas.height),d=id.data,m=BLIND_MATRICES[t];
      for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];
        d[i]=m[0]*r+m[1]*g+m[2]*b;d[i+1]=m[3]*r+m[4]*g+m[5]*b;d[i+2]=m[6]*r+m[7]*g+m[8]*b;}
      ctx.putImageData(id,0,0);}
  };
  const drop=H.drop('image/*',false,'أو اسحب صورة لمحاكاتها',async files=>{
    try{img=await H.loadImage(files[0]);render()}
    catch(e){H.toast(e.message)}});
  type.addEventListener('change',render);
  root.append(H.row(type),out,drop,H.el('<div style="margin-top:14px"></div>'));
  root.lastElementChild.append(canvas);
  render();
};

TOOLS['duotone-generator']=root=>{
  const dark=H.color('لون الظلال','#0B1026'),light=H.color('لون الإضاءة','#7DD3FC');
  const contrast=H.range('التباين',50,200,100);
  const canvas=document.createElement('canvas');canvas.className='preview';canvas.style.maxWidth='100%';
  let img=null;
  const render=()=>{
    const w=img?Math.min(900,img.width):900,h=img?Math.round(w*img.height/img.width):560;
    canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');
    if(img)ctx.drawImage(img,0,0,w,h);
    else{const g=ctx.createLinearGradient(0,0,w,h);
      g.addColorStop(0,'#111');g.addColorStop(.5,'#888');g.addColorStop(1,'#eee');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(w*0.72,h*0.3,90,0,7);ctx.fill();
      ctx.fillStyle='#222';ctx.beginPath();ctx.arc(w*0.3,h*0.72,130,0,7);ctx.fill();}
    const id=ctx.getImageData(0,0,w,h),d=id.data;
    const dk=hexToRgb(H.val(dark)),lt=hexToRgb(H.val(light)),c=H.numVal(contrast)/100;
    for(let i=0;i<d.length;i+=4){
      let lum=(0.299*d[i]+0.587*d[i+1]+0.114*d[i+2])/255;
      lum=Math.min(1,Math.max(0,(lum-0.5)*c+0.5));
      d[i]=dk.r+(lt.r-dk.r)*lum;d[i+1]=dk.g+(lt.g-dk.g)*lum;d[i+2]=dk.b+(lt.b-dk.b)*lum;}
    ctx.putImageData(id,0,0);
  };
  const drop=H.drop('image/*',false,'اسحب صورة لتحويلها Duotone (أو جرّب المثال)',async files=>{
    try{img=await H.loadImage(files[0]);render()}
    catch(e){H.toast(e.message)}});
  [dark,light,contrast].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(dark,light,contrast),drop,H.el('<div style="margin:14px 0"></div>'));
  root.lastElementChild.append(canvas);
  root.append(H.row(H.btn('تنزيل PNG',async()=>H.download(await H.canvasBlob(canvas),'duotone.png')),
    H.btn('ألوان عشوائية',()=>{dark.querySelector('input').value=hslToHex(Math.random()*360,70,12);
      light.querySelector('input').value=hslToHex(Math.random()*360,85,75);render();},'ghost')));
  render();
};

TOOLS['halftone-generator']=root=>{
  const dot=H.range('حجم النقطة',4,24,9),fg=H.color('لون النقاط','#2B7DE0'),
        bg=H.color('الخلفية','#05080B');
  const canvas=document.createElement('canvas');canvas.className='preview';canvas.style.maxWidth='100%';
  let img=null;
  const render=()=>{
    const w=img?Math.min(900,img.width):900,h=img?Math.round(w*img.height/img.width):560;
    const src=document.createElement('canvas');src.width=w;src.height=h;
    const sctx=src.getContext('2d');
    if(img)sctx.drawImage(img,0,0,w,h);
    else{const g=sctx.createRadialGradient(w/2,h/2,40,w/2,h/2,w/1.6);
      g.addColorStop(0,'#fff');g.addColorStop(1,'#000');
      sctx.fillStyle=g;sctx.fillRect(0,0,w,h);}
    const data=sctx.getImageData(0,0,w,h).data;
    canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');
    ctx.fillStyle=H.val(bg);ctx.fillRect(0,0,w,h);
    ctx.fillStyle=H.val(fg);
    const step=H.numVal(dot);
    for(let y=step/2;y<h;y+=step)for(let x=step/2;x<w;x+=step){
      const i=(Math.floor(y)*w+Math.floor(x))*4;
      const lum=(0.299*data[i]+0.587*data[i+1]+0.114*data[i+2])/255;
      const r=lum*step*0.62;
      if(r>0.4){ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();}
    }
  };
  const drop=H.drop('image/*',false,'اسحب صورة لتحويلها Halftone (أو جرّب المثال)',async files=>{
    try{img=await H.loadImage(files[0]);render()}
    catch(e){H.toast(e.message)}});
  [dot,fg,bg].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(dot,fg,bg),drop,H.el('<div style="margin:14px 0"></div>'));
  root.lastElementChild.append(canvas);
  root.append(H.row(H.btn('تنزيل PNG',async()=>H.download(await H.canvasBlob(canvas),'halftone.png'))));
  render();
};

TOOLS['placeholder-image']=root=>{
  const w=H.number('العرض',800),h=H.number('الارتفاع',450);
  const bg=H.color('لون الخلفية','#1C242E'),fg=H.color('لون النص','#9DB4C8');
  const text=H.text('النص (فارغ = الأبعاد)','');
  const format=H.select('الصيغة',[['png','PNG'],['jpeg','JPG'],['svg','SVG']],'png');
  const canvas=document.createElement('canvas');canvas.className='preview';canvas.style.maxWidth='100%';
  const label=()=>H.val(text)||`${H.numVal(w)} × ${H.numVal(h)}`;
  const render=()=>{const W=Math.min(4000,Math.max(10,H.numVal(w)||800)),
      Hh=Math.min(4000,Math.max(10,H.numVal(h)||450));
    canvas.width=W;canvas.height=Hh;const ctx=canvas.getContext('2d');
    ctx.fillStyle=H.val(bg);ctx.fillRect(0,0,W,Hh);
    ctx.strokeStyle=H.val(fg);ctx.globalAlpha=0.25;ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(W,Hh);ctx.moveTo(W,0);ctx.lineTo(0,Hh);ctx.stroke();
    ctx.globalAlpha=1;ctx.fillStyle=H.val(fg);
    ctx.font=`700 ${Math.max(14,Math.min(W,Hh)/9)}px system-ui, sans-serif`;
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(label(),W/2,Hh/2);};
  const download=async()=>{
    const W=Math.min(4000,Math.max(10,H.numVal(w)||800)),
          Hh=Math.min(4000,Math.max(10,H.numVal(h)||450));
    if(H.val(format)==='svg'){
      const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Hh}"><rect width="100%" height="100%" fill="${H.val(bg)}"/><text x="50%" y="50%" fill="${H.val(fg)}" font-family="sans-serif" font-size="${Math.min(W,Hh)/9}" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${esc(label())}</text></svg>`;
      H.downloadText(svg,`placeholder-${W}x${Hh}.svg`,'image/svg+xml');return;}
    H.download(await H.canvasBlob(canvas,'image/'+H.val(format)),`placeholder-${W}x${Hh}.${H.val(format)==='jpeg'?'jpg':'png'}`);};
  [w,h,bg,fg,text].forEach(f=>f.addEventListener('input',render));
  root.append(H.row(w,h),H.row(bg,fg),H.row(text,format),
    H.el('<div style="margin:14px 0"></div>'));
  root.lastElementChild.append(canvas);
  root.append(H.row(H.btn('تنزيل الصورة',download),
    ...[[1200,630,'OG 1200×630'],[1920,1080,'1920×1080'],[800,800,'مربع'],[400,300,'400×300']]
      .map(([a,b,name])=>H.btn(name,()=>{w.querySelector('input').value=a;
        h.querySelector('input').value=b;render();},'ghost'))));
  render();
};

TOOLS['font-pairing']=root=>{
  const pairs=[
    ['Playfair Display','Inter','كلاسيكي أنيق للعناوين مع نص نظيف'],
    ['Cairo','Tajawal','عربي عصري — عناوين قوية ونص مريح'],
    ['Amiri','IBM Plex Sans Arabic','عربي تقليدي للعناوين مع نص حديث'],
    ['Montserrat','Open Sans','هندسي جريء مع نص ودود'],
    ['Poppins','Roboto','عصري مستدير للواجهات'],
    ['Merriweather','Source Sans 3','صحفي موثوق للمدونات'],
    ['Space Grotesk','Inter','تقني مستقبلي'],
    ['Lora','Nunito Sans','دافئ وسهل القراءة'],
  ];
  const select=H.select('زوج الخطوط',pairs.map((p,i)=>[i,`${p[0]} + ${p[1]}`]),0);
  const preview=previewBox(280);preview.style.background='#05080B';
  preview.style.flexDirection='column';preview.style.alignItems='flex-start';
  preview.style.padding='28px';preview.style.textAlign='right';
  const loadFonts=(a,b)=>{
    const id='font-pairing-link';let link=document.getElementById(id);
    if(!link){link=document.createElement('link');link.id=id;link.rel='stylesheet';document.head.append(link);}
    link.href=`https://fonts.googleapis.com/css2?family=${encodeURIComponent(a)}:wght@600;800&family=${encodeURIComponent(b)}:wght@400;600&display=swap`;
  };
  const css=()=>{const[a,b]=pairs[+H.val(select)];
    return`@import url('https://fonts.googleapis.com/css2?family=${a.replace(/ /g,'+')}:wght@600;800&family=${b.replace(/ /g,'+')}:wght@400;600&display=swap');\n\nh1, h2, h3 { font-family: '${a}', serif; }\nbody { font-family: '${b}', sans-serif; }`;};
  const renderCode=codeBlock(root,css,'fonts.css');
  const render=()=>{const[a,b,desc]=pairs[+H.val(select)];loadFonts(a,b);
    preview.innerHTML=`<div style="font-family:'${a}',serif;font-size:38px;font-weight:800;color:var(--text);line-height:1.25">عنوان رئيسي جميل<br>Beautiful Heading</div>
      <p style="font-family:'${b}',sans-serif;color:var(--text);font-size:16.5px;line-height:1.8;margin:14px 0 0">
      هذا نص تجريبي لمعاينة تناسق الخطين معًا في فقرة حقيقية. The quick brown fox jumps over the lazy dog 1234567890.</p>
      <p class="muted" style="margin-top:10px">${desc}</p>`;
    renderCode();};
  select.addEventListener('change',render);
  root.append(H.row(select),preview);
  render();
};

function parseSvg(text){
  if(String(text).length>2_000_000)throw new Error('SVG كبير زيادة للمعاينة (الحد 2MB)');
  const doc=new DOMParser().parseFromString(text,'image/svg+xml');
  if(doc.querySelector('parsererror'))throw new Error('SVG غير صالح');
  return doc;
}
/* معاينة آمنة: حذف script/foreignObject ومعالجات الأحداث وروابط javascript:
   قبل أي innerHTML — ملف SVG غير موثوق كان يقدر ينفذ كود في أصل الموقع */
function sanitizeSvg(text){
  const doc=parseSvg(text),svg=doc.querySelector('svg');
  if(!svg)throw new Error('لا يوجد عنصر svg');
  doc.querySelectorAll('script,foreignObject,iframe,object,embed,link,meta,base,form')
    .forEach(el=>el.remove());
  doc.querySelectorAll('*').forEach(el=>{
    [...el.attributes].forEach(attr=>{
      const name=attr.name.toLowerCase(),val=attr.value.trim().toLowerCase();
      if(name.startsWith('on'))el.removeAttribute(attr.name);
      else if((name==='href'||name==='xlink:href')&&
        /^(javascript|data:text\/html|vbscript):/.test(val))el.removeAttribute(attr.name);
      else if(name==='style'&&/(expression|javascript:|url\s*\(\s*['"]?\s*(javascript|data:text))/i.test(attr.value))
        el.removeAttribute(attr.name);
    });
  });
  svg.setAttribute('style','max-width:100%;max-height:210px');
  return new XMLSerializer().serializeToString(svg);
}
async function readSvgFile(file){
  Core.validate.file(file,{maxBytes:10*1024*1024});
  await Core.files.assertType(file,['xml/svg'],'SVG');
  return H.readText(file);
}
TOOLS['svg-inspector']=root=>{
  const area=H.area('الصق كود SVG هنا','',true,'<svg ...>...</svg>');
  const out=H.out();const preview=previewBox(240);preview.style.background='#0D1218';
  const inspect=text=>{
    try{const doc=parseSvg(text),svg=doc.querySelector('svg');
      if(!svg)throw new Error('لا يوجد عنصر svg');
      const counts={};
      doc.querySelectorAll('*').forEach(el=>counts[el.tagName]=(counts[el.tagName]||0)+1);
      const colors=new Set();
      (text.match(/#[0-9a-fA-F]{3,8}\b/g)||[]).forEach(c=>colors.add(c.toUpperCase()));
      preview.innerHTML=sanitizeSvg(text);
      out.innerHTML=kv([
        ['viewBox',esc(svg.getAttribute('viewBox')||'غير محدد')],
        ['width / height',esc((svg.getAttribute('width')||'—')+' / '+(svg.getAttribute('height')||'—'))],
        ['حجم الملف',H.fmtBytes(new Blob([text]).size)],
        ['إجمالي العناصر',doc.querySelectorAll('*').length],
        ['المسارات path',counts.path||0],['الدوائر circle',counts.circle||0],
        ['المستطيلات rect',counts.rect||0],['المجموعات g',counts.g||0],
        ['الألوان المستخدمة',[...colors].slice(0,12).join(' ')||'لا ألوان صريحة']])+
        (colors.size?`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${[...colors].slice(0,12).map(c=>swatch(c.length===4?c:c.slice(0,7),48)).join('')}</div>`:'');
      wireCopy(out);
    }catch(e){out.innerHTML='<span class="err">'+esc(e.message)+'</span>';preview.innerHTML='';}
  };
  const drop=H.drop('.svg,image/svg+xml',false,'أو اسحب ملف SVG',async files=>{
    let text;try{text=await readSvgFile(files[0])}catch(e){H.toast(e.message);return}
    area.querySelector('textarea').value=text;inspect(text);});
  area.addEventListener('input',()=>{const v=H.val(area).trim();if(v)inspect(v);});
  root.append(area,drop,preview,out);
};

function optimizeSvg(text){
  let out=text
    .replace(/<!--[\s\S]*?-->/g,'')
    .replace(/<\?xml[^>]*\?>/g,'')
    .replace(/<!DOCTYPE[^>]*>/g,'')
    .replace(/<metadata[\s\S]*?<\/metadata>/g,'')
    .replace(/\s+xmlns:xlink="[^"]*"/g,'')
    .replace(/\s+(id|class)="[^"]*"/g,'')
    .replace(/(\d+\.\d{3,})/g,m=>parseFloat(m).toFixed(2))
    .replace(/>\s+</g,'><')
    .replace(/\s{2,}/g,' ')
    .trim();
  return out;
}
TOOLS['svg-optimizer']=root=>{
  const area=H.area('الصق كود SVG هنا','',true,'<svg ...>...</svg>');
  const out=H.out();const preview=previewBox(220);preview.style.background='#0D1218';
  let optimized='';
  const run=text=>{
    try{parseSvg(text);optimized=optimizeSvg(text);
      const before=new Blob([text]).size,after=new Blob([optimized]).size;
      preview.innerHTML=sanitizeSvg(optimized);
      out.innerHTML=kv([['الحجم قبل',H.fmtBytes(before)],['الحجم بعد',H.fmtBytes(after)],
        ['التوفير',N((1-after/before)*100,1)+'%']])+
        '<div class="mono" style="margin-top:10px;white-space:pre-wrap;word-break:break-all">'+esc(optimized)+'</div>';
    }catch(e){out.innerHTML='<span class="err">'+esc(e.message)+'</span>';}
  };
  const drop=H.drop('.svg,image/svg+xml',false,'أو اسحب ملف SVG',async files=>{
    let text;try{text=await readSvgFile(files[0])}catch(e){H.toast(e.message);return}
    area.querySelector('textarea').value=text;run(text);});
  area.addEventListener('input',()=>{const v=H.val(area).trim();if(v)run(v);});
  root.append(area,drop,preview,
    H.row(H.btn('نسخ المحسّن',()=>optimized&&H.copy(optimized)),
      H.btn('تنزيل SVG',()=>optimized&&H.downloadText(optimized,'optimized.svg','image/svg+xml'),'ghost')),out);
};

TOOLS['svg-tools']=root=>{
  const area=H.area('كود SVG','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#2B7DE0"/><text x="50" y="62" font-size="34" text-anchor="middle" fill="white" font-family="sans-serif" font-weight="bold">S</text></svg>',true);
  const size=H.number('حجم PNG الناتج (بكسل)',512);
  const preview=previewBox(230);preview.style.background='#0D1218';
  const out=H.out();
  const render=()=>{const v=H.val(area).trim();
    try{parseSvg(v);
      preview.innerHTML=sanitizeSvg(v);
      out.innerHTML=kv([['الحجم',H.fmtBytes(new Blob([v]).size)],
        ['Data URI (CSS)',`<span class="mono" style="word-break:break-all">url("data:image/svg+xml,${esc(encodeURIComponent(optimizeSvg(v)).slice(0,90))}…")</span>`]]);
    }catch(e){out.innerHTML='<span class="err">'+esc(e.message)+'</span>';}};
  const toPng=()=>{const v=H.val(area).trim();const s=Math.min(4096,Math.max(16,H.numVal(size)||512));
    const img=new Image();
    img.onload=async()=>{const canvas=document.createElement('canvas');
      const ratio=(img.height||100)/(img.width||100);
      canvas.width=s;canvas.height=Math.round(s*ratio);
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      H.download(await H.canvasBlob(canvas),'image.png');};
    img.onerror=()=>H.toast('تعذر تحويل SVG — تأكد من الكود');
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(v);};
  const drop=H.drop('.svg,image/svg+xml',false,'أو اسحب ملف SVG',async files=>{
    try{area.querySelector('textarea').value=await readSvgFile(files[0]);render()}
    catch(e){H.toast(e.message)}});
  area.addEventListener('input',render);
  root.append(area,drop,H.row(size),preview,
    H.row(H.btn('تنزيل PNG',toPng),
      H.btn('نسخ Data URI',()=>H.copy(`url("data:image/svg+xml,${encodeURIComponent(optimizeSvg(H.val(area).trim()))}")`),'ghost'),
      H.btn('نسخ Base64',()=>H.copy('data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(H.val(area).trim())))),'ghost'),
      H.btn('تنزيل SVG محسّن',()=>H.downloadText(optimizeSvg(H.val(area).trim()),'image.svg','image/svg+xml'),'ghost')),out);
  render();
};

TOOLS['code-to-image']=root=>{
  const code=H.area('الكود',`function greet(name) {\n  // تحية بسيطة\n  const msg = "أهلًا " + name;\n  return msg;\n}\n\nconsole.log(greet("عالم"));`,true);
  const theme=H.select('المظهر',[['dark','داكن'],['light','فاتح'],['midnight','منتصف الليل']],'dark');
  const bg=H.color('لون الخلفية الخارجية','#2B7DE0');
  const padding=H.range('الحشو الخارجي',0,120,48),radius=H.range('استدارة النافذة',0,32,14),
        fontSize=H.range('حجم الخط',12,28,17);
  const title=H.text('عنوان النافذة','main.js');
  const canvas=document.createElement('canvas');canvas.className='preview';canvas.style.maxWidth='100%';
  const THEMES={dark:{win:'#0D1218',text:'#E8EDF2',kw:'#C792EA',str:'#98C379',num:'#D19A66',com:'#5B6B7A',title:'#9DB4C8'},
    light:{win:'#FFFFFF',text:'#24292E',kw:'#D73A49',str:'#032F62',num:'#005CC5',com:'#6A737D',title:'#586069'},
    midnight:{win:'#0B1026',text:'#D6DEEB',kw:'#82AAFF',str:'#ECC48D',num:'#F78C6C',com:'#637777',title:'#8B9DC3'}};
  const KEYWORDS=/\b(function|return|const|let|var|if|else|for|while|class|import|from|export|new|await|async|def|print|public|static|void|int|true|false|null|None|True|False)\b/;
  function draw(){
    const t=THEMES[H.val(theme)],fs=H.numVal(fontSize),pad=H.numVal(padding);
    const lines=H.val(code).replace(/\t/g,'  ').split('\n');
    const lineH=fs*1.55,charW=fs*0.6;
    const codeW=Math.max(...lines.map(l=>l.length),10)*charW;
    const winW=codeW+56,winH=lines.length*lineH+78;
    const scale=Math.min(2,8000/Math.max(1,winW+pad*2),8000/Math.max(1,winH+pad*2));
    canvas.width=(winW+pad*2)*scale;canvas.height=(winH+pad*2)*scale;
    const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
    const grad=ctx.createLinearGradient(0,0,winW+pad*2,winH+pad*2);
    grad.addColorStop(0,H.val(bg));grad.addColorStop(1,mix(H.val(bg),'#7C3AED',0.55));
    ctx.fillStyle=grad;ctx.fillRect(0,0,winW+pad*2,winH+pad*2);
    const r=H.numVal(radius);
    ctx.beginPath();ctx.roundRect(pad,pad,winW,winH,r);
    ctx.fillStyle=t.win;ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=34;ctx.shadowOffsetY=12;
    ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    ['#FF5F57','#FEBC2E','#28C840'].forEach((c,i)=>{
      ctx.beginPath();ctx.arc(pad+24+i*22,pad+24,7,0,7);ctx.fillStyle=c;ctx.fill();});
    ctx.fillStyle=t.title;ctx.font=`600 ${fs*0.82}px system-ui, sans-serif`;
    ctx.textAlign='center';ctx.fillText(H.val(title),pad+winW/2,pad+29);
    ctx.textAlign='left';ctx.font=`${fs}px ui-monospace, Consolas, monospace`;
    lines.forEach((line,li)=>{
      const y=pad+64+li*lineH+fs;
      let x=pad+28;
      const tokens=line.split(/(\/\/.*$|#.*$|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`|\b\d+(?:\.\d+)?\b)/g).filter(Boolean);
      tokens.forEach(tok=>{
        ctx.fillStyle=/^(\/\/|#)/.test(tok)?t.com
          :/^["'`]/.test(tok)?t.str
          :/^\d/.test(tok)?t.num:t.text;
        if(ctx.fillStyle===t.text){
          tok.split(KEYWORDS).filter(Boolean).forEach(part=>{
            ctx.fillStyle=KEYWORDS.test(part)&&part.trim()===part?t.kw:t.text;
            ctx.fillText(part,x,y);x+=ctx.measureText(part).width;});
        }else{ctx.fillText(tok,x,y);x+=ctx.measureText(tok).width;}
      });
    });
  }
  [code,theme,bg,padding,radius,fontSize,title].forEach(f=>f.addEventListener('input',draw));
  root.append(code,H.row(theme,bg,title),H.row(padding,radius),H.row(fontSize),
    H.el('<div style="margin:14px 0"></div>'));
  root.lastElementChild.append(canvas);
  root.append(H.row(H.btn('تنزيل PNG',async()=>H.download(await H.canvasBlob(canvas),'code.png')),
    H.btn('نسخ الصورة',async()=>{try{
      const blob=await H.canvasBlob(canvas);
      await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
      H.toast('اتنسخت الصورة ✓');}catch(e){H.toast('نسخ الصور مش متاح هنا');}},'ghost')));
  draw();
};

ENGINES.design=function(root,tool){
  const fn=TOOLS[tool.slug];
  if(fn)return fn(root,tool);
  root.innerHTML='<p class="err">الأداة دي لسه مش جاهزة.</p>';
};

})();
