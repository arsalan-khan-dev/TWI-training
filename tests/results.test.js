"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  validateRecord,
  makeReferenceCode,
  hashReferenceCode
} = require("../lib/results");

const validRecord = {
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

  assert.equal(record.candidateName, "Example Candidate");
  assert.equal(record.examResult, "Fail");
  assert.equal(record.compositeMark, 68.5);
  assert.deepEqual(record.paperResults[0], {
    name: "Theory 1",
    result: "Pass",
    mark: 78.75
  });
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
});

test("generates private reference codes and stores only a deterministic hash", () => {
  const first = makeReferenceCode();
  const second = makeReferenceCode();

  assert.notEqual(first, second);
  assert.notEqual(hashReferenceCode(first), first);
  assert.equal(hashReferenceCode(first), hashReferenceCode(first));
});
