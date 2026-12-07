'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const DEF={name:'',vatno:'',cr:'',addr:'',phone:'',prefix:'INV-',next:1,vatRate:15,logo:'',notes:'',terms:'الدفع خلال 7 أيام من تاريخ الفاتورة.'};
let S=Object.assign({},DEF,store.get('inv_settings',{}));
let I=store.get('inv_list',[]);
const UNITS=['وحدة','قطعة','م²','م','ساعة','يوم','خدمة','كجم'];
const r2=n=>Math.round(((+n||0)+Number.EPSILON)*100)/100;
const fmt=n=>(+n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const pad=(n,l)=>String(n).padStart(l,'0');
const SAR='ر.س';
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2600)}
function save(){store.set('inv_list',I);store.set('inv_settings',S)}
function fdate(d){d=new Date(d);return pad(d.getDate(),2)+'/'+pad(d.getMonth()+1,2)+'/'+d.getFullYear()}
function ftime(d){d=new Date(d);return pad(d.getHours(),2)+':'+pad(d.getMinutes(),2)}
function localInput(d){d=new Date(d);return d.getFullYear()+'-'+pad(d.getMonth()+1,2)+'-'+pad(d.getDate(),2)+'T'+pad(d.getHours(),2)+':'+pad(d.getMinutes(),2)}

/* ---------- ZATCA TLV QR (Phase 1) ---------- */
function tlv(tag,val){const v=new TextEncoder().encode(String(val));if(v.length>255)throw new Error('الحقل طويل');return [tag,v.length,...v]}
function zatcaPayload(inv){
  const c=calc(inv);
  const ts=new Date(inv.date).toISOString().replace(/\.\d{3}Z$/,'Z');
  const SL=inv.seller||S;
  const bytes=[].concat(tlv(1,SL.name),tlv(2,SL.vatno),tlv(3,ts),tlv(4,c.total.toFixed(2)),tlv(5,c.vat.toFixed(2)));
  let bin='';bytes.forEach(b=>bin+=String.fromCharCode(b));
  return btoa(bin);
}
function validVat(v){return /^3\d{13}3$/.test(String(v||'').trim())}

/* ---------- calc ---------- */
function calc(inv){
  const rate=(+inv.vatRate||0)/100;
  const L=inv.lines.map(l=>{const gross=r2((+l.q||0)*(+l.p||0)),disc=r2(+l.disc||0),taxable=r2(gross-disc),vat=r2(taxable*rate);return {gross,disc,taxable,vat,total:r2(taxable+vat)}});
  const gross=r2(L.reduce((a,x)=>a+x.gross,0)),disc=r2(L.reduce((a,x)=>a+x.disc,0)),taxable=r2(L.reduce((a,x)=>a+x.taxable,0)),vat=r2(L.reduce((a,x)=>a+x.vat,0));
  return {L,gross,disc,taxable,vat,total:r2(taxable+vat)};
}

/* ---------- nav ---------- */
let view='home',cur=null;
function go(v,p){view=v;if(p!==undefined)cur=p;history.pushState({v},'');render();window.scrollTo(0,0)}
addEventListener('popstate',()=>{view=(history.state&&history.state.v)||'home';if(view==='home')cur=null;render()});
function back(){if(history.state&&history.length>1)history.back();else{view='home';render()}}
function render(){({home:vHome,form:vForm,prev:vPrev,settings:vSettings,about:vAbout}[view]||vHome)($('#app'))}
const topbar=(t,b)=>`<div class="top">${b?`<button class="ib" id="bk" aria-label="رجوع">→</button>`:''}<h1>${t}</h1></div>`;
const ABOUT='هذا التطبيق أداة لإعداد مسودات فواتير PDF برمز QR بصيغة TLV. هو غير مرتبط بمنصة «فاتورة» ولا بهيئة الزكاة والضريبة والجمارك، ولا يصدر ختماً تشفيرياً ولا يرسل الفواتير للهيئة، ولا يضمن التوافق مع أي مرحلة من مراحل الفوترة الإلكترونية. كل ما يُصدَّر يظهر بعلامة «مسودة / للتجربة فقط» إلى أن تؤكد في الإعدادات أنك منشأة مسجلة ومخوّلة بإصدار الفواتير الإلكترونية، وأنت المسؤول عن صحة البيانات ونسبة الضريبة المناسبة لتوريدك. راجع متطلبات منشأتك لدى الهيئة.';

