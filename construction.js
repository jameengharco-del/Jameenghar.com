const categories = [
  ['Cement & concrete','cement'],['Steel & TMT','steel'],['Bricks & blocks','bricks'],
  ['Tiles & stone','tiles'],['Plumbing','plumbing'],['Electrical','electrical'],
  ['Paint & chemicals','paint'],['Tools & hardware','tools'],['Doors & windows','doors'],['Other','other']
];
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const money=n=>'₹'+Number(n).toLocaleString('en-IN');
const field=(name,label,type='text',value='')=>'<label>'+esc(label)+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" required></label>';
const select=(name,label,values)=>'<label>'+esc(label)+'<select name="'+name+'">'+values.map(v=>'<option>'+esc(v)+'</option>').join('')+'</select></label>';
const form=(action,fields,label)=>'<form class="jc-form" data-action="'+action+'">'+fields+'<button class="jc-primary">'+esc(label)+'</button></form>';
let F, user=null, products=[], category='', search='', city='', workspace=false, mode='home', selected='', merchant=null, stopProducts=null;
let stopThread=null, stopEnquiries=null, alertStops=[];
const ownerUid='P46WrdzpVWVHVC4t6vqIOYcZfxC3';
const asset=cat=>'./construction-assets/'+(categories.find(x=>x[0]===cat)?.[1]||'other')+'.webp';
function status(t){$('catalogueStatus').textContent=t;}
function account(t){$('accountStatus').textContent=t;}
function drawCategories(){
  $('categories').innerHTML=categories.map(([name,slug])=>'<button type="button" class="jc-category" data-category="'+esc(name)+'" aria-pressed="'+(category===name)+'"><img loading="lazy" src="./construction-assets/'+slug+'.webp" alt=""><strong>'+esc(name)+'</strong></button>').join('');
}
function drawProducts(){
  const list=products.filter(p=>(!category||p.category===category)&&(!city||(p.city+' '+p.area).toLowerCase().includes(city))&&
    (!search||[p.title,p.category,p.merchantName,p.description].join(' ').toLowerCase().includes(search)));
  status(list.length?list.length+' published products':'No matching published products yet.');
  $('products').innerHTML=list.map(p=>'<article class="jc-card"><img loading="lazy" src="'+esc(p.image||asset(p.category))+'" alt=""><span class="jc-tag">'+esc(p.category)+'</span><h3>'+esc(p.title)+'</h3><p>'+esc(p.merchantName)+' · '+esc(p.area)+', '+esc(p.city)+'</p><p>'+esc(p.description)+'</p><div class="jc-price">'+money(p.price)+' / '+esc(p.unit)+'</div><p>Available: '+esc(p.stock)+' '+esc(p.unit)+'</p>'+(p.stock>0?'<button type="button" data-enquire="'+esc(p.id)+'">Request quote</button>':'<span class="jc-tag">Out of stock</span>')+'</article>').join('');
}
function openWorkspace(next='home'){
  stopEnquiries?.();stopEnquiries=null;stopThread?.();stopThread=null;
  workspace=true;mode=next;$('workspace').hidden=false;$('workspace').scrollIntoView({behavior:'smooth'});
  renderWorkspace();
}
function renderWorkspace(){
  if(!workspace)return;
  if(!F){account('Connection unavailable. Please retry later.');return;}
  account(user?'Signed in as '+user.email:'Sign in with your verified JameenGhar account.');
  if(!user){
    $('workspaceBody').innerHTML=form('login',field('email','Email','email')+field('password','Password','password'),'Sign in')+
      '<p><a href="/?buyer=1">Create or verify a JameenGhar account</a>, then return here.</p>';return;
  }
  if(!user.emailVerified){$('workspaceBody').innerHTML='<p>Verify your email in JameenGhar before using the workspace.</p><button data-verify>Send verification email</button>';return;}
  if(mode==='enquire'){renderEnquiry();return;}
  if(mode==='buyer'){
    $('workspaceBody').innerHTML='<h3>My enquiries</h3><div id="myEnquiries"></div><button data-home>Merchant workspace</button><button data-signout>Sign out</button>';
    showEnquiries('buyerUid',user.uid,'myEnquiries');return;
  }
  if(user.uid===ownerUid){loadOwner();return;}
  loadMerchant();
}
async function loadMerchant(){
  try{
    const snap=await F.getDoc(F.doc(F.db,'constructionMerchants',user.uid));
    merchant=snap.exists()?snap.data():null;
    let html='';
    if(!merchant) html=form('apply',field('businessName','Business name')+select('kind','Business type',['Shop','Showroom','Distributor','Manufacturer'])+
      field('city','City')+field('area','Public area')+field('address','Private business address'),'Submit merchant application');
    else if(merchant.status!=='approved') html='<div class="jc-private">Merchant application pending Owner review.</div>';
    else html='<div class="jc-private">Approved merchant · '+esc(merchant.businessName)+'</div>'+
      form('product',field('title','Material name')+select('category','Category',categories.map(x=>x[0]))+
        field('price','Price in ₹','number')+field('stock','Available stock','number')+field('unit','Unit (bag, kg, piece)')+
        '<label>Description<textarea name="description" maxlength="600" required></textarea></label>'+
        '<label>Optional product photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>','Submit product for review');
    $('workspaceBody').innerHTML=html+'<h3>My products</h3><div id="myProducts"></div><h3>Enquiries</h3><div id="myEnquiries"></div><button data-buyer>My buyer enquiries</button> <button data-signout>Sign out</button>';
    const ps=await F.getDocs(F.query(F.collection(F.db,'constructionProducts'),F.where('merchantUid','==',user.uid),F.limit(100)));
    $('myProducts').innerHTML=ps.docs.map(d=>{
      const p=d.data();return '<div class="jc-private"><strong>'+esc(p.title)+'</strong> · '+esc(p.status)+
        form('stock','<input type="hidden" name="id" value="'+esc(d.id)+'">'+field('price','Price in ₹','number',p.price)+
          field('stock','Available stock','number',p.stock),'Update price and stock')+'</div>';
    }).join('')||'<p>No products yet.</p>';
    await showEnquiries('merchantUid',user.uid,'myEnquiries');
  }catch(e){account('Workspace could not load: '+e.message);}
}
function showEnquiries(key,uid,target){
  stopEnquiries?.();
  stopEnquiries=F.onSnapshot(F.query(F.collection(F.db,'constructionEnquiries'),F.where(key,'==',uid),F.limit(100)),snap=>{
  const el=$(target);if(!el)return;
  el.innerHTML=snap.docs.map(d=>{
    const e=d.data();
    return '<div class="jc-private"><strong>'+esc(e.productTitle)+'</strong><p>Quantity: '+esc(e.quantity)+'</p><p>'+esc(e.message)+'</p>'+
      '<button data-thread="'+esc(d.id)+'">Open chat & price discussion</button></div>';
  }).join('')||'<p>No enquiries yet.</p>';
  },()=>{if($(target))$(target).textContent='Enquiries could not be loaded.';});
}
function seen(id){try{localStorage.setItem('jc-seen-'+user.uid+'-'+id,String(Date.now()));}catch{}}
function thread(id){
  seen(id);stopThread?.();
  let box=$('threadBox');if(!box){box=document.createElement('section');box.id='threadBox';$('workspaceBody').append(box);}
  box.innerHTML='<h3>Private conversation</h3><div id="threadMessages"></div>'+
    '<form class="jc-form" data-action="message" data-id="'+esc(id)+'"><label>Message<textarea name="text" maxlength="600" required></textarea></label>'+
    '<label>Price per unit ₹ (optional)<input name="offerPrice" type="number" min="0" step="any"></label><button class="jc-primary">Send message</button></form>';
  stopThread=F.onSnapshot(F.query(F.collection(F.db,'constructionEnquiries',id,'messages'),F.orderBy('createdAt'),F.limit(100)),s=>{
    if(!$('threadMessages'))return;
    $('threadMessages').innerHTML=s.docs.map(d=>{const m=d.data();return '<div class="jc-private"><strong>'+(m.senderUid===user.uid?'You':'Other participant')+
      '</strong><p>'+esc(m.text)+'</p>'+(m.offerPrice>0?'<p>Offer: '+money(m.offerPrice)+' / unit</p>':'')+'</div>';}).join('')||'<p>No messages yet.</p>';
  },()=>{if($('threadMessages'))$('threadMessages').textContent='Conversation unavailable.';});
  box.scrollIntoView({behavior:'smooth'});
}
function watchAlerts(u){
  for(const stop of alertStops)stop();alertStops=[];
  if(!u?.emailVerified){$('workspaceBtn').textContent='Merchant workspace';return;}
  const counts={merchant:0,buyer:0};
  for(const [key,label] of [['merchantUid','merchant'],['buyerUid','buyer']]){
    const q=F.query(F.collection(F.db,'constructionEnquiries'),F.where(key,'==',u.uid),F.limit(100));
    alertStops.push(F.onSnapshot(q,s=>{
      counts[label]=s.docs.filter(d=>{let t=d.data().updatedAt?.toMillis?.()||0;return t>Number(localStorage.getItem('jc-seen-'+u.uid+'-'+d.id)||0);}).length;
      const n=counts.merchant+counts.buyer;$('workspaceBtn').textContent='Merchant workspace'+(n?' · '+n+' new':'');
    },()=>{}));
  }
}
async function loadOwner(){
  try{
    const [ms,ps]=await Promise.all([
      F.getDocs(F.query(F.collection(F.db,'constructionMerchants'),F.limit(100))),
      F.getDocs(F.query(F.collection(F.db,'constructionProducts'),F.where('status','==','pending'),F.limit(100)))
    ]);
    $('workspaceBody').innerHTML='<h3>Merchant applications</h3>'+ms.docs.map(d=>{
      const m=d.data();return '<div class="jc-private"><strong>'+esc(m.businessName)+'</strong><p>'+esc(m.kind)+' · '+esc(m.area)+', '+esc(m.city)+'</p><p>Private address: '+esc(m.address)+'</p><p>'+esc(m.status)+'</p>'+
        (m.status==='pending'?'<button data-approve="'+esc(d.id)+'">Approve merchant</button>':'')+'</div>';
    }).join('')+'<h3>Products awaiting review</h3>'+ps.docs.map(d=>{
      const p=d.data();return '<div class="jc-private"><strong>'+esc(p.title)+'</strong><p>'+esc(p.merchantName)+' · '+money(p.price)+' / '+esc(p.unit)+'</p><p>'+esc(p.description)+'</p>'+
        (p.image?'<img class="jc-review-photo" src="'+esc(p.image)+'" alt="Product photo">':'')+
        '<button data-publish="'+esc(d.id)+'">Publish product</button></div>';
    }).join('')+'<button data-buyer>My buyer enquiries</button> <button data-signout>Sign out</button>';
  }catch(e){account('Owner workspace could not load: '+e.message);}
}
async function enquire(id){
  selected=id;openWorkspace('enquire');
}
function renderEnquiry(){
  const id=selected;
  const p=products.find(x=>x.id===id);if(!p)return;
  $('workspaceBody').innerHTML='<h3>Request a quote · '+esc(p.title)+'</h3>'+
    form('enquire',field('quantity','Quantity','number','1')+'<label>Requirement<textarea name="message" maxlength="600" required placeholder="Grade, size or specifications"></textarea></label>'+
      '<p class="jc-muted">Do not include private contact or payment details.</p>','Send enquiry')+
    '<h3>My enquiries</h3><div id="myEnquiries"></div>';
    showEnquiries('buyerUid',user.uid,'myEnquiries');
}
async function photo(file){
  if(!file||!file.size)return '';
  if(file.size>2000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose JPG, PNG or WebP under 2 MB.');
  const bitmap=await createImageBitmap(file), canvas=document.createElement('canvas');
  const scale=Math.min(1,700/Math.max(bitmap.width,bitmap.height));canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  const data=canvas.toDataURL('image/jpeg',0.72);if(data.length>180000)throw Error('Photo is too large after resizing.');return data;
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.category){category=category===b.dataset.category?'':b.dataset.category;drawCategories();drawProducts();$('catalogue').scrollIntoView({behavior:'smooth'});}
  if(b.id==='clear'){category=search=city='';$('search').reset();drawCategories();drawProducts();}
  if(b.id==='workspaceBtn')openWorkspace();
  if(b.id==='closeWorkspace'){workspace=false;stopEnquiries?.();stopThread?.();$('workspace').hidden=true;selected='';}
  if(b.hasAttribute('data-buyer'))openWorkspace('buyer');
  if(b.hasAttribute('data-home'))openWorkspace();
  if(b.dataset.thread&&F&&user){try{thread(b.dataset.thread);}catch(err){account(err.message);}return;}
  if(b.dataset.enquire)await enquire(b.dataset.enquire);
  if(!F)return;
  try{
    if(b.hasAttribute('data-signout')){await F.signOut(F.auth);return;}
    if(b.hasAttribute('data-verify')){await F.sendEmailVerification(user);account('Verification email requested.');return;}
    if(b.dataset.approve){await F.updateDoc(F.doc(F.db,'constructionMerchants',b.dataset.approve),{status:'approved'});await loadOwner();}
    if(b.dataset.publish){await F.updateDoc(F.doc(F.db,'constructionProducts',b.dataset.publish),{status:'published',updatedAt:F.serverTimestamp()});await loadOwner();}
  }catch(err){account('Action failed: '+err.message);}
});
$('search').addEventListener('submit',e=>{e.preventDefault();const p=Object.fromEntries(new FormData(e.target));search=p.query.trim().toLowerCase();city=p.city.trim().toLowerCase();drawProducts();$('catalogue').scrollIntoView({behavior:'smooth'});});
document.addEventListener('submit',async e=>{
  const formEl=e.target.closest('[data-action]');if(!formEl)return;e.preventDefault();
  if(!F){account('Connection unavailable.');return;}
  const p=Object.fromEntries(new FormData(formEl)), action=formEl.dataset.action, button=formEl.querySelector('button');button.disabled=true;
  try{
    if(action==='login'){await F.signInWithEmailAndPassword(F.auth,p.email,p.password);formEl.reset();return;}
    if(action==='apply'){
      await F.setDoc(F.doc(F.db,'constructionMerchants',user.uid),{uid:user.uid,businessName:p.businessName.trim(),kind:p.kind,city:p.city.trim(),area:p.area.trim(),address:p.address.trim(),status:'pending',createdAt:F.serverTimestamp()});
      await loadMerchant();
    }else if(action==='product'){
      const img=await photo(p.photo), stamp=F.serverTimestamp();
      await F.addDoc(F.collection(F.db,'constructionProducts'),{merchantUid:user.uid,merchantName:merchant.businessName,city:merchant.city,area:merchant.area,
        title:p.title.trim(),category:p.category,price:Number(p.price),stock:Number(p.stock),unit:p.unit.trim(),description:p.description.trim(),image:img,status:'pending',createdAt:stamp,updatedAt:stamp});
      await loadMerchant();
    }else if(action==='stock'){
      await F.updateDoc(F.doc(F.db,'constructionProducts',p.id),{price:Number(p.price),stock:Number(p.stock),updatedAt:F.serverTimestamp()});await loadMerchant();
    }else if(action==='enquire'){
      const pdt=products.find(x=>x.id===selected);if(!pdt)throw Error('Product unavailable.');
      await F.addDoc(F.collection(F.db,'constructionEnquiries'),{buyerUid:user.uid,merchantUid:pdt.merchantUid,productId:pdt.id,productTitle:pdt.title,
        quantity:Number(p.quantity),message:p.message.trim(),response:'',createdAt:F.serverTimestamp(),updatedAt:F.serverTimestamp()});
      selected='';openWorkspace('buyer');account('Enquiry sent.');
    }else if(action==='message'){
      const id=formEl.dataset.id, batch=F.writeBatch(F.db), ref=F.doc(F.collection(F.db,'constructionEnquiries',id,'messages'));
      batch.set(ref,{senderUid:user.uid,text:p.text.trim(),offerPrice:Number(p.offerPrice||0),createdAt:F.serverTimestamp()});
      batch.update(F.doc(F.db,'constructionEnquiries',id),{updatedAt:F.serverTimestamp()});await batch.commit();
      seen(id);formEl.reset();
    }
  }catch(err){account('Action failed: '+err.message);}finally{button.disabled=false;}
});
drawCategories();drawProducts();
async function boot(){
  try{
    const [app,auth,db]=await Promise.all([
      import('https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js')]);
    const config={apiKey:'AIzaSyCLqBPwR6LfBHRe-pplNaRvztujCEOy2l8',authDomain:'jameenghar-ffdfd.firebaseapp.com',projectId:'jameenghar-ffdfd',appId:'1:554797022939:web:5abc3fd7e68ea6aeca56fe'};
    const instance=app.initializeApp(config);F={...auth,...db,auth:auth.getAuth(instance),db:db.getFirestore(instance)};
    F.onAuthStateChanged(F.auth,u=>{user=u;merchant=null;stopThread?.();watchAlerts(u);if(workspace)renderWorkspace();});
    stopProducts=F.onSnapshot(F.query(F.collection(F.db,'constructionProducts'),F.where('status','==','published'),F.limit(100)),snap=>{
      products=snap.docs.map(d=>({id:d.id,...d.data()}));drawProducts();
      const requested=new URLSearchParams(location.search).get('product');
      if(requested&&!category&&!search&&!city){
        const target=Array.from(document.querySelectorAll('[data-enquire]')).find(b=>b.dataset.enquire===requested);
        if(target){target.closest('article').classList.add('jc-highlight');target.closest('article').scrollIntoView({block:'center'});}
      }
    },()=>status('Catalogue is unavailable. Please try again later.'));
  }catch{status('Catalogue connection unavailable. Categories remain available to browse.');if(workspace)renderWorkspace();}
}
boot();
