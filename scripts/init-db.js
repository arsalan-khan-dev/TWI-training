"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { createClient } = require("@libsql/client");

async function main() {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url || !authToken) {
    throw new Error("Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in your environment first.");
  }

  const schemaPath = path.join(__dirname, "..", "db", "schema.sql");
  const schema = await fs.readFile(schemaPath, "utf8");
  const statements = schema.split(";").map(function (statement) {
    return statement.trim();
  }).filter(Boolean);
  const client = createClient({ url, authToken });
  try {
    for (const sql of statements) {
      await client.execute(sql);
    }
  } finally {
    client.close();
  }
  process.stdout.write("Database schema initialized.\n");
}

main().catch(function (error) {
  process.stderr.write(error.message + "\n");
  process.exitCode = 1;
});
