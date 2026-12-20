import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const html = read("index.html"), css = read("dashboard-entries.css"), buyer = read("buyer-dashboard.js");
test("homepage exposes both accessible dashboard entrances", () => {
  assert.match(html, /id="buyerNav" href="\.\/\?buyer=1" aria-label="Open Buyer Dashboard"/);
  assert.match(html, /href="\.\/seller-dashboard\.html" aria-label="Open Seller Dashboard"/);
  assert.equal((html.match(/<svg viewBox="0 0 24 24"/g) || []).length >= 2, true);
  assert.match(html, /dashboard-entries\.css/);
});
test("compact responsive styling preserves keyboard focus and hidden state", () => {
  assert.match(css, /max-width:850px/);
  assert.match(css, /focus-visible/);
  assert.match(css, /\[hidden\]\{display:none!important\}/);
});
test("buyer entrance retains sign-in and respects modified clicks", () => {
  assert.match(buyer, /nav\.onclick = event/);
  assert.match(buyer, /event\.metaKey/);
  assert.match(buyer, /else show\(\)/);
});
