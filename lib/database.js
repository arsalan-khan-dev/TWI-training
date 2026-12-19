"use strict";

const { createClient } = require("@libsql/client");
const { HttpError } = require("./http");

let client;

function getDatabase() {
  if (client) return client;
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  const isLocalFile = typeof url === "string" && url.startsWith("file:");
  if (!url || (!authToken && !isLocalFile)) {
    throw new HttpError(503, "Database is not configured");
  }
  client = createClient({ url, ...(authToken ? { authToken } : {}) });
  return client;
}

module.exports = { getDatabase };
