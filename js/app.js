(function (global) {
  "use strict";

  const tabs = Array.from(document.querySelectorAll("[role='tab'][data-tab]"));
  const panels = Array.from(document.querySelectorAll("[role='tabpanel'][data-panel]"));
  const glossary = document.getElementById("glossary");
  const glossaryScrim = document.getElementById("glossary-scrim");
  const glossaryOpen = document.getElementById("glossary-open");
  const glossaryClose = document.getElementById("glossary-close");
  const storage = global.BidWise.storage;

  const state = {
    project: storage.createEmptyProject(),
    activeTab: "designer",
    workspace: "real",
    realProject: null,
    demoProject: null,
    dirtyByWorkspace: { real: false, demo: false },
    analysisResult: null,
    analysisSignature: null,
    whatIfQuantities: {},
    selectedCrossoverItem: "",
    importResults: [],
    pendingImport: null
  };

  const designerController = global.BidWise.sheet.mountDesigner(state.project, { document: document });
  state.realProject = storage.cloneProject(state.project);
  const workspaceStatus = document.getElementById("workspace-status");
  let autosaveTimer = null;

  function setWorkspaceStatus(message, status) {
    workspaceStatus.textContent = message;
    workspaceStatus.className = "status-message" + (status ? " status-" + status : "");
  }

  function replaceProject(target, source) {
    Object.keys(target).forEach(function (key) { delete target[key]; });
    Object.assign(target, storage.cloneProject(source));
  }

  function formatTimestamp(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  }

  function updateWorkspaceControls() {
    const demoActive = state.workspace === "demo";
    document.getElementById("workspace-mode").textContent = demoActive
      ? "Demonstration workspace — isolated from your real project"
      : "Real project";
    document.getElementById("save-project").disabled = demoActive;
    document.getElementById("open-project").disabled = demoActive;
    const loadDemoButton = document.getElementById("load-demo");
    loadDemoButton.hidden = demoActive;
    loadDemoButton.textContent = state.demoProject
      ? "Open saved demonstration workspace"
      : "Load demonstration data";
    document.getElementById("return-real-project").hidden = !demoActive;
    document.getElementById("reset-demo").hidden = !demoActive;
    document.getElementById("clear-demo").hidden = !demoActive;
  }

  function prepareDemoProject() {
    const project = storage.createDemoProject();
    const revision = global.BidWise.sheet.createTemplateRevision(project);
    project.bids.forEach(function (bid) {
      bid.sourceTemplateId = revision.templateId;
    });
    return project;
  }

  function saveCurrentAutosave() {
    designerController.sync();
    const savedAt = storage.saveAutosave(state.project, null, state.workspace);
    const snapshot = storage.cloneProject(state.project);
    if (state.workspace === "demo") state.demoProject = snapshot;
    else state.realProject = snapshot;
    setWorkspaceStatus(
      (state.workspace === "demo" ? "Demonstration workspace autosaved separately at " : "Autosaved at ") +
      formatTimestamp(savedAt) + ". Download a project file for a separate backup.",
      "success"
    );
    return savedAt;
  }

  function markProjectChanged() {
    state.analysisResult = null;
    state.analysisSignature = null;
    state.dirtyByWorkspace[state.workspace] = true;
    setWorkspaceStatus("Changes pending autosave. They are not yet saved to a project file.", "warning");
    if (autosaveTimer !== null) global.clearTimeout(autosaveTimer);
    autosaveTimer = global.setTimeout(function () {
      autosaveTimer = null;
      try {
        saveCurrentAutosave();
      } catch (error) {
        setWorkspaceStatus("Autosave failed: " + error.message + " Download a project file to protect your work.", "error");
      }
    }, 1000);
  }

  function savePendingAutosave() {
    if (autosaveTimer !== null) {
      global.clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }
    if (state.dirtyByWorkspace[state.workspace]) {
      try {
        saveCurrentAutosave();
        return true;
      } catch (error) {
        setWorkspaceStatus("Autosave failed: " + error.message, "error");
        return false;
      }
    }
    return true;
  }

  function refreshWorkspaceViews(message, status) {
    state.importResults = [];
    state.pendingImport = null;
    state.analysisResult = null;
    state.analysisSignature = null;
    state.whatIfQuantities = {};
    state.selectedCrossoverItem = "";
    clearDuplicatePanel();
    document.getElementById("import-results").replaceChildren();
    designerController.load();
    renderTypedRows();
    renderBids();
    renderImportResults();
    if (["compare", "adjust", "scores"].includes(state.activeTab)) renderAnalysis();
    if (message) setWorkspaceStatus(message, status || "success");
  }

  function restoreRealAutosave() {
    try {
      const saved = storage.loadAutosave();
      if (!saved) return;
      if (!global.confirm("Restore your last real session from " + formatTimestamp(saved.savedAt) + "?")) {
        setWorkspaceStatus("Starting a new real project. The previous autosave remains available until the next change.", "warning");
        return;
      }
      replaceProject(state.project, saved.project);
      state.realProject = storage.cloneProject(saved.project);
      state.dirtyByWorkspace.real = false;
      designerController.load();
      setWorkspaceStatus(saved.warnings.length
        ? saved.warnings.join(" ")
        : "Restored your real project from " + formatTimestamp(saved.savedAt) + ".", saved.warnings.length ? "warning" : "success");
    } catch (error) {
      setWorkspaceStatus("Could not restore the saved real project: " + error.message, "error");
    }
  }

  function loadSavedDemoWorkspace() {
    try {
      const saved = storage.loadAutosave(null, "demo");
      state.demoProject = saved ? storage.cloneProject(saved.project) : null;
    } catch (error) {
      setWorkspaceStatus("Could not read the saved demonstration workspace: " + error.message, "error");
    }
  }

  function openDemoWorkspace() {
    if (!savePendingAutosave()) return;
    state.realProject = storage.cloneProject(state.project);
    if (!state.demoProject) state.demoProject = prepareDemoProject();
    replaceProject(state.project, state.demoProject);
    state.workspace = "demo";
    updateWorkspaceControls();
    refreshWorkspaceViews("Demonstration data is open in its own workspace.", "success");
    state.dirtyByWorkspace.demo = false;
    setWorkspaceStatus("Demonstration workspace is separate; real project data is unchanged.", "success");
  }

  function returnToRealWorkspace() {
    if (!savePendingAutosave()) return;
    state.demoProject = storage.cloneProject(state.project);
    replaceProject(state.project, state.realProject || storage.createEmptyProject());
    state.workspace = "real";
    updateWorkspaceControls();
    refreshWorkspaceViews("Returned to the real project.", "success");
    state.dirtyByWorkspace.demo = false;
  }

  function resetDemoWorkspace() {
    if (!global.confirm("Reset the demonstration workspace to its sample project?")) return;
    state.demoProject = prepareDemoProject();
    if (state.workspace === "demo") {
      replaceProject(state.project, state.demoProject);
      refreshWorkspaceViews("Demonstration workspace reset.", "success");
    }
    state.dirtyByWorkspace.demo = true;
    if (state.workspace === "demo") markProjectChanged();
  }

  function clearDemoWorkspace() {
    if (!global.confirm("Clear the demonstration workspace and its autosave? Your real project will not be changed.")) return;
    if (autosaveTimer !== null && state.workspace === "demo") {
      global.clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }
    try {
      storage.clearAutosave(null, "demo");
    } catch (error) {
      setWorkspaceStatus("Could not clear demonstration data: " + error.message, "error");
      return;
    }
    state.demoProject = null;
    state.dirtyByWorkspace.demo = false;
    if (state.workspace === "demo") {
      replaceProject(state.project, state.realProject || storage.createEmptyProject());
      state.workspace = "real";
      updateWorkspaceControls();
      refreshWorkspaceViews("Demonstration data cleared. Returned to the real project.", "success");
    } else {
      updateWorkspaceControls();
      setWorkspaceStatus("Demonstration data cleared. The real project was not changed.", "success");
    }
  }

  function saveProjectFile() {
    if (state.workspace !== "real") return;
    try {
      designerController.sync();
      const fileName = storage.downloadProject(state.project);
      state.dirtyByWorkspace.real = false;
      setWorkspaceStatus("Project file download started: " + fileName + ". Keep this file as your separate backup.", "success");
    } catch (error) {
      setWorkspaceStatus("Could not save project file: " + error.message, "error");
    }
  }

  async function openProjectFile(file) {
    try {
      const bytes = await file.arrayBuffer();
      const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      const opened = storage.parseProjectFile(text);
      if (state.dirtyByWorkspace.real &&
          !global.confirm("Opening this file will replace unsaved changes in the current project. Continue?")) {
        setWorkspaceStatus("Project file was not opened.", "warning");
        return;
      }
      if (autosaveTimer !== null) {
        global.clearTimeout(autosaveTimer);
        autosaveTimer = null;
      }
      replaceProject(state.project, opened.project);
      state.realProject = storage.cloneProject(opened.project);
      state.dirtyByWorkspace.real = false;
      let autosaveError = "";
      try {
        storage.saveAutosave(state.project, null, "real");
      } catch (error) {
        autosaveError = " The project opened, but autosave failed: " + error.message;
      }
      refreshWorkspaceViews(
        (opened.warnings.length ? opened.warnings.join(" ") : "Project file opened and validated.") + autosaveError,
        opened.warnings.length || autosaveError ? "warning" : "success"
      );
    } catch (error) {
      setWorkspaceStatus("Could not open project file: " + error.message, "error");
    }
  }

  function activateTab(tab, moveFocus) {
    const selectedTab = tab.dataset.tab;
    state.activeTab = selectedTab;

    tabs.forEach(function (item) {
      const isSelected = item === tab;
      item.classList.toggle("is-active", isSelected);
      item.setAttribute("aria-selected", String(isSelected));
      item.tabIndex = isSelected ? 0 : -1;
      if (isSelected && moveFocus) item.focus();
    });

    panels.forEach(function (panel) {
      panel.hidden = panel.dataset.panel !== selectedTab;
    });
    if (["compare", "adjust", "scores"].includes(selectedTab)) renderAnalysis();
  }

  function setGlossaryOpen(isOpen) {
    glossary.hidden = !isOpen;
    glossaryScrim.hidden = !isOpen;
    glossary.setAttribute("aria-hidden", String(!isOpen));
    glossaryOpen.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) glossaryClose.focus();
    else glossaryOpen.focus();
  }

  function makeCell(document, text, tag) {
    const cell = document.createElement(tag || "td");
    cell.textContent = text == null ? "" : String(text);
    return cell;
  }

  function formatMoney(value) {
    if (value === null || value === undefined || value === "") return "N/A";
    return "$" + Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatNumber(value, digits) {
    if (value === null || value === undefined || value === "") return "N/A";
    return Number(value).toLocaleString("en-US", { maximumFractionDigits: digits === undefined ? 2 : digits });
  }

  function formatPercent(value) {
    return value === null || value === undefined ? "N/A" : Number(value).toFixed(1) + "%";
  }

  function setAnalysisStatus(message, status) {
    const element = document.getElementById("analysis-status");
    element.textContent = message;
    element.className = "status-message" + (status ? " status-" + status : "");
  }

  function calculationInputSignature() {
    return JSON.stringify({
      project: state.project.project,
      items: state.project.items,
      alternates: state.project.alternates,
      schedules: state.project.schedules,
      checklist: state.project.checklist,
      settings: state.project.settings,
      adjustments: state.project.adjustments,
      bids: state.project.bids,
      templateRevisions: state.project.templateRevisions,
      currentTemplateId: state.project.currentTemplateId
    });
  }

  function getAnalysisResult() {
    const signature = calculationInputSignature();
    if (state.analysisResult && state.analysisSignature === signature) return state.analysisResult;
    const history = state.project.calculationHistory || [];
    const latest = history.length ? history[history.length - 1] : null;
    const hasSavedResults = latest && latest.results && Array.isArray(latest.results.bids);
    const warnings = storage.validateProject(state.project).warnings;
    if (warnings.length) {
      if (!hasSavedResults) throw new Error(warnings.join(" ") + " No compatible saved results are available; use Recalculate to continue.");
      state.analysisResult = latest.results;
      state.analysisSignature = signature;
      state.analysisSource = "historical";
      state.analysisWarning = warnings.join(" ");
      return state.analysisResult;
    }
    if (hasSavedResults && latest.inputSignature === signature &&
        latest.calculationRulesVersion === global.BidWise.calc.rulesVersion) {
      state.analysisResult = latest.results;
      state.analysisSignature = signature;
      state.analysisSource = "saved";
      state.analysisWarning = "";
      return state.analysisResult;
    }
    state.analysisResult = global.BidWise.calc.calculateProject(state.project);
    state.analysisSignature = signature;
    state.analysisSource = "current";
    state.analysisWarning = "";
    return state.analysisResult;
  }

  function tableHeaderRow(table, labels) {
    const row = document.createElement("tr");
    labels.forEach(function (label) {
      const cell = makeCell(document, label, "th");
      cell.scope = "col";
      row.appendChild(cell);
    });
    table.appendChild(row);
    return row;
  }

  function comparisonText(comparison) {
    if (!comparison || comparison.difference === null) return "N/A" + (comparison && comparison.reason ? " — " + comparison.reason : "");
    return formatMoney(comparison.difference) + " (" + formatPercent(comparison.percentage) +
      (comparison.percentage === null && comparison.reason ? " — " + comparison.reason : "") + ")" +
      (comparison.direction ? " " + comparison.direction : "");
  }

  function resultBids(result) {
    return result.bids.filter(function (bid) { return bid.eligible; }).slice().sort(function (left, right) {
      if (left.complete !== right.complete) return left.complete ? -1 : 1;
      if (left.outdated !== right.outdated) return left.outdated ? 1 : -1;
      return String(left.bidder).localeCompare(String(right.bidder));
    });
  }

  function isLowestCurrentBid(bid) {
    return bid.eligible && bid.complete && !bid.outdated && bid.adjustedRank === 1;
  }

  function matchStatusFor(bid, number) {
    if (!bid.outdated) return "Current";
    const matches = bid.source.itemMatches || [];
    const match = matches.find(function (item) { return String(item.number) === String(number); });
    return match ? match.status : "Unmatched";
  }

  function flagsForItem(bid, number) {
    return (bid.flags || []).filter(function (flag) {
      return flag.itemNumber !== undefined && String(flag.itemNumber) === String(number);
    });
  }

  function flaggedCell(cell, flags) {
    if (!flags.length) {
      cell.textContent = "—";
      return;
    }
    cell.classList.add("flagged-cell");
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "⚠ " + flags.length + " flag" + (flags.length === 1 ? "" : "s");
    details.appendChild(summary);
    const list = document.createElement("ul");
    flags.forEach(function (flag) {
      const item = document.createElement("li");
      item.textContent = flag.message;
      list.appendChild(item);
    });
    details.appendChild(list);
    cell.appendChild(details);
  }

  function renderComparisonTable(result) {
    const table = document.getElementById("comparison-table");
    table.replaceChildren();
    const bidders = resultBids(result);
    const head = document.createElement("thead");
    const groupRow = document.createElement("tr");
    const itemGroup = makeCell(document, "Bid items", "th");
    itemGroup.colSpan = 5;
    groupRow.appendChild(itemGroup);
    bidders.forEach(function (bid) {
      const group = makeCell(document,
        bid.bidder + (bid.outdated ? " — outdated" : "") + (!bid.complete ? " — incomplete" : "") +
        (isLowestCurrentBid(bid) ? " — lowest" : ""),
        "th");
      group.colSpan = 5;
      groupRow.appendChild(group);
    });
    head.appendChild(groupRow);
    const detailRow = document.createElement("tr");
    ["Item No. / description", "Unit", "Quantity", "Estimate unit price ($)", "Estimate amount ($)"].concat(
      bidders.reduce(function (columns) {
        return columns.concat(["Match", "Unit price ($)", "Submitted amount ($)", "Calculated amount ($)", "Flags"]);
      }, [])
    ).forEach(function (label) {
      const cell = makeCell(document, label, "th");
      cell.scope = "col";
      detailRow.appendChild(cell);
    });
    head.appendChild(detailRow);
    table.appendChild(head);

    const body = document.createElement("tbody");
    result.items.forEach(function (item, index) {
      const row = document.createElement("tr");
      const itemCell = makeCell(document, item.number + " — " + item.description);
      itemCell.className = "pinned-item";
      row.appendChild(itemCell);
      row.appendChild(makeCell(document, item.unit));
      row.appendChild(makeCell(document, formatNumber(item.quantity)));
      row.appendChild(makeCell(document, formatMoney(item.estimateUnitPrice)));
      row.appendChild(makeCell(document, formatMoney(item.estimateAmount)));
      bidders.forEach(function (bid) {
        const flags = flagsForItem(bid, item.number);
        const matchCell = makeCell(document, matchStatusFor(bid, item.number));
        if (isLowestCurrentBid(bid)) matchCell.classList.add("low-bid-cell");
        row.appendChild(matchCell);
        const priceCell = makeCell(document, formatMoney(bid.prices[index]));
        if (flags.length) {
          priceCell.classList.add("flagged-cell");
          priceCell.title = flags.map(function (flag) { return flag.message; }).join(" ");
          priceCell.setAttribute("aria-label", formatMoney(bid.prices[index]) + ". " + priceCell.title);
          priceCell.textContent = "⚠ " + priceCell.textContent;
        }
        if (isLowestCurrentBid(bid)) priceCell.classList.add("low-bid-cell");
        row.appendChild(priceCell);
        row.appendChild(makeCell(document, formatMoney(bid.submittedAmounts[index])));
        row.appendChild(makeCell(document, formatMoney(bid.itemAmounts[index])));
        const flagsCell = document.createElement("td");
        flaggedCell(flagsCell, flags);
        row.appendChild(flagsCell);
      });
      body.appendChild(row);
    });
    table.appendChild(body);

    const footer = document.createElement("tfoot");
    const rows = [
      ["Submitted total (original scope if outdated)", function (bid) { return formatMoney(bid.submittedTotal); }],
      ["Reconstructed original-revision total", function (bid) { return bid.outdated ? formatMoney(bid.reconstructedOriginalTotal) : "N/A"; }],
      ["Current matched-items subtotal", function (bid) { return bid.outdated ? formatMoney(bid.matchedItemsSubtotal) : "N/A"; }],
      ["Current-scope calculated total", function (bid) { return formatMoney(bid.calculatedTotal); }],
      ["Math error", function (bid) { return formatMoney(bid.mathError); }],
      ["Leveling total", function (bid) { return formatMoney(bid.levelingTotal); }],
      ["Included alternates total", function (bid) { return formatMoney(bid.includedAlternatesTotal); }],
      ["Adjusted total", function (bid) { return formatMoney(bid.adjustedTotal); }],
      ["Difference from estimate", function (bid) { return comparisonText(bid.estimateComparison); }],
      ["Difference from budget", function (bid) { return comparisonText(bid.budgetComparison); }],
      ["Rank", function (bid) { return bid.rank === null ? bid.rankStatus : "Rank " + bid.rank; }]
    ];
    rows.forEach(function (entry) {
      const row = document.createElement("tr");
      const label = makeCell(document, entry[0], "th");
      label.scope = "row";
      label.colSpan = 5;
      row.appendChild(label);
      bidders.forEach(function (bid) {
        const value = makeCell(document, entry[1](bid));
        value.colSpan = 5;
        if (entry[0] === "Adjusted total" && isLowestCurrentBid(bid)) value.classList.add("low-bid-cell");
        row.appendChild(value);
      });
      footer.appendChild(row);
    });
    table.appendChild(footer);

    const summary = document.getElementById("comparison-summary");
    const lowBids = bidders.filter(isLowestCurrentBid);
    const completeCount = bidders.filter(function (bid) { return bid.complete; }).length;
    summary.textContent = (completeCount ? completeCount + " eligible complete bid" + (completeCount === 1 ? "" : "s") + ". " : "") +
      (lowBids.length
        ? "Lowest comparable current-revision bid" + (lowBids.length === 1 ? ": " : "s: ") +
          lowBids.map(function (bid) { return bid.bidder; }).join(", ") + "."
        : "No complete current-revision low bid is available.") +
      (result.estimateOmittedItems.length
        ? " Items without an estimate are excluded from the estimate total: " + result.estimateOmittedItems.join(", ") + "."
        : "");
  }

  function renderItemComparisonGrid(result) {
    const table = document.getElementById("item-comparison-grid");
    table.replaceChildren();
    const bidders = resultBids(result);
    const head = document.createElement("thead");
    tableHeaderRow(head, ["Item", "Unit", "Estimate unit price ($)"].concat(bidders.map(function (bid) {
      return bid.bidder + " (% from estimate)";
    })));
    table.appendChild(head);
    const body = document.createElement("tbody");
    result.items.forEach(function (item, index) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, item.number + " — " + item.description));
      row.appendChild(makeCell(document, item.unit));
      row.appendChild(makeCell(document, formatMoney(item.estimateUnitPrice)));
      bidders.forEach(function (bid) {
        const price = bid.prices[index];
        const estimate = item.estimateUnitPrice;
        const cell = document.createElement("td");
        if (price === null) {
          cell.textContent = "N/A — no unit price";
        } else if (estimate === null || estimate === 0) {
          cell.textContent = "N/A — estimate is " + (estimate === 0 ? "zero" : "missing");
          cell.title = cell.textContent;
        } else {
          const difference = (price - estimate) / estimate * 100;
          cell.textContent = formatPercent(difference) + (difference > 0 ? " above" : difference < 0 ? " below" : " equal");
          if (Math.abs(difference) > result.threshold) {
            cell.classList.add("threshold-cell");
            cell.textContent = "⚠ " + cell.textContent;
            cell.title = flagsForItem(bid, item.number).map(function (flag) { return flag.message; }).join(" ");
          }
        }
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
    table.appendChild(body);
  }

  function flagKey(flag) {
    return JSON.stringify([flag.bidder || "", flag.itemNumber || "", flag.type || "", flag.item || ""]);
  }

  function renderFlagRows(result) {
    const bidderFilter = document.getElementById("flag-filter-bidder");
    const typeFilter = document.getElementById("flag-filter-type");
    const selectedBidder = bidderFilter.value;
    const selectedType = typeFilter.value;
    const eligible = resultBids(result);
    const flags = result.flags || [];
    function setOptions(select, values, firstLabel, selectedValue) {
      select.replaceChildren();
      const all = document.createElement("option");
      all.value = "";
      all.textContent = firstLabel;
      select.appendChild(all);
      values.forEach(function (value) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value;
        select.appendChild(option);
      });
      select.value = values.includes(selectedValue) ? selectedValue : "";
    }
    setOptions(bidderFilter, Array.from(new Set(eligible.map(function (bid) { return bid.bidder; }))),
      "All eligible bidders", selectedBidder);
    setOptions(typeFilter, Array.from(new Set(flags.map(function (flag) { return flag.type; }))),
      "All flag types", selectedType);

    const rows = document.getElementById("warning-flag-rows");
    rows.replaceChildren();
    const notes = state.project.flagNotes || {};
    flags.filter(function (flag) {
      return (!bidderFilter.value || flag.bidder === bidderFilter.value) &&
        (!typeFilter.value || flag.type === typeFilter.value);
    }).forEach(function (flag) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, flag.bidder || "—"));
      row.appendChild(makeCell(document, flag.item ? flag.item + (flag.itemNumber ? " (No. " + flag.itemNumber + ")" : "") : "—"));
      row.appendChild(makeCell(document, flag.type));
      row.appendChild(makeCell(document, flag.message));
      const noteCell = document.createElement("td");
      const note = document.createElement("input");
      note.type = "text";
      note.maxLength = 500;
      note.value = notes[flagKey(flag)] || "";
      note.dataset.flagKey = flagKey(flag);
      note.setAttribute("aria-label", "Optional note for " + flag.bidder + " " + flag.type);
      noteCell.appendChild(note);
      row.appendChild(noteCell);
      rows.appendChild(row);
    });
    if (!rows.children.length) {
      const row = document.createElement("tr");
      const cell = makeCell(document, "No warning flags match these filters.");
      cell.colSpan = 5;
      row.appendChild(cell);
      rows.appendChild(row);
    }
  }

  const defaultWeights = { price: 60, schedule: 20, safety: 10, experience: 10 };
  const scoreFactors = [
    ["price", "Price"],
    ["schedule", "Schedule"],
    ["safety", "Safety"],
    ["experience", "Experience"]
  ];

  function renderComparisonSkips(result) {
    const notes = document.getElementById("comparison-skips");
    notes.replaceChildren();
    result.skips.forEach(function (skip) {
      const item = result.items.find(function (candidate) {
        return candidate.number === skip.itemNumber;
      });
      const note = document.createElement("p");
      note.textContent = (item ? "Item " + item.number + " — " + item.description + ": " : "") +
        skip.comparison + " comparison skipped. " + skip.reason;
      notes.appendChild(note);
    });
  }

  function destroyChart(id) {
    const chart = state.charts && state.charts[id];
    if (chart) {
      chart.destroy();
      delete state.charts[id];
    }
  }

  function drawChart(id, config) {
    destroyChart(id);
    if (typeof global.Chart !== "function") {
      throw new Error("The locally saved Chart.js library is unavailable.");
    }
    const canvas = document.getElementById(id);
    state.charts = state.charts || {};
    state.charts[id] = new global.Chart(canvas.getContext("2d"), config);
  }

  function renderBidTotalChart(result) {
    const bidders = resultBids(result).filter(function (bid) {
      return bid.complete && !bid.outdated && bid.adjustedTotal !== null;
    });
    const values = document.getElementById("bid-total-chart-values");
    values.replaceChildren();
    bidders.forEach(function (bid) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, bid.bidder));
      row.appendChild(makeCell(document, formatMoney(bid.adjustedTotal)));
      row.appendChild(makeCell(document, formatMoney(result.estimateTotal)));
      row.appendChild(makeCell(document, formatMoney(result.budget)));
      values.appendChild(row);
    });
    drawChart("bid-total-chart", {
      type: "bar",
      data: {
        labels: bidders.map(function (bid) { return bid.bidder; }),
        datasets: [
          { label: "Adjusted total ($)", data: bidders.map(function (bid) { return bid.adjustedTotal; }), backgroundColor: "#183c52" },
          { label: "Estimate total ($)", data: bidders.map(function () { return result.estimateTotal; }), backgroundColor: "#bd6b36" }
        ].concat(result.budget === null ? [] : [
          { label: "Approved budget ($)", data: bidders.map(function () { return result.budget; }), backgroundColor: "#6c8c75" }
        ])
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true, title: { display: true, text: "Dollars ($)" } } },
        plugins: { legend: { position: "bottom" } }
      }
    });
  }

  function renderWhatIfRows() {
    const body = document.getElementById("what-if-rows");
    body.replaceChildren();
    state.project.items.forEach(function (item, index) {
      const number = String(item.number ?? index + 1);
      if (!Object.prototype.hasOwnProperty.call(state.whatIfQuantities, number)) {
        const savedScenario = state.project.settings.whatIfQuantities || {};
        state.whatIfQuantities[number] = Object.prototype.hasOwnProperty.call(savedScenario, number)
          ? Number(savedScenario[number])
          : Number(item.quantity);
      }
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, number + " — " + item.description));
      row.appendChild(makeCell(document, formatNumber(item.quantity) + " " + item.unit));
      const cell = document.createElement("td");
      const input = document.createElement("input");
      input.type = "number";
      input.min = "0";
      input.step = ["LS", "EA", "DAY"].includes(String(item.unit).toUpperCase()) ? "1" : "0.01";
      input.value = String(state.whatIfQuantities[number]);
      input.dataset.whatIfNumber = number;
      input.setAttribute("aria-label", "What-if quantity for item " + number + " in " + item.unit);
      cell.appendChild(input);
      row.appendChild(cell);
      body.appendChild(row);
    });
  }

  function renderAlternateControls() {
    const container = document.getElementById("alternate-controls");
    container.replaceChildren();
    if (!state.project.alternates.length) {
      const note = document.createElement("p");
      note.className = "field-help";
      note.textContent = "No alternates are defined for this project.";
      container.appendChild(note);
      return;
    }
    const table = document.createElement("table");
    table.className = "editor-table";
    const head = document.createElement("thead");
    tableHeaderRow(head, ["Alternate", "Unit", "Quantity", "Include in comparison"]);
    table.appendChild(head);
    const body = document.createElement("tbody");
    state.project.alternates.forEach(function (alternate, index) {
      const row = document.createElement("tr");
      const number = String(alternate.number ?? index + 1);
      row.appendChild(makeCell(document, "Alternate " + number + " — " + alternate.description));
      row.appendChild(makeCell(document, alternate.unit));
      row.appendChild(makeCell(document, formatNumber(alternate.quantity) + " " + alternate.unit));
      const cell = document.createElement("td");
      const select = document.createElement("select");
      select.dataset.alternateIndex = String(index);
      select.setAttribute("aria-label", "Include alternate " + number);
      [["false", "Exclude"], ["true", "Include"]].forEach(function (entry) {
        const option = document.createElement("option");
        option.value = entry[0];
        option.textContent = entry[1];
        select.appendChild(option);
      });
      select.value = String(alternate.included === true);
      cell.appendChild(select);
      row.appendChild(cell);
      body.appendChild(row);
    });
    table.appendChild(body);
    container.appendChild(table);
  }

  function renderLevelingControls(result) {
    const table = document.getElementById("leveling-table");
    table.replaceChildren();
    const bidders = resultBids(result);
    const head = document.createElement("thead");
    tableHeaderRow(head, ["Item"].concat(bidders.map(function (bid) { return bid.bidder + " adjustment ($)"; })));
    table.appendChild(head);
    const body = document.createElement("tbody");
    result.items.forEach(function (item) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, item.number + " — " + item.description));
      bidders.forEach(function (bid) {
        const cell = document.createElement("td");
        const input = document.createElement("input");
        const raw = bid.source.leveling && bid.source.leveling[item.number];
        input.type = "number";
        input.step = "any";
        input.value = raw === undefined || raw === null ? "0" : String(raw);
        input.dataset.levelingBid = String(state.project.bids.indexOf(bid.source));
        input.dataset.levelingItem = item.number;
        input.setAttribute("aria-label", bid.bidder + " leveling adjustment for item " + item.number + " in dollars");
        cell.appendChild(input);
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
    table.appendChild(body);
  }

  function renderAdjustedResults(result) {
    const body = document.getElementById("adjusted-result-rows");
    body.replaceChildren();
    const scenario = global.BidWise.calc.calculateWhatIf(state.project, state.whatIfQuantities);
    resultBids(result).forEach(function (bid) {
      const index = result.bids.indexOf(bid);
      const scenarioBid = scenario.bids[index];
      const row = document.createElement("tr");
      [
        bid.bidder,
        formatMoney(bid.calculatedTotal),
        bid.rank === null ? bid.rankStatus : "Rank " + bid.rank,
        formatMoney(bid.adjustedTotal),
        bid.adjustedRank === null ? bid.adjustedRankStatus : "Rank " + bid.adjustedRank,
        formatMoney(scenarioBid.adjustedTotal),
        scenarioBid.adjustedRank === null ? scenarioBid.adjustedRankStatus : "Rank " + scenarioBid.adjustedRank
      ].forEach(function (value, column) {
        const cell = makeCell(document, value);
        if (column === 3 && isLowestCurrentBid(bid)) cell.classList.add("low-bid-cell");
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
  }

  function renderCrossover(result) {
    const select = document.getElementById("crossover-item");
    const prior = state.selectedCrossoverItem || select.value;
    select.replaceChildren();
    result.items.forEach(function (item) {
      const option = document.createElement("option");
      option.value = item.number;
      option.textContent = item.number + " — " + item.description + " (" + item.unit + ")";
      select.appendChild(option);
    });
    if (!result.items.some(function (item) { return item.number === prior; })) {
      state.selectedCrossoverItem = result.items.length ? result.items[0].number : "";
    }
    select.value = state.selectedCrossoverItem;
    const rows = document.getElementById("what-if-chart-values");
    rows.replaceChildren();
    const summary = document.getElementById("crossover-summary");
    if (!select.value) {
      summary.textContent = "Add a bid item to analyze low-bid crossovers.";
      destroyChart("what-if-chart");
      return;
    }
    const crossover = global.BidWise.calc.calculateCrossovers(state.project, select.value);
    crossover.crossovers.forEach(function (entry) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, entry.lowBefore.join(", ")));
      row.appendChild(makeCell(document, formatNumber(entry.quantity) + " " + entry.unit));
      row.appendChild(makeCell(document, entry.lowAfter.join(", ")));
      rows.appendChild(row);
    });
    crossover.skips.forEach(function (entry) {
      const row = document.createElement("tr");
      const cell = makeCell(document, entry.bidder + ": " + entry.reason);
      cell.colSpan = 3;
      row.appendChild(cell);
      rows.appendChild(row);
    });
    if (!rows.children.length) {
      const row = document.createElement("tr");
      const cell = makeCell(document, "No low-bid crossover was found for this item.");
      cell.colSpan = 3;
      row.appendChild(cell);
      rows.appendChild(row);
    }
    summary.textContent = crossover.crossovers.length
      ? "Crossover quantities show where the lowest adjusted total changes. Ties are shown on both sides."
      : "No crossover was found among eligible complete bids with valid prices for this item.";

    const item = result.items.find(function (candidate) { return candidate.number === select.value; });
    const candidates = resultBids(result).filter(function (bid) {
      return bid.complete && bid.adjustedTotal !== null &&
        bid.prices[result.items.indexOf(item)] !== null;
    });
    const currentQuantity = item ? item.quantity : 0;
    const maxQuantity = Math.max(1, currentQuantity * 2);
    const labels = Array.from({ length: 11 }, function (_, index) {
      return maxQuantity * index / 10;
    });
    const itemIndex = result.items.indexOf(item);
    drawChart("what-if-chart", {
      type: "line",
      data: {
        labels: labels.map(function (quantity) { return formatNumber(quantity) + " " + item.unit; }),
        datasets: candidates.map(function (bid, index) {
          const base = bid.adjustedTotal - bid.prices[itemIndex] * currentQuantity;
          return {
            label: bid.bidder + " adjusted total ($)",
            data: labels.map(function (quantity) { return base + bid.prices[itemIndex] * quantity; }),
            borderColor: ["#183c52", "#bd6b36", "#6c8c75", "#8268a5"][index % 4],
            tension: 0.1
          };
        })
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { title: { display: true, text: "Adjusted total ($)" } } },
        plugins: { legend: { position: "bottom" } }
      }
    });
  }

  function formatFactor(score, key) {
    const value = score.factors[key];
    return value === null
      ? "N/A — " + (score.reasons[key] || "Not available.")
      : value.toFixed(1) + " points";
  }

  function renderScoreInputs(result) {
    const body = document.getElementById("bidder-score-input-rows");
    body.replaceChildren();
    resultBids(result).forEach(function (bid) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, bid.bidder));
      [
        ["scheduleDays", "number", "0", "3650", "1", "Schedule days for " + bid.bidder],
        ["safetyPoints", "number", "0", "100", "1", "Safety points for " + bid.bidder],
        ["experiencePoints", "number", "0", "100", "1", "Experience points for " + bid.bidder]
      ].forEach(function (field) {
        const cell = document.createElement("td");
        const input = document.createElement("input");
        input.type = field[1];
        input.min = field[2];
        input.max = field[3];
        input.step = field[4];
        input.value = bid.source[field[0]] == null ? "" : String(bid.source[field[0]]);
        input.dataset.bidScoreIndex = String(state.project.bids.indexOf(bid.source));
        input.dataset.bidScoreField = field[0];
        input.setAttribute("aria-label", field[5]);
        cell.appendChild(input);
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
  }

  function renderBestValueChart(result) {
    const completeBids = resultBids(result).filter(function (bid) {
      return bid.score.status === "Complete" && bid.complete;
    });
    const body = document.getElementById("best-value-chart-values");
    body.replaceChildren();
    completeBids.forEach(function (bid) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, bid.bidder));
      scoreFactors.forEach(function (factor) {
        const contribution = bid.score.factors[factor[0]] * result.weights[factor[0]] / 100;
        row.appendChild(makeCell(document, contribution.toFixed(1) + " points"));
      });
      row.appendChild(makeCell(document, bid.score.score.toFixed(1) + " points"));
      body.appendChild(row);
    });
    drawChart("best-value-chart", {
      type: "bar",
      data: {
        labels: completeBids.map(function (bid) { return bid.bidder; }),
        datasets: scoreFactors.map(function (factor, index) {
          return {
            label: factor[1] + " contribution (points)",
            data: completeBids.map(function (bid) {
              return bid.score.factors[factor[0]] * result.weights[factor[0]] / 100;
            }),
            backgroundColor: ["#183c52", "#bd6b36", "#6c8c75", "#8268a5"][index]
          };
        })
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true, max: 100, title: { display: true, text: "Weighted points" } } },
        plugins: { legend: { position: "bottom" } }
      }
    });
  }

  function renderScores(result) {
    const weights = result.weights || defaultWeights;
    scoreFactors.forEach(function (factor) {
      const input = document.getElementById("weight-" + factor[0]);
      if (document.activeElement !== input) input.value = String(weights[factor[0]]);
    });
    renderScoreInputs(result);
    const rows = document.getElementById("score-rows");
    rows.replaceChildren();
    resultBids(result).forEach(function (bid) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, bid.bidder + (bid.outdated ? " — outdated" : "")));
      scoreFactors.forEach(function (factor) {
        row.appendChild(makeCell(document, formatFactor(bid.score, factor[0])));
      });
      const scoreLabel = bid.score.score === null
        ? "N/A"
        : bid.score.score.toFixed(1) + " points — " + bid.score.status +
          (bid.score.omittedFactors.length ? "; omitted: " + bid.score.omittedFactors.join(", ") : "");
      row.appendChild(makeCell(document, scoreLabel));
      row.appendChild(makeCell(document, bid.completeness === null ? "N/A — no bid items" : Math.round(bid.completeness) + " points"));
      row.appendChild(makeCell(document, bid.risk === null ? "N/A" : bid.risk + " points"));
      row.appendChild(makeCell(document, Object.keys(bid.riskBreakdown).map(function (key) {
        const labels = {
          totalMathError: "Total math error",
          missingPrices: "Missing prices",
          itemFlags: "Estimate or other-bid flags",
          unbalanced: "Possibly unbalanced",
          estimateDifference: "Total more than 10% from estimate"
        };
        return (labels[key] || key) + ": " + bid.riskBreakdown[key] + " points";
      }).join("; ")));
      rows.appendChild(row);
    });
    renderBestValueChart(result);
    renderAwardControls(result);
  }

  function renderAwardControls(result) {
    const select = document.getElementById("award-bidder");
    const award = state.project.award || null;
    const prior = award && award.bidder ? award.bidder : "";
    select.replaceChildren();
    const blank = document.createElement("option");
    blank.value = "";
    blank.textContent = "Not awarded";
    select.appendChild(blank);
    result.bids.filter(function (bid) { return bid.eligible; }).forEach(function (bid) {
      const option = document.createElement("option");
      option.value = bid.bidder;
      option.textContent = bid.bidder + (bid.complete ? "" : " — incomplete");
      select.appendChild(option);
    });
    const selectedIsEligible = result.bids.some(function (bid) {
      return bid.bidder === prior && bid.eligible;
    });
    if (prior && !selectedIsEligible) {
      const historical = document.createElement("option");
      historical.value = prior;
      historical.textContent = prior + " — award record is now ineligible";
      historical.disabled = true;
      select.appendChild(historical);
    }
    select.value = prior;
    document.getElementById("award-date").value = award && award.date || "";
    document.getElementById("award-reason").value = award && award.reason || "";
    const status = document.getElementById("award-status");
    if (prior && !selectedIsEligible) {
      status.textContent = "Award to " + prior + " is preserved, but this bid is currently ineligible. Review and explicitly include the outdated bid before change-order pricing.";
      status.className = "status-message status-warning";
    } else {
      status.textContent = prior ? "Award record: " + prior + (award.date ? " on " + award.date : "") + "." : "No award has been recorded.";
      status.className = "status-message";
    }
  }

  function renderAnalysis() {
    const budget = document.getElementById("project-budget-input");
    const threshold = document.getElementById("flag-threshold-input");
    if (document.activeElement !== budget) {
      budget.value = state.project.project.budget == null ? "" : String(state.project.project.budget);
    }
    if (document.activeElement !== threshold) {
      threshold.value = String(state.project.settings.flagThreshold ?? 25);
    }
    try {
      const result = getAnalysisResult();
      renderComparisonTable(result);
      renderItemComparisonGrid(result);
      renderComparisonSkips(result);
      renderFlagRows(result);
      renderBidTotalChart(result);
      renderWhatIfRows();
      renderAlternateControls();
      renderLevelingControls(result);
      renderAdjustedResults(result);
      renderCrossover(result);
      renderScores(result);
      setAnalysisStatus(state.analysisWarning
        ? state.analysisWarning + " Showing saved historical results."
        : "Results reflect the current project data and comparison settings.", state.analysisWarning ? "warning" : "success");
    } catch (error) {
      ["comparison-table", "item-comparison-grid", "leveling-table"].forEach(function (id) {
        document.getElementById(id).replaceChildren();
      });
      ["warning-flag-rows", "adjusted-result-rows", "score-rows", "bid-total-chart-values",
        "what-if-rows", "alternate-controls", "bidder-score-input-rows", "best-value-chart-values",
        "what-if-chart-values", "comparison-skips"].forEach(function (id) {
        document.getElementById(id).replaceChildren();
      });
      ["bid-total-chart", "what-if-chart", "best-value-chart"].forEach(destroyChart);
      setAnalysisStatus("Could not calculate comparison: " + error.message, "error");
    }
  }

  function parseOptionalNumber(value) {
    if (value === "") return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function saveAnalysisSetting() {
    const budgetInput = document.getElementById("project-budget-input");
    const thresholdInput = document.getElementById("flag-threshold-input");
    const budget = parseOptionalNumber(budgetInput.value);
    const threshold = parseOptionalNumber(thresholdInput.value);
    if ((budgetInput.value !== "" && (budget === null || budget < 0)) ||
        threshold === null || threshold < 5 || threshold > 50) {
      setAnalysisStatus("Enter a nonnegative budget and a flag threshold from 5% to 50%.", "error");
      return;
    }
    state.project.project.budget = budget;
    state.project.settings.flagThreshold = threshold;
    markProjectChanged();
    renderAnalysis();
  }

  function saveScoringWeights() {
    const weights = {};
    scoreFactors.forEach(function (factor) {
      weights[factor[0]] = parseOptionalNumber(document.getElementById("weight-" + factor[0]).value);
    });
    if (Object.values(weights).some(function (value) {
      return value === null || value < 0 || value > 100;
    })) {
      setAnalysisStatus("Each scoring weight must be from 0% to 100%.", "error");
      return;
    }
    state.project.settings.scoringWeights = weights;
    markProjectChanged();
    renderAnalysis();
  }

  function saveBidScoreInput(input) {
    const bid = state.project.bids[Number(input.dataset.bidScoreIndex)];
    const field = input.dataset.bidScoreField;
    const value = parseOptionalNumber(input.value);
    if (!bid || !["scheduleDays", "safetyPoints", "experiencePoints"].includes(field)) return;
    if (input.value !== "" && value === null) {
      setAnalysisStatus("Enter a valid number for " + input.getAttribute("aria-label") + ".", "error");
      return;
    }
    if (field === "scheduleDays" && value !== null &&
        (value < 0 || value > 3650 || !Number.isInteger(value))) {
      setAnalysisStatus("Schedule must be a whole number from 0 to 3,650 calendar days.", "error");
      return;
    }
    if (field !== "scheduleDays" && value !== null && (value < 0 || value > 100)) {
      setAnalysisStatus("Safety and experience scores must be from 0 to 100 points.", "error");
      return;
    }
    bid[field] = value;
    markProjectChanged();
    renderAnalysis();
  }

  function saveAward() {
    const bidder = document.getElementById("award-bidder").value;
    const date = document.getElementById("award-date").value;
    const reason = document.getElementById("award-reason").value.trim();
    if (bidder) {
      if (!reason || reason.length > 1000) {
        document.getElementById("award-status").textContent = "Enter a reason for award from 1 to 1,000 characters.";
        document.getElementById("award-status").className = "status-message status-error";
        return;
      }
      let result;
      try {
        result = getAnalysisResult();
      } catch (error) {
        document.getElementById("award-status").textContent = "Award could not be saved: " + error.message;
        document.getElementById("award-status").className = "status-message status-error";
        return;
      }
      const selectedBid = result.bids.find(function (bid) {
        return bid.bidder === bidder && bid.eligible;
      });
      if (!selectedBid) {
        document.getElementById("award-status").textContent = "This bidder is not eligible for award. Review and explicitly include an outdated bid first.";
        document.getElementById("award-status").className = "status-message status-error";
        return;
      }
      state.project.award = { bidder: bidder, date: date, reason: reason };
    } else {
      state.project.award = null;
    }
    markProjectChanged();
    renderAnalysis();
    document.getElementById("award-status").textContent = bidder ? "Award record saved." : "No award has been recorded.";
    document.getElementById("award-status").className = "status-message status-success";
  }

  function saveWhatIfQuantity(input) {
    const number = input.dataset.whatIfNumber;
    const value = parseOptionalNumber(input.value);
    if (value === null || value < 0) {
      renderAnalysis();
      setAnalysisStatus("What-if quantity must be zero or greater.", "error");
      return;
    }
    const previous = state.whatIfQuantities[number];
    state.whatIfQuantities[number] = value;
    try {
      global.BidWise.calc.calculateWhatIf(state.project, state.whatIfQuantities);
    } catch (error) {
      state.whatIfQuantities[number] = previous;
      renderAnalysis();
      setAnalysisStatus("Invalid what-if quantity: " + error.message, "error");
      return;
    }
    state.project.settings.whatIfQuantities = Object.assign({}, state.whatIfQuantities);
    markProjectChanged();
    renderAnalysis();
  }

  function recalculateProject() {
    try {
      const results = global.BidWise.calc.calculateProject(state.project);
      const signature = calculationInputSignature();
      state.project.calculationHistory = state.project.calculationHistory || [];
      state.project.calculationHistory.push({
        calculatedAt: new Date().toISOString(),
        calculationRulesVersion: global.BidWise.calc.rulesVersion,
        inputSignature: signature,
        results: results
      });
      state.analysisResult = results;
      state.analysisSignature = signature;
      state.analysisSource = "current";
      state.analysisWarning = "";
      markProjectChanged();
      renderAnalysis();
      setAnalysisStatus("Current results recalculated and saved to calculation history.", "success");
    } catch (error) {
      setAnalysisStatus("Could not recalculate project: " + error.message, "error");
    }
  }

  function renderTypedRows() {
    const revision = global.BidWise.sheet.currentRevision(state.project);
    const itemBody = document.getElementById("typed-item-rows");
    const alternateBody = document.getElementById("typed-alternate-rows");
    const checklistBody = document.getElementById("typed-checklist-rows");
    const alternateSection = document.getElementById("typed-alternate-section");
    const checklistSection = document.getElementById("typed-checklist-section");
    document.getElementById("bid-file").disabled = !revision;
    document.querySelector("#typed-bid-form button[type='submit']").disabled = !revision;
    [itemBody, alternateBody, checklistBody].forEach(function (body) { body.replaceChildren(); });
    if (!revision) {
      const row = document.createElement("tr");
      const cell = makeCell(document, "Save a valid sheet revision before entering prices.");
      cell.colSpan = 4;
      row.appendChild(cell);
      itemBody.appendChild(row);
      alternateSection.hidden = true;
      checklistSection.hidden = true;
      return;
    }

    function addPriceRow(body, item, index, group, label) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, item.number + " — " + item.description));
      row.appendChild(makeCell(document, item.unit));
      row.appendChild(makeCell(document, item.quantity + " " + item.unit));
      const cell = document.createElement("td");
      const input = document.createElement("input");
      input.type = "number";
      input.min = "0";
      input.step = "any";
      input.dataset.priceGroup = group;
      input.dataset.index = String(index);
      input.setAttribute("aria-label", label + " unit price in dollars per " + item.unit);
      cell.appendChild(input);
      row.appendChild(cell);
      body.appendChild(row);
    }
    revision.items.forEach(function (item, index) {
      addPriceRow(itemBody, item, index, "base", "Item " + item.number);
    });
    revision.alternates.forEach(function (item, index) {
      addPriceRow(alternateBody, item, index, "alternate", "Alternate " + item.number);
    });
    alternateSection.hidden = revision.alternates.length === 0;
    checklistSection.hidden = revision.checklist.length === 0;
    revision.checklist.forEach(function (item) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, item));
      const cell = document.createElement("td");
      const select = document.createElement("select");
      select.dataset.checklist = "true";
      select.setAttribute("aria-label", "Response for " + item);
      [["", "Choose"], ["Yes", "Yes"], ["No", "No"]].forEach(function (optionData) {
        const option = document.createElement("option");
        option.value = optionData[0];
        option.textContent = optionData[1];
        select.appendChild(option);
      });
      cell.appendChild(select);
      row.appendChild(cell);
      checklistBody.appendChild(row);
    });
  }

  function renderBids() {
    const container = document.getElementById("bid-list");
    container.replaceChildren();
    const bids = state.project.bids || [];
    if (!bids.length) {
      container.appendChild(makeCell(document, "No bids have been entered yet.", "p"));
      return;
    }
    const table = document.createElement("table");
    table.className = "editor-table bid-list-table";
    const head = document.createElement("thead");
    const header = document.createElement("tr");
    ["Bidder", "Source", "Status", "Submitted Total ($)", "Review"].forEach(function (label) {
      header.appendChild(makeCell(document, label, "th"));
    });
    head.appendChild(header);
    const body = document.createElement("tbody");
    bids.forEach(function (bid, index) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, bid.bidder || "Name required"));
      row.appendChild(makeCell(document, bid.sourceFileName || (bid.entryType === "typed" ? "Typed entry" : "Project file")));
      const statusText = bid.outdated
        ? "Outdated — " + (bid.outdatedReviewStatus || "review pending")
        : (bid.importStatus || (bid.entryType === "typed" ? "Typed" : "Current")) +
          (bid.incomplete ? " — Incomplete" : "");
      row.appendChild(makeCell(document, statusText));
      row.appendChild(makeCell(document, formatMoney(bid.submittedTotal)));
      const action = document.createElement("td");
      if (bid.outdated && !bid.outdatedIncluded) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "button button-secondary";
        button.dataset.includeOutdated = String(index);
        button.textContent = bid.outdatedReviewed ? "Include after review" : "Review and include";
        action.appendChild(button);
      } else if (bid.outdated && bid.outdatedIncluded) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "button button-secondary";
        button.dataset.excludeOutdated = String(index);
        button.textContent = "Keep excluded";
        action.appendChild(button);
      }
      row.appendChild(action);
      body.appendChild(row);

      if (bid.outdated && Array.isArray(bid.outdatedDifferences) && bid.outdatedDifferences.length) {
        const detailRow = document.createElement("tr");
        const detail = document.createElement("td");
        detail.colSpan = 5;
        const list = document.createElement("ul");
        list.className = "outdated-differences";
        bid.outdatedDifferences.forEach(function (difference) {
          const item = document.createElement("li");
          const label = difference.recordType === "Project"
            ? difference.number
            : difference.recordType + " No. " + difference.number;
          item.textContent = label + " — " + difference.status + ": " +
            (difference.description || difference.currentDescription || "") +
            (difference.currentDescription ? " → " + difference.currentDescription : "");
          list.appendChild(item);
        });
        detail.appendChild(list);
        if (bid.outdatedReviewed && bid.matchedItemsSubtotal !== null) {
          const totals = document.createElement("p");
          totals.textContent = "Original submitted total: " + formatMoney(bid.submittedTotal) +
            "; current matched-items subtotal: " + formatMoney(bid.matchedItemsSubtotal) +
            ". These totals represent different scopes.";
          detail.appendChild(totals);
        }
        detailRow.appendChild(detail);
        body.appendChild(detailRow);
      }
    });
    table.append(head, body);
    container.appendChild(table);
  }

  function renderImportResults() {
    const container = document.getElementById("import-results");
    container.replaceChildren();
    if (!state.importResults.length) return;
    const summary = document.createElement("p");
    const counts = ["Accepted", "Flagged", "Rejected"].map(function (status) {
      const count = state.importResults.filter(function (result) { return result.status === status; }).length;
      return count + " " + status.toLowerCase();
    });
    summary.textContent = counts.join(", ") + ".";
    container.appendChild(summary);
    state.importResults.forEach(function (result) {
      const section = document.createElement("section");
      section.className = "import-result";
      const heading = document.createElement("h4");
      heading.textContent = result.fileName + " — " + result.status;
      section.appendChild(heading);
      if (result.problems && result.problems.length) {
        const list = document.createElement("ul");
        result.problems.forEach(function (entry) {
          const item = document.createElement("li");
          const location = entry.row ? "Row " + entry.row + ", " : "";
          const column = entry.column ? entry.column + ": " : "";
          item.textContent = location + column + entry.message +
            (entry.expected !== null && entry.expected !== undefined
              ? " Expected “" + entry.expected + "”; received “" + entry.received + "”."
              : "") + (entry.fix ? " " + entry.fix : "");
          list.appendChild(item);
        });
        section.appendChild(list);
      }
      container.appendChild(section);
    });
  }

  function setImportStatus(message, stateName) {
    const status = document.getElementById("import-status");
    status.textContent = message;
    status.className = "status-message" + (stateName ? " status-" + stateName : "");
  }

  function clearDuplicatePanel() {
    state.pendingImport = null;
    document.getElementById("duplicate-panel").hidden = true;
    document.getElementById("duplicate-existing").replaceChildren();
    document.getElementById("bid-file").disabled = !global.BidWise.sheet.currentRevision(state.project);
    document.getElementById("bidder-name-panel").hidden = true;
  }

  function showBidderNamePanel(result) {
    state.pendingImport = result;
    document.getElementById("duplicate-panel").hidden = true;
    document.getElementById("bidder-name-panel").hidden = false;
    document.getElementById("bid-file").disabled = true;
    document.getElementById("missing-bidder-name").value = "";
    document.getElementById("missing-bidder-name").focus();
  }

  function finishPendingImport(choice) {
    const pending = state.pendingImport;
    if (!pending) return;
    try {
      const existingId = document.getElementById("duplicate-existing").value;
      const result = global.BidWise.sheet.resolveDuplicateImport(
        state.project, pending.bid, choice, existingId
      );
      clearDuplicatePanel();
      markProjectChanged();
      setImportStatus(result.replaced ? "Existing bid replaced." : "Bid added to this project.", "success");
      renderBids();
    } catch (error) {
      setImportStatus("Could not save imported bid: " + error.message, "error");
    }
  }

  function showDuplicatePanel(result) {
    const panel = document.getElementById("duplicate-panel");
    const select = document.getElementById("duplicate-existing");
    const message = document.getElementById("duplicate-message");
    select.replaceChildren();
    result.duplicates.forEach(function (duplicate) {
      const option = document.createElement("option");
      option.value = duplicate.id;
      option.textContent = duplicate.bidder + (duplicate.sourceFileName ? " — " + duplicate.sourceFileName : "") +
        (duplicate.sameContent ? " (identical file)" : " (same bidder)");
      select.appendChild(option);
    });
    state.pendingImport = result;
    message.textContent = result.fileName === "Typed entry"
      ? "This bidder already has a bid. Choose whether to replace it or keep both."
      : "This file matches an existing bidder or import. Choose whether to replace an existing bid or keep both.";
    panel.hidden = false;
    document.getElementById("bidder-name-panel").hidden = true;
    document.getElementById("bid-file").disabled = true;
    select.focus();
  }

  function saveImportedBidderName() {
    const pending = state.pendingImport;
    const name = document.getElementById("missing-bidder-name").value.trim();
    if (!pending || name.length < 1 || name.length > 100) {
      setImportStatus("Enter a bidder name from 1 to 100 characters.", "error");
      return;
    }
    pending.bid.bidder = name;
    for (let index = pending.problems.length - 1; index >= 0; index -= 1) {
      if (pending.problems[index].field === "Bidder name") pending.problems.splice(index, 1);
    }
    pending.bid.importStatus = pending.problems.length ? "Flagged" : "Accepted";
    pending.status = pending.bid.importStatus;
    renderImportResults();
    pending.duplicates = global.BidWise.sheet.findDuplicateBids(state.project, pending.bid);
    pending.confirmationRequired = pending.duplicates.length > 0;
    if (pending.confirmationRequired) {
      showDuplicatePanel(pending);
      setImportStatus("This bidder matches an existing bid. Choose replace or keep both.", "warning");
      return;
    }
    try {
      global.BidWise.sheet.resolveDuplicateImport(state.project, pending.bid);
      clearDuplicatePanel();
      markProjectChanged();
      renderBids();
      setImportStatus("Bidder name saved and bid imported.", "warning");
    } catch (error) {
      setImportStatus("Could not save imported bid: " + error.message, "error");
    }
  }

  async function importSelectedFile(file) {
    try {
      const bytes = await file.arrayBuffer();
      const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      const result = global.BidWise.sheet.importBidCsv(state.project, text, file.name, bytes);
      state.importResults.push(result);
      renderImportResults();
      if (result.status === "Rejected") {
        setImportStatus("CSV rejected. Review the file, row and column details below.", "error");
      } else if (!result.bid.bidder.trim()) {
        showBidderNamePanel(result);
        setImportStatus("Enter the bidder name before adding this flagged bid.", "warning");
      } else if (result.confirmationRequired) {
        showDuplicatePanel(result);
        setImportStatus("Duplicate confirmation is required before this bid can be added.", "warning");
      } else {
        global.BidWise.sheet.resolveDuplicateImport(state.project, result.bid);
        markProjectChanged();
        setImportStatus(result.status + " bid imported.", result.status === "Flagged" ? "warning" : "success");
        renderBids();
      }
    } catch (error) {
      const result = {
        status: "Rejected",
        fileName: file.name,
        bid: null,
        duplicates: [],
        problems: [{ field: "CSV", message: error.message, fix: "Save the contractor file as UTF-8 CSV and try again." }]
      };
      state.importResults.push(result);
      renderImportResults();
      setImportStatus("Could not read " + file.name + ": " + error.message, "error");
    }
  }

  function addTypedBid(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const revision = global.BidWise.sheet.currentRevision(state.project);
    if (!revision) {
      setImportStatus("Save a valid sheet revision before entering bids.", "error");
      return;
    }
    try {
      const pricesFor = function (group, count) {
        return Array.from({ length: count }, function (_, index) {
          const input = form.querySelector('[data-price-group="' + group + '"][data-index="' + index + '"]');
          return input ? input.value : "";
        });
      };
      const checklist = Array.from(form.querySelectorAll("[data-checklist]")).map(function (input) {
        return input.value;
      });
      const bid = global.BidWise.sheet.createTypedBid(state.project, {
        bidder: document.getElementById("typed-bidder").value,
        bidderDate: document.getElementById("typed-bid-date").value,
        scheduleDays: document.getElementById("typed-schedule").value,
        submittedTotal: document.getElementById("typed-total").value,
        prices: pricesFor("base", revision.items.length),
        alternatePrices: pricesFor("alternate", revision.alternates.length),
        checklist: checklist
      });
      const duplicates = global.BidWise.sheet.findDuplicateBids(state.project, bid);
      if (duplicates.length) {
        showDuplicatePanel({
          bid: bid,
          fileName: "Typed entry",
          status: "Typed",
          problems: [],
          duplicates: duplicates,
          confirmationRequired: true
        });
        setImportStatus("This bidder already has a bid. Choose replace or keep both.", "warning");
        return;
      }
      state.project.bids.push(bid);
      markProjectChanged();
      renderBids();
      form.reset();
      setImportStatus("Typed bid added. Blank prices and totals remain missing, not zero.", "success");
    } catch (error) {
      setImportStatus("Could not add typed bid: " + error.message, "error");
    }
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener("click", function () {
      activateTab(tab, false);
    });

    tab.addEventListener("keydown", function (event) {
      let nextIndex = index;
      if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = tabs.length - 1;
      else return;

      event.preventDefault();
      activateTab(tabs[nextIndex], true);
    });
  });

  glossaryOpen.addEventListener("click", function () {
    setGlossaryOpen(true);
  });
  glossaryClose.addEventListener("click", function () {
    setGlossaryOpen(false);
  });
  glossaryScrim.addEventListener("click", function () {
    setGlossaryOpen(false);
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !glossary.hidden) setGlossaryOpen(false);
  });

  document.getElementById("bid-file").addEventListener("change", function (event) {
    const file = event.currentTarget.files && event.currentTarget.files[0];
    if (file) importSelectedFile(file);
    event.currentTarget.value = "";
  });
  document.getElementById("keep-duplicate").addEventListener("click", function () {
    finishPendingImport("keep-both");
  });
  document.getElementById("replace-duplicate").addEventListener("click", function () {
    finishPendingImport("replace");
  });
  document.getElementById("save-bidder-name").addEventListener("click", saveImportedBidderName);
  document.getElementById("cancel-bidder-name").addEventListener("click", function () {
    clearDuplicatePanel();
    setImportStatus("Import cancelled; the bid was not added.", "warning");
  });
  document.getElementById("cancel-duplicate").addEventListener("click", function () {
    clearDuplicatePanel();
    setImportStatus("Duplicate import was not added.", "warning");
  });
  document.getElementById("typed-bid-form").addEventListener("submit", addTypedBid);
  document.getElementById("recalculate-project").addEventListener("click", recalculateProject);
  document.getElementById("project-budget-input").addEventListener("change", saveAnalysisSetting);
  document.getElementById("flag-threshold-input").addEventListener("change", saveAnalysisSetting);
  ["price", "schedule", "safety", "experience"].forEach(function (factor) {
    document.getElementById("weight-" + factor).addEventListener("change", saveScoringWeights);
  });
  document.getElementById("save-award").addEventListener("click", saveAward);
  document.getElementById("clear-award").addEventListener("click", function () {
    document.getElementById("award-bidder").value = "";
    document.getElementById("award-date").value = "";
    document.getElementById("award-reason").value = "";
    state.project.award = null;
    markProjectChanged();
    renderAnalysis();
  });
  document.getElementById("reset-what-if").addEventListener("click", function () {
    state.whatIfQuantities = {};
    delete state.project.settings.whatIfQuantities;
    markProjectChanged();
    renderAnalysis();
  });
  document.getElementById("crossover-item").addEventListener("change", function (event) {
    state.selectedCrossoverItem = event.currentTarget.value;
    renderAnalysis();
  });
  document.getElementById("flag-filter-bidder").addEventListener("change", function () {
    try {
      renderFlagRows(getAnalysisResult());
    } catch (error) {
      setAnalysisStatus("Could not filter warning flags: " + error.message, "error");
    }
  });
  document.getElementById("flag-filter-type").addEventListener("change", function () {
    try {
      renderFlagRows(getAnalysisResult());
    } catch (error) {
      setAnalysisStatus("Could not filter warning flags: " + error.message, "error");
    }
  });
  document.getElementById("warning-flag-rows").addEventListener("change", function (event) {
    const input = event.target.closest("[data-flag-key]");
    if (!input) return;
    state.project.flagNotes = state.project.flagNotes || {};
    state.project.flagNotes[input.dataset.flagKey] = input.value;
    markProjectChanged();
  });
  document.addEventListener("change", function (event) {
    const input = event.target;
    if (input.matches("[data-what-if-number]")) {
      saveWhatIfQuantity(input);
      return;
    }
    if (input.matches("[data-alternate-index]")) {
      state.project.alternates[Number(input.dataset.alternateIndex)].included = input.value === "true";
      markProjectChanged();
      renderAnalysis();
      return;
    }
    if (input.matches("[data-leveling-bid][data-leveling-item]")) {
      const bid = state.project.bids[Number(input.dataset.levelingBid)];
      const adjustment = parseOptionalNumber(input.value);
      if (!bid || (input.value !== "" && adjustment === null)) {
        setAnalysisStatus("Enter a valid signed dollar adjustment.", "error");
        return;
      }
      bid.leveling = bid.leveling || {};
      bid.leveling[input.dataset.levelingItem] = adjustment || 0;
      markProjectChanged();
      renderAnalysis();
      return;
    }
    if (input.matches("[data-bid-score-index][data-bid-score-field]")) {
      saveBidScoreInput(input);
    }
  });
  document.getElementById("bid-list").addEventListener("click", function (event) {
    const includeButton = event.target.closest("[data-include-outdated]");
    const excludeButton = event.target.closest("[data-exclude-outdated]");
    const button = includeButton || excludeButton;
    if (!button) return;
    const bid = state.project.bids[Number(button.dataset.includeOutdated || button.dataset.excludeOutdated)];
    try {
      global.BidWise.sheet.reviewOutdatedBid(bid, Boolean(includeButton));
      markProjectChanged();
      renderBids();
      setImportStatus(includeButton
        ? "Outdated differences reviewed and bid explicitly included."
        : "Outdated bid reviewed and kept out of current comparisons.", "success");
    } catch (error) {
      setImportStatus("Could not update outdated bid review: " + error.message, "error");
    }
  });
  document.addEventListener("bidwise:revision-saved", function () {
    renderTypedRows();
    renderBids();
    markProjectChanged();
    setImportStatus("Current sheet revision saved. Returned bids can now be entered.", "success");
  });
  document.addEventListener("bidwise:project-change", markProjectChanged);
  document.getElementById("save-project").addEventListener("click", saveProjectFile);
  document.getElementById("open-project").addEventListener("click", function () {
    document.getElementById("project-file").click();
  });
  document.getElementById("project-file").addEventListener("change", function (event) {
    const file = event.currentTarget.files && event.currentTarget.files[0];
    if (file) openProjectFile(file);
    event.currentTarget.value = "";
  });
  document.getElementById("load-demo").addEventListener("click", openDemoWorkspace);
  document.getElementById("return-real-project").addEventListener("click", returnToRealWorkspace);
  document.getElementById("reset-demo").addEventListener("click", resetDemoWorkspace);
  document.getElementById("clear-demo").addEventListener("click", clearDemoWorkspace);
  global.addEventListener("beforeunload", function (event) {
    const hasUnsavedFileChanges = Object.keys(state.dirtyByWorkspace).some(function (workspace) {
      return state.dirtyByWorkspace[workspace];
    });
    if (!hasUnsavedFileChanges) return;
    savePendingAutosave();
    event.preventDefault();
    event.returnValue = "";
  });
  restoreRealAutosave();
  loadSavedDemoWorkspace();
  updateWorkspaceControls();
  renderTypedRows();
  renderBids();

  global.BidWise = global.BidWise || {};
  global.BidWise.state = state;
})(window);
