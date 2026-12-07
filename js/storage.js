(function (root) {
  "use strict";

  const APP_VERSION = "0.1.0";
  const SCHEMA_VERSION = 1;
  const CALCULATION_RULES_VERSION = 1;
  const AUTOSAVE_KEYS = {
    real: "bidwise-project-autosave-v1",
    demo: "bidwise-demo-autosave-v1"
  };

  function createEmptyProject() {
    return {
      appVersion: APP_VERSION,
      schemaVersion: SCHEMA_VERSION,
      calculationRulesVersion: CALCULATION_RULES_VERSION,
      project: {
        name: "Untitled project",
        location: "",
        bidDueDate: "",
        instructions: ""
      },
      items: [],
      alternates: [],
      schedules: [],
      checklist: [],
      settings: {},
      bids: [],
      templateRevisions: [],
      calculationHistory: []
    };
  }

  function createDemoProject() {
    return {
      appVersion: APP_VERSION,
      schemaVersion: SCHEMA_VERSION,
      calculationRulesVersion: CALCULATION_RULES_VERSION,
      project: {
        name: "Sample Road Rehabilitation",
        location: "",
        bidDueDate: "2026-03-15",
        instructions: "Fill in the yellow cells and return the sheet as Excel (.xlsx) or CSV.",
        currency: "USD",
        budget: 130000
      },
      items: [
        { number: "1", description: "Mobilization", unit: "LS", quantity: 1, estimateUnitPrice: 20000 },
        { number: "2", description: "Excavation", unit: "CY", quantity: 1000, estimateUnitPrice: 12 },
        { number: "3", description: "Aggregate base", unit: "TON", quantity: 500, estimateUnitPrice: 30 },
        { number: "4", description: "Asphalt paving", unit: "TON", quantity: 800, estimateUnitPrice: 100 }
      ],
      alternates: [],
      schedules: [],
      checklist: [],
      customMetadata: [],
      settings: {
        flagThreshold: 25,
        scoringWeights: { price: 60, schedule: 20, safety: 10, experience: 10 }
      },
      adjustments: [],
      bids: [
        {
          bidder: "Alpha",
          sourceTemplateId: "",
          submittedTotal: 127500,
          prices: [18000, 11, 29, 105],
          scheduleDays: null,
          safetyPoints: null,
          experiencePoints: null
        },
        {
          bidder: "Bravo",
          sourceTemplateId: "",
          submittedTotal: 128100,
          prices: [25000, 14, 31, 92],
          scheduleDays: null,
          safetyPoints: null,
          experiencePoints: null
        },
        {
          bidder: "Charlie",
          sourceTemplateId: "",
          submittedTotal: 134600,
          prices: [22000, 17, 28, 102],
          scheduleDays: null,
          safetyPoints: null,
          experiencePoints: null
        }
      ],
      award: null,
      changeOrder: null,
      templateRevisions: [],
      calculationHistory: []
    };
  }

  function cloneProject(project) {
    try {
      return JSON.parse(JSON.stringify(project));
    } catch (error) {
      throw new Error("The project could not be copied: " + error.message);
    }
  }

  function compareVersions(left, right) {
    const leftParts = String(left).split(".").map(Number);
    const rightParts = String(right).split(".").map(Number);
    if (leftParts.concat(rightParts).some(function (part) { return !Number.isInteger(part) || part < 0; })) {
      return 0;
    }
    const length = Math.max(leftParts.length, rightParts.length);
    for (let index = 0; index < length; index += 1) {
      const difference = (leftParts[index] || 0) - (rightParts[index] || 0);
      if (difference) return difference > 0 ? 1 : -1;
    }
    return 0;
  }

  function validateRows(rows, label, errors) {
    rows.forEach(function (item, index) {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        errors.push(label + " " + (index + 1) + " must be an object.");
        return;
      }
      ["number", "description", "unit"].forEach(function (key) {
        if (typeof item[key] !== "string") errors.push(label + " " + (index + 1) + " " + key + " must be a string.");
      });
      const quantity = typeof item.quantity === "number" ? item.quantity : Number(item.quantity);
      if (typeof item.quantity !== "number" && typeof item.quantity !== "string") {
        errors.push(label + " " + (index + 1) + " quantity must be a number or string.");
      } else if (String(item.quantity).trim() && (!Number.isFinite(quantity) || quantity <= 0)) {
        errors.push(label + " " + (index + 1) + " quantity must be a positive finite number when provided.");
      }
    });
  }

  function validateProject(project) {
    const errors = [];
    const warnings = [];
    if (!project || typeof project !== "object" || Array.isArray(project)) {
      return { valid: false, errors: ["Project data must be a JSON object."], warnings: warnings };
    }

    if (project.schemaVersion !== SCHEMA_VERSION) {
      errors.push("Unsupported project schema version: " + String(project.schemaVersion) + ".");
    }
    if (typeof project.appVersion !== "string" || !/^\d+\.\d+\.\d+$/.test(project.appVersion)) {
      errors.push("Project appVersion must use the major.minor.patch format.");
    } else if (compareVersions(project.appVersion, APP_VERSION) > 0) {
      warnings.push("This project was created by a newer app version. Saved historical results are preserved, but recalculation may not be compatible.");
    }
    if (!Number.isInteger(project.calculationRulesVersion) || project.calculationRulesVersion < 1) {
      errors.push("Project calculationRulesVersion must be a positive integer.");
    } else if (project.calculationRulesVersion > CALCULATION_RULES_VERSION) {
      warnings.push("This project uses newer calculation rules. Saved historical results are preserved; recalculate only after reviewing compatibility.");
    }

    const projectInfo = project.project;
    if (!projectInfo || typeof projectInfo !== "object" || Array.isArray(projectInfo)) {
      errors.push("Project details must be an object.");
    } else if (typeof projectInfo.name !== "string") {
      errors.push("Project name must be a string.");
    }

    ["items", "alternates", "schedules", "checklist", "bids", "templateRevisions", "calculationHistory"].forEach(function (key) {
      if (!Array.isArray(project[key])) errors.push(key + " must be an array.");
    });
    if (!project.settings || typeof project.settings !== "object" || Array.isArray(project.settings)) {
      errors.push("Project settings must be an object.");
    }

    if (Array.isArray(project.items)) validateRows(project.items, "Item", errors);
    if (Array.isArray(project.alternates)) validateRows(project.alternates, "Alternate", errors);
    ["schedules", "checklist"].forEach(function (key) {
      if (Array.isArray(project[key]) && project[key].some(function (value) { return typeof value !== "string"; })) {
        errors.push(key + " entries must be strings.");
      }
    });
    if (Array.isArray(project.templateRevisions)) {
      project.templateRevisions.forEach(function (revision, index) {
        if (!revision || typeof revision !== "object" || typeof revision.templateId !== "string" ||
            !Array.isArray(revision.items) || !Array.isArray(revision.alternates) ||
            !Array.isArray(revision.schedules) || !Array.isArray(revision.checklist)) {
          errors.push("Template revision " + (index + 1) + " is invalid.");
        }
      });
    }
    if (Array.isArray(project.bids)) {
      project.bids.forEach(function (bid, index) {
        if (!bid || typeof bid !== "object" || !Array.isArray(bid.prices)) {
          errors.push("Bid " + (index + 1) + " must contain a prices array.");
          return;
        }
        ["prices", "amounts", "alternatePrices", "alternateAmounts"].forEach(function (key) {
          if (bid[key] !== undefined && (!Array.isArray(bid[key]) || bid[key].some(function (value) {
            return value !== null && (typeof value !== "number" || !Number.isFinite(value) || value < 0);
          }))) {
            errors.push("Bid " + (index + 1) + " " + key + " must contain nonnegative numbers or null values.");
          }
        });
        if (bid.submittedTotal !== undefined && bid.submittedTotal !== null &&
            (typeof bid.submittedTotal !== "number" || !Number.isFinite(bid.submittedTotal) || bid.submittedTotal < 0)) {
          errors.push("Bid " + (index + 1) + " submittedTotal must be a nonnegative amount or null.");
        }
      });
    }

    return { valid: errors.length === 0, errors: errors, warnings: warnings };
  }

  function serializeProject(project) {
    const validation = validateProject(project);
    if (!validation.valid) throw new Error("Project is not valid: " + validation.errors.join(" "));
    try {
      return JSON.stringify(project, null, 2);
    } catch (error) {
      throw new Error("The project could not be serialized: " + error.message);
    }
  }

  function parseProjectFile(text) {
    let project;
    try {
      project = JSON.parse(text);
    } catch (error) {
      throw new Error("The selected file is not valid JSON: " + error.message);
    }
    const validation = validateProject(project);
    if (!validation.valid) throw new Error("Project file rejected: " + validation.errors.join(" "));
    return { project: project, warnings: validation.warnings };
  }

  function getStorage(storage) {
    if (storage) return storage;
    try {
      if (root.localStorage) return root.localStorage;
    } catch (error) {
      throw new Error("Browser storage is unavailable: " + error.message);
    }
    throw new Error("Browser storage is unavailable in this environment.");
  }

  function autosaveKey(workspace) {
    if (!Object.prototype.hasOwnProperty.call(AUTOSAVE_KEYS, workspace)) {
      throw new Error("Unknown workspace: " + String(workspace));
    }
    return AUTOSAVE_KEYS[workspace];
  }

  function saveAutosave(project, storage, workspace, now) {
    const target = getStorage(storage);
    const savedAt = (now || new Date()).toISOString();
    const payload = JSON.stringify({ savedAt: savedAt, project: JSON.parse(serializeProject(project)) });
    try {
      target.setItem(autosaveKey(workspace || "real"), payload);
    } catch (error) {
      throw new Error("The project could not be autosaved: " + error.message);
    }
    return savedAt;
  }

  function loadAutosave(storage, workspace) {
    const target = getStorage(storage);
    let raw;
    try {
      raw = target.getItem(autosaveKey(workspace || "real"));
    } catch (error) {
      throw new Error("The saved project could not be read: " + error.message);
    }
    if (raw === null) return null;

    let saved;
    try {
      saved = JSON.parse(raw);
    } catch (error) {
      throw new Error("The saved project is corrupted: " + error.message);
    }
    if (!saved || typeof saved.savedAt !== "string" || !saved.project) {
      throw new Error("The saved project is corrupted or incomplete.");
    }
    if (Number.isNaN(new Date(saved.savedAt).getTime())) {
      throw new Error("The saved project has an invalid autosave timestamp.");
    }
    const validation = validateProject(saved.project);
    if (!validation.valid) throw new Error("The saved project is invalid: " + validation.errors.join(" "));
    return { project: saved.project, savedAt: saved.savedAt, warnings: validation.warnings };
  }

  function clearAutosave(storage, workspace) {
    const target = getStorage(storage);
    try {
      target.removeItem(autosaveKey(workspace || "real"));
    } catch (error) {
      throw new Error("The saved project could not be cleared: " + error.message);
    }
  }

  function safeFileName(name) {
    const normalized = String(name || "bidwise-project")
      .trim()
      .replace(/[^a-z0-9._-]+/gi, "-")
      .replace(/^-+|-+$/g, "");
    return normalized || "bidwise-project";
  }

  function downloadProject(project) {
    if (!root.Blob || !root.URL || typeof root.URL.createObjectURL !== "function") {
      throw new Error("Project file downloads are not supported by this browser.");
    }
    const file = new root.Blob([serializeProject(project)], { type: "application/json;charset=utf-8" });
    const url = root.URL.createObjectURL(file);
    const link = root.document.createElement("a");
    link.href = url;
    link.download = safeFileName(project.project.name) + "-" +
      new Date().toISOString().slice(0, 10) + ".json";
    link.hidden = true;
    root.document.body.appendChild(link);
    link.click();
    link.remove();
    root.setTimeout(function () { root.URL.revokeObjectURL(url); }, 1000);
    return link.download;
  }

  const api = {
    APP_VERSION: APP_VERSION,
    SCHEMA_VERSION: SCHEMA_VERSION,
    CALCULATION_RULES_VERSION: CALCULATION_RULES_VERSION,
    createEmptyProject: createEmptyProject,
    createDemoProject: createDemoProject,
    cloneProject: cloneProject,
    validateProject: validateProject,
    serializeProject: serializeProject,
    parseProjectFile: parseProjectFile,
    saveAutosave: saveAutosave,
    loadAutosave: loadAutosave,
    clearAutosave: clearAutosave,
    downloadProject: downloadProject
  };

  root.BidWise = root.BidWise || {};
  root.BidWise.storage = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
