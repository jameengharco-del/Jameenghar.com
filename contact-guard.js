// Keep contact details out of marketplace conversations.
export function sharesContact(text) {
  const s=String(text).normalize("NFKC");
  return /@|https?:|www\.|\b[a-z0-9-]+\.(?:com|in|net|org|me|co|io|app)\b/i.test(s)
    || /(?:[0-9][ .()+-]*){7,}/.test(s)
    || /\b(?:whatsapp|telegram|instagram|signal)\s*(?:id|number|no\.?|handle|:)/i.test(s);
}
