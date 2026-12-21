importScripts("/chat-sound-settings.js?v=1","https://www.gstatic.com/firebasejs/12.5.0/firebase-app-compat.js","https://www.gstatic.com/firebasejs/12.5.0/firebase-messaging-compat.js");
firebase.initializeApp({apiKey:"AIzaSyCLqBPwR6LfBHRe-pplNaRvztujCEOy2l8",authDomain:"jameenghar-ffdfd.firebaseapp.com",projectId:"jameenghar-ffdfd",messagingSenderId:"554797022939",appId:"1:554797022939:web:5abc3fd7e68ea6aeca56fe"});
firebase.messaging().onBackgroundMessage(async payload=>{
 // Notification payloads are already displayed by Firebase.
 if(payload.notification)return;
 const side=payload.data?.side==="seller"?"seller":"buyer";
 const test=payload.data?.tag==="jgh-diagnostic";
 const sound=await globalThis.JghChatSound.read();
 return self.registration.showNotification(test?"JameenGhar · Test notification":"JameenGhar · New message",{body:test?"Your notification test arrived.":"Open your dashboard to read it.",icon:"/jgh-app-icon.svg",silent:!sound,tag:payload.data?.tag||"jgh-chat",data:{side,test}});
});
self.addEventListener("notificationclick",e=>{
 e.notification.close();
 const url=e.notification.data?.test?"/admin.html":e.notification.data?.side==="seller"?"/seller-dashboard.html?view=chat":"/?buyer=1&view=chat";
 e.waitUntil((async()=>{
  const target=new URL(url,self.location.origin).href;
  const windows=await clients.matchAll({type:"window",includeUncontrolled:true});
  const existing=windows.find(w=>w.url===target);
  if(existing)return existing.focus();
  return clients.openWindow(target);
 })());
});
