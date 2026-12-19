"use strict";

const crypto = require("node:crypto");
const { HttpError } = require("./http");

const RESULT_STATUSES = new Set(["Pass", "Fail", "Pending"]);
const WRITE_FIELDS = [
  "customerNumber",
  "dateOfBirth",
  "candidateName",
  "eventCode",
  "examDate",
  "country",
  "examResult",
  "compositeMark",
  "categoriesAwarded",
  "paperResults"
];

function validateString(value, field, maxLength) {
  if (typeof value !== "string") throw new HttpError(400, field + " must be a string");
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new HttpError(400, field + " is invalid");
  }
  return trimmed;
}

function validateMark(value, field) {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100) {
    throw new HttpError(400, field + " must be a percentage from 0 to 100 or null");
  }
  return value;
}

function validateDate(value, field) {
  const date = validateString(value, field || "examDate", 10);
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Date(date + "T00:00:00.000Z")
    : null;
  if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new HttpError(400, (field || "examDate") + " must be a valid YYYY-MM-DD date");
  }
  return date;
}

function validateCustomerNumber(value) {
  const customerNumber = validateString(value, "customerNumber", 80).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(customerNumber)) {
    throw new HttpError(400, "customerNumber may contain letters, numbers, hyphens, and underscores only");
  }
  return customerNumber;
}

function validateRecord(input, options) {
  const allowMissingDateOfBirth = Boolean(options && options.allowMissingDateOfBirth);
  const allowed = new Set(WRITE_FIELDS);
  Object.keys(input).forEach(function (key) {
    if (!allowed.has(key)) throw new HttpError(400, "Unexpected field: " + key);
  });
  WRITE_FIELDS.filter(function (key) {
    return key !== "customerNumber" && !(allowMissingDateOfBirth && key === "dateOfBirth");
  }).forEach(function (key) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) {
      throw new HttpError(400, key + " is required");
    }
  });

  const examDate = validateDate(input.examDate, "examDate");
  let dateOfBirth = null;
  if (input.dateOfBirth !== undefined && input.dateOfBirth !== "") {
    dateOfBirth = validateDate(input.dateOfBirth, "dateOfBirth");
    if (dateOfBirth >= examDate || dateOfBirth >= new Date().toISOString().slice(0, 10)) {
      throw new HttpError(400, "dateOfBirth must be before today and before the exam date");
    }
  } else if (!allowMissingDateOfBirth) {
    throw new HttpError(400, "dateOfBirth is required");
  }

  if (!RESULT_STATUSES.has(input.examResult)) {
    throw new HttpError(400, "examResult must be Pass, Fail, or Pending");
  }
  if (!Array.isArray(input.categoriesAwarded) || input.categoriesAwarded.length > 32) {
    throw new HttpError(400, "categoriesAwarded must be an array of up to 32 items");
  }
  if (!Array.isArray(input.paperResults) || input.paperResults.length > 32) {
    throw new HttpError(400, "paperResults must be an array of up to 32 items");
  }

  const categoriesAwarded = input.categoriesAwarded.map(function (category) {
    return validateString(category, "category", 120);
  });
  const paperResults = input.paperResults.map(function (paper) {
    if (!paper || typeof paper !== "object" || Array.isArray(paper)) {
      throw new HttpError(400, "Each paper result must be an object");
    }
    const keys = Object.keys(paper);
    if (keys.some(function (key) { return !["name", "result", "mark"].includes(key); }) ||
      !["name", "result", "mark"].every(function (key) { return Object.prototype.hasOwnProperty.call(paper, key); })) {
      throw new HttpError(400, "Each paper result must contain name, result, and mark only");
    }
    if (!RESULT_STATUSES.has(paper.result)) {
      throw new HttpError(400, "Paper result status must be Pass, Fail, or Pending");
    }
    return {
      name: validateString(paper.name, "paper name", 160),
      result: paper.result,
      mark: validateMark(paper.mark, "paper mark")
    };
  });
  const customerNumber = input.customerNumber === undefined ||
    input.customerNumber === null ||
    input.customerNumber === ""
    ? null
    : validateCustomerNumber(input.customerNumber);

  return {
    customerNumber,
    dateOfBirth,
    candidateName: validateString(input.candidateName, "candidateName", 160),
    eventCode: validateString(input.eventCode, "eventCode", 80),
    examDate,
    country: validateString(input.country, "country", 100),
    examResult: input.examResult,
    compositeMark: validateMark(input.compositeMark, "compositeMark"),
    categoriesAwarded,
    paperResults
  };
}

function serializeRecord(record) {
  return {
    customerNumber: record.customerNumber,
    candidateName: record.candidateName,
    eventCode: record.eventCode,
    examDate: record.examDate,
    country: record.country,
    examResult: record.examResult,
    compositeMark: record.compositeMark,
    categoriesAwarded: record.categoriesAwarded,
    paperResults: record.paperResults
  };
}

function fromRow(row) {
  return {
    id: row.id,
    customerNumber: row.customer_number || "",
    hasDateOfBirth: Boolean(row.date_of_birth_hash),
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
  };
}

function hashDateOfBirth(dateOfBirth) {
  const secret = process.env.RESULT_LOOKUP_SECRET;
  if (typeof secret !== "string" || Buffer.byteLength(secret, "utf8") < 32) {
    throw new HttpError(503, "Result lookup is not configured");
  }
  return crypto.createHmac("sha256", secret).update(dateOfBirth, "utf8").digest("hex");
}

function makeLegacyReferenceHash() {
  return crypto.createHash("sha256").update(crypto.randomBytes(32)).digest("hex");
}

function databaseValues(record) {
  return [
    record.customerNumber,
    record.candidateName,
    record.eventCode,
    record.examDate,
    record.country,
    record.examResult,
    record.compositeMark,
    JSON.stringify(record.categoriesAwarded),
    JSON.stringify(record.paperResults)
  ];
}

module.exports = {
  validateString,
  validateDate,
  validateCustomerNumber,
  validateRecord,
  serializeRecord,
  fromRow,
  hashDateOfBirth,
  makeLegacyReferenceHash,
  databaseValues
};
