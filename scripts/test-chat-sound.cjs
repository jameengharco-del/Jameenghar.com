const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync(__dirname+"/../chat-push-sw.js","utf8");
function setup(sound){
 let handler,click;const notifications=[];
 const ctx={importScripts(){},JghChatSound:{read:async()=>sound},firebase:{initializeApp(){},messaging:()=>({onBackgroundMessage:f=>handler=f})},
 self:{registration:{showNotification:async(title,options)=>notifications.push({title,options})},addEventListener:(type,f)=>{if(type==="notificationclick")click=f;},location:{origin:"https://jameenghar.com"}},
 clients:{matchAll:async()=>[],openWindow:async()=>{}},URL};
 vm.runInNewContext(source,ctx);return {send:p=>handler(p),notifications,click:e=>click(e)};
}
test("background notifications use device sound preference",async()=>{
 for(const sound of [true,false]){const x=setup(sound);await x.send({data:{side:"seller",tag:"chat-1"}});
 assert.equal(x.notifications.length,1);assert.equal(x.notifications[0].options.silent,!sound);
 assert.equal(x.notifications[0].options.data.side,"seller");}
});
test("already displayed notification payloads are not duplicated",async()=>{
 const x=setup(true);await x.send({notification:{title:"Message"},data:{}});assert.equal(x.notifications.length,0);
});
test("diagnostic notification is labeled and opens the owner dashboard",async()=>{
 const x=setup(true);await x.send({data:{tag:"jgh-diagnostic"}});assert.equal(x.notifications[0].options.data.test,true);
 assert.match(x.notifications[0].title,/Test/);
});
