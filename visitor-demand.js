import {initializeApp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";
import {getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification,
  sendPasswordResetEmail, signOut, onAuthStateChanged, reload} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";
import {getFirestore, doc, collection, getDoc, setDoc, writeBatch, serverTimestamp} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";
import {mountDemandFields} from "./demand-fields.js";

export function initVisitorDemand(config) {
  const app = initializeApp(config, "visitor-demand"), auth = getAuth(app), db = getFirestore(app);
  const dialog = document.createElement("dialog"); dialog.className = "demand-dialog";
  dialog.innerHTML = `<button type="button" class="demand-close" aria-label="Close">✕</button>
    <h2>What are you looking for?</h2><p>Share your requirement with approved JameenGhar CRM users.</p>
    <form data-demand-form>
      <label>Your name</label><input data-name maxlength="80" autocomplete="name" required>
      <div data-fields></div>
      <div data-account><label>Email address</label><input data-email type="email" maxlength="150" autocomplete="email" required>
        <label>Password</label><input data-password type="password" minlength="6" autocomplete="new-password" required>
        <p class="demand-note">Create an account to verify your email, or sign in if you already have one.</p>
        <button type="button" class="demand-secondary" data-mode>Use existing account</button>
        <button type="button" class="demand-secondary" data-reset hidden>Reset password</button>
      </div>
      <label class="demand-consent"><input type="checkbox" data-consent required> <span>Show my name and demand summary to approved CRM users after email verification. My email and password stay hidden.</span></label>
      <button type="submit" class="demand-action" data-submit>Verify email and submit</button>
      <button type="button" class="demand-secondary" data-check hidden>Check verification and submit</button>
      <button type="button" class="demand-secondary" data-signout hidden>Sign out of visitor account</button>
      <p class="demand-status" data-status role="status" aria-live="polite"></p>
    </form>`;
  document.body.append(dialog);
  const q = s => dialog.querySelector(s), fields = mountDemandFields(q("[data-fields]"));
  const status = q("[data-status]"), form = q("form"), submit = q("[data-submit]");
  let login = false, busy = false, ready = false;
  const tell = text => { status.textContent = text; };
  function seen() { try { return sessionStorage.getItem("jg-demand-shown") === "1"; } catch { return false; } }
  function mark() { try { sessionStorage.setItem("jg-demand-shown", "1"); } catch {} }
  function open() {
    if (dialog.open || document.querySelector(".modal.show")) return false;
    dialog.showModal(); mark(); return true;
  }
  q(".demand-close").onclick = () => dialog.close();
  document.querySelectorAll("[data-open-demand]").forEach(el => el.addEventListener("click", open));
  q("[data-mode]").onclick = () => {
    login = !login; q("[data-mode]").textContent = login ? "Create a new account" : "Use existing account";
    q("[data-reset]").hidden = !login; q("[data-password]").autocomplete = login ? "current-password" : "new-password";
    submit.textContent = login ? "Sign in and submit" : "Verify email and submit"; tell("");
  };
  q("[data-reset]").onclick = async () => {
    const email = q("[data-email]").value.trim();
    if (!email) { tell("Enter your email first."); return; }
    try { await sendPasswordResetEmail(auth, email); tell("If the account exists, a reset email has been sent."); }
    catch { tell("Could not request a reset. Please try again later."); }
  };
  function renderAuth(user) {
    q("[data-account]").hidden = !!user; q("[data-email]").required = !user; q("[data-password]").required = !user;
    q("[data-check]").hidden = !user; q("[data-signout]").hidden = !user;
    if (user) tell("Visitor account: " + (user.email || "") + ". Verify your email before submitting.");
  }
  q("[data-signout]").onclick = async () => { await signOut(auth); tell("Signed out of visitor account."); };
  async function finishPending(user, expectedId = null) {
    await reload(user); await user.getIdToken(true);
    if (!user.emailVerified) throw new Error("Please open the email verification link first, then check again.");
    const ref = doc(db, "visitorDemandDrafts", user.uid), snap = await getDoc(ref);
    if (!snap.exists()) throw new Error("No pending requirement was found for this account. Fill the form and submit.");
    const {demandId, demand} = snap.data();
    if (expectedId && demandId !== expectedId) throw new Error("Sign in with the email used for this requirement.");
    const batch = writeBatch(db);
    batch.set(doc(db, "marketDemands", demandId), {...demand, createdAt: serverTimestamp()});
    batch.delete(ref); await batch.commit();
    try { await signOut(auth); } catch {}
    form.reset(); fields.reset();
    const url = new URL(location.href);
    if (url.searchParams.get("demand") === "verify") {
      url.searchParams.delete("demand"); url.searchParams.delete("request"); history.replaceState(null, "", url);
    }
    tell("Your verified requirement is now visible in Leads Universe.");
  }
  q("[data-check]").onclick = async () => {
    if (busy) return;
    busy = true; submit.disabled = true;
    try {
      let user = auth.currentUser;
      if (!user) {
        const email = q("[data-email]").value.trim(), password = q("[data-password]").value;
        if (!email || !password) throw new Error("Enter your email and password to recover the saved requirement.");
        user = (await signInWithEmailAndPassword(auth, email, password)).user;
      }
      await finishPending(user, returning ? expectedId : null);
    } catch (e) { tell(e.message); }
    finally { busy = false; submit.disabled = false; }
  };
  form.onsubmit = async e => {
    e.preventDefault(); if (busy) return;
    const name = q("[data-name]").value.trim();
    if (name.length < 2 || /@|[0-9]{7,}|[\r\n]/.test(name)) { tell("Please enter a valid name without contact details."); return; }
    let data;
    try { data = fields.read(); } catch (error) { tell(error.message); return; }
    if (!q("[data-consent]").checked) return;
    busy = true; submit.disabled = true;
    try {
      let user = auth.currentUser;
      if (!user) {
        const email = q("[data-email]").value.trim(), password = q("[data-password]").value;
        const result = login ? await signInWithEmailAndPassword(auth, email, password)
          : await createUserWithEmailAndPassword(auth, email, password);
        user = result.user;
      }
      const demand = {...data, creatorUid: user.uid, creatorName: name, verification: "email", source: "visitor", status: "open"};
      const demandId = doc(collection(db, "marketDemands")).id;
      await setDoc(doc(db, "visitorDemandDrafts", user.uid), {demandId, demand});
      await reload(user);
      if (user.emailVerified) { await finishPending(user); }
      else {
        try { await sendEmailVerification(user, {url: location.origin + "/?demand=verify&request=" + demandId}); }
        catch (error) {
          if (error.code !== "auth/unauthorized-continue-uri" && error.code !== "auth/invalid-continue-uri") throw error;
          await sendEmailVerification(user);
        }
        tell("Verification email sent. Open the link, return to JameenGhar, then check verification and submit.");
      }
    } catch (error) {
      if (error.code === "auth/email-already-in-use") tell("This email already has an account. Choose Use existing account.");
      else if (error.code === "auth/invalid-credential" || error.code === "auth/wrong-password") tell("Email or password is incorrect.");
      else tell(error.message || "Could not submit. Please try again.");
    } finally { busy = false; submit.disabled = false; }
  };
  const params = new URLSearchParams(location.search);
  const returning = params.get("demand") === "verify", expectedId = params.get("request");
  onAuthStateChanged(auth, async user => {
    renderAuth(user);
    if (!ready) {
      ready = true;
      if (returning) {
        open();
        if (user && expectedId) {
          try { await finishPending(user, expectedId); } catch (e) { tell(e.message); }
        } else {
          login = true; q("[data-mode]").textContent = "Create a new account"; q("[data-reset]").hidden = false;
          q("[data-password]").autocomplete = "current-password"; submit.textContent = "Sign in and submit";
          tell("Sign in with the email you verified to submit your saved requirement.");
          q("[data-check]").hidden = false;
        }
      }
    }
  });
  let elapsed = 0, last = performance.now();
  document.addEventListener("visibilitychange", () => { last = performance.now(); });
  const timer = setInterval(() => {
    const now = performance.now();
    if (document.visibilityState === "visible") elapsed += now - last;
    last = now;
    if (seen()) { clearInterval(timer); return; }
    if (elapsed >= 60000 && open()) clearInterval(timer);
  }, 1000);
}
