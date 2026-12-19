"use strict";

const crypto = require("node:crypto");
const {
  sendJson,
  methodNotAllowed,
  readJson,
  requireSameOrigin,
  handleError,
  HttpError
} = require("../../../lib/http");
const { requireAuthentication } = require("../../../lib/auth");
const { getDatabase } = require("../../../lib/database");
const {
  validateRecord,
  serializeRecord,
  fromRow,
  makeLegacyReferenceHash,
  hashDateOfBirth,
  databaseValues
} = require("../../../lib/results");

const SELECT_COLUMNS = "id, customer_number, date_of_birth_hash, candidate_name, event_code, exam_date, country, exam_result, composite_mark, categories_awarded, paper_results, created_at, updated_at";

module.exports = async function adminResults(req, res) {
  try {
    if (req.method !== "GET" && req.method !== "POST") {
      return methodNotAllowed(res, ["GET", "POST"]);
    }
    requireAuthentication(req);
    const db = getDatabase();

    if (req.method === "GET") {
      const result = await db.execute("SELECT " + SELECT_COLUMNS + " FROM results ORDER BY created_at DESC");
      return sendJson(res, 200, { results: result.rows.map(fromRow) });
    }

    requireSameOrigin(req);
    const record = validateRecord(await readJson(req));
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const values = databaseValues(record);
    const inserted = await db.execute({
      sql: "INSERT INTO results (id, date_of_birth_hash, customer_number, candidate_name, event_code, exam_date, country, exam_result, composite_mark, categories_awarded, paper_results, reference_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
      args: [id, hashDateOfBirth(record.dateOfBirth)].concat(values, [makeLegacyReferenceHash(), now, now])
    });
    if (Number(inserted.rowsAffected) === 0) {
      throw new HttpError(409, "A result already exists with the same lookup details or customer number");
    }
    return sendJson(res, 201, {
      result: { id, ...serializeRecord(record), hasDateOfBirth: true, createdAt: now, updatedAt: now }
    });
  } catch (error) {
    return handleError(res, error);
  }
};
