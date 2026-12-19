"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const test = require("node:test");
const {
  verifyPassword,
  createSessionToken,
  requireAuthentication,
  sessionCookie
} = require("../lib/auth");

test("verifies the configured password and signs an authenticated session", () => {
  const previous = {
    email: process.env.ADMIN_EMAIL,
    hash: process.env.ADMIN_PASSWORD_HASH,
    secret: process.env.SESSION_SECRET
  };
  const password = "test-only-password";
  const salt = crypto.randomBytes(16);
  const derivedKey = crypto.scryptSync(password, salt, 64);
  process.env.ADMIN_EMAIL = "admin@example.invalid";
  process.env.ADMIN_PASSWORD_HASH =
    "scrypt:" + salt.toString("base64url") + ":" + derivedKey.toString("base64url");
  process.env.SESSION_SECRET = crypto.randomBytes(32).toString("base64url");

  try {
    assert.equal(verifyPassword(password), true);
    assert.equal(verifyPassword("incorrect-password"), false);

    const token = createSessionToken("admin@example.invalid");
    const cookie = sessionCookie(token);
    const value = cookie.split(";")[0];
    const req = { headers: { cookie: value } };

    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /Secure/);
    assert.match(cookie, /SameSite=Strict/);
    assert.doesNotThrow(() => requireAuthentication(req));
    assert.throws(
      () => requireAuthentication({ headers: {} }),
      (error) => error.status === 401,
    );
  } finally {
    if (previous.email === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previous.email;
    if (previous.hash === undefined) delete process.env.ADMIN_PASSWORD_HASH;
    else process.env.ADMIN_PASSWORD_HASH = previous.hash;
    if (previous.secret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = previous.secret;
  }
});
