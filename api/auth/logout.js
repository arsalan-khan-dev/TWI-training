"use strict";

const {
  sendJson,
  methodNotAllowed,
  requireSameOrigin,
  handleError
} = require("../../lib/http");
const { clearedSessionCookie } = require("../../lib/auth");

module.exports = function logout(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
  try {
    requireSameOrigin(req);
    return sendJson(res, 200, { authenticated: false }, { "Set-Cookie": clearedSessionCookie() });
  } catch (error) {
    return handleError(res, error);
  }
};