/* ---------- home ---------- */
function vHome(a){
  const ok=S.name&&validVat(S.vatno);
  a.innerHTML=`<div class="top"><h1>فواتيري</h1><button class="ib" id="st" aria-label="الإعدادات">⚙︎</button></div>
  ${ok?'':`<div class="card" style="border-color:#4a3d16"><b style="color:var(--gold2)">ابدأ ببيانات منشأتك</b><div class="note">لإصدار فاتورة ضريبية أضف اسم المنشأة والرقم الضريبي (15 رقماً) من الإعدادات.</div><button class="btn sec" id="st2">إعدادات المنشأة</button></div>`}
  <div class="hero"><b>مسودة فاتورة برمز QR</b><small>أنشئ مسودة فاتورة مع رمز QR بصيغة TLV وشاركها PDF. تظهر بعلامة «مسودة / للتجربة فقط» ما لم تؤكد في الإعدادات أنك منشأة مسجلة ومخوّلة بإصدار الفواتير الإلكترونية.</small></div>
  <button class="btn" id="nq">+ فاتورة جديدة</button>
  <h2>الفواتير ${I.length?`(${I.length})`:''}</h2>
  ${I.length?I.map(v=>{const c=calc(v);return `<div class="q" data-id="${v.id}"><div><div class="no">${esc(v.no)}</div><div class="cl">${esc(v.client||'عميل نقدي')}</div><div class="meta">${v.type==='std'?'فاتورة ضريبية':'فاتورة مبسطة'} • ${fdate(v.date)}</div></div><div class="amt">${fmt(c.total)} ${SAR}</div></div>`}).join(''):`<div class="empty">ما فيه فواتير بعد.<br>اضغط «فاتورة جديدة» وابدأ.</div>`}
  <div class="about">${esc(ABOUT)} <a href="#" id="ab" style="color:var(--gold)">اقرأ المزيد</a></div>`;
  $('#st').onclick=()=>go('settings');const s2=$('#st2');if(s2)s2.onclick=()=>go('settings');
  $('#ab').onclick=e=>{e.preventDefault();go('about')};
  $('#nq').onclick=()=>{
    if(!ok){toast('أكمل الاسم والرقم الضريبي أولاً');go('settings');return}
    go('form',{id:null,type:'simp',client:'',clientVat:'',clientAddr:'',clientPhone:'',lines:[{d:'',u:'وحدة',q:1,p:'',disc:''}],vatRate:S.vatRate,date:Date.now(),notes:S.notes,pay:''});
  };
  a.querySelectorAll('.q').forEach(e=>e.onclick=()=>{cur=I.find(x=>x.id===e.dataset.id);go('prev',cur)});
  const imp=store.get('inv_import',null);
  if(imp&&ok){store.del('inv_import');go('form',{id:null,type:imp.client&&imp.clientVat?'std':'simp',client:imp.client||'',clientVat:'',clientAddr:'',clientPhone:imp.clientPhone||'',lines:imp.lines.map(l=>({d:l.d,u:l.u||'وحدة',q:l.q,p:l.p,disc:''})),vatRate:S.vatRate,date:Date.now(),notes:S.notes,pay:''});toast('تم تحويل العرض إلى فاتورة، راجعها ثم أصدرها')}
  else if(imp&&!ok){toast('أكمل بيانات المنشأة لتحويل العرض إلى فاتورة')}
}

