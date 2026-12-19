"use strict";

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
const { validateRecord, hashDateOfBirth, fromRow, databaseValues } = require("../../../lib/results");

module.exports = async function adminResult(req, res) {
  try {
    if (req.method !== "PUT" && req.method !== "DELETE") {
      return methodNotAllowed(res, ["PUT", "DELETE"]);
    }
    requireAuthentication(req);
    requireSameOrigin(req);
    const id = req.query && req.query.id;
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
      throw new HttpError(400, "Invalid result id");
    }
    const db = getDatabase();

    if (req.method === "DELETE") {
      const removed = await db.execute({ sql: "DELETE FROM results WHERE id = ?", args: [id] });
      if (Number(removed.rowsAffected) === 0) throw new HttpError(404, "Result not found");
      return sendJson(res, 200, { ok: true });
    }

    const record = validateRecord(await readJson(req), { allowMissingDateOfBirth: true });
    const current = await db.execute({
      sql: "SELECT date_of_birth_hash FROM results WHERE id = ?",
      args: [id]
    });
    if (!current.rows.length) throw new HttpError(404, "Result not found");
    const dateOfBirthHash = record.dateOfBirth
      ? hashDateOfBirth(record.dateOfBirth)
      : current.rows[0].date_of_birth_hash;
    if (!dateOfBirthHash) {
      throw new HttpError(400, "dateOfBirth is required for this result");
    }
    const now = new Date().toISOString();
    const values = databaseValues(record);
    const updated = await db.execute({
      sql: "UPDATE OR IGNORE results SET customer_number = ?, date_of_birth_hash = ?, candidate_name = ?, event_code = ?, exam_date = ?, country = ?, exam_result = ?, composite_mark = ?, categories_awarded = ?, paper_results = ?, updated_at = ? WHERE id = ?",
      args: [values[0], dateOfBirthHash].concat(values.slice(1), [now, id])
    });
    if (Number(updated.rowsAffected) === 0) {
      const duplicateLookup = await db.execute({
        sql: "SELECT id FROM results WHERE event_code = ? AND exam_date = ? AND date_of_birth_hash = ? AND id != ? LIMIT 1",
        args: [record.eventCode, record.examDate, dateOfBirthHash, id]
      });
      if (duplicateLookup.rows.length) {
        throw new HttpError(409, "A result with this event code, exam date, and date of birth already exists");
      }
      if (record.customerNumber) {
        const duplicateCustomerNumber = await db.execute({
          sql: "SELECT id FROM results WHERE customer_number = ? AND id != ? LIMIT 1",
          args: [record.customerNumber, id]
        });
        if (duplicateCustomerNumber.rows.length) {
        throw new HttpError(409, "That customer number is already assigned to another result");
        }
      }
      throw new HttpError(404, "Result not found");
    }
    const result = await db.execute({
      sql: "SELECT id, customer_number, date_of_birth_hash, candidate_name, event_code, exam_date, country, exam_result, composite_mark, categories_awarded, paper_results, created_at, updated_at FROM results WHERE id = ?",
      args: [id]
    });
    return sendJson(res, 200, { result: fromRow(result.rows[0]) });
  } catch (error) {
    return handleError(res, error);
  }
};
