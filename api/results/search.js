"use strict";

const {
  sendJson,
  methodNotAllowed,
  readJson,
  handleError,
  HttpError
} = require("../../lib/http");
const { getDatabase } = require("../../lib/database");
const {
  validateDate,
  validateString,
  hashDateOfBirth,
  fromRow
} = require("../../lib/results");

module.exports = async function searchResult(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
  try {
    const body = await readJson(req);
    const eventCode = validateString(body.eventCode, "eventCode", 80);
    const examDate = validateDate(body.examDate, "examDate");
    const dateOfBirth = validateDate(body.dateOfBirth, "dateOfBirth");
    if (dateOfBirth >= examDate || dateOfBirth >= new Date().toISOString().slice(0, 10)) {
      throw new HttpError(400, "dateOfBirth must be before today and before the exam date");
    }
    const db = getDatabase();
    const found = await db.execute({
      sql: "SELECT id, customer_number, date_of_birth_hash, candidate_name, event_code, exam_date, country, exam_result, composite_mark, categories_awarded, paper_results, created_at, updated_at FROM results WHERE event_code = ? AND exam_date = ? AND date_of_birth_hash = ? LIMIT 2",
      args: [eventCode, examDate, hashDateOfBirth(dateOfBirth)]
    });
    if (!found.rows.length) return sendJson(res, 404, { error: "Result not found" });
    if (found.rows.length > 1) {
      throw new HttpError(409, "More than one result matches these details. Please contact TWI Trainings.");
    }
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
