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
const { validateRecord, databaseValues } = require("../../../lib/results");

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

    const record = validateRecord(await readJson(req));
    const now = new Date().toISOString();
    const updated = await db.execute({
      sql: "UPDATE results SET candidate_name = ?, event_code = ?, exam_date = ?, country = ?, exam_result = ?, composite_mark = ?, categories_awarded = ?, paper_results = ?, updated_at = ? WHERE id = ?",
      args: databaseValues(record).concat([now, id])
    });
    if (Number(updated.rowsAffected) === 0) throw new HttpError(404, "Result not found");
    const result = await db.execute({
      sql: "SELECT id, candidate_name, event_code, exam_date, country, exam_result, composite_mark, categories_awarded, paper_results, created_at, updated_at FROM results WHERE id = ?",
      args: [id]
    });
    const row = result.rows[0];
    return sendJson(res, 200, { result: {
      id: row.id,
      candidateName: row.candidate_name,
      eventCode: row.event_code,
      examDate: row.exam_date,
      country: row.country,
      examResult: row.exam_result,
      compositeMark: row.composite_mark === null ? null : Number(row.composite_mark),
      categoriesAwarded: JSON.parse(row.categories_awarded),
      paperResults: JSON.parse(row.paper_results),
      createdAt: row.created_at,
      updatedAt: row.updated_at
    } });
  } catch (error) {
    return handleError(res, error);
  }
};
