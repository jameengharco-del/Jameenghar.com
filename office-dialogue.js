import {roles,work} from './office-core.js?v=hq1'
export async function respond(q,n,memory,hi,getRows,getProperties,extra){
 const pick=(a,b)=>hi?a:b
 const category=/कितनी|कितने|how many|कौन|कितना|रिपोर्ट|report|बताओ|दिखाओ|क्या स्थिति|status|summary|कितना काम|आज|today|count|pending/i
 const follow=/^(और|फिर|उन|इन|उस|इसमें|उनमें|इनमें|हाँ|हां|yes|what about|and |how many of|which of)/i
 if(/^(हाँ|हां|yes|जी)[।.! ]*$/i.test(q)&&memory.topic==='leads')q='follow-up report'
 const topic=/कर्मचारी|employee|consultant/i.test(q)?'staff':/visit|विजि|विज़ि/i.test(q)?'visit':/फ़ॉलो|फॉलो|follow|overdue|बकाया|बाकी|pending/i.test(q)?'due':/लीड|lead|रिपोर्ट|report|brief|पहले क्या/i.test(q)?'leads':follow.test(q)?memory.topic:''
 if(/^(hi|hello|namaste|नमस्ते|हेलो|हैलो)[ !।.]*$/i.test(q))return pick('नमस्ते! आज की लीड देखें या पहले फ़ॉलो-अप की बात करें?','Hello! Shall we start with new leads or pending follow-ups?')
 if(/^(दोबारा बोलो|फिर से बताओ|repeat|say that again)[ !।.]*$/i.test(q)&&memory.last)return memory.last
 if(/flat|plot|फ्लैट|प्लॉट|property search|प्रॉपर्टी खोज/i.test(q)&&/लाख|करोड़|खोज|दिखा|ढूँढ|ढूंढ|search|find|under|lakh|crore|किरा/i.test(q)){
  const items=work(2,q,null,await getProperties())
  const count=Number(items.match(/Verified results: (\d+)/)?.[1])
  const filters=items.split('\n')[0].replace('Only filters applied: ','')
  return pick('मैंने ये फ़िल्टर लगाए। '+filters+'। '+count+' लिस्टिंग मिलीं। पूरी सूची के लिए Run task चुनें।','I found '+count+' listings using '+filters+'. Choose Run task for the list.')
 }
 if(/खर्च|income|expense/i.test(q)&&/\d/.test(q))return work(8,q)
 if(/website|वेबसाइट/i.test(q)&&/check|status|चल रही|कैसी|जाँच/i.test(q))return extra.health()
 if(/site khata|साइट खाता/i.test(q))return extra.construction()
 if(topic&&(category.test(q)||follow.test(q)||/पहले क्या|overdue|pending/i.test(q))&&!/कैसे|how to|कैसा जवाब|draft|सलाह|लिखो|लिखें/i.test(q)){
  const rows=getRows()
  if(!rows)return pick('लीड अभी लोड हो रही हैं। थोड़ी देर में फिर पूछिए।','The lead data is still loading. Please ask again shortly.')
  const today=/आज|today/i.test(q)||follow.test(q)&&memory.today&&!/सभी|कुल|all|total/i.test(q)
  const scope=today&&topic==='leads'||(today&&follow.test(q)&&memory.topic==='leads'&&/इनमें|उनमें|of them/i.test(q))?rows.filter(r=>r.today):rows
  const due=scope.filter(r=>r.due),late=due.filter(r=>r.late).length
  memory.topic=topic;memory.today=today
  if(topic==='staff')return rows.staff||pick('कर्मचारियों के फ़ॉलो-अप अभी लोड नहीं हुए।','Staff data is still loading.')
  if(topic==='visit'){
   const count=rows.filter(r=>r.status==='site-visit').length
   return pick('अभी '+count+' लीड साइट विज़िट के चरण में हैं। ये पक्की बुकिंग नहीं हैं।','We have '+count+' leads at the site visit stage. These are not confirmed bookings.')
  }
  if(topic==='due')return pick('अभी '+due.length+' फ़ॉलो-अप करने हैं। '+late+' की तारीख निकल चुकी है।','We have '+due.length+' follow-ups due, including '+late+' overdue.')
  if(/असाइन|assigned/i.test(q)){
   const free=scope.filter(r=>!r.closed&&!r.assigned).length
   return pick('इनमें '+free+' खुली लीड हैं जो अभी किसी को सौंपी नहीं गई हैं।',free+' open leads are unassigned.')
  }
  return pick((today?'आज '+scope.length+' लीड आई हैं।':'रिकॉर्ड में कुल '+scope.length+' लीड हैं।')+' इनमें '+scope.filter(r=>!r.closed).length+' अभी खुली हैं। फ़ॉलो-अप भी बताऊँ?',(today?'Today we received ':'We have ')+scope.length+' leads, with '+scope.filter(r=>!r.closed).length+' open. Would you like the follow-up count?')
 }

 if(/@|https?:|(?:\d[\s()+.-]*){10}/i.test(q))return pick('कृपया निजी जानकारी हटाकर सवाल पूछें।','Please omit private details.')
 const [name,,job]=roles[n]||roles[0]
 const prefix='JameenGhar '+name+'. '+job+' Speak directly in first person to the owner. Two short sentences. No markdown. Never pretend to have acted. '
 const input=(prefix+q+' '+(memory.context||'')).slice(0,450)
 const r=await fetch('https://jameenghar-ai.jameenghar-co.workers.dev/ask',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({task:'chat',lang:hi?'hi':'en',input}),signal:AbortSignal.timeout(16000)})
 if(!r.ok)return pick('अभी जवाब नहीं मिल रहा है। थोड़ी देर बाद फिर कोशिश करें।','I cannot reach the assistant. Please try again shortly.')
 const answer=(await r.json()).answer.trim()
 memory.context='Earlier: '+q.slice(0,75)+' / '+answer.slice(0,95)
 memory.topic=''
 return answer
}