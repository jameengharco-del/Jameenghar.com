// Keep the temporary credential in memory only. Never persist it or send it to Firestore.
export async function saveBuyerPassword({user, password, temporaryPassword, updatePassword, reauthenticate}) {
  try {
    await updatePassword(user, password);
    return true;
  } catch (error) {
    if (error.code !== "auth/requires-recent-login") throw error;
  }
  if (!temporaryPassword) return false;
  try {
    await reauthenticate(user, temporaryPassword);
    await updatePassword(user, password);
    return true;
  } catch (error) {
    if (["auth/invalid-credential", "auth/wrong-password", "auth/user-token-expired",
         "auth/requires-recent-login", "auth/user-disabled"].includes(error.code)) return false;
    throw error;
  }
}
