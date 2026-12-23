import {predictIntent} from "./intent-model.js";
export const SITE = "https://jameenghar.com";
export const WHATSAPP = "919783813961";
export const destinations = Object.freeze({
  buy: {label:"Find a property", path:"/?startBuyer=1"},
  sell: {label:"Post a property", path:"/seller-dashboard.html?view=post"},
  buyer: {label:"Buyer Dashboard", path:"/?buyer=1"},
  seller: {label:"Seller Dashboard", path:"/seller-dashboard.html"},
  browse: {label:"Browse properties", path:"/#properties"},
  support: {label:"Contact support", path:"mailto:support@jameenghar.com"}
});
export const answers = Object.freeze({
  buy: "Tell us your preferred area, budget and property type in the secure requirement form. Your Buyer Dashboard will show matching properties after verification.",
  sell: "Sign in to your JameenGhar account to post. Add property details, photos, video and private authorization proof. Follow the checklist and review before submitting.",
  buyer: "Open your Buyer Dashboard to see matches, saved properties and conversations. Sign in with your verified JameenGhar email.",
  seller: "Open your Seller Dashboard to see Leads Universe, your listings, enquiries and conversations.",
  browse: "Browse current listings and use the filters to narrow down your search.",
  update: "Sign in to Seller Dashboard and open My Properties to manage your listing. If you cannot find it, contact support.",
  visit: "Open the property in your Buyer Dashboard and use its enquiry or conversation option to request a visit. Keep communication inside JameenGhar.",
  password: "Use Forgot password on the Buyer or Seller sign-in screen. Enter your JameenGhar email and check your inbox and spam folder for the reset link.",
  privacy: "Keep your exact location, identity documents, passwords and contact details private. Upload authorization proof only through the secure listing form.",
  support: "For help, email support@jameenghar.com. Never share passwords, OTPs or private documents in this chat.",
  menu: "Welcome to JameenGhar. Choose: 1 Find a property, 2 Post a property, 3 Buyer Dashboard, 4 Seller Dashboard, 5 Update listing, 6 Support."
});
export const routes = Object.freeze({
  buy:["buy","buyer"],sell:["sell","seller"],buyer:["buyer"],seller:["seller"],browse:["browse","buy"],
  update:["seller"],visit:["buyer"],password:["buyer","seller"],privacy:["sell"],support:["support"],menu:[]
});
export function classify(input) {
  const s=String(input||"").trim().toLowerCase().slice(0,1000);
  if(Object.hasOwn(answers,s))return s;
  if (/^(hi|hello|hey|namaste|namaskar|menu|help|start|hlo|0)[! .]*$/.test(s)||!s)return "menu";
  const number={"1":"buy","2":"sell","3":"buyer","4":"seller","5":"update","6":"support"}[s];
  if(number)return number;
  if (/password|passcode|pasword|login|log in|forgot|reset|पासवर्ड/.test(s))return "password";
  if (/privacy|private|document|proof|location leak|otp|निजी/.test(s))return "privacy";
  if (/buyer dashboard|buyer account|buyer deshboard/.test(s))return "buyer";
  if (/seller dashboard|seller account|seller deshboard|broker dashboard/.test(s))return "seller";
  if (/update|edit|change.*(listing|price|property)|my listing|draft|बदल/.test(s))return "update";
  if (/visit|appointment|site tour|विजिट/.test(s))return "visit";
  if (/support|human|agent|contact|problem|madad|सहायता/.test(s))return "support";
  if (/post|sell|list my|bech|बेच|पोस्ट/.test(s))return "sell";
  if (/buy|rent|chahiye|chaiye|kharid|खरीद|किराय/.test(s))return "buy";
  const predicted=predictIntent(s);if(predicted)return predicted;
  if (/buyer/.test(s))return "buyer";
  if (/seller|broker/.test(s))return "seller";
  if (/browse|search|property|properties|makaan|मकान/.test(s))return "browse";
  return "menu";
}
const hinglish = Object.freeze({
 buy:"Apni pasand ki location, budget aur property type secure requirement form mein bharein. Verification ke baad Buyer Dashboard mein matching properties milengi.",
 sell:"JameenGhar account se sign in karein. Property details, photos, video aur private authorization proof secure form mein upload karein. Submit se pehle preview dekhein.",
 buyer:"Buyer Dashboard mein matches, saved properties aur conversations dekhein. Apne verified JameenGhar email se sign in karein.",
 seller:"Seller Dashboard mein Leads Universe, listings, enquiries aur conversations dekhein.",
 browse:"Properties browse karein aur location, budget aur type ke filters lagayein.",
 update:"Seller Dashboard mein sign in karke My Properties kholein. Listing na mile toh support se contact karein.",
 visit:"Buyer Dashboard mein property ki enquiry ya conversation se site visit request karein.",
 password:"Sign-in screen par Forgot password dabayein. JameenGhar email daalein aur inbox aur spam folder check karein.",
 privacy:"Exact location, password, OTP aur private documents yahan share na karein. Proof sirf secure listing form mein upload karein.",
 support:"Insani madad ke liye support@jameenghar.com par email karein. Password ya OTP share na karein.",
 menu:"Namaste! 1 Property dhoondhein, 2 Property post karein, 3 Buyer Dashboard, 4 Seller Dashboard, 5 Listing update, 6 Support. Number bhejein."
});
export function replyFor(input) {
  const intent=classify(input);
  return {intent, text:(/chahiye|chaiye|namaste|namaskar|madad|bech|kharid|kaise|karo|kare|mein|mujhe|[\u0900-\u097f]/i.test(String(input))?hinglish:answers)[intent], actions:(routes[intent]||[]).map(key=>({key,...destinations[key]}))};
}
export function whatsappLink(intent="menu") {
  const text=({buy:"I want help finding a property",sell:"I want help posting a property",buyer:"I need Buyer Dashboard help",seller:"I need Seller Dashboard help",update:"I need help updating my listing",support:"I need JameenGhar support"})[intent]||"Namaste JameenGhar, I need assistance";
  return "https://wa.me/"+WHATSAPP+"?text="+encodeURIComponent(text);
}
export function whatsappReply(input) {
  const r=replyFor(input);
  return r.text+(r.actions.length ? "\n\n"+r.actions.map(a=>a.label+": "+(a.path.startsWith("/")?SITE+a.path:a.path)).join("\n") : "")+
    (r.intent==="menu" ? "\n\nReply 1–6, or email support@jameenghar.com for a person." : "\n\nReply MENU for options or email support@jameenghar.com for a person.");
}
