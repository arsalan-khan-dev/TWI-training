"use strict";

const {
  sendJson,
  methodNotAllowed,
  readJson,
  requireSameOrigin,
  handleError,
  HttpError
} = require("../../lib/http");
const {
  getAdminEmail,
  verifyPassword,
  createSessionToken,
  sessionCookie
} = require("../../lib/auth");

module.exports = async function login(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
  try {
    requireSameOrigin(req);
    const body = await readJson(req);
    if (typeof body.email !== "string" || !body.email.trim() || body.email.length > 254 ||
      typeof body.password !== "string" || !body.password || body.password.length > 1024) {
      throw new HttpError(400, "Email and password are required");
    }
    let authenticated = false;
    try {
      const email = getAdminEmail();
      const hashConfigured = Boolean(process.env.ADMIN_PASSWORD_HASH);
      if (!hashConfigured) throw new HttpError(503, "Authentication is not configured");
      const passwordValid = verifyPassword(body.password);
      authenticated = body.email.trim().toLowerCase() === email && passwordValid;
    } catch (error) {
      if (error instanceof HttpError && error.status === 503) throw error;
      authenticated = false;
    }
    if (!authenticated) {
      return sendJson(res, 401, { error: "Invalid email or password" });
    }
    const token = createSessionToken(getAdminEmail());
    return sendJson(res, 200, {
      authenticated: true,
      email: getAdminEmail()
    }, { "Set-Cookie": sessionCookie(token) });
  } catch (error) {
    return handleError(res, error);
  }
};
