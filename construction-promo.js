const icon = '<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 24 19-15 19 15M10 22v19h28V22M18 41V28h12v13M17 19h14"/><path class="accent" d="m5 24 19-15 19 15"/></svg>';
function styles() {
  if (document.querySelector('link[data-construction-style]')) return;
  const l=document.createElement('link');l.rel='stylesheet';l.href='/construction.css?v=1';l.dataset.constructionStyle='';document.head.append(l);
}
function link(label='Construction Marketplace') {
  const a=document.createElement('a');a.href='/construction.html';a.className='jg-construction-link';
  a.innerHTML=icon;const s=document.createElement('span');s.textContent=label;a.append(s);return a;
}
function banner() {
  const a=document.createElement('a');a.href='/construction.html';a.className='jg-construction-promo';a.style.overflowWrap='anywhere';a.style.boxSizing='border-box';
  a.innerHTML='<span class="jg-promo-icon">'+icon+'</span><span class="jg-promo-copy"><small>JAMEENGHAR CONSTRUCTION</small><strong>Explore construction materials</strong><span>Discover local merchants, products and quotes.</span></span><span class="jg-promo-cta">Explore materials →</span>';
  return a;
}
function khataBanner() {
  const a=document.createElement('a');a.href='/construction-khata.html';a.className='jg-construction-promo jg-khata-promo';
  a.innerHTML='<span class="jg-promo-icon"><svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><rect x="10" y="7" width="28" height="34" rx="4"/><path class="accent" d="M16 16h16M16 23h16M16 30h10"/></svg></span><span class="jg-promo-copy"><small>JAMEENGHAR OWN PRODUCT</small><strong>Site Khata Book</strong><span>Track material, labour and every site payment in one private ledger.</span></span><span class="jg-promo-cta">Open Khata Book →</span>';
  return a;
}
function merchantBanner(){
  const a=banner();
  a.dataset.merchantSlot='true';
  a.href='/construction.html#catalogue';
  const copy=a.querySelector('.jg-promo-copy');
  copy.querySelector('small').textContent='MERCHANT CATALOGUE';
  copy.querySelector('strong').textContent='Browse building materials';
  copy.querySelector('span').textContent='Check published products and availability with merchants.';
  a.querySelector('.jg-promo-cta').textContent='View catalogue →';
  return a;
}
let featuredPromise;
function featuredProducts() {
  if(!featuredPromise) featuredPromise=(async()=>{
    const [app,db]=await Promise.all([
      import('https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js')]);
    // Keep public catalogue reads independent of the dashboard's default Firebase app.
    const name='jgh-public-promos';
    const instance=app.getApps().find(item=>item.name===name)??app.initializeApp({
      apiKey:'AIzaSyCLqBPwR6LfBHRe-pplNaRvztujCEOy2l8',authDomain:'jameenghar-ffdfd.firebaseapp.com',
      projectId:'jameenghar-ffdfd',appId:'1:554797022939:web:5abc3fd7e68ea6aeca56fe'},name);
    const result=await db.getDocs(db.query(db.collection(db.getFirestore(instance),'constructionProducts'),db.where('status','==','published'),db.limit(3)));
    return result.docs.map(d=>({...d.data(),id:d.id}));
  })();
  return featuredPromise;
}
async function enrichBanners() {
  try {
    const items=await featuredProducts();
    const valid=items.filter(p=>p.status==='published' && [p.title,p.merchantName,p.area,p.city,p.unit].every(v=>typeof v==='string'&&v.trim()) && Number.isFinite(Number(p.price)) && Number(p.price)>0);
    if(!valid.length)return;
    for(const [i,a] of Array.from(document.querySelectorAll('[data-merchant-slot]')).entries()) {
      const p=valid[i%valid.length];a.href='/construction.html?product='+encodeURIComponent(p.id)+'#catalogue';
      const copy=a.querySelector('.jg-promo-copy');
      copy.querySelector('small').textContent='JAMEENGHAR CONSTRUCTION · MERCHANT PRODUCT';
      copy.querySelector('strong').textContent=p.title;
      a.querySelector('.jg-promo-cta').textContent='View product →';
      copy.querySelector('span').textContent=p.merchantName+' · '+p.area+', '+p.city+' · ₹'+Number(p.price).toLocaleString('en-IN')+' / '+p.unit;
      if(p.image&&p.image.startsWith('data:image/jpeg;base64,')){
        const img=document.createElement('img');img.className='jg-promo-photo';img.alt='';img.style.maxWidth='30%';img.src=p.image;
        a.querySelector('.jg-promo-icon,.jg-promo-photo')?.replaceWith(img);
      }
    }
  } catch { /* Brand link remains available if catalogue is unavailable. */ }
}
let requested=false;
function requestProducts(){if(!requested){requested=true;enrichBanners();}}
export function addWorkspacePromos(side,content) {
  styles();side.append(banner());content.append(merchantBanner());requested=true;enrichBanners();
}
function mountPage() {
  const seller=document.querySelector('#dashboard .jg-side');
  const sellerContent=document.querySelector('#dashboard .jg-content');
  if (seller && sellerContent) {
    styles();seller.insertBefore(banner(),seller.querySelector('.side-foot'));
    const top=sellerContent.querySelector('.jg-top');if(top)top.after(merchantBanner());requestProducts();
  }
  if (location.pathname==='/' || location.pathname.endsWith('/index.html')) {
    const nav=document.querySelector('.navlinks'),hero=document.querySelector('main .hero');
    if(nav&&hero) {
      styles();nav.append(link('Construction'));hero.after(khataBanner());hero.nextElementSibling.after(banner());
      const properties=document.querySelector('#properties');if(properties)properties.after(merchantBanner());requestProducts();
    }
  }
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',mountPage);else mountPage();
