"use strict";

const cases = require("./cases.js");

function validateRegistry() {
  const errors = [];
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
  });

  return errors;
}

const errors = validateRegistry();
if (errors.length) {
  console.error("Validation case registry: FAIL");
  errors.forEach(function (error) {
    console.error("- " + error);
  });
  process.exitCode = 1;
} else {
  console.log("Validation case registry: PASS");
  console.log(cases.length + " cases registered; all are pending implementation.");
}
