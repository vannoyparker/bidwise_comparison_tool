"use strict";

const calc = require("../js/calc.js");
const sheet = require("../js/sheet.js");
const storage = require("../js/storage.js");
const exportsApi = require("../js/exports.js");
const cases = require("./cases.js");

function validateRegistry() {
  const errors = [];
  const failures = [];
  const expectedIds = Array.from({ length: 27 }, function (_, index) {
    return index + 1;
  });
  const actualIds = cases.map(function (testCase) {
    return testCase.id;
  });

  if (JSON.stringify(actualIds) !== JSON.stringify(expectedIds)) {
    errors.push("Expected exactly validation case IDs 1 through 27 in order.");
  }

  cases.forEach(function (testCase) {
    if (!testCase.title || !testCase.requirement) {
      errors.push("Case " + testCase.id + " must have a title and requirement.");
    }
    if (testCase.status !== "pending") {
      errors.push("Case " + testCase.id + " must remain pending until implemented and verified.");
    }
    if (testCase.test !== null && typeof testCase.test !== "function") {
      errors.push("Case " + testCase.id + " must have an executable test or remain unimplemented.");
    }
    if (typeof testCase.test === "function") {
      try {
        testCase.test(calc, sheet, storage, exportsApi);
      } catch (error) {
        failures.push("Case " + testCase.id + " (" + testCase.title + "): " + error.message);
      }
    }
  });

  return { errors: errors, failures: failures };
}

const result = validateRegistry();
if (result.errors.length || result.failures.length) {
  console.error("Validation cases: FAIL");
  result.errors.concat(result.failures).forEach(function (error) {
    console.error("- " + error);
  });
  process.exitCode = 1;
} else {
  const executableCount = cases.filter(function (testCase) { return typeof testCase.test === "function"; }).length;
  console.log("Validation cases: PASS — " + executableCount + " executable cases passed.");
  console.log((cases.length - executableCount) + " additional cases remain pending; all " +
    cases.length + " independent-verification statuses remain pending.");
}
