import test from "node:test";
import assert from "node:assert/strict";
import {generateBuyerPassword} from "../password-controls.js";
test("generated buyer passwords use secure randomness and required character groups", () => {
  const passwords = new Set();
  for (let i = 0; i < 100; i++) {
    const password = generateBuyerPassword();
    assert.equal(password.length, 24);
    for (const pattern of [/[A-Z]/, /[a-z]/, /[0-9]/, /[-_]/]) assert.match(password, pattern);
    passwords.add(password);
  }
  assert.equal(passwords.size, 100);
});
test("generation fails closed without secure randomness", () => {
  assert.throws(() => generateBuyerPassword(null), /Secure password generation/);
});
