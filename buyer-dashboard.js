import {mountBuyerWorkspace} from "./buyer-workspace.js?v=owner-activity-1";
import {rememberDashboard,chooseDashboard,dashboardPath,mayAutoOpen} from "./dashboard-return.js?v=1";
import {initializeApp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";
import {getAuth, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, reload} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";
import {getFirestore, collection, query, where, getDocs, getDoc, doc, limit} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {mountPasswordControls} from "./password-controls.js?v=buyer-3";
import {matchBuyerListing, buyerListingEligible} from "./smart-match-core.js";
import {resolvePublicLocality} from "./locality-search.js?v=buyer-2";

export function initBuyerDashboard(config, options) {
  const app = initializeApp(config, "visitor-demand"), auth = getAuth(app), db = getFirestore(app);
  const $ = id => document.getElementById(id);
  const {buyerMode, getListings, changeView, listingsLoaded, listingsFailed} = options;
  const nav = $("buyerNav"), bar = $("buyerBar"), intro = $("buyerIntro"), summary = $("buyerSummary");
  let workspace=null;
  async function openReturningDashboard(user) {
    if (!user?.emailVerified || !mayAutoOpen(new URL(location.href))) return;
    const [profile, sellerAccess, buyer] = await Promise.allSettled([
      getDoc(doc(db,"sellerProfiles",user.uid)),
      getDoc(doc(db,"sellerWorkspaceAccess",user.uid)),
      getDocs(query(collection(db,"marketDemands"),where("source","==","visitor"),
        where("creatorUid","==",user.uid),where("verification","==","email"),limit(1)))
    ]);
    if (auth.currentUser?.uid !== user.uid || !mayAutoOpen(new URL(location.href))) return;
    const sellerProfile = profile.status==="fulfilled" && profile.value.exists();
    const seller = sellerProfile || (sellerAccess.status==="fulfilled" && sellerAccess.value.exists());
    const hasBuyer = buyer.status==="fulfilled" && !buyer.value.empty;
    const path = dashboardPath(chooseDashboard(user.uid,{sellerProfile,seller,buyer:hasBuyer}));
    if (path) location.replace(path);
  }
  let demand = null, planet = false, generation = 0, pointsReady = false, pointLoad = null;
  const points = new Map();
  const dialog = document.createElement("dialog");
  dialog.className = "buyer-dialog";
  dialog.innerHTML = `<button class="close-login" type="button" aria-label="Close">✕</button>
    <h2>Buyer Login</h2><p>Use your email as your Buyer Login ID and enter your saved password.</p>
    <form><label for="buyerLoginEmail">Email</label><input id="buyerLoginEmail" type="email" autocomplete="email" required>
    <label for="buyerLoginPassword">Password</label><input id="buyerLoginPassword" type="password" autocomplete="current-password" required>
    <div class="actions"><button class="btn btn-primary" type="submit">Sign in</button>
    <button class="btn btn-outline" type="button" data-reset>Forgot password?</button></div></form>
    <p data-login-status role="status" aria-live="polite"></p><a class="link" data-create>Submit a new requirement →</a>`;
  document.body.append(dialog);
  mountPasswordControls($("buyerLoginPassword"));
  const status = dialog.querySelector("[data-login-status]"), form = dialog.querySelector("form");
  const show = message => { status.textContent = message || ""; if (!dialog.open) dialog.showModal(); };
  dialog.querySelector(".close-login").onclick = () => dialog.close();
  dialog.querySelector("[data-create]").href = new URL("./?startBuyer=1", location.href).href;
  dialog.querySelector("[data-reset]").onclick = async () => {
    const email = $("buyerLoginEmail").value.trim();
    if (!email || !$("buyerLoginEmail").reportValidity()) { status.textContent = "Enter your registered email first."; return; }
    try { await sendPasswordResetEmail(auth, email); status.textContent = "If the account exists, a reset email has been sent."; }
    catch { status.textContent = "Could not request a reset. Please try again."; }
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('[type="submit"]'); button.disabled = true;
    try {
      const {user} = await signInWithEmailAndPassword(auth, $("buyerLoginEmail").value.trim(), $("buyerLoginPassword").value);
      await reload(user); await user.getIdToken(true);
      if (!user.emailVerified) { status.textContent = "Verify your email first using the link sent to you."; return; }
      $("buyerLoginPassword").value = "";
      dialog.close();
      location.assign(new URL("./?buyer=1", location.href).href);
    } catch { status.textContent = "Could not sign in. Check your email and password."; }
    finally { button.disabled = false; }
  };
  nav.onclick = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (auth.currentUser?.emailVerified) location.assign(new URL("./?buyer=1", location.href).href);
    else show();
  };
  function loadPublicPoints() {
    if (pointLoad || !listingsLoaded() || !demand) return;
    const candidates = getListings().filter(p=>buyerListingEligible(demand,p));
    let next = 0;
    async function worker() {
      while (next < candidates.length) {
        const listing = candidates[next++];
        try { points.set(listing.id,await resolvePublicLocality(listing.locality,listing.city)); }
        catch { points.set(listing.id,null); }
      }
    }
    pointLoad = Promise.all(Array.from({length:Math.min(4,candidates.length)},worker)).then(()=>{
      pointsReady = true;
      renderView(false);
    });
  }
  function getOverview(){
    const listings=getListings();
    return {failed:listingsFailed(),total:listingsLoaded()?listings.length:null,
      matches:listingsLoaded()&&pointsReady?listings.filter(p=>matchBuyerListing(demand,p,points.get(p.id))).length:null};
  }
  function renderView(reset = true) {
    if (!buyerMode || !demand) return;
    const matches = new Map();
    if (planet) for (const listing of getListings()) {
      const match = matchBuyerListing(demand, listing, points.get(listing.id));
      if (match) matches.set(listing.id, match);
    }
    changeView(planet, matches, reset);
    $("buyerAll").setAttribute("aria-pressed", String(!planet));
    $("buyerPlanet").setAttribute("aria-pressed", String(planet));
    $("buyerRetry").hidden = !listingsFailed();
    summary.textContent = listingsFailed() ? "Properties could not load. Please retry." : planet
      ? "My Planet · " + demand.purpose + " · " + demand.propertyType + " · Near " + demand.locationLabel +
        " · Budget ₹" + Number(demand.budget).toLocaleString("en-IN") +
        (listingsLoaded() && pointsReady ? " · " + matches.size + " matching properties" : " · Checking nearby properties…")
      : "All published properties · Browse and enquire as a buyer.";
    loadPublicPoints();
    document.dispatchEvent(new Event("buyer-overview-update"));
  }
  $("buyerAll").onclick = () => { planet = false; renderView(); };
  $("buyerPlanet").onclick = () => { planet = true; renderView(); };
  document.addEventListener("buyer-listings-ready", renderView);
  $("buyerSignOut").onclick = async () => { await signOut(auth); location.assign(new URL("./", location.href).href); };
  onAuthStateChanged(auth, async user => {
    const current = ++generation;
    workspace?.destroy();workspace=null;
    nav.setAttribute("aria-label", user?.emailVerified ? "Open Buyer Dashboard" : "Sign in to Buyer Dashboard");
    if (!buyerMode) { await openReturningDashboard(user); return; }
    bar.hidden = true; intro.hidden = true; demand = null;
    if (!user?.emailVerified) { show("Sign in with your verified buyer account."); return; }
    try {
      const snapshot = await getDocs(query(collection(db, "marketDemands"),
        where("source", "==", "visitor"), where("creatorUid", "==", user.uid), where("verification", "==", "email")));
      if (current !== generation) return;
      const rows = snapshot.docs.map(d => ({id:d.id,...d.data()})).sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      if (!rows.length) { show("No verified requirement found. Submit a requirement to create your Buyer Dashboard."); return; }
      demand = rows[0]; planet = new URLSearchParams(location.search).get("planet") === "1";
      $("buyerGreeting").textContent = "Buyer Dashboard · " + demand.creatorName;
      bar.hidden = false; intro.hidden = false; nav.hidden = true;
      document.body.classList.remove("buyer-pending"); document.body.classList.add("buyer-active");
      renderView();
      workspace=mountBuyerWorkspace({user,db,demandIds:rows.map(d=>d.id),demand,getListings,getOverview,showBrowse:()=>$("buyerAll").click(),showPlanet:()=>$("buyerPlanet").click(),
        showSaved:()=>{$("buyerAll").click();document.dispatchEvent(new CustomEvent("buyer-saved-filter",{detail:true}));},
        signOut:()=>$("buyerSignOut").click(),resetPassword:()=>sendPasswordResetEmail(auth,user.email)});
      workspace.select(new URLSearchParams(location.search).get("view")==="chat"?"chat":planet?"planet":"overview");
      rememberDashboard(user.uid,"buyer");
    } catch (error) {
      if (current !== generation) return;
      console.error("Buyer requirement could not be loaded", error);
      show("Your dashboard could not load. Please try again later.");
    }
  });
}



