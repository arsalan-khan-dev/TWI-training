"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const previousEnv = {
  databaseUrl: process.env.TURSO_DATABASE_URL,
  databaseToken: process.env.TURSO_AUTH_TOKEN,
  adminEmail: process.env.ADMIN_EMAIL,
  passwordHash: process.env.ADMIN_PASSWORD_HASH,
  sessionSecret: process.env.SESSION_SECRET,
  resultLookupSecret: process.env.RESULT_LOOKUP_SECRET,
  siteOrigin: process.env.SITE_ORIGIN,
};
const password = "test-only-password";
const salt = crypto.randomBytes(16);
process.env.TURSO_DATABASE_URL = "file::memory:";
delete process.env.TURSO_AUTH_TOKEN;
process.env.ADMIN_EMAIL = "admin@example.invalid";
process.env.ADMIN_PASSWORD_HASH =
  "scrypt:" + salt.toString("base64url") + ":" +
  crypto.scryptSync(password, salt, 64).toString("base64url");
process.env.SESSION_SECRET = crypto.randomBytes(32).toString("base64url");
process.env.RESULT_LOOKUP_SECRET = crypto.randomBytes(32).toString("base64url");
delete process.env.SITE_ORIGIN;

const { getDatabase } = require("../lib/database");
const login = require("../api/auth/login");
const session = require("../api/auth/session");
const logout = require("../api/auth/logout");
const adminResults = require("../api/admin/results/index");
const adminResult = require("../api/admin/results/[id]");
const searchResult = require("../api/results/search");

function invoke(handler, request) {
  return new Promise((resolve, reject) => {
    const response = {
      statusCode: 200,
      headers: {},
      setHeader(name, value) {
        this.headers[name] = value;
      },
      end(body) {
        let payload = {};
        try {
          payload = JSON.parse(body);
        } catch {
          return reject(new Error("API returned invalid JSON"));
        }
        resolve({ statusCode: this.statusCode, headers: this.headers, payload });
      },
    };
    Promise.resolve(handler(request, response)).catch(reject);
  });
}

function request(method, options) {
  return {
    method,
    headers: {
      host: "localhost:3000",
      origin: "http://localhost:3000",
      "x-forwarded-proto": "http",
      ...(options && options.cookie ? { cookie: options.cookie } : {}),
    },
    ...(options && options.body ? { body: options.body } : {}),
    ...(options && options.id ? { query: { id: options.id } } : {}),
  };
}

