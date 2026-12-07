(function (global) {
  "use strict";

  const APP_VERSION = "0.1.0";
  const SCHEMA_VERSION = 1;
  const CALCULATION_RULES_VERSION = 1;

  function createEmptyProject() {
    return {
      appVersion: APP_VERSION,
      schemaVersion: SCHEMA_VERSION,
      calculationRulesVersion: CALCULATION_RULES_VERSION,
      project: {
        name: "",
        bidDueDate: "",
        instructions: "",
        currency: "USD",
        budget: null
      },
      items: [],
      schedules: [],
      checklist: [],
      customMetadata: [],
      templateRevisions: [],
      currentTemplateId: "",
      bids: [],
      settings: {
        flagThreshold: 25,
        scoringWeights: {
          price: 60,
          schedule: 20,
          safety: 10,
          experience: 10
        }
      },
      adjustments: [],
      alternates: [],
      award: null,
      changeOrder: null,
      calculationHistory: []
    };
  }

  global.BidWise = global.BidWise || {};
  global.BidWise.storage = Object.freeze({
    appVersion: APP_VERSION,
    schemaVersion: SCHEMA_VERSION,
    calculationRulesVersion: CALCULATION_RULES_VERSION,
    createEmptyProject: createEmptyProject
  });
})(window);
