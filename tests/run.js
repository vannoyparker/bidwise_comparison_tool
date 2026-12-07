"use strict";

const calc = require("../js/calc.js");
const xlsx = require("../js/xlsx.js");
const sheet = require("../js/sheet.js");
const storage = require("../js/storage.js");
const exportsApi = require("../js/exports.js");
const help = require("../js/help.js");
const cases = require("./cases.js");

const CASE_COUNT = 35;

async function validateRegistry() {
  const errors = [];
  const failures = [];
  const expectedIds = Array.from({ length: CASE_COUNT }, function (_, index) {
    return index + 1;
  });
  const actualIds = cases.map(function (testCase) {
    return testCase.id;
  });

  if (JSON.stringify(actualIds) !== JSON.stringify(expectedIds)) {
    errors.push("Expected exactly validation case IDs 1 through " + CASE_COUNT + " in order.");
  }

  for (const testCase of cases) {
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
        // Some cases (the .xlsx ones) are async, so wait for each result.
        await testCase.test(calc, sheet, storage, exportsApi, xlsx, help);
      } catch (error) {
        failures.push("Case " + testCase.id + " (" + testCase.title + "): " + error.message);
      }
    }
  }

  return { errors: errors, failures: failures };
}

validateRegistry().then(function (result) {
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
});
