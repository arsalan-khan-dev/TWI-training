"use strict";

const MAX_BODY_BYTES = 32 * 1024;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(res, status, body, headers) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (headers) {
    Object.keys(headers).forEach(function (name) {
      res.setHeader(name, headers[name]);
    });
  }
  res.end(JSON.stringify(body));
}

function methodNotAllowed(res, allowed) {
  sendJson(res, 405, { error: "Method not allowed" }, { Allow: allowed.join(", ") });
}

async function readBody(req) {
  if (req.body !== undefined) {
    const body = req.body;
    const serialized = typeof body === "string" ? body : JSON.stringify(body);
    if (Buffer.byteLength(serialized || "", "utf8") > MAX_BODY_BYTES) {
      throw new HttpError(413, "Request body is too large");
    }
    if (typeof body === "string") {
      try {
        return JSON.parse(body);
      } catch (error) {
        throw new HttpError(400, "Invalid JSON body");
      }
    }
    return body;
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw new HttpError(413, "Request body is too large");
    }
    chunks.push(chunk);
  }
  if (!chunks.length) throw new HttpError(400, "A JSON body is required");
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch (error) {
    throw new HttpError(400, "Invalid JSON body");
  }
}

async function readJson(req) {
  const body = await readBody(req);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "A JSON object is required");
  }
  return body;
}

function requireSameOrigin(req) {
  const origin = req.headers.origin;
  if (typeof origin !== "string") throw new HttpError(403, "Request origin is not allowed");

  try {
    const allowedOrigins = new Set();
    const configuredOrigins = (process.env.SITE_ORIGIN || "").split(",");
    configuredOrigins.forEach(function (value) {
      if (value.trim()) allowedOrigins.add(new URL(value.trim()).origin);
    });

    const forwardedProto = req.headers["x-forwarded-proto"];
    const protocol = typeof forwardedProto === "string"
      ? forwardedProto.split(",")[0].trim()
      : (req.socket && req.socket.encrypted ? "https" : "http");
    const forwardedHost = req.headers["x-forwarded-host"];
    const host = (typeof forwardedHost === "string" ? forwardedHost : req.headers.host || "")
      .split(",")[0].trim();
    if (host && (protocol === "http" || protocol === "https")) {
      allowedOrigins.add(protocol + "://" + host);
    }

    const requestOrigin = new URL(origin).origin;
    if (!allowedOrigins.has(requestOrigin)) {
      throw new HttpError(403, "Request origin is not allowed");
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(403, "Request origin is not allowed");
  }
}

function handleError(res, error) {
  if (error instanceof HttpError) {
    sendJson(res, error.status, { error: error.message });
    return;
  }
  sendJson(res, 503, { error: "The service is temporarily unavailable" });
}

module.exports = {
  HttpError,
  sendJson,
  methodNotAllowed,
  readJson,
  requireSameOrigin,
  handleError
};
