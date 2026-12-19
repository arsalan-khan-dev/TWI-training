"use strict";

const crypto = require("node:crypto");
const { HttpError } = require("./http");

const COOKIE_NAME = "twi_session";
const SESSION_TTL_SECONDS = 60 * 60;

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new HttpError(503, "Authentication is not configured");
  }
  return secret;
}

function getAdminEmail() {
  const email = process.env.ADMIN_EMAIL;
  if (!email || email.length > 254) throw new HttpError(503, "Authentication is not configured");
  const normalized = email.trim().toLowerCase();
  if (!normalized) throw new HttpError(503, "Authentication is not configured");
  return normalized;
}

function parsePasswordHash(encoded) {
  if (typeof encoded !== "string") throw new HttpError(503, "Authentication is not configured");
  const parts = encoded.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt" ||
    !/^[A-Za-z0-9_-]+$/.test(parts[1]) || !/^[A-Za-z0-9_-]+$/.test(parts[2])) {
    throw new HttpError(503, "Authentication is not configured");
  }
  const salt = Buffer.from(parts[1], "base64url");
  const derivedKey = Buffer.from(parts[2], "base64url");
  if (salt.length < 16 || derivedKey.length < 32 || derivedKey.length > 128) {
    throw new HttpError(503, "Authentication is not configured");
  }
  return { salt, derivedKey };
}

function verifyPassword(password) {
  const { salt, derivedKey } = parsePasswordHash(process.env.ADMIN_PASSWORD_HASH);
  const candidate = crypto.scryptSync(password, salt, derivedKey.length);
  return crypto.timingSafeEqual(candidate, derivedKey);
}

function createSessionToken(email) {
  const secret = getSessionSecret();
  const payload = Buffer.from(JSON.stringify({
    sub: email,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS
  })).toString("base64url");
  const signature = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return payload + "." + signature;
}

function timingSafeStringEqual(first, second) {
  const firstBuffer = Buffer.from(first);
  const secondBuffer = Buffer.from(second);
  if (firstBuffer.length !== secondBuffer.length) return false;
  return crypto.timingSafeEqual(firstBuffer, secondBuffer);
}

function parseCookies(header) {
  const cookies = Object.create(null);
  if (typeof header !== "string") return cookies;
  header.split(";").forEach(function (part) {
    const separator = part.indexOf("=");
    if (separator <= 0) return;
    const key = part.slice(0, separator).trim();
    if (key) cookies[key] = part.slice(separator + 1).trim();
  });
  return cookies;
}

function isAuthenticated(req) {
  let secret;
  let adminEmail;
  try {
    secret = getSessionSecret();
    adminEmail = getAdminEmail();
  } catch (error) {
    return false;
  }

  const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
  if (!token || token.length > 2048) return false;
  const split = token.lastIndexOf(".");
  if (split < 1) return false;
  const payload = token.slice(0, split);
  const suppliedSignature = token.slice(split + 1);
  const expectedSignature = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  if (!timingSafeStringEqual(suppliedSignature, expectedSignature)) return false;

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return session.sub === adminEmail &&
      Number.isInteger(session.exp) &&
      session.exp > Math.floor(Date.now() / 1000);
  } catch (error) {
    return false;
  }
}

function requireAuthentication(req) {
  if (!isAuthenticated(req)) throw new HttpError(401, "Authentication required");
}

function sessionCookie(token) {
  return COOKIE_NAME + "=" + token +
    "; Path=/; Max-Age=" + SESSION_TTL_SECONDS +
    "; HttpOnly; Secure; SameSite=Strict";
}

function clearedSessionCookie() {
  return COOKIE_NAME + "=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict";
}

module.exports = {
  COOKIE_NAME,
  getAdminEmail,
  verifyPassword,
  createSessionToken,
  requireAuthentication,
  sessionCookie,
  clearedSessionCookie
};
