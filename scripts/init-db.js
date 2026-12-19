"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { createClient } = require("@libsql/client");
require("dotenv").config({ path: path.join(__dirname, "..", ".env.local") });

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
    await client.execute(statements[0]);
    const tableInfo = await client.execute("PRAGMA table_info(results)");
    const columns = new Set(tableInfo.rows.map(function (row) { return row.name; }));
    const additions = [
      ["customer_number", "TEXT"],
      ["date_of_birth_hash", "TEXT"]
    ];
    for (const addition of additions) {
      if (!columns.has(addition[0])) {
        await client.execute("ALTER TABLE results ADD COLUMN " + addition[0] + " " + addition[1]);
      }
    }
    for (const sql of statements.slice(1)) {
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
