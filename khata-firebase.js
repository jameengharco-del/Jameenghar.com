export async function connectFirebase(onUser,onError){
  const [app,auth,db]=await Promise.all([
    import('https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js')]);
  const config={apiKey:'AIzaSyCLqBPwR6LfBHRe-pplNaRvztujCEOy2l8',authDomain:'jameenghar-ffdfd.firebaseapp.com',projectId:'jameenghar-ffdfd',appId:'1:554797022939:web:5abc3fd7e68ea6aeca56fe'};
  const a=app.getApps().length?app.getApp():app.initializeApp(config), userAuth=auth.getAuth(a), store=db.getFirestore(a);
  let uid='';
  const root=()=>{if(!uid)throw Error('Sign in with a verified account.');return db.collection(store,'constructionKhatas',uid,'sites');};
  const site=id=>db.doc(root(),id);
  const sub=(id,name)=>db.collection(site(id),name);
  const plain=d=>({id:d.id,...Object.fromEntries(Object.entries(d.data()).map(([k,v])=>[k,v?.toMillis?v.toMillis():v]))});
  auth.onAuthStateChanged(userAuth,u=>{uid=u?.emailVerified?u.uid:'';onUser(u);},onError);
  return {
    login:(email,password)=>auth.signInWithEmailAndPassword(userAuth,email,password),
    logout:()=>auth.signOut(userAuth),
    verify:()=>auth.sendEmailVerification(userAuth.currentUser),
    watchSites:cb=>db.onSnapshot(root(),s=>cb(s.docs.map(plain)),onError),
    watchSite:(id,cb)=>{
      let entries=null,payments=null;
      const emit=()=>{if(entries&&payments)cb({entries,payments});};
      const e=db.onSnapshot(sub(id,'entries'),s=>{entries=s.docs.map(plain);emit();},onError);
      const p=db.onSnapshot(sub(id,'payments'),s=>{payments=s.docs.map(plain);emit();},onError);
      return ()=>{e();p();};
    },
    addSite:data=>db.addDoc(root(),{...data,createdAt:db.serverTimestamp()}),
    updateSite:(id,data)=>db.updateDoc(site(id),data),
    addExpense:(id,data)=>db.addDoc(sub(id,'entries'),{...data,occurredAt:new Date(data.occurredAt),voided:false,voidReason:'',lastPaymentId:'',createdAt:db.serverTimestamp()}),
    pay:async(id,entryId,data)=>{
      const ref=db.doc(sub(id,'entries'),entryId), payment=db.doc(sub(id,'payments'));
      await db.runTransaction(store,async tx=>{
        const snap=await tx.get(ref), e=snap.data();
        if(!e||e.voided||data.amount>e.amount-e.paid||data.amount<=0)throw Error('Payment exceeds the current pending balance.');
        tx.set(payment,{...data,entryId,occurredAt:new Date(data.occurredAt),createdAt:db.serverTimestamp()});
        tx.update(ref,{paid:e.paid+data.amount,lastPaymentId:payment.id});
      });
    },
    voidEntry:async(id,entryId,reason)=>{
      const ref=db.doc(sub(id,'entries'),entryId);
      await db.runTransaction(store,async tx=>{const s=await tx.get(ref);if(!s.exists()||s.data().voided)throw Error('Entry is unavailable.');
        tx.update(ref,{voided:true,voidReason:reason});});
    }
  };
}
