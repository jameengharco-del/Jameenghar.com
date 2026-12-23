import {mountPasswordControls} from "./password-controls.js?v=buyer-1";

export function mountDashboardLoginControls(auth, sendPasswordResetEmail, {compact = false} = {}) {
  const email = document.getElementById("loginEmail");
  const reset = document.getElementById("forgotPassword");
  const status = document.getElementById("passwordResetMessage");
  for (const id of ["loginPassword", "regPassword"]) {
    const input = document.getElementById(id);
    if (input) mountPasswordControls(input, {compact});
  }
  if (!email || !reset || !status) return;
  reset.addEventListener("click", async () => {
    if (!email.value.trim() || !email.reportValidity()) {
      status.textContent = "Enter your registered Dashboard email first.";
      email.focus();
      return;
    }
    reset.disabled = true;
    status.textContent = "Sending reset link…";
    try {
      await sendPasswordResetEmail(auth, email.value.trim());
      status.textContent = "If this email has a Dashboard account, a password reset link will be sent. Check your inbox and spam folder.";
    } catch (error) {
      if (error.code === "auth/user-not-found") {
        status.textContent = "If this email has a Dashboard account, a password reset link will be sent. Check your inbox and spam folder.";
      } else if (error.code === "auth/too-many-requests") {
        status.textContent = "Too many attempts. Please try again later.";
      } else {
        status.textContent = "Could not send the reset link. Check your connection and try again.";
      }
    } finally {
      reset.disabled = false;
    }
  });
}
