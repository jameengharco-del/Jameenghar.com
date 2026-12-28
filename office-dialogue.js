import {roles,work} from './office-core.js?v=hq1'
const norm=s=>String(s||'').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()
export async function respond(q,n,memory,lang,getRows,getProperties,extra){
 lang=lang===true?'hi':lang===false?'en':lang
 const pick=(a,b,c)=>lang==='en'?b:lang==='mix'&&c?c:a
 const repeat=/^(दोबारा बोलो|फिर से बताओ|repeat|say that again|phir se batao|dobara bolo)[ !।.?]*$/i.test(q.trim())
 if(repeat&&memory.last)return memory.last
 const last=memory.last
 const message=await turn(q.trim(),n,memory,lang,getRows,getProperties,extra,pick)
 const sentences=message.split(/(?<=[।.!?])\s+/)
 const answer=sentences.filter((x,i)=>!i||!sentences.slice(0,i).some(y=>norm(y)===norm(x))).join(' ')
 if(last&&norm(answer)===norm(last)){
  return pick('जानकारी वही है। आप किस हिस्से पर और बात करना चाहते हैं?','Nothing has changed. Which part should we go into?','अभी कोई change नहीं है। किस detail पर बात करें?')
 }
 return answer
}
async function turn(q,n,memory,lang,getRows,getProperties,extra,pick){
 const category=/कितनी|कितने|how many|कौन|कितना|रिपोर्ट|report|kitn|batao|btao|aaj|dikhao|बताओ|दिखाओ|क्या स्थिति|status|summary|कितना काम|आज|today|count|pending/i
 const follow=/^(aur |unme|inme|और|फिर|उन|इन|उस|इसमें|उनमें|इनमें|हाँ|हां|yes|what about|and |how many of|which of)/i
 if(/^(हाँ|हां|yes|जी|haan|ha|han|हाँ बताओ|हां बताओ)[।.! ]*$/i.test(q)&&memory.awaiting){q='follow-up report'}
 if(/^(no|nah[iy]?|नहीं|नही|नहीं चाहिए)[।.! ]*$/i.test(q)&&memory.awaiting){memory.awaiting=false;return pick('ठीक है।','All right.','ठीक है, इसे skip करते हैं।')}
 memory.awaiting=false
 if(/^(और|और बताओ|aur|aur batao|tell me more|what else)[।!?. ]*$/i.test(q)&&['leads','due'].includes(memory.topic))q=memory.topic==='leads'?'follow-up report':'next step'
 if(/आगे क्या|अब क्या|अगला कदम|next step|what next|ab kya|aage kya/i.test(q)&&['due','leads'].includes(memory.topic)){
  const rows=getRows()
  if(rows?.some(r=>r.late))return pick('पहले उन ग्राहकों से बात करें जिनकी तारीख निकल चुकी है।','Start with overdue follow-ups.','पहले सबसे पुराने overdue client से बात करें, फिर अगली call का time तय करें।')
  return pick('पहले बिना ज़िम्मेदार कर्मचारी वाली लीड जाँच लें।','Check for unassigned leads first.','पहले unassigned leads check कर लें।')
 }
 const topic=/कर्मचारी|employee|consultant/i.test(q)?'staff':/visit|विजि|विज़ि/i.test(q)?'visit':/फ़ॉलो|फॉलो|follow|overdue|बकाया|बाकी|pending/i.test(q)?'due':/लीड|lead|रिपोर्ट|report|brief|पहले क्या/i.test(q)?'leads':follow.test(q)?memory.topic:''
 if(/^(hi|hello|namaste|नमस्ते|हेलो|हैलो)[ !।.]*$/i.test(q))return pick('नमस्ते! आज की लीड देखें या पहले फ़ॉलो-अप की बात करें?','Hello! Shall we start with new leads or pending follow-ups?','Hi, बताइए। आज किस काम से शुरू करें?')

 if(/flat|plot|फ्लैट|प्लॉट|property search|प्रॉपर्टी खोज/i.test(q)&&/लाख|करोड़|खोज|दिखा|ढूँढ|ढूंढ|search|find|under|lakh|crore|किरा/i.test(q)){
  const items=work(2,q,null,await getProperties())
  const count=Number(items.match(/Verified results: (\d+)/)?.[1])
  const filters=items.split('\n')[0].replace('Only filters applied: ','')
  return pick('मैंने ये फ़िल्टर लगाए। '+filters+'। '+count+' लिस्टिंग मिलीं। पूरी सूची के लिए Run task चुनें।','I found '+count+' listings using '+filters+'. Choose Run task for the list.',count+' verified options मिले। Filters हैं '+filters+'। पूरी list के लिए Run task चुनें।')
 }
 if(/खर्च|income|expense/i.test(q)&&/\d/.test(q))return work(8,q)
 if(/website|वेबसाइट/i.test(q)&&/check|status|चल रही|कैसी|जाँच/i.test(q))return extra.health()
 if(/site khata|साइट खाता/i.test(q))return extra.construction()
 if(topic&&(category.test(q)||follow.test(q)||/पहले क्या|overdue|pending/i.test(q))&&!/कैसे|kaise|how to|कैसा जवाब|draft|सलाह|लिखो|लिखें/i.test(q)){
  const rows=getRows()
  if(!rows)return pick('लीड अभी लोड हो रही हैं। थोड़ी देर में फिर पूछिए।','The lead data is still loading. Please ask again shortly.','Leads अभी load हो रही हैं।')
  const today=/आज|today|aaj/i.test(q)||follow.test(q)&&memory.today&&!/सभी|कुल|all|total/i.test(q)
  const scope=today&&topic==='leads'||(today&&follow.test(q)&&memory.topic==='leads'&&/इनमें|उनमें|of them/i.test(q))?rows.filter(r=>r.today):rows
  const due=scope.filter(r=>r.due),late=due.filter(r=>r.late).length
  memory.topic=topic;memory.today=today
  if(topic==='staff')return rows.staff||pick('कर्मचारियों के फ़ॉलो-अप अभी लोड नहीं हुए।','Staff data is still loading.')
  if(topic==='visit'){
   const count=rows.filter(r=>r.status==='site-visit').length
   return pick('अभी '+count+' लीड साइट विज़िट के चरण में हैं। ये पक्की बुकिंग नहीं हैं।','We have '+count+' leads at the site visit stage. These are not confirmed bookings.',count+' leads अभी site visit stage में हैं। Booking confirm नहीं है।')
  }
  if(topic==='due'&&!due.length)return pick('फिलहाल कोई फ़ॉलो-अप बाकी नहीं है।','You’re caught up on follow-ups.','अभी कोई follow-up pending नहीं है।')
  if(topic==='due'&&late===due.length){
   if(late===1)return pick('एक फ़ॉलो-अप की तारीख निकल चुकी है।','One follow-up is overdue.','एक follow-up overdue है।')
   return pick('सभी '+late+' फ़ॉलो-अप की तारीख निकल चुकी है।','All '+late+' pending follow-ups are overdue.','सारे '+late+' follow-ups overdue हैं।')
  }
  if(topic==='due')return pick('अभी '+due.length+' फ़ॉलो-अप करने हैं। '+late+' की तारीख निकल चुकी है।','We have '+due.length+' follow-ups due, including '+late+' overdue.',due.length+' follow-ups pending हैं, जिनमें '+late+' overdue हैं।')
  if(/असाइन|assign/i.test(q)){
   const free=scope.filter(r=>!r.closed&&!r.assigned).length
   return pick('इनमें '+free+' खुली लीड हैं जो अभी किसी को सौंपी नहीं गई हैं।',free+' open leads are unassigned.',free+' active leads अभी unassigned हैं।')
  }
  memory.awaiting=!memory.askedFollowUp
  const ask=memory.awaiting
  memory.askedFollowUp=true
  const opened=scope.filter(r=>!r.closed).length
  if(!scope.length)return pick(today?'आज अभी तक कोई नई लीड नहीं आई है।':'अभी कोई लीड दर्ज नहीं है।',today?'No new enquiries yet today.':'There are no leads in the CRM yet.',today?'आज अभी तक कोई नई lead नहीं आई।':'अभी CRM में कोई lead नहीं है।')+(ask?pick(' पुराने फ़ॉलो-अप बताऊँ?',' Shall I check outstanding follow-ups?',' Pending follow-ups बताऊँ?'):'')
  if(opened===scope.length||scope.length===1){
   const suffix=ask?pick(' फ़ॉलो-अप भी बताऊँ?',' Shall I check follow-ups?',' Follow-ups भी बताऊँ?'):''
   if(scope.length===1)return pick(today?'आज एक लीड आई है।':'एक लीड दर्ज है।',today?'One lead came in today.':'There is one lead.',today?'आज एक lead आई है।':'CRM में एक lead है।')+suffix
   return pick((today?'आज आईं सभी ':'सभी ')+opened+' लीड अभी खुली हैं।','All '+opened+' leads'+(today?' from today':'')+' are open.',(today?'आज की सभी ':'सभी ')+opened+' leads अभी open हैं।')+suffix
  }
  if(lang==='mix')return (today?'आज '+scope.length+' leads आई हैं।':'Total '+scope.length+' leads हैं।')+' इनमें '+opened+' open हैं।'+(ask?' Follow-ups भी बताऊँ?':'')
  return pick((today?'आज '+scope.length+' लीड आई हैं।':'रिकॉर्ड में कुल '+scope.length+' लीड हैं।')+' इनमें '+scope.filter(r=>!r.closed).length+' अभी खुली हैं।'+(ask?' फ़ॉलो-अप भी बताऊँ?':''),(today?'Today we received ':'We have ')+scope.length+' leads, with '+scope.filter(r=>!r.closed).length+' open.'+(ask?' Would you like the follow-up count?':''))
 }

 if(/@|https?:|(?:\d[\s()+.-]*){10}/i.test(q))return pick('कृपया निजी जानकारी हटाकर सवाल पूछें।','Please omit private details.')
 const office=roles[n]?.[0]||'Team'
 const context=memory.context||[]
 const r=await fetch('https://jameenghar-ai.jameenghar-co.workers.dev/ask',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({task:'chat',lang,office,input:q.slice(0,250),context}),signal:AbortSignal.timeout(16000)})
 if(!r.ok)return pick('अभी जवाब नहीं मिल रहा है। थोड़ी देर बाद फिर कोशिश करें।','I cannot reach the assistant. Please try again shortly.','अभी connection नहीं हुआ। थोड़ी देर में try करें।')
 const answer=(await r.json()).answer.trim()
 memory.context=[...context,[q.slice(0,130),answer.slice(0,175)]].slice(-2)
 memory.topic=''
 return answer
}