test("admin login, protected result CRUD, and private candidate lookup work end to end", async () => {
  const db = getDatabase();
  const schema = fs.readFileSync(path.join(__dirname, "..", "db", "schema.sql"), "utf8");
  for (const statement of schema.split(";").map((sql) => sql.trim()).filter(Boolean)) {
    await db.execute(statement);
  }

  const denied = await invoke(login, request("POST", {
    body: { email: process.env.ADMIN_EMAIL, password: "wrong-password" },
  }));
  assert.equal(denied.statusCode, 401);

  const signedIn = await invoke(login, request("POST", {
    body: { email: process.env.ADMIN_EMAIL, password },
  }));
  assert.equal(signedIn.statusCode, 200);
  assert.equal(signedIn.payload.authenticated, true);
  const cookie = signedIn.headers["Set-Cookie"].split(";")[0];

  const crossOriginRequest = request("POST", {
    cookie,
    body: {
      dateOfBirth: "1985-10-21",
      candidateName: "Blocked Candidate",
      eventCode: "EVT-BLOCKED",
      examDate: "2026-11-13",
      country: "Pakistan",
      examResult: "Pass",
      compositeMark: null,
      categoriesAwarded: [],
      paperResults: [],
    },
  });
  crossOriginRequest.headers.origin = "https://attacker.example";
  assert.equal((await invoke(adminResults, crossOriginRequest)).statusCode, 403);

  const currentSession = await invoke(session, request("GET", { cookie }));
  assert.equal(currentSession.payload.email, process.env.ADMIN_EMAIL);
  const protectedList = await invoke(adminResults, request("GET"));
  assert.equal(protectedList.statusCode, 401);

  const recordInput = {
    customerNumber: "",
    dateOfBirth: "1985-10-21",
    candidateName: "Example Candidate",
    eventCode: "EVT-2026-01",
    examDate: "2026-11-13",
    country: "Pakistan",
    examResult: "Fail",
    compositeMark: 68.5,
    categoriesAwarded: ["Category A"],
    paperResults: [{ name: "Theory 1", result: "Pass", mark: 78.75 }],
  };
  const created = await invoke(adminResults, request("POST", {
    cookie,
    body: recordInput,
  }));
  assert.equal(created.statusCode, 201);
  assert.equal(created.payload.result.customerNumber, null);
  assert.equal("dateOfBirth" in created.payload.result, false);
  const id = created.payload.result.id;
  const sharedEventInput = {
    ...recordInput,
    candidateName: "Second Example Candidate",
    dateOfBirth: "1986-05-04",
  };
  const sharedEventCreated = await invoke(adminResults, request("POST", {
    cookie,
    body: sharedEventInput,
  }));
  assert.equal(sharedEventCreated.statusCode, 201);
  const sharedEventId = sharedEventCreated.payload.result.id;

  const listed = await invoke(adminResults, request("GET", { cookie }));
  assert.equal(listed.payload.results.length, 2);
  assert.equal(listed.payload.results[0].hasDateOfBirth, true);
  assert.equal("dateOfBirth" in listed.payload.results[0], false);
  assert.equal("date_of_birth_hash" in listed.payload.results[0], false);

  const lookup = (eventCode, examDate, dateOfBirth) => invoke(
    searchResult,
    request("POST", { body: { eventCode, examDate, dateOfBirth } }),
  );
  const match = await lookup(
    recordInput.eventCode,
    recordInput.examDate,
    recordInput.dateOfBirth,
  );
  assert.equal(match.statusCode, 200);
  assert.equal(match.payload.result.candidateName, recordInput.candidateName);
  assert.equal("id" in match.payload.result, false);
  assert.equal("customerNumber" in match.payload.result, false);
  assert.equal("dateOfBirth" in match.payload.result, false);
  const sharedEventMatch = await lookup(
    sharedEventInput.eventCode,
    sharedEventInput.examDate,
    sharedEventInput.dateOfBirth,
  );
  assert.equal(sharedEventMatch.statusCode, 200);
  assert.equal(sharedEventMatch.payload.result.candidateName, sharedEventInput.candidateName);
  assert.equal((await lookup("wrong-event", recordInput.examDate, recordInput.dateOfBirth)).statusCode, 404);
  assert.equal((await lookup(recordInput.eventCode, "2026-11-14", recordInput.dateOfBirth)).statusCode, 404);
  assert.equal((await lookup(recordInput.eventCode, recordInput.examDate, "1985-10-22")).statusCode, 404);

  const duplicate = await invoke(adminResults, request("POST", {
    cookie,
    body: recordInput,
  }));
  assert.equal(duplicate.statusCode, 409);

  const updated = await invoke(adminResult, request("PUT", {
    id,
    cookie,
    body: { ...recordInput, candidateName: "Updated Candidate", dateOfBirth: "" },
  }));
  assert.equal(updated.statusCode, 200);
  assert.equal(
    (await lookup(recordInput.eventCode, recordInput.examDate, recordInput.dateOfBirth)).statusCode,
    200,
  );

  const removed = await invoke(adminResult, request("DELETE", { id, cookie }));
  assert.deepEqual(removed.payload, { ok: true });
  assert.equal((await lookup(recordInput.eventCode, recordInput.examDate, recordInput.dateOfBirth)).statusCode, 404);
  assert.equal(
    (await lookup(sharedEventInput.eventCode, sharedEventInput.examDate, sharedEventInput.dateOfBirth)).statusCode,
    200,
  );
  await invoke(adminResult, request("DELETE", { id: sharedEventId, cookie }));

  const signedOut = await invoke(logout, request("POST", { cookie }));
  assert.match(signedOut.headers["Set-Cookie"], /Max-Age=0/);
});

test.after(() => {
  const values = [
    ["TURSO_DATABASE_URL", previousEnv.databaseUrl],
    ["TURSO_AUTH_TOKEN", previousEnv.databaseToken],
    ["ADMIN_EMAIL", previousEnv.adminEmail],
    ["ADMIN_PASSWORD_HASH", previousEnv.passwordHash],
    ["SESSION_SECRET", previousEnv.sessionSecret],
    ["RESULT_LOOKUP_SECRET", previousEnv.resultLookupSecret],
    ["SITE_ORIGIN", previousEnv.siteOrigin],
  ];
  values.forEach(([key, value]) => {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  });
});