/* ---------- form ---------- */
function vForm(a){
  const v=cur;
  a.innerHTML=`${topbar('فاتورة جديدة',1)}
  <div class="seg2" id="ty"><button type="button" data-t="simp" class="${v.type==='simp'?'on':''}">فاتورة مبسطة (أفراد)</button><button type="button" data-t="std" class="${v.type==='std'?'on':''}">فاتورة ضريبية (شركات)</button></div>
  <div class="note" id="tyn"></div>
  <div class="card"><label>اسم العميل ${v.type==='std'?'':'(اختياري)'}</label><input id="cl" value="${esc(v.client)}" autocomplete="off">
  <div id="stdf"><label>الرقم الضريبي للعميل</label><input id="cv" class="num" inputmode="numeric" value="${esc(v.clientVat)}"><label>عنوان العميل</label><input id="ca" value="${esc(v.clientAddr)}"></div>
  <label>جوال العميل (اختياري، للواتساب)</label><input id="cp" class="num" inputmode="tel" value="${esc(v.clientPhone)}"></div>
  <h2>البنود <small style="color:var(--mut);font-weight:400">(الأسعار قبل الضريبة)</small></h2><div id="ls"></div>
  <button class="btn sec" id="al" type="button">+ إضافة بند</button>
  <h2>التفاصيل</h2>
  <div class="card"><div class="g2"><div><label>نسبة الضريبة</label><select id="vr"><option value="15" ${+v.vatRate===15?'selected':''}>15%</option><option value="0" ${+v.vatRate===0?'selected':''}>0% (نسبة صفرية)</option></select></div><div><label>التاريخ والوقت</label><input id="dt" type="datetime-local" value="${localInput(v.date)}"></div></div>
  <label>طريقة الدفع (اختياري)</label><input id="py" value="${esc(v.pay)}" placeholder="نقداً / تحويل / مدى">
  <label>ملاحظات (اختياري)</label><textarea id="nt">${esc(v.notes)}</textarea></div>
  <div class="note">الفاتورة بعد إصدارها لا تُعدّل. لتصحيح خطأ أنشئ نسخة جديدة. الأسعار تدخلها قبل الضريبة والتطبيق يضيف الضريبة.</div>
  <div class="sum"><div class="in"><div><div class="t">الإجمالي شامل الضريبة</div><div class="v" id="tv">0</div></div><button class="btn" id="go" type="button">إصدار الفاتورة ←</button></div></div>`;
  $('#bk').onclick=back;
  const typeUi=()=>{$('#stdf').style.display=v.type==='std'?'block':'none';$('#tyn').textContent=v.type==='std'?'تُستخدم لعملاء الأعمال المسجلين: تتطلب اسم العميل ورقمه الضريبي وعنوانه.':'تُستخدم للبيع للأفراد والمبيعات الصغيرة.'};
  typeUi();
  const tot=()=>{$('#tv').textContent=fmt(calc(v).total)+' '+SAR};
  const draw=()=>{
    const c=calc(v);
    $('#ls').innerHTML=v.lines.map((l,i)=>`<div class="line" data-i="${i}"><div class="hd"><input data-f="d" value="${esc(l.d)}" placeholder="وصف السلعة أو الخدمة"><button class="del" data-del type="button" aria-label="حذف">✕</button></div>
    <div class="g3"><div><label>الكمية</label><input class="num" data-f="q" inputmode="decimal" value="${l.q??''}"></div><div><label>الوحدة</label><select data-f="u">${UNITS.map(u=>`<option ${u===l.u?'selected':''}>${u}</option>`).join('')}</select></div><div><label>سعر الوحدة</label><input class="num" data-f="p" inputmode="decimal" value="${l.p??''}"></div></div>
    <div class="g2" style="margin-top:8px"><div><label>خصم (مبلغ، اختياري)</label><input class="num" data-f="disc" inputmode="decimal" value="${l.disc??''}"></div><div></div></div>
    <div class="pr"><span>الخاضع للضريبة <b>${fmt(c.L[i].taxable)}</b></span><span>الإجمالي <b>${fmt(c.L[i].total)}</b></span></div></div>`).join('');
    tot();
  };
  draw();
  $('#ty').onclick=e=>{const t=e.target.dataset.t;if(!t)return;v.type=t;a.querySelectorAll('#ty button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));typeUi()};
  $('#ls').addEventListener('input',e=>{const f=e.target.dataset.f;if(!f)return;const el=e.target.closest('.line'),i=el.dataset.i;v.lines[i][f]=e.target.value;if(f!=='d'){const c=calc(v);el.querySelector('.pr').innerHTML=`<span>الخاضع للضريبة <b>${fmt(c.L[i].taxable)}</b></span><span>الإجمالي <b>${fmt(c.L[i].total)}</b></span>`;tot()}});
  $('#ls').addEventListener('change',e=>{if(e.target.dataset.f==='u')v.lines[e.target.closest('.line').dataset.i].u=e.target.value});
  $('#ls').addEventListener('click',e=>{if(e.target.hasAttribute('data-del')){if(v.lines.length>1){v.lines.splice(e.target.closest('.line').dataset.i,1);draw()}else toast('لازم يبقى بند واحد')}});
  $('#al').onclick=()=>{v.lines.push({d:'',u:'وحدة',q:1,p:'',disc:''});draw();const L=document.querySelectorAll('.line');L[L.length-1].querySelector('input').focus()};
  const bind=(id,k)=>$(id).addEventListener('input',e=>{v[k]=e.target.value});
  bind('#cl','client');bind('#cv','clientVat');bind('#ca','clientAddr');bind('#cp','clientPhone');bind('#py','pay');bind('#nt','notes');
  $('#vr').onchange=e=>{v.vatRate=+e.target.value;draw()};
  $('#dt').onchange=e=>{const d=new Date(e.target.value);if(!isNaN(d))v.date=d.getTime()};
  $('#go').onclick=()=>{
    if(!validVat(S.vatno)||!S.name){toast('أكمل بيانات المنشأة في الإعدادات');return}
    v.lines=v.lines.filter(l=>l.d||+l.p);
    if(!v.lines.length){v.lines=[{d:'',u:'وحدة',q:1,p:'',disc:''}];draw();toast('أضف بنداً واحداً على الأقل');return}
    if(v.lines.some(l=>!l.d)){toast('اكتب وصفاً لكل بند');return}
    if(v.lines.some(l=>!(+l.q>0))){toast('الكمية يجب أن تكون أكبر من صفر');return}
    if(calc(v).total<=0){toast('أدخل سعر البند');return}
    if(v.type==='std'){
      if(!v.client.trim()){toast('اسم العميل مطلوب للفاتورة الضريبية');return}
      if(!validVat(v.clientVat)){toast('الرقم الضريبي للعميل غير صحيح (15 رقماً يبدأ وينتهي بـ 3)');return}
      if(!v.clientAddr.trim()){toast('عنوان العميل مطلوب للفاتورة الضريبية');return}
    }
    v.id='i'+Date.now();v.no=S.prefix+pad(S.next,5);S.next++;v.issued=Date.now();
    v.seller={name:S.name,vatno:S.vatno,cr:S.cr,addr:S.addr,phone:S.phone};
    I.unshift(v);save();go('prev',v);
  };
}

/* ---------- preview ---------- */
let pages=[],pg=0;
async function vPrev(a){
  const v=cur,c=calc(v),b64=zatcaPayload(v);
  a.innerHTML=`${topbar(esc(v.no),1)}
  ${S.regOk?'':'<div class="warn" style="margin:8px 0"><b>مسودة / للتجربة فقط.</b> هذا الملف ليس فاتورة ضريبية صادرة. لإزالة العلامة أكّد في «بيانات المنشأة» أنك منشأة مسجلة ومخوّلة بإصدار الفواتير الإلكترونية.</div>'}
  <div class="prev" id="pv"><div class="empty" style="color:#999">جاري تجهيز الفاتورة…</div></div><div class="pager" id="pgr"></div>
  <div class="card"><div class="row"><span>الإجمالي قبل الضريبة</span><span>${fmt(c.taxable)} ${SAR}</span></div><div class="row"><span>ضريبة القيمة المضافة ${v.vatRate}%</span><span>${fmt(c.vat)} ${SAR}</span></div><div class="row tot"><span>الإجمالي</span><span>${fmt(c.total)} ${SAR}</span></div>
  <div class="note" style="margin-top:10px">بيانات رمز QR (Base64 TLV):</div><div class="qrtxt">${esc(b64)}</div></div>
  <button class="btn" id="sh" type="button">مشاركة PDF (واتساب وغيره)</button><div style="height:10px"></div>
  <div class="g2"><button class="btn sec" id="wa" type="button">رسالة واتساب نصية</button><button class="btn sec" id="dl" type="button">فتح / تنزيل PDF</button></div><div style="height:10px"></div>
  <button class="btn sec" id="cp" type="button">نسخ كفاتورة جديدة (للتصحيح أو التكرار)</button>`;
  $('#bk').onclick=()=>{view='home';cur=null;history.replaceState({v:'home'},'');render()};
  $('#cp').onclick=()=>{const n=JSON.parse(JSON.stringify(v));['id','no','issued','seller'].forEach(k=>delete n[k]);n.date=Date.now();go('form',n)};
  $('#wa').onclick=()=>waText(v);
  try{pages=await renderInvoice(v);pg=0;showPage()}catch(e){$('#pv').innerHTML='<div class="empty" style="color:#c00">تعذر تجهيز الفاتورة</div>';console.error(e)}
  $('#sh').onclick=async()=>{
    if(!pages.length)return;const blob=makePDF(pages),file=new File([blob],v.no+'.pdf',{type:'application/pdf'});
    try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'فاتورة '+v.no,text:'فاتورة '+v.no+' من '+(v.seller?v.seller.name:S.name)});return}}catch(e){if(e.name==='AbortError')return}
    openPdf(blob,v.no);
  };
  $('#dl').onclick=()=>{if(pages.length)openPdf(makePDF(pages),v.no)};
}
function showPage(){
  const im=new Image();im.src=pages[pg].url;$('#pv').innerHTML='';$('#pv').appendChild(im);
  $('#pgr').innerHTML=pages.length>1?pages.map((p,i)=>`<button class="chip ${i===pg?'on':''}" data-i="${i}" type="button">صفحة ${i+1}</button>`).join(''):'';
  $('#pgr').onclick=e=>{if(e.target.dataset.i!==undefined){pg=+e.target.dataset.i;showPage()}};
}
function openPdf(blob,name){const u=URL.createObjectURL(blob);const w=window.open(u,'_blank');if(!w){const a=document.createElement('a');a.href=u;a.download=name+'.pdf';document.body.appendChild(a);a.click();a.remove()}setTimeout(()=>URL.revokeObjectURL(u),60000)}
function waText(v){
  const c=calc(v),s=v.seller||S;let t=(S.regOk?'':'⚠️ مسودة / للتجربة فقط - ليست فاتورة ضريبية صادرة\n\n')+`*${v.type==='std'?'فاتورة ضريبية':'فاتورة ضريبية مبسطة'} ${v.no}*\n${s.name}\nالرقم الضريبي: ${s.vatno}\nالتاريخ: ${fdate(v.date)}\n`;
  if(v.client)t+=`العميل: ${v.client}\n`;
  t+='\n'+v.lines.map((l,i)=>`${i+1}. ${l.d}: ${l.q} × ${fmt(l.p)} = ${fmt(c.L[i].taxable)}`).join('\n');
  t+=`\n\nالإجمالي قبل الضريبة: ${fmt(c.taxable)} ${SAR}\nالضريبة ${v.vatRate}%: ${fmt(c.vat)} ${SAR}\n*الإجمالي: ${fmt(c.total)} ${SAR}*`;
  let ph=(v.clientPhone||'').replace(/\D/g,'');if(ph.startsWith('00'))ph=ph.slice(2);else if(ph.startsWith('05'))ph='966'+ph.slice(1);
  location.href='https://wa.me/'+ph+'?text='+encodeURIComponent(t);
}

