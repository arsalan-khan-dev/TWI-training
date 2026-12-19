"use strict";

const {
  sendJson,
  methodNotAllowed,
  readJson,
  handleError,
  HttpError
} = require("../../lib/http");
const { getDatabase } = require("../../lib/database");
const { validateString, hashReferenceCode, fromRow } = require("../../lib/results");

module.exports = async function searchResult(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
  try {
    const body = await readJson(req);
    const referenceCode = validateString(body.referenceCode, "referenceCode", 100);
    const candidateName = validateString(body.candidateName, "candidateName", 160);
    const db = getDatabase();
    const found = await db.execute({
      sql: "SELECT id, candidate_name, event_code, exam_date, country, exam_result, composite_mark, categories_awarded, paper_results, created_at, updated_at FROM results WHERE reference_hash = ? AND candidate_name = ? LIMIT 1",
      args: [hashReferenceCode(referenceCode), candidateName]
    });
    if (!found.rows.length) return sendJson(res, 404, { error: "Result not found" });
    const record = fromRow(found.rows[0]);
    return sendJson(res, 200, { result: {
      candidateName: record.candidateName,
      eventCode: record.eventCode,
      examDate: record.examDate,
      country: record.country,
      examResult: record.examResult,
      compositeMark: record.compositeMark,
      categoriesAwarded: record.categoriesAwarded,
      paperResults: record.paperResults
    } });
  } catch (error) {
    return handleError(res, error);
  }
};
