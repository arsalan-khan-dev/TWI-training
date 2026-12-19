"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  validateRecord,
  hashDateOfBirth
} = require("../lib/results");

const previousLookupSecret = process.env.RESULT_LOOKUP_SECRET;
process.env.RESULT_LOOKUP_SECRET = "test-only-result-lookup-secret-long-enough";

const validRecord = {
  customerNumber: "1818181",
  dateOfBirth: "1985-10-21",
  candidateName: "Example Candidate",
  eventCode: "EVT-2026-01",
  examDate: "2026-11-13",
  country: "Pakistan",
  examResult: "Fail",
  compositeMark: 68.5,
  categoriesAwarded: ["Category A"],
  paperResults: [
    { name: "Theory 1", result: "Pass", mark: 78.75 },
    { name: "Practical", result: "Fail", mark: 65.5 }
  ]
};

test("validates and normalizes a complete exam result", () => {
  const record = validateRecord(validRecord);

  assert.equal(record.customerNumber, "1818181");
  assert.equal(record.dateOfBirth, "1985-10-21");
  assert.equal(record.candidateName, "Example Candidate");
  assert.equal(record.examResult, "Fail");
  assert.equal(record.compositeMark, 68.5);
  assert.deepEqual(record.paperResults[0], {
    name: "Theory 1",
    result: "Pass",
    mark: 78.75
  });
});

test("allows a record without a customer number", () => {
  const record = validateRecord({ ...validRecord, customerNumber: "" });
  assert.equal(record.customerNumber, null);
});

test("rejects invalid dates, result states, and marks", () => {
  assert.throws(
    () => validateRecord({ ...validRecord, examDate: "2026-02-30" }),
    /valid YYYY-MM-DD/,
  );
  assert.throws(
    () => validateRecord({ ...validRecord, examResult: "Unknown" }),
    /Pass, Fail, or Pending/,
  );
  assert.throws(
    () => validateRecord({ ...validRecord, compositeMark: 100.01 }),
    /percentage from 0 to 100/,
  );
  assert.throws(
    () => validateRecord({ ...validRecord, dateOfBirth: "2026-11-13" }),
    /before today and before the exam date/,
  );
});

test("hashes the date of birth with the configured lookup secret", () => {
  const hash = hashDateOfBirth(validRecord.dateOfBirth);
  assert.equal(hash, hashDateOfBirth(validRecord.dateOfBirth));
  assert.notEqual(hash, validRecord.dateOfBirth);
  assert.notEqual(hash, hashDateOfBirth("1985-10-22"));
});

test.after(() => {
  if (previousLookupSecret === undefined) delete process.env.RESULT_LOOKUP_SECRET;
  else process.env.RESULT_LOOKUP_SECRET = previousLookupSecret;
});