/* ---------- invoice renderer ---------- */
const FONT='-apple-system,"SF Arabic","Segoe UI",Tahoma,"Noto Naskh Arabic",Arial,sans-serif';
function loadImg(src){return new Promise(r=>{if(!src)return r(null);const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src})}
async function renderInvoice(v){
  const W=1240,H=1754,M=70,R=W-M,Lm=M,s=v.seller||S,logo=await loadImg(S.logo),c=calc(v),out=[],hasDisc=c.disc>0;
  let cv,x,y;
  const T=(txt,px,yy,o={})=>{x.font=`${o.w||400} ${px}px ${FONT}`;x.fillStyle=o.c||'#1a1a1a';x.direction=o.dir||'rtl';x.textAlign=o.al||'right';x.textBaseline='alphabetic';x.fillText(txt,o.x!==undefined?o.x:R,yy)};
  const wrap=(txt,px,maxw,w)=>{x.font=`${w||400} ${px}px ${FONT}`;x.direction='rtl';const ws=String(txt).split(/\s+/),o=[];let cl='';for(const wd of ws){const t=cl?cl+' '+wd:wd;if(x.measureText(t).width>maxw&&cl){o.push(cl);cl=wd}else cl=t}if(cl)o.push(cl);return o};
  const rr=(a,b,w,h,r,f)=>{x.beginPath();x.roundRect?x.roundRect(a,b,w,h,r):x.rect(a,b,w,h);x.fillStyle=f;x.fill()};
  // columns (centers). RTL: # and desc at right, numbers to left
  const COL=hasDisc?{q:Lm+590,p:Lm+495,d:Lm+395,t:Lm+295,v:Lm+190,s:Lm+80}:{q:Lm+520,p:Lm+410,d:null,t:Lm+300,v:Lm+190,s:Lm+80};
  const descR=R-60,descL=(COL.q+48);
  const descW=descR-descL-8;
  const title=S.regOk?(v.type==='std'?'فاتورة ضريبية':'فاتورة ضريبية مبسطة'):'مسودة فاتورة (للتجربة)',en=S.regOk?(v.type==='std'?'Tax Invoice':'Simplified Tax Invoice'):'Draft Invoice (demo)';
  function head(){
    const hy=y+40;
    rr(M,y,W-2*M,58,10,'#14120c');
    T('#',22,hy,{c:'#f7d774',w:700,x:R-16});T('البند',22,hy,{c:'#f7d774',w:700,x:R-60});
    const h=(t,k)=>COL[k]!=null&&T(t,21,hy,{c:'#f7d774',w:700,x:COL[k],al:'center'});
    h('الكمية','q');h('سعر الوحدة','p');h('الخصم','d');h('الصافي','t');h(`الضريبة ${v.vatRate}%`,'v');h('الإجمالي','s');
    y+=58;
  }
  function newPage(first){
    cv=document.createElement('canvas');cv.width=W;cv.height=H;x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);
    if(first){
      x.fillStyle='#14120c';x.fillRect(0,0,W,240);x.fillStyle='#e6b93f';x.fillRect(0,240,W,8);
      let tx=R;
      if(logo){const sz=140,k=Math.min(sz/logo.width,sz/logo.height),w=logo.width*k,h=logo.height*k;rr(R-sz-8,48,sz+8,sz+8,16,'#fff');x.drawImage(logo,R-sz-4+(sz-w)/2,52+(sz-h)/2,w,h);tx=R-sz-32}
      const nl=wrap(s.name,46,tx-Lm-380,800);nl.slice(0,2).forEach((t,i)=>T(t,46,104+i*54,{c:'#f7d774',w:800,x:tx}));
      let yy=104+Math.min(nl.length,2)*54+4;if(s.addr){wrap(s.addr,24,tx-Lm-380,400).slice(0,2).forEach((t,i)=>{T(t,24,yy+i*30,{c:'#bdb7a8',x:tx})})}
      T(title,56,106,{c:'#fff',w:800,x:Lm,al:'left'});T(en,26,148,{c:'#e6b93f',w:600,x:Lm,al:'left',dir:'ltr'});
      T(v.no,30,196,{c:'#fff',w:700,x:Lm,al:'left',dir:'ltr'});
      y=290;
      // seller / meta boxes
      rr(M,y,W-2*M,150,14,'#f6f3ea');
      const col1=R-24,col2=R-420,col3=Lm+330;
      T('الرقم الضريبي للبائع',21,y+38,{c:'#8a8573',x:col1});T(s.vatno,30,y+80,{w:700,x:col1,dir:'ltr',al:'right'});
      if(s.cr){T('السجل التجاري',21,y+38,{c:'#8a8573',x:col2});T(s.cr,28,y+80,{w:600,x:col2,dir:'ltr',al:'right'})}
      T('تاريخ الإصدار',21,y+38,{c:'#8a8573',x:col3});T(fdate(v.date)+'  '+ftime(v.date),26,y+80,{w:600,x:col3,dir:'ltr',al:'right'});
      if(s.phone){T(s.phone,24,y+146,{x:col1,dir:'ltr',al:'right',c:'#444'})}
      y+=176;
      // buyer
      rr(M,y,W-2*M,v.type==='std'?130:90,14,'#fff');x.strokeStyle='#e6e1d2';x.lineWidth=2;x.beginPath();x.roundRect?x.roundRect(M,y,W-2*M,v.type==='std'?130:90,14):x.rect(M,y,W-2*M,v.type==='std'?130:90);x.stroke();
      T('بيانات العميل',21,y+34,{c:'#8a8573',x:R-24});T(v.client||'عميل نقدي',30,y+76,{w:700,x:R-24});
      if(v.type==='std'){T('الرقم الضريبي',21,y+34,{c:'#8a8573',x:Lm+470});T(v.clientVat,26,y+76,{x:Lm+470,dir:'ltr',al:'right',w:600});T(v.clientAddr,22,y+112,{c:'#555',x:R-24})}
      y+=(v.type==='std'?130:90)+36;
    }else{
      x.fillStyle='#14120c';x.fillRect(0,0,W,90);x.fillStyle='#e6b93f';x.fillRect(0,90,W,5);
      T(s.name,32,58,{c:'#f7d774',w:800});T(v.no+'  •  '+title,26,58,{c:'#fff',x:Lm,al:'left',dir:'ltr'});y=140;
    }
    head();
  }
  function footer(){const pn=out.length+1;x.fillStyle='#e6e1d2';x.fillRect(M,H-84,W-2*M,2);T(`${s.name}  •  الرقم الضريبي ${s.vatno}`,21,H-44,{c:'#8a8573'});T('صفحة '+pn,21,H-44,{c:'#8a8573',x:Lm,al:'left'});if(!S.regOk){const miss=[!s.cr&&'السجل التجاري',!s.addr&&'العنوان',!s.logo&&'الشعار'].filter(Boolean);T('مسودة: بيانات المنشأة غير مؤكدة'+(miss.length?' · غير مُدخل: '+miss.join('، '):''),18,H-16,{c:'#b91c1c'})}}
  function push(){footer();if(!S.regOk){x.save();x.translate(W/2,H/2);x.rotate(-0.62);x.textAlign='center';x.fillStyle='rgba(200,30,30,0.17)';x.font='800 150px '+FONT;x.fillText('مسودة',0,-30);x.font='800 70px '+FONT;x.fillText('للتجربة فقط · DRAFT / DEMO',0,70);x.restore();x.fillStyle='#b91c1c';x.fillRect(0,0,W,40);x.fillStyle='#fff';x.font='700 22px '+FONT;x.textAlign='center';x.fillText('مسودة / للتجربة فقط · ليست فاتورة ضريبية صادرة',W/2,28);x.textAlign='start'}out.push({cv})}
  newPage(true);
  v.lines.forEach((l,i)=>{
    const ds=wrap(l.d,25,descW,500),rh=Math.max(64,ds.length*34+28);
    if(y+rh>H-120){push();newPage(false)}
    if(i%2===0){x.fillStyle='#faf8f2';x.fillRect(M,y,W-2*M,rh)}
    x.fillStyle='#ece7d8';x.fillRect(M,y+rh-1,W-2*M,1);
    const cy=y+rh/2+9,L=c.L[i];
    T(String(i+1),24,cy,{c:'#8a8573',x:R-16});
    ds.forEach((t,k)=>T(t,25,y+40+k*34,{w:500,x:R-60}));
    const n=(t,k,b)=>COL[k]!=null&&T(t,24,cy,{x:COL[k],al:'center',dir:'ltr',w:b?700:400});
    T(`${(+l.q).toLocaleString('en-US',{maximumFractionDigits:3})} ${l.u}`,22,cy,{x:COL.q,al:'center',dir:'rtl'});
    n(fmt(l.p),'p');if(hasDisc)n(L.disc?fmt(L.disc):'-','d');n(fmt(L.taxable),'t');n(fmt(L.vat),'v');n(fmt(L.total),'s',1);
    y+=rh;
  });
  // totals + QR block
  const nl=v.notes?wrap(v.notes,22,W-2*M-520,400):[],tl=wrap(S.terms||'',22,W-2*M,400);
  const need=40+(hasDisc?3:2)*54+74+60+(nl.length?nl.length*30+40:0)+(tl.length?tl.length*30+60:0)+240;
  if(y+need>H-110){push();newPage(false)}
  y+=34;
  const bw=520,bx=Lm,top0=y,cur$=SAR;
  const row=(lab,val,bold)=>{T(lab,bold?30:25,y+34,{x:bx+bw-16,c:bold?'#fff':'#444',w:bold?800:500});T(val,bold?34:26,y+36,{x:bx+16,al:'left',dir:'ltr',c:bold?'#f7d774':'#1a1a1a',w:bold?800:600})};
  const nrows=hasDisc?3:2;x.fillStyle='#f6f3ea';x.fillRect(bx,y,bw,nrows*54+6);
  row('إجمالي البنود',fmt(c.gross)+' '+cur$);y+=54;
  if(hasDisc){row('إجمالي الخصم',fmt(c.disc)+' '+cur$);y+=54}
  row(`ضريبة القيمة المضافة ${v.vatRate}%`,fmt(c.vat)+' '+cur$);y+=60;
  rr(bx,y-2,bw,70,12,'#14120c');row('الإجمالي المستحق',fmt(c.total)+' '+cur$,true);y+=76;
  if(hasDisc){T(`الخاضع للضريبة: ${fmt(c.taxable)} ${cur$}`,22,y+24,{x:bx+bw,c:'#6b6a60'});y+=34}
  // notes right side
  let ny=top0+30;
  if(v.pay){T('طريقة الدفع: '+v.pay,24,ny,{c:'#444',x:R});ny+=40}
  if(nl.length){T('ملاحظات',21,ny,{c:'#8a8573',w:700});ny+=34;nl.forEach(t=>{T(t,23,ny,{c:'#333'});ny+=30})}
  y=Math.max(y,ny)+30;
  // QR
  const qr=qrcode(0,'M');qr.addData(zatcaPayload(v));qr.make();
  const n=qr.getModuleCount(),qs=Math.floor(290/n),qsz=qs*n,qx=Lm,qy=y;
  x.fillStyle='#fff';x.fillRect(qx-10,qy-10,qsz+20,qsz+20);x.strokeStyle='#e6e1d2';x.lineWidth=2;x.strokeRect(qx-10,qy-10,qsz+20,qsz+20);
  x.fillStyle='#000';for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(qr.isDark(r,k))x.fillRect(qx+k*qs,qy+r*qs,qs,qs);
  // QR scale up for scan reliability: redraw bigger copy next to caption
  T('رمز الاستجابة السريعة (QR)',22,qy+40,{c:'#444',w:700,x:qx+qsz+34,al:'left',dir:'rtl'});
  T('بصيغة TLV (بدون ختم تشفيري)',20,qy+74,{c:'#8a8573',x:qx+qsz+34,al:'left'});
  // terms
  if(tl.length){let ty=qy+30;T('الشروط',21,ty,{c:'#8a8573',w:700});tl.forEach(t=>{ty+=32;T(t,22,ty,{c:'#444'})})}
  y=qy+qsz+50;
  push();
  return out.map(p=>({url:p.cv.toDataURL('image/jpeg',.93),w:W,h:H}));
}

