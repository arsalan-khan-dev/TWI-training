"use strict";

const { sendJson, methodNotAllowed } = require("../../lib/http");
const { getAdminEmail, requireAuthentication } = require("../../lib/auth");

module.exports = function session(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);
  try {
    requireAuthentication(req);
    return sendJson(res, 200, { authenticated: true, email: getAdminEmail() });
  } catch (error) {
    return sendJson(res, 401, { authenticated: false });
  }
};
