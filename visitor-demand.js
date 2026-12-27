import {resumeAlerts} from "./alert-outbox.js";
import {saveBuyerPassword} from "./buyer-password-setup.js?v=1";
import {announceLead} from "./seller-push.js?v=2";
import {sellerDemandCard} from "./seller-demand-card-data.js";
import {initializeApp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";
import {getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification,
  sendPasswordResetEmail, updatePassword, onAuthStateChanged, reload, EmailAuthProvider, reauthenticateWithCredential} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";
import {getFirestore, doc, collection, getDoc, setDoc, writeBatch, serverTimestamp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {mountPasswordControls, mountPasswordPair, generateBuyerPassword} from "./password-controls.js?v=seven-1";
import {mountVisitorFields} from "./visitor-fields.js?v=seven-1";

export function initVisitorDemand(config) {
  const app = initializeApp(config, "visitor-demand"), auth = getAuth(app), db = getFirestore(app);
  const dialog = document.createElement("dialog"); dialog.className = "demand-dialog";
  dialog.innerHTML = `<button type="button" class="demand-close" aria-label="Close">✕</button>
    <div class="visitor-eyebrow">JameenGhar · Property match</div>
    <h2>Find your next property</h2><p class="visitor-subtitle">Share a few details with our verified Dashboard community.</p>
    <div class="visitor-progress" aria-live="polite"><span data-progress>1 of 3 · Property details</span><i><b></b></i></div>
    <form data-demand-form novalidate>
      <section data-step="1"><div data-basics></div>
        <button type="button" class="demand-action visitor-next" data-next>Next · Location →</button></section>
      <section data-step="2" hidden><div data-place></div>
        <div class="visitor-actions"><button type="button" class="demand-secondary" data-back>← Back</button>
        <button type="button" class="demand-action" data-location-next>Continue →</button></div></section>
      <section data-step="3" hidden>
      <label data-resume-hide>Your name</label><input data-resume-hide data-name maxlength="80" autocomplete="name" placeholder="Your name" required>
      <div data-account><label>Email address</label><input data-email type="email" maxlength="150" autocomplete="email" required>
        <div data-existing hidden><label>Existing JameenGhar password</label><input data-password type="password" autocomplete="current-password">
        <button type="button" class="demand-secondary" data-reset>Forgot password?</button></div>
        <button type="button" class="demand-secondary" data-mode>Use existing account</button>
      </div>
      <p class="demand-consent">By submitting, your name and demand summary can be shown to approved Dashboard users after email verification. Your email and password stay hidden.</p>
      <div class="visitor-actions"><button type="button" class="demand-secondary" data-final-back>← Back</button>
      <button type="submit" class="demand-action" data-submit>Send verification email</button></div></section>
      <section data-wait hidden><h3 class="email-check-highlight">Check your email</h3>
        <p>Open the JameenGhar verification link in your inbox or spam folder. Keep this page open to continue automatically.</p>
        <button type="button" class="demand-secondary" data-resend>Resend verification email</button></section>
      <section data-create hidden><h3>Create your JameenGhar password</h3>
        <p>This password is only for your JameenGhar Buyer Dashboard. Your Gmail password stays unchanged.</p>
        <label>New JameenGhar password</label><input data-new-password type="password" autocomplete="new-password" minlength="6">
        <label>Confirm new password</label><input data-confirm-password type="password" autocomplete="new-password" minlength="6">
        <button type="submit" class="demand-action" data-create-submit>Save password &amp; open Buyer Dashboard</button></section>
      <section data-setup-recovery hidden><h3>Finish your JameenGhar password setup</h3>
        <p>For your security, request a new password setup link. Set your JameenGhar password from the email, then return and sign in.</p>
        <button type="button" class="demand-action" data-setup-send>Email secure setup link</button></section>
      <section data-recover hidden><h3>Finish on this device</h3>
        <p>Enter the email you verified to receive a secure JameenGhar password setup link.</p>
        <label>Verified email</label><input data-recover-email type="email" autocomplete="email">
        <button type="button" class="demand-secondary" data-recover-send>Send password setup link</button>
        <label>JameenGhar password</label><input data-recover-password type="password" autocomplete="current-password">
        <button type="button" class="demand-secondary" data-return-login>Sign in and open Buyer Dashboard</button></section>
            <p class="demand-status" data-status role="status" aria-live="polite"></p>
    </form>`;
  document.body.append(dialog);
  const q = s => dialog.querySelector(s), fields = mountVisitorFields(q("[data-basics]"), q("[data-place]"));
  const status = q("[data-status]"), form = q("form"), submit = q("[data-submit]");
  mountPasswordControls(q("[data-password]"));
  mountPasswordControls(q("[data-recover-password]"));
  mountPasswordPair(q("[data-new-password]"), q("[data-confirm-password]"));
  let login = false, busy = false, stage = 1, waiting = false, creating = false, pendingUid = null, temporaryCredential = null;
  const tell = text => { status.textContent = text; };
  function setStage(next) {
    stage = next;
    [1, 2, 3].forEach(n => { q('[data-step="' + n + '"]').hidden = next !== n; });
    q("[data-wait]").hidden = true; q("[data-create]").hidden = true; q("[data-recover]").hidden = true; q("[data-setup-recovery]").hidden = true;
    q("[data-progress]").textContent = ["1 of 3 · Property details", "2 of 3 · Nearby location", "3 of 3 · Email verification"][next - 1] || "JameenGhar account setup";
    q(".visitor-progress b").style.width = (Math.min(next, 3) / 3 * 100) + "%";
    if (next === 2) fields.showMap();
    tell(""); dialog.scrollTop = 0;
  }
  function showWait() {
    waiting = true; creating = false; setStage(4); q("[data-wait]").hidden = false;
    tell("Verification requested. Open the link sent to your email.");
  }
  function showCreate(user) {
    pendingUid = user.uid; waiting = false; creating = true;
    setStage(4); q("[data-create]").hidden = false;
    tell("Email verified. Create your JameenGhar password to open your Buyer Dashboard.");
  }
  function showSetupRecovery() {
    temporaryCredential = null; creating = false;
    q("[data-new-password]").value = ""; q("[data-confirm-password]").value = "";
    setStage(4); q("[data-setup-recovery]").hidden = false;
    tell("Your secure session needs to be renewed. Use the email setup link to continue.");
  }
  q("[data-setup-send]").onclick = async () => {
    const user = auth.currentUser;
    if (!user?.email || busy) { tell("Please sign in to your JameenGhar account first."); return; }
    busy = true; q("[data-setup-send]").disabled = true;
    try {
      await sendPasswordResetEmail(auth, user.email, {url: location.origin + "/?demand=resume"});
      tell("Setup link requested. Open the latest JameenGhar email, create your password, then sign in here.");
    } catch (error) { tell(emailError(error)); }
    finally { busy = false; q("[data-setup-send]").disabled = false; }
  };
  function showRecover() {
    waiting = false; creating = false; setStage(4); q("[data-recover]").hidden = false;
    tell("Your verification link was opened on a different browser. You can finish securely here.");
  }
  q("[data-next]").onclick = () => { try { fields.readBasics(); setStage(2); } catch (e) { tell(e.message); } };
  q("[data-back]").onclick = () => setStage(1);
  q("[data-location-next]").onclick = () => { try { fields.read(); setStage(3); } catch (e) { tell(e.message); } };
  q("[data-final-back]").onclick = () => setStage(2);
  function seen() { try { return sessionStorage.getItem("jg-demand-shown") === "1"; } catch { return false; } }
  function mark() { try { sessionStorage.setItem("jg-demand-shown", "1"); } catch {} }
  function open() {
    if (dialog.open || document.querySelector(".modal.show")) return false;
    const user = auth.currentUser, email = q("[data-email]");
    email.readOnly = !!user;
    email.value = user?.email || "";
    q("[data-mode]").hidden = !!user;
    q("[data-existing]").hidden = !!user || !login;
    dialog.showModal(); mark(); return true;
  }
  q(".demand-close").onclick = () => dialog.close();
  document.querySelectorAll("[data-open-demand]").forEach(el => el.addEventListener("click", () => {
    if (open()) resumeDraft();
  }));
  q("[data-mode]").onclick = () => {
    login = !login; q("[data-mode]").textContent = login ? "Create a new account" : "Use existing account";
    q("[data-existing]").hidden = !login; q("[data-password]").value = "";
    q("[data-submit]").textContent = login ? "Sign in and submit" : "Send verification email"; tell("");
  };
  q("[data-reset]").onclick = async () => {
    const email = q("[data-email]");
    if (!email.reportValidity()) return;
    try { await sendPasswordResetEmail(auth, email.value.trim()); tell("If the account exists, a password reset link will be sent."); }
    catch { tell("Could not request a reset. Please try again later."); }
  };
  function emailError(error) {
    if (error.code === "auth/too-many-requests" || error.code === "auth/quota-exceeded") return "Email limit reached. Please try again later.";
    if (error.code === "auth/network-request-failed") return "Connection failed. Check your internet and try again.";
    if (error.code === "auth/unauthorized-continue-uri" || error.code === "auth/unauthorized-domain") return "Verification link configuration needs attention. Please contact JameenGhar.";
    if (error.code === "auth/requires-recent-login") return "Please sign in again to continue securely.";
    return "Could not complete the request. Please try again or use password recovery.";
  }
  async function sendVerification(user) {
    try { await sendEmailVerification(user, {url: location.origin + "/?demand=verified"}); }
    catch (error) {
      if (["auth/unauthorized-continue-uri", "auth/unauthorized-domain", "auth/invalid-continue-uri"].includes(error.code)) {
        await sendEmailVerification(user); return;
      }
      throw error;
    }
  }
  let lastSent = 0;
  q("[data-resend]").onclick = async () => {
    const user = auth.currentUser;
    if (!user || busy) return;
    if (Date.now() - lastSent < 60000) { tell("Please wait one minute before requesting another email."); return; }
    busy = true; q("[data-resend]").disabled = true;
    try { await sendVerification(user); lastSent = Date.now(); tell("Verification email requested. Check inbox and spam."); }
    catch (error) { tell(emailError(error)); }
    finally { busy = false; q("[data-resend]").disabled = false; }
  };
  async function finishPending(user) {
    await reload(user); await user.getIdToken(true);
    if (!user.emailVerified) throw new Error("Verify your email first.");
    const ref = doc(db, "visitorDemandDrafts", user.uid), snap = await getDoc(ref);
    if (!snap.exists()) throw new Error("No saved requirement was found for this account.");
    const {demandId, demand} = snap.data();
    const batch = writeBatch(db);
    const published = {...demand, createdAt: serverTimestamp()};
    batch.set(doc(db, "marketDemands", demandId), published);
    const card = sellerDemandCard(published);
    if (card) batch.set(doc(db, "sellerDemandCards", demandId), card);
    const [workspace, profile] = await Promise.all([
      getDoc(doc(db, "sellerWorkspaceAccess", user.uid)), getDoc(doc(db, "sellerProfiles", user.uid))
    ]);
    if (workspace.exists() || profile.exists()) {
      batch.set(doc(db, "sellerBuyerEvents", demandId), {sellerUid:user.uid,demandId,createdAt:serverTimestamp()});
    }
    batch.delete(ref); await batch.commit();
    if(card)await announceLead(user,demandId);
    location.replace(new URL("./?buyer=1", location.href).href);
  }
  async function resumeDraft() {
    const user = auth.currentUser;
    if (!user) return false;
    try {
      const snap = await getDoc(doc(db, "visitorDemandDrafts", user.uid));
      if (!snap.exists() || !dialog.open) return false;
      await reload(user); await user.getIdToken(true);
      if (user.emailVerified) showCreate(user); else showWait();
      return true;
    } catch (error) { tell(emailError(error)); return false; }
  }
  async function checkAutomatically() {
    if (!waiting || !dialog.open || busy) return;
    const user = auth.currentUser;
    if (!user) { showRecover(); return; }
    busy = true;
    try {
      await reload(user);
      if (user.emailVerified) {
        await user.getIdToken(true);
        showCreate(user);
      }
    } catch { /* Retry when the page is active again. */ }
    finally { busy = false; }
  }
  setInterval(checkAutomatically, 5000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkAutomatically(); });
  q("[data-recover-send]").onclick = async () => {
    const email = q("[data-recover-email]");
    if (!email.reportValidity()) return;
    try { await sendPasswordResetEmail(auth, email.value.trim()); tell("If the account exists, a secure password setup link will be sent. After setting it, sign in."); }
    catch (error) { tell(emailError(error)); }
  };
  q("[data-return-login]").onclick = async () => {
    if (busy) return;
    const email = q("[data-recover-email]"), password = q("[data-recover-password]");
    if (!email.reportValidity() || !password.value) { tell("Enter your verified email and JameenGhar password."); return; }
    busy = true;
    try {
      const {user} = await signInWithEmailAndPassword(auth, email.value.trim(), password.value);
      password.value = "";
      if (!user.emailVerified) { tell("Verify your email first."); return; }
      await finishPending(user);
    } catch (error) { tell(emailError(error)); }
    finally { busy = false; }
  };
  form.onsubmit = async e => {
    e.preventDefault(); if (busy) return;
    if (creating) {
      const user = auth.currentUser, password = q("[data-new-password]").value, confirm = q("[data-confirm-password]").value;
      if (!user || user.uid !== pendingUid || !user.emailVerified) { showRecover(); return; }
      if (password.length < 6 || password !== confirm) { tell("Enter matching passwords of at least 6 characters."); return; }
      busy = true; q("[data-create-submit]").disabled = true;
      try {
        const temporaryPassword = temporaryCredential?.uid === user.uid ? temporaryCredential.password : null;
        const saved = await saveBuyerPassword({user, password, temporaryPassword, updatePassword,
          reauthenticate: (u, p) => reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, p))});
        if (!saved) { showSetupRecovery(); return; }
        temporaryCredential = null;
        q("[data-new-password]").value = ""; q("[data-confirm-password]").value = "";
        await finishPending(user);
      } catch (error) { tell(emailError(error)); }
      finally { busy = false; q("[data-create-submit]").disabled = false; }
      return;
    }
    if (stage === 1) { q("[data-next]").click(); return; }
    if (stage === 2) { q("[data-location-next]").click(); return; }
    if (stage !== 3) return;
    for (const el of q('[data-step="3"]').querySelectorAll("input,select")) {
      if (el.offsetParent !== null && !el.reportValidity()) return;
    }
    const name = q("[data-name]").value.trim();
    if (name.length < 2 || /@|[0-9]{7,}/.test(name) || Array.from(name).some(c => c.charCodeAt(0) < 32)) { tell("Please enter a valid name without contact details."); return; }
    let data;
    try { data = fields.read(); } catch (error) { tell(error.message); return; }

    busy = true; submit.disabled = true;
    try {
      let user = auth.currentUser;
      if (!user) {
        const email = q("[data-email]").value.trim();
        const password = login ? q("[data-password]").value : generateBuyerPassword();
        user = (login ? await signInWithEmailAndPassword(auth, email, password)
          : await createUserWithEmailAndPassword(auth, email, password)).user;
        if (!login) temporaryCredential = {uid: user.uid, password};
      }
      if (user.emailVerified) { await user.getIdToken(true); }
      const demand = {...data, creatorUid: user.uid, creatorName: name, verification: "email", source: "visitor", status: "open"};
      const demandId = doc(collection(db, "marketDemands")).id;
      await setDoc(doc(db, "visitorDemandDrafts", user.uid), {demandId, demand});
      await reload(user); await user.getIdToken(true);
      if (user.emailVerified) { await finishPending(user); return; }
      showWait();
      try { await sendVerification(user); lastSent = Date.now(); }
      catch (error) { tell(emailError(error) + " You can retry with Resend verification email."); }
    } catch (error) {
      if (error.code === "auth/email-already-in-use") tell("This email already has an account. Choose Use existing account.");
      else if (error.code === "auth/invalid-credential" || error.code === "auth/wrong-password") tell("Email or password is incorrect.");
      else tell(emailError(error));
    } finally { busy = false; submit.disabled = false; }
  };
  const params = new URLSearchParams(location.search);
  const returning = params.get("demand") === "verified" || params.get("demand") === "verify";
  const resuming = params.get("demand") === "resume";
  let ready = false;
  onAuthStateChanged(auth, async user => {
    if(user)void resumeAlerts(user);
    if (ready) return;
    ready = true;
    if (resuming) {
      open(); showRecover();
      if (user?.email) q("[data-recover-email]").value = user.email;
      tell("Sign in with your new JameenGhar password to open your Buyer Dashboard.");
    } else if (returning) {
      open();
      if (!user || !(await resumeDraft())) showRecover();
    }
  });
  // Only the public landing page gets automatic prompts. Explicit login,
  // verification and dashboard links must never be interrupted.
  if (["startBuyer","buyer","demand","property","view"].some(key => params.has(key))) return;
  const seller = document.createElement("dialog");
  seller.className = "demand-dialog seller-intro-dialog";
  seller.innerHTML = `<button type="button" class="demand-close" data-dismiss aria-label="Close">✕</button>
    <div class="visitor-eyebrow">JameenGhar · Seller workspace</div>
    <h2>Sell your property</h2>
    <p class="visitor-subtitle">List your property to register as a JameenGhar seller. Your Seller Dashboard gives you unlimited access to available buyer leads at no charge.</p>
    <div class="seller-intro-actions"><a class="demand-action" href="./seller-dashboard.html?view=post">Post property &amp; register</a>
    <button type="button" class="demand-secondary" data-cancel>Not now</button></div>`;
  document.body.append(seller);
  const stored = key => { try { return localStorage.getItem(key) === "1"; } catch { return false; } };
  const remember = key => { try { localStorage.setItem(key, "1"); } catch {} };
  const sellerSeen = () => stored("jg-seller-intro");
  const markSeller = () => remember("jg-seller-intro");
  seller.querySelector("[data-dismiss]").onclick = seller.querySelector("[data-cancel]").onclick = () => seller.close();
  let elapsed = 0, scrollElapsed = 0, last = performance.now(), scrolled = false;
  const onScroll = () => { if (!seller.open && sellerSeen()) scrolled = true; };
  const onVisibility = () => { last = performance.now(); };
  const cleanup = () => {
    clearInterval(timer);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    seller.remove();
  };
  window.addEventListener("scroll", onScroll, {passive:true});
  document.addEventListener("visibilitychange", onVisibility);
  const timer = setInterval(() => {
    const now = performance.now(), delta = now - last; last = now;
    if (auth.currentUser?.emailVerified || seen() || stored("jg-buyer-intro")) { cleanup(); return; }
    if (document.visibilityState !== "visible") return;
    if (!sellerSeen()) {
      elapsed += delta;
      if (elapsed >= 15000 && !dialog.open && !document.querySelector(".modal.show, dialog[open]")) {
        seller.showModal(); markSeller();
      }
      return;
    }
    if (!scrolled || seller.open || dialog.open || document.querySelector(".modal.show, dialog[open]")) return;
    scrollElapsed += delta;
    if (scrollElapsed >= 10000 && open()) { remember("jg-buyer-intro"); resumeDraft(); cleanup(); }
  }, 250);
}