/* ---------- PDF writer ---------- */
function makePDF(pgs){
  const enc=new TextEncoder(),parts=[],offs=[];let len=0;
  const add=b=>{const u=typeof b==='string'?enc.encode(b):b;parts.push(u);len+=u.length};
  const obj=(n,fn)=>{offs[n]=len;add(`${n} 0 obj\n`);fn();add('\nendobj\n')};
  add('%PDF-1.4\n');
  const n=pgs.length,kids=pgs.map((_,i)=>`${3+i*3} 0 R`).join(' ');
  obj(1,()=>add('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2,()=>add(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`));
  pgs.forEach((p,i)=>{
    const po=3+i*3,co=po+1,io=po+2,bin=atob(p.url.split(',')[1]),by=new Uint8Array(bin.length);for(let k=0;k<bin.length;k++)by[k]=bin.charCodeAt(k);
    obj(po,()=>add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${io} 0 R >> >> /Contents ${co} 0 R >>`));
    const cs='q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
    obj(co,()=>add(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
    obj(io,()=>{add(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${by.length} >>\nstream\n`);add(by);add('\nendstream')});
  });
  const xo=len,tot=3+n*3;add(`xref\n0 ${tot}\n0000000000 65535 f \n`);
  for(let i=1;i<tot;i++)add(String(offs[i]).padStart(10,'0')+' 00000 n \n');
  add(`trailer\n<< /Size ${tot} /Root 1 0 R >>\nstartxref\n${xo}\n%%EOF`);
  return new Blob(parts,{type:'application/pdf'});
}

