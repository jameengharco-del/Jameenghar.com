importScripts("https://www.gstatic.com/firebasejs/12.5.0/firebase-app-compat.js","https://www.gstatic.com/firebasejs/12.5.0/firebase-messaging-compat.js");
firebase.initializeApp({apiKey:"AIzaSyCLqBPwR6LfBHRe-pplNaRvztujCEOy2l8",authDomain:"jameenghar-ffdfd.firebaseapp.com",projectId:"jameenghar-ffdfd",messagingSenderId:"554797022939",appId:"1:554797022939:web:5abc3fd7e68ea6aeca56fe"});
firebase.messaging();
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 event.waitUntil(clients.openWindow("https://jameenghar.com/seller-dashboard.html"));
});
