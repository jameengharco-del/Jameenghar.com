const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
export function generateBuyerPassword(random = globalThis.crypto) {
  if (!random?.getRandomValues) throw new Error("Secure password generation is unavailable in this browser.");
  for (let attempt = 0; attempt < 100; attempt++) {
    const bytes = random.getRandomValues(new Uint8Array(24));
    const password = Array.from(bytes, b => alphabet[b & 63]).join("");
    if (/[A-Z]/.test(password) && /[a-z]/.test(password) && /[0-9]/.test(password) && /[-_]/.test(password)) return password;
  }
  throw new Error("Could not generate a secure password. Please try again.");
}

let nextId = 0;
export function mountPasswordControls(input, {generate = false, compact = false} = {}) {
  if (!input.id) input.id = "buyer-password-" + (++nextId);
  const label = input.previousElementSibling;
  if (label?.tagName === "LABEL") label.htmlFor = input.id;
  if (!document.getElementById("buyer-password-style")) {
    const style = document.createElement("style");
    style.id = "buyer-password-style";
    style.textContent = `
      .buyer-password-row{display:flex;align-items:stretch;gap:6px}
      .buyer-password-row input{flex:1;min-width:0;width:100%}
      .buyer-password-row button,.buyer-password-actions button{border:1px solid #b9c8be;border-radius:8px;background:#f1f8f3;color:#064d2b;padding:8px 10px;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap}
      .buyer-password-actions{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
      .buyer-password-actions[hidden],.buyer-password-actions button[hidden]{display:none!important}
      .buyer-password-note{font-size:12px;line-height:1.4;color:#52645a;margin:4px 0}
    `;
    document.head.append(style);
  }
  const row = document.createElement("div"); row.className = "buyer-password-row";
  input.replaceWith(row); row.append(input);
  const toggle = document.createElement("button"); toggle.type = "button"; toggle.textContent = "Show password";
  const eye = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  if (compact) { toggle.innerHTML = eye; toggle.classList.add("compact-password-toggle"); toggle.setAttribute("aria-label","Show password"); toggle.title="Show password"; }
  toggle.setAttribute("aria-controls", input.id); toggle.setAttribute("aria-pressed", "false"); row.append(toggle);
  function reveal(show) {
    input.type = show ? "text" : "password";
    if (compact) { toggle.innerHTML=eye; toggle.setAttribute("aria-label",show?"Hide password":"Show password"); toggle.title=show?"Hide password":"Show password"; }
    else toggle.textContent = show ? "Hide password" : "Show password";
    toggle.setAttribute("aria-pressed", String(show));
  }
  toggle.onclick = () => reveal(input.type === "password");
  const actions = document.createElement("div"); actions.className = "buyer-password-actions"; row.after(actions);
  const make = document.createElement("button"); make.type = "button"; make.textContent = "Generate password";
  const copy = document.createElement("button"); copy.type = "button"; copy.textContent = "Copy password"; copy.hidden = true;
  const note = document.createElement("p"); note.className = "buyer-password-note"; note.setAttribute("role", "status");
  actions.append(make, copy); actions.after(note);
  let generated = false;
  function setGenerateAllowed(allowed) {
    actions.hidden = !allowed;
    if (!allowed) { generated = false; copy.hidden = true; note.textContent = ""; reveal(false); }
  }
  make.onclick = () => {
    try {
      input.value = generateBuyerPassword();
      input.dispatchEvent(new Event("input", {bubbles:true}));
      generated = true; copy.hidden = false; reveal(true);
      note.textContent = "Save this password securely. Your email is your Buyer Login ID.";
    } catch (error) { note.textContent = error.message; }
  };
  input.addEventListener("input", () => {
    if (generated) { generated = false; copy.hidden = true; note.textContent = ""; }
  });
  copy.onclick = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(input.value); note.textContent = "Copied. Save it in your password manager.";
    } catch {
      reveal(true); input.focus(); input.select(); note.textContent = "Password selected. Copy it manually and save it securely.";
    }
  };
  setGenerateAllowed(generate);
  return {setGenerateAllowed};
}



export function mountPasswordPair(first, second) {
  if (!first.id) first.id="buyer-password-"+(++nextId);
  if (!second.id) second.id="buyer-password-"+(++nextId);
  if(first.previousElementSibling?.tagName==="LABEL")first.previousElementSibling.htmlFor=first.id;
  if(second.previousElementSibling?.tagName==="LABEL")second.previousElementSibling.htmlFor=second.id;
  const row=document.createElement("div");row.className="buyer-password-row compact-pair";
  first.replaceWith(row);row.append(first);
  const toggle=document.createElement("button");toggle.type="button";toggle.className="compact-password-toggle";
  toggle.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  toggle.setAttribute("aria-controls",first.id+" "+second.id);
  function reveal(show){first.type=second.type=show?"text":"password";toggle.setAttribute("aria-pressed",String(show));toggle.setAttribute("aria-label",show?"Hide both passwords":"Show both passwords");toggle.title=show?"Hide passwords":"Show passwords";}
  toggle.onclick=()=>reveal(first.type==="password");row.append(toggle);reveal(false);
}