/* ---------- settings ---------- */
function vSettings(a){
  a.innerHTML=`${topbar('بيانات المنشأة',1)}
  <div class="card"><label>شعار المنشأة</label><div class="logo-box">${S.logo?`<img src="${S.logo}" alt="">`:'<div class="ph">لا يوجد</div>'}<div style="flex:1"><button class="btn sec" id="lg" type="button" style="padding:11px">${S.logo?'تغيير الشعار':'رفع الشعار'}</button>${S.logo?'<button class="btn danger" id="lr" type="button" style="padding:9px;margin-top:6px;font-size:14px">إزالة</button>':''}</div></div><input type="file" id="lf" accept="image/*" style="display:none">
  <label>اسم المنشأة (كما في شهادة التسجيل الضريبي)</label><input id="sn" value="${esc(S.name)}">
  <label>الرقم الضريبي (15 رقماً)</label><input id="sv" class="num" inputmode="numeric" maxlength="15" value="${esc(S.vatno)}" placeholder="3xxxxxxxxxxxxx3">
  <label>السجل التجاري (اختياري)</label><input id="sc" class="num" inputmode="numeric" value="${esc(S.cr)}">
  <label>العنوان</label><input id="sa" value="${esc(S.addr)}" placeholder="المبنى، الشارع، الحي، المدينة، الرمز البريدي">
  <label>الجوال (اختياري)</label><input id="sp" class="num" inputmode="tel" value="${esc(S.phone)}"></div>
  <div class="card"><div class="g2"><div><label>بادئة رقم الفاتورة</label><input id="pf" class="num" value="${esc(S.prefix)}"></div><div><label>رقم الفاتورة التالي</label><input id="nx" class="num" inputmode="numeric" value="${S.next}"></div></div>
  <label>نسبة الضريبة الافتراضية</label><select id="sr"><option value="15" ${+S.vatRate===15?'selected':''}>15%</option><option value="0" ${+S.vatRate===0?'selected':''}>0%</option></select>
  <label>ملاحظات افتراضية (اختياري)</label><textarea id="sno">${esc(S.notes)}</textarea>
  <label>الشروط (تظهر أسفل الفاتورة)</label><textarea id="stt">${esc(S.terms)}</textarea></div>
  <div class="card"><label style="display:flex;gap:10px;align-items:flex-start;line-height:1.7"><input type="checkbox" id="rg" ${S.regOk?'checked':''} style="width:22px;height:22px;flex:none;margin-top:3px"><span>أقرّ بأنني منشأة مسجلة في ضريبة القيمة المضافة ومخوّلة بإصدار الفواتير الإلكترونية، وأن بياناتي ونسبة الضريبة صحيحة. (بدون هذا الإقرار تظهر على كل PDF علامة «مسودة / للتجربة فقط».)</span></label></div>
  <div class="warn">الرقم الضريبي المكتوب بصيغة صحيحة لا يثبت أنك مخوّل بإصدار الفواتير الإلكترونية. نسبة الضريبة (15% أو 0% أو غيرها) تختلف حسب نوع التوريد، وتحديدها مسؤوليتك. التطبيق لا يتحقق من ذلك.</div>
  <button class="btn" id="sv2" type="button">حفظ</button>
  <div class="about">${esc(ABOUT)}</div>`;
  $('#bk').onclick=back;
  $('#lg').onclick=()=>$('#lf').click();
  const lr=$('#lr');if(lr)lr.onclick=()=>{S.logo='';save();vSettings(a)};
  const rd=()=>{S.name=$('#sn').value.trim();S.vatno=$('#sv').value.replace(/\D/g,'');S.cr=$('#sc').value.trim();S.addr=$('#sa').value.trim();S.phone=$('#sp').value.trim();S.prefix=$('#pf').value.trim();S.next=Math.max(1,parseInt($('#nx').value)||1);S.vatRate=+$('#sr').value;S.notes=$('#sno').value.trim();S.terms=$('#stt').value.trim();S.regOk=!!$('#rg').checked};
  $('#lf').onchange=e=>{const f=e.target.files[0];if(!f)return;const im=new Image(),u=URL.createObjectURL(f);im.onload=()=>{const k=Math.min(1,400/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);rd();S.logo=c.toDataURL('image/png');URL.revokeObjectURL(u);if(!store.set('inv_settings',S)){toast('الصورة كبيرة');S.logo=''}vSettings(a)};im.onerror=()=>toast('تعذر قراءة الصورة');im.src=u};
  $('#sv2').onclick=()=>{rd();if(!S.name){toast('اكتب اسم المنشأة');return}if(!validVat(S.vatno)){toast('الرقم الضريبي لازم يكون 15 رقماً يبدأ وينتهي بالرقم 3');return}save();toast('تم الحفظ ✓');setTimeout(()=>{view='home';render()},500)};
}
function vAbout(a){a.innerHTML=`${topbar('عن التطبيق',1)}<div class="card"><b style="color:var(--gold2)">ما الذي يقدمه التطبيق؟</b><div class="note" style="font-size:13.5px">${esc(ABOUT)}</div></div><div class="card"><b style="color:var(--gold2)">رمز QR</b><div class="note" style="font-size:13.5px">يحتوي الرمز على 5 حقول بصيغة TLV ثم Base64: اسم البائع، الرقم الضريبي، تاريخ ووقت الفاتورة، إجمالي الفاتورة شاملاً الضريبة، مبلغ الضريبة.</div></div><div class="card"><b style="color:var(--gold2)">حفظ البيانات</b><div class="note" style="font-size:13.5px">فواتيرك وبياناتك محفوظة على جوالك فقط. لو مسحت بيانات المتصفح أو حذفت التطبيق تُمسح. احتفظ بنسخ PDF للفواتير الصادرة.</div></div>`;$('#bk').onclick=back}

if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
history.replaceState({v:'home'},'');
render();
