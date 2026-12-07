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
    if (state.activeTab === "change-orders") renderChangeOrders();
    if (state.activeTab === "report") renderReport();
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
    if (selectedTab === "change-orders") renderChangeOrders();
    if (selectedTab === "report") renderReport();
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
    itemGroup.colSpan = 4;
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
    ["Item No. / description", "Unit", "Quantity", "Median bid unit price ($)"].concat(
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
      row.appendChild(makeCell(document, item.medianUnitPrice === null ? "N/A — fewer than 3 prices or $0.00" : formatMoney(item.medianUnitPrice) + "/" + item.unit));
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
      ["Total planned duration", function (bid) { return bid.plannedDurationDays === null ? "N/A — not provided" : formatNumber(bid.plannedDurationDays) + " calendar days"; }],
      ["Difference from budget", function (bid) { return comparisonText(bid.budgetComparison); }],
      ["Rank", function (bid) { return bid.rank === null ? bid.rankStatus : "Rank " + bid.rank; }]
    ];
    rows.forEach(function (entry) {
      const row = document.createElement("tr");
      const label = makeCell(document, entry[0], "th");
      label.scope = "row";
      label.colSpan = 4;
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
        : "No complete current-revision low bid is available.");
  }

  function renderItemComparisonGrid(result) {
    const table = document.getElementById("item-comparison-grid");
    table.replaceChildren();
    const bidders = resultBids(result);
    const head = document.createElement("thead");
    tableHeaderRow(head, ["Item", "Unit", "Median bid unit price ($)"].concat(bidders.map(function (bid) {
      return bid.bidder + " (% from median bid)";
    })));
    table.appendChild(head);
    const body = document.createElement("tbody");
    result.items.forEach(function (item, index) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, item.number + " — " + item.description));
      row.appendChild(makeCell(document, item.unit));
      row.appendChild(makeCell(document, formatMoney(item.medianUnitPrice)));
      bidders.forEach(function (bid) {
        const price = bid.prices[index];
        const median = item.medianUnitPrice;
        const cell = document.createElement("td");
        if (price === null) {
          cell.textContent = "N/A — no unit price";
        } else if (median === null) {
          cell.textContent = "N/A — needs 3 or more eligible prices and a median above $0.00";
          cell.title = cell.textContent;
        } else {
          const difference = (price - median) / median * 100;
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

  // Lighter series colors for dark mode; the printable report always keeps the light palette.
  const DARK_SERIES_COLORS = { "#183c52": "#7fb6d8", "#bd6b36": "#eb9d66", "#6c8c75": "#93c49f", "#8268a5": "#bfa5e3" };

  function themeChartConfig(canvas, config) {
    const dark = document.documentElement.dataset.theme === "dark" && !canvas.closest("#report-content");
    if (!dark) return config;
    const swap = function (value) {
      if (Array.isArray(value)) return value.map(swap);
      return typeof value === "string" && DARK_SERIES_COLORS[value.toLowerCase()] ? DARK_SERIES_COLORS[value.toLowerCase()] : value;
    };
    (config.data && config.data.datasets || []).forEach(function (dataset) {
      ["backgroundColor", "borderColor", "pointBackgroundColor"].forEach(function (key) {
        if (dataset[key] !== undefined) dataset[key] = swap(dataset[key]);
      });
    });
    const text = "#dce7ee";
    const grid = "rgba(220, 231, 238, 0.16)";
    config.options = config.options || {};
    Object.keys(config.options.scales || {}).forEach(function (key) {
      const scale = config.options.scales[key];
      scale.ticks = Object.assign({ color: text }, scale.ticks);
      scale.grid = Object.assign({ color: grid }, scale.grid);
      if (scale.title) scale.title.color = text;
    });
    config.options.plugins = config.options.plugins || {};
    const legend = config.options.plugins.legend = config.options.plugins.legend || {};
    legend.labels = Object.assign({ color: text }, legend.labels);
    if (config.options.plugins.title) config.options.plugins.title.color = text;
    return config;
  }

  function drawChart(id, config) {
    destroyChart(id);
    if (typeof global.Chart !== "function") {
      throw new Error("The locally saved Chart.js library is unavailable.");
    }
    const canvas = document.getElementById(id);
    state.charts = state.charts || {};
    state.charts[id] = new global.Chart(canvas.getContext("2d"), themeChartConfig(canvas, config));
  }

  function renderBidTotalChart(result) {
    const bidders = resultBids(result).filter(function (bid) {
      return bid.complete && bid.adjustedTotal !== null;
    });
    const values = document.getElementById("bid-total-chart-values");
    values.replaceChildren();
    bidders.forEach(function (bid) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, bid.bidder));
      row.appendChild(makeCell(document, formatMoney(bid.adjustedTotal)));
      row.appendChild(makeCell(document, formatMoney(result.budget)));
      values.appendChild(row);
    });
    drawChart("bid-total-chart", {
      type: "bar",
      data: {
        labels: bidders.map(function (bid) { return bid.bidder; }),
        datasets: [
          { label: "Adjusted total ($)", data: bidders.map(function (bid) { return bid.adjustedTotal; }), backgroundColor: "#183c52" }
        ].concat(result.budget === null ? [] : [
          { label: "Approved budget ($)", data: bidders.map(function () { return result.budget; }), backgroundColor: "#6c8c75" }
        ])
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { title: { display: true, text: "Eligible bidder" } },
          y: { beginAtZero: true, title: { display: true, text: "Dollars ($)" } }
        },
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

  function durationKey(bid, index) {
    return bid.id !== undefined && bid.id !== null ? String(bid.id) : String(index);
  }

  function durationScenario() {
    const settings = state.project.settings || {};
    return {
      dailyCost: settings.dailyTimeCost ?? 0,
      days: Object.assign({}, settings.whatIfDurations || {})
    };
  }

  function renderDurationRows(result) {
    const body = document.getElementById("what-if-duration-rows");
    const dailyInput = document.getElementById("daily-time-cost");
    if (document.activeElement !== dailyInput) {
      dailyInput.value = String(state.project.settings.dailyTimeCost ?? 0);
    }
    body.replaceChildren();
    const scenario = global.BidWise.calc.calculateWhatIf(state.project, state.whatIfQuantities, durationScenario());
    resultBids(result).forEach(function (bid) {
      const index = result.bids.indexOf(bid);
      const duration = scenario.bids[index].duration;
      const key = durationKey(bid.source, state.project.bids.indexOf(bid.source));
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, bid.bidder));
      row.appendChild(makeCell(document, duration.plannedDays === null
        ? "N/A — not on the bid sheet"
        : formatNumber(duration.plannedDays) + " calendar days"));
      const cell = document.createElement("td");
      if (duration.plannedDays === null) {
        cell.textContent = "N/A — add a planned duration with Edit on the Bid Entry tab";
      } else {
        const input = document.createElement("input");
        input.type = "number";
        input.min = "0";
        input.max = "3650";
        input.step = "1";
        input.value = String(duration.whatIfDays);
        input.dataset.durationKey = key;
        input.setAttribute("aria-label", "What-if duration for " + bid.bidder + " in calendar days");
        cell.appendChild(input);
      }
      row.appendChild(cell);
      row.appendChild(makeCell(document, duration.changeDays === null
        ? "N/A"
        : (duration.changeDays > 0 ? "+" : "") + formatNumber(duration.changeDays) + " calendar days"));
      row.appendChild(makeCell(document, duration.plannedDays === null ? "N/A — no planned duration" : formatMoney(duration.timeAdjustment)));
      body.appendChild(row);
    });
  }

  function saveDurationWhatIf(input) {
    const settings = state.project.settings;
    const previousDays = Object.assign({}, settings.whatIfDurations || {});
    const previousCost = settings.dailyTimeCost;
    if (input.id === "daily-time-cost") {
      const cost = parseOptionalNumber(input.value);
      if (cost === null || cost < 0) {
        renderAnalysis();
        setAnalysisStatus("Daily time-related cost must be $0.00 per calendar day or more.", "error");
        return;
      }
      settings.dailyTimeCost = cost;
    } else {
      const nextDays = Object.assign({}, previousDays);
      if (input.value === "") delete nextDays[input.dataset.durationKey];
      else nextDays[input.dataset.durationKey] = Number.isFinite(Number(input.value)) ? Number(input.value) : input.value;
      settings.whatIfDurations = nextDays;
    }
    try {
      global.BidWise.calc.calculateWhatIf(state.project, state.whatIfQuantities, durationScenario());
    } catch (error) {
      settings.whatIfDurations = previousDays;
      if (previousCost === undefined) delete settings.dailyTimeCost; else settings.dailyTimeCost = previousCost;
      renderAnalysis();
      setAnalysisStatus("Invalid what-if duration: " + error.message, "error");
      return;
    }
    markProjectChanged();
    renderAnalysis();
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
    const scenario = global.BidWise.calc.calculateWhatIf(state.project, state.whatIfQuantities, durationScenario());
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
        scenarioBid.duration.plannedDays === null ? "N/A — no planned duration" : formatMoney(scenarioBid.duration.timeAdjustment),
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
      row.appendChild(makeCell(document, bid.plannedDurationDays === null
        ? "N/A — not on the bid sheet"
        : formatNumber(bid.plannedDurationDays) + " calendar days"));
      [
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
        scales: {
          x: { stacked: true, title: { display: true, text: "Eligible bidder" } },
          y: { stacked: true, beginAtZero: true, max: 100, title: { display: true, text: "Weighted points" } }
        },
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
          itemFlags: "Far-from-median flags",
          unbalanced: "Possibly unbalanced",
          budgetDifference: "Total more than 10% from budget"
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
      renderDurationRows(result);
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
        "what-if-rows", "what-if-duration-rows", "alternate-controls", "bidder-score-input-rows", "best-value-chart-values",
        "what-if-chart-values", "comparison-skips"].forEach(function (id) {
        document.getElementById(id).replaceChildren();
      });
      ["bid-total-chart", "what-if-chart", "best-value-chart"].forEach(destroyChart);
      setAnalysisStatus("Could not calculate comparison: " + error.message, "error");
    }
  }

  function changeOrderItemNumber(item, index) {
    return String(item.number ?? item.itemNo ?? item.id ?? index + 1);
  }

  function changeOrderValue(value) {
    return value === null || value === undefined ? "" : String(value);
  }

  function renderChangeOrderEditor(awarded) {
    const project = state.project;
    const editor = document.getElementById("change-order-editor");
    const awardStatus = document.getElementById("change-order-award-status");
    const order = project.changeOrder || {};
    if (!project.award || !project.award.bidder) {
      editor.hidden = true;
      awardStatus.textContent = "Record an award before pricing change orders.";
      awardStatus.className = "status-message status-warning";
      return;
    }
    if (!awarded) {
      editor.hidden = true;
      awardStatus.textContent = "The awarded bidder is not eligible for change-order pricing. Review and explicitly include an outdated bid before continuing.";
      awardStatus.className = "status-message status-error";
      return;
    }
    editor.hidden = false;
    awardStatus.textContent = "Eligible awarded bidder: " + awarded.bidder +
      (project.award.date ? " — award date " + project.award.date : "") + ".";
    awardStatus.className = "status-message status-success";
    document.getElementById("change-order-source").textContent =
      "Source template revision: " + (awarded.source.sourceTemplateId || awarded.source.templateId || "Not recorded") +
      ". Outdated review status: " + (awarded.outdated
        ? (awarded.source.outdatedReviewStatus || "Reviewed and explicitly included")
        : "Current revision") + ".";
    document.getElementById("change-order-markup").value = changeOrderValue(order.markupPercent ?? 0);
    document.getElementById("change-order-days").value = changeOrderValue(order.addedDays ?? 0);
    document.getElementById("change-order-daily-cost").value = changeOrderValue(order.dailyCost ?? 0);
    document.getElementById("change-order-bond").value = changeOrderValue(order.bondPercent ?? 0);

    const changes = new Map((order.quantityChanges || []).map(function (change) {
      return [String(change.itemNumber), change.quantityChange ?? change.quantity];
    }));
    const itemRows = document.getElementById("change-order-item-rows");
    itemRows.replaceChildren();
    project.items.forEach(function (item, index) {
      const number = changeOrderItemNumber(item, index);
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, number + " — " + item.description));
      row.appendChild(makeCell(document, formatNumber(item.quantity) + " " + item.unit));
      const changeCell = document.createElement("td");
      const change = document.createElement("input");
      const integerUnit = ["LS", "EA", "DAY"].includes(String(item.unit).toUpperCase());
      change.type = "number";
      change.step = integerUnit ? "1" : "0.01";
      change.min = String(-Number(item.quantity));
      change.value = changes.has(number) ? changeOrderValue(changes.get(number)) : "0";
      change.dataset.changeOrderQuantity = number;
      change.setAttribute("aria-label", "Signed quantity change for item " + number + " in " + item.unit);
      changeCell.appendChild(change);
      row.appendChild(changeCell);
      const delta = Number(change.value);
      const revised = Number(item.quantity) + delta;
      row.appendChild(makeCell(document, Number.isFinite(revised) && revised >= 0
        ? formatNumber(revised) + " " + item.unit
        : "Invalid quantity"));
      const awardedIndex = awarded.source.prices
        ? awarded.source.prices[index]
        : awarded.prices[index];
      row.appendChild(makeCell(document, awardedIndex === null || awardedIndex === undefined
        ? "N/A — no unchanged matched price"
        : formatMoney(awardedIndex)));
      row.appendChild(makeCell(document, Number.isFinite(awardedIndex) && Number.isFinite(delta)
        ? formatMoney(awardedIndex * delta)
        : "N/A"));
      itemRows.appendChild(row);
    });

    const workRows = document.getElementById("change-order-work-rows");
    workRows.replaceChildren();
    (order.newWork || []).forEach(function (line, index) {
      const row = document.createElement("tr");
      const descriptionCell = document.createElement("td");
      const description = document.createElement("input");
      description.type = "text";
      description.maxLength = 200;
      description.value = line.description || "";
      description.dataset.changeOrderWorkField = "description";
      description.dataset.changeOrderWorkIndex = String(index);
      description.setAttribute("aria-label", "New-work description " + (index + 1));
      descriptionCell.appendChild(description);
      row.appendChild(descriptionCell);
      const unitCell = document.createElement("td");
      const unit = document.createElement("select");
      unit.dataset.changeOrderWorkField = "unit";
      unit.dataset.changeOrderWorkIndex = String(index);
      unit.setAttribute("aria-label", "New-work unit " + (index + 1));
      global.BidWise.calc.units.forEach(function (unitName) {
        const option = document.createElement("option");
        option.value = unitName;
        option.textContent = unitName;
        unit.appendChild(option);
      });
      unit.value = line.unit || "LS";
      const integerUnit = ["LS", "EA", "DAY"].includes(unit.value);
      unitCell.appendChild(unit);
      row.appendChild(unitCell);
      [["quantity", "number", integerUnit ? "1" : "0.01"], ["unitCost", "number", "any"]].forEach(function (field) {
        const cell = document.createElement("td");
        const input = document.createElement("input");
        input.type = field[1];
        input.min = field[0] === "quantity" ? "0" : "0";
        input.step = field[2];
        input.value = changeOrderValue(line[field[0]]);
        input.dataset.changeOrderWorkField = field[0];
        input.dataset.changeOrderWorkIndex = String(index);
        input.setAttribute("aria-label", field[0] === "quantity"
          ? "New-work quantity " + (index + 1)
          : "New-work unit cost in dollars " + (index + 1));
        cell.appendChild(input);
        row.appendChild(cell);
      });
      const action = document.createElement("td");
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "button button-secondary";
      remove.dataset.removeChangeOrderWork = String(index);
      remove.textContent = "Remove";
      action.appendChild(remove);
      row.appendChild(action);
      workRows.appendChild(row);
    });
    renderChangeOrderBreakdown(awarded);
  }

  function collectChangeOrderDraft() {
    const quantityChanges = Array.from(document.querySelectorAll("[data-change-order-quantity]"))
      .map(function (input) {
        return { itemNumber: input.dataset.changeOrderQuantity, quantityChange: input.value };
      })
      .filter(function (change) { return change.quantityChange !== "" && Number(change.quantityChange) !== 0; });
    const lineIndexes = Array.from(document.querySelectorAll("[data-change-order-work-index]"))
      .map(function (input) { return Number(input.dataset.changeOrderWorkIndex); });
    const newWork = Array.from(new Set(lineIndexes)).sort(function (left, right) { return left - right; })
      .map(function (index) {
        function field(name) {
          const input = document.querySelector('[data-change-order-work-index="' + index + '"][data-change-order-work-field="' + name + '"]');
          return input ? input.value : "";
        }
        return { description: field("description"), unit: field("unit"), quantity: field("quantity"), unitCost: field("unitCost") };
      });
    return {
      quantityChanges: quantityChanges,
      newWork: newWork,
      markupPercent: document.getElementById("change-order-markup").value,
      addedDays: document.getElementById("change-order-days").value,
      dailyCost: document.getElementById("change-order-daily-cost").value,
      bondPercent: document.getElementById("change-order-bond").value
    };
  }

  function renderChangeOrderBreakdown(awarded) {
    const tbody = document.getElementById("change-order-breakdown");
    const summary = document.getElementById("change-order-contract-summary");
    tbody.replaceChildren();
    summary.replaceChildren();
    if (!awarded) return;
    try {
      const order = state.project.changeOrder || {};
      const bidForPricing = Object.assign({}, awarded.source, {
        eligible: awarded.eligible,
        outdated: awarded.outdated,
        calculatedTotal: awarded.calculatedTotal,
        includedAlternatesTotal: awarded.includedAlternatesTotal,
        contractTotal: awarded.calculatedTotal === null
          ? null
          : awarded.calculatedTotal + awarded.includedAlternatesTotal
      });
      const result = global.BidWise.calc.calculateChangeOrder({
        project: state.project,
        bid: bidForPricing,
        items: state.project.items,
        changeOrder: order
      });
      (result.quantityChanges || []).forEach(function (line) {
        appendChangeOrderRow(tbody, "Item " + line.itemNumber + " quantity change",
          formatNumber(line.quantityChange) + " " + line.unit + " × " + formatMoney(line.unitPrice) +
            "; resulting quantity " + formatNumber(line.revisedQuantity) + " " + line.unit,
          line.amount);
      });
      (result.newWork || []).forEach(function (line) {
        appendChangeOrderRow(tbody, "New work — " + (line.description || "Unspecified"),
          formatNumber(line.quantity) + " " + (line.unit || "unit") + " × " +
            formatMoney(line.unitCost) + " with " + formatPercent(Number(order.markupPercent || 0)) + " markup",
          line.amount);
      });
      appendChangeOrderRow(tbody, "Time",
        formatNumber(order.addedDays || 0, 0) + " calendar days × " + formatMoney(order.dailyCost) + " per day",
        result.timeTotal);
      appendChangeOrderRow(tbody, "Subtotal", "Quantity changes + new work + time", result.subtotal);
      appendChangeOrderRow(tbody, "Bond", formatPercent(Number(order.bondPercent || 0)) + " of positive subtotal", result.bond);
      appendChangeOrderRow(tbody, "Change order total", "Subtotal + bond", result.total);
      const originalPercentage = result.originalContract === 0
        ? null
        : result.originalContract === null ? null : result.total / result.originalContract * 100;
      const description = document.createElement("p");
      description.textContent = "Original contract: " + formatMoney(result.originalContract) +
        "; change order: " + formatMoney(result.total) +
        "; revised contract: " + formatMoney(result.revisedContract) +
        "; change as a percentage of the original contract: " +
        (originalPercentage === null
          ? "N/A — " + (result.originalContract === 0 ? "the original contract is $0.00." : "the original contract total is missing.")
          : formatPercent(originalPercentage)) + ".";
      summary.appendChild(description);
      document.getElementById("change-order-status").textContent = "Change-order totals calculated from the eligible awarded bid.";
      document.getElementById("change-order-status").className = "status-message status-success";
    } catch (error) {
      const message = document.getElementById("change-order-status");
      message.textContent = "Could not calculate change order: " + error.message;
      message.className = "status-message status-error";
      appendChangeOrderRow(tbody, "Calculation status", error.message, "N/A");
    }
  }

  function appendChangeOrderRow(tbody, component, calculation, amount) {
    const row = document.createElement("tr");
    row.appendChild(makeCell(document, component));
    row.appendChild(makeCell(document, calculation));
    row.appendChild(makeCell(document, typeof amount === "number" ? formatMoney(amount) : amount));
    tbody.appendChild(row);
  }

  function renderChangeOrders() {
    try {
      const result = getAnalysisResult();
      const award = state.project.award;
      const awarded = award && result.bids.find(function (bid) {
        return bid.bidder === award.bidder && bid.eligible;
      });
      renderChangeOrderEditor(awarded || null);
    } catch (error) {
      document.getElementById("change-order-editor").hidden = true;
      const status = document.getElementById("change-order-award-status");
      status.textContent = "Could not prepare change-order pricing: " + error.message;
      status.className = "status-message status-error";
    }
  }

  function reportSection(container, title, empty) {
    const section = document.createElement("section");
    section.className = "report-page";
    const heading = document.createElement("h2");
    heading.textContent = title;
    section.appendChild(heading);
    if (empty) {
      const note = document.createElement("p");
      note.className = "report-not-completed";
      note.textContent = "Not completed yet.";
      section.appendChild(note);
    }
    container.appendChild(section);
    return section;
  }

  function reportTable(parent, headers, rows) {
    const wrapper = document.createElement("div");
    wrapper.className = "table-scroll report-table-scroll";
    const table = document.createElement("table");
    table.className = "data-table report-table";
    const head = document.createElement("thead");
    tableHeaderRow(head, headers);
    table.appendChild(head);
    const body = document.createElement("tbody");
    rows.forEach(function (values) {
      const row = document.createElement("tr");
      values.forEach(function (value) { row.appendChild(makeCell(document, value)); });
      body.appendChild(row);
    });
    table.appendChild(body);
    wrapper.appendChild(table);
    parent.appendChild(wrapper);
    return table;
  }

  function reportText(parent, text, className) {
    const paragraph = document.createElement("p");
    if (className) paragraph.className = className;
    paragraph.textContent = text;
    parent.appendChild(paragraph);
    return paragraph;
  }

  function formatEditValue(field, value) {
    if (value === null || value === undefined || value === "") return "Blank";
    if (typeof value === "number") {
      if (/\(\$/.test(field)) return formatMoney(value);
      if (/days/.test(field)) return formatNumber(value) + " calendar days";
      return formatNumber(value);
    }
    return String(value);
  }

  function reportNumber(value, unit) {
    return value === null || value === undefined
      ? "N/A"
      : formatNumber(value) + (unit ? " " + unit : "");
  }

  function reportMoney(value) {
    return value === null || value === undefined ? "N/A" : formatMoney(value);
  }

  function reportScore(value, reason) {
    return value === null || value === undefined
      ? "N/A" + (reason ? " — " + reason : "")
      : Number(value).toFixed(1) + " points";
  }

  function drawReportTotalChart(result) {
    const bidders = resultBids(result).filter(function (bid) {
      return bid.complete && bid.adjustedTotal !== null;
    });
    drawChart("report-bid-total-chart", {
      type: "bar",
      data: {
        labels: bidders.map(function (bid) { return bid.bidder; }),
        datasets: [
          { label: "Adjusted total ($)", data: bidders.map(function (bid) { return bid.adjustedTotal; }), backgroundColor: "#183c52" }
        ].concat(result.budget === null ? [] : [
          { label: "Approved budget ($)", data: bidders.map(function () { return result.budget; }), backgroundColor: "#6c8c75" }
        ])
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { title: { display: true, text: "Eligible bidder" } },
          y: { beginAtZero: true, title: { display: true, text: "Dollars ($)" } }
        },
        plugins: { title: { display: true, text: "Eligible current-scope bid totals vs. budget" }, legend: { position: "bottom" } }
      }
    });
  }

  function renderReport(projectResult) {
    const content = document.getElementById("report-content");
    content.replaceChildren();
    try {
      const result = projectResult || getAnalysisResult();
      const project = state.project;
      const bidders = resultBids(result);
      const outdatedExcluded = result.bids.filter(function (bid) { return bid.outdated && !bid.eligible; });
      const exportedAt = new Date();
      const revision = global.BidWise.sheet.currentRevision(project);
      const templateId = project.currentTemplateId || project.templateId || (revision && revision.templateId) || "Not issued";
      document.getElementById("report-print-header").textContent =
        (project.project.name || "Untitled project") + " | Template " + templateId +
        " | Printed " + exportedAt.toLocaleDateString();

      const summary = reportSection(content, "Summary", !project.items.length && !project.bids.length);
      reportTable(summary, ["Project detail", "Value"], [
        ["Project name", project.project.name || "Not entered"],
        ["Bid due date", project.project.bidDueDate || "Not entered"],
        ["Print date", exportedAt.toLocaleDateString()],
        ["Currency", project.project.currency || "USD"],
        ["Current Template ID", templateId],
        ["Source template revisions", Array.from(new Set(project.bids.map(function (bid) {
          return bid.sourceTemplateId || bid.templateId || "Not recorded";
        }))).join(", ") || "Not recorded"],
        ["Approved project budget ($)", reportMoney(result.budget)],
        ["Flag threshold (%)", reportNumber(result.threshold, "%")],
        ["Scoring weights (%)", scoreFactors.map(function (factor) {
          return factor[1] + " " + reportNumber(result.weights[factor[0]], "%");
        }).join("; ")],
        ["Eligible bids (count)", String(bidders.length)],
        ["Outdated bids still excluded (count)", String(outdatedExcluded.length)]
      ]);
      reportTable(summary, ["Eligible bidder", "Import status", "Submitted total ($)", "Calculated total ($)",
        "Leveling ($)", "Included alternates ($)", "Adjusted total ($)", "Total planned duration (calendar days)",
        "Vs. budget ($)", "Vs. budget (%)",
        "Rank", "Best value (points)", "Score status", "Omitted factors", "Completeness (points)",
        "Risk (points)", "Flags (count)"], bidders.map(function (bid) {
        return [
          bid.bidder,
          bid.source.importStatus || (bid.source.entryType === "typed" ? "Typed" : "Current"),
          reportMoney(bid.submittedTotal),
          reportMoney(bid.calculatedTotal),
          reportMoney(bid.levelingTotal),
          reportMoney(bid.includedAlternatesTotal),
          reportMoney(bid.adjustedTotal),
          reportNumber(bid.plannedDurationDays, "calendar days"),
          reportMoney(bid.budgetComparison.difference),
          bid.budgetPercentageOfTotal === null ? "N/A — " + (bid.budgetComparison.reason || "budget is zero or missing") : formatPercent(bid.budgetPercentageOfTotal),
          bid.adjustedRank === null ? "N/A — " + bid.adjustedRankStatus : String(bid.adjustedRank),
          reportScore(bid.score.score, bid.score.score === null
            ? Object.keys(bid.score.reasons || {}).map(function (key) { return bid.score.reasons[key]; }).join(" ")
            : ""),
          bid.score.status,
          (bid.score.omittedFactors || []).join(", ") || "None",
          reportScore(bid.completeness, bid.completeness === null ? "no bid items" : ""),
          reportScore(bid.risk, bid.risk === null ? "bid is not eligible for current comparisons" : ""),
          String((bid.flags || []).length)
        ];
      }));
      if (outdatedExcluded.length) {
        reportText(summary, "Unreviewed outdated bids remain excluded from current comparisons: " +
          outdatedExcluded.map(function (bid) { return bid.bidder; }).join(", ") + ".");
      }
      if (project.award) {
        const awardedBid = result.bids.find(function (bid) { return bid.bidder === project.award.bidder; });
        const awardEligibility = awardedBid
          ? (awardedBid.eligible ? "eligible" : "currently ineligible")
          : "not present in the current bid list";
        reportText(summary, "Award: " + project.award.bidder +
          (project.award.date ? " on " + project.award.date : "") + " (" + awardEligibility + "). " +
          "Reason: " + (project.award.reason || "Not recorded") + ".");
        if (awardedBid && awardedBid.eligible && awardedBid.adjustedRank !== null && awardedBid.adjustedRank > 1) {
          reportText(summary, "Awarded bidder is ranked " + awardedBid.adjustedRank + " on adjusted price.");
        }
        const bestCompleteScore = bidders.filter(function (bid) {
          return bid.score.status === "Complete" && bid.complete;
        }).sort(function (left, right) { return right.score.score - left.score.score; })[0];
        if (awardedBid && awardedBid.score.status === "Complete" && bestCompleteScore &&
            bestCompleteScore.bidder !== awardedBid.bidder) {
          reportText(summary, "Awarded bidder does not have the highest complete best-value score.");
        }
      } else {
        reportText(summary, "Award decision: not recorded.");
      }
      const totalChart = document.createElement("div");
      totalChart.className = "chart-container report-chart-container";
      const totalCanvas = document.createElement("canvas");
      totalCanvas.id = "report-bid-total-chart";
      totalCanvas.setAttribute("role", "img");
      totalCanvas.setAttribute("aria-label", "Eligible current-scope bid totals compared with the approved budget, in dollars");
      totalChart.appendChild(totalCanvas);
      summary.appendChild(totalChart);

      const itemSection = reportSection(content, "1. Item comparison", !result.items.length);
      if (result.items.length) reportTable(itemSection,
        ["Item No.", "Description", "Unit", "Quantity", "Median bid unit price ($)"]
          .concat(bidders.flatMap(function (bid) {
            return [bid.bidder + " match status", bid.bidder + " unit price ($)",
              bid.bidder + " submitted amount ($)", bid.bidder + " calculated amount ($)",
              bid.bidder + " leveling adjustment ($)", bid.bidder + " flags and reasons"];
          })),
        result.items.map(function (item, index) {
          const row = [item.number, item.description, item.unit, reportNumber(item.quantity, item.unit),
            reportMoney(item.medianUnitPrice)];
          bidders.forEach(function (bid) {
            const matchStatus = matchStatusFor(bid, item.number);
            const priceAvailable = !bid.outdated || matchStatus === "Matched unchanged";
            const flags = flagsForItem(bid, item.number);
            row.push(matchStatus,
              priceAvailable ? reportMoney(bid.prices[index]) : "N/A — " + matchStatus.toLowerCase(),
              priceAvailable ? reportMoney(bid.submittedAmounts[index]) : "N/A — " + matchStatus.toLowerCase(),
              priceAvailable ? reportMoney(bid.itemAmounts[index]) : "N/A — " + matchStatus.toLowerCase(),
              priceAvailable ? reportMoney((bid.itemAmounts[index] === null ? null : bid.itemAmounts[index] + Number((bid.source.leveling || {})[item.number] || 0))) : "N/A",
              flags.map(function (flag) { return flag.type + ": " + flag.message; }).join(" | ") || "None");
          });
          return row;
        }));

      const flagSection = reportSection(content, "2. Flags and notes", !bidders.length);
      if (result.flags.length) reportTable(flagSection,
        ["Bidder", "Item No.", "Item", "Flag type", "Value", "Compared to", "Difference (%)", "Reason", "User note"],
        result.flags.map(function (flag) {
          return [flag.bidder || "—", flag.itemNumber || "—", flag.item || "—", flag.type,
            reportMoney(flag.value), reportMoney(flag.comparedTo),
            flag.differencePercent === undefined ? "N/A — not a percentage flag" : formatPercent(flag.differencePercent),
            flag.message, (project.flagNotes || {})[flagKey(flag)] || "None"];
        }));
      else if (bidders.length) reportText(flagSection, "No warning flags were generated for the eligible bids.");

      const adjustmentSection = reportSection(content, "3. Adjustments and alternates",
        !project.items.length && !project.alternates.length);
      if (project.items.length) reportTable(adjustmentSection,
        ["Item No.", "Item", "Bidder", "Quantity change scenario", "Leveling adjustment ($)", "What-if quantity"],
        project.items.flatMap(function (item, index) {
          return bidders.map(function (bid) {
            const whatIf = state.whatIfQuantities[item.number] ?? (project.settings.whatIfQuantities || {})[item.number] ?? item.quantity;
            return [item.number, item.description, bid.bidder,
              reportNumber(Number(whatIf) - Number(item.quantity), item.unit),
              reportMoney((bid.source.leveling || {})[item.number] || 0),
              reportNumber(whatIf, item.unit)];
          });
        }));
      if (bidders.length) {
        const durationResult = global.BidWise.calc.calculateWhatIf(project, state.whatIfQuantities, durationScenario());
        reportText(adjustmentSection, "Duration what-if: daily time-related cost " +
          formatMoney(durationResult.dailyTimeCost) + " per calendar day.");
        reportTable(adjustmentSection,
          ["Bidder", "Total planned duration (calendar days)", "What-if duration (calendar days)",
            "Change (calendar days)", "Time-related cost change ($)", "What-if adjusted total ($)"],
          bidders.map(function (bid) {
            const whatIfBid = durationResult.bids[result.bids.indexOf(bid)];
            const duration = whatIfBid.duration;
            return [bid.bidder, reportNumber(duration.plannedDays, "calendar days"),
              reportNumber(duration.whatIfDays, "calendar days"),
              reportNumber(duration.changeDays, "calendar days"),
              duration.plannedDays === null ? "N/A — no planned duration" : reportMoney(duration.timeAdjustment),
              reportMoney(whatIfBid.adjustedTotal)];
          }));
      }
      if (project.alternates.length) reportTable(adjustmentSection,
        ["Alternate No.", "Description", "Unit", "Quantity", "Bidder", "Unit price ($)", "Amount ($)", "In comparison"],
        project.alternates.flatMap(function (alternate, alternateIndex) {
          return bidders.map(function (bid) {
            const price = (bid.source.alternatePrices || [])[alternateIndex];
            const amount = price === null || price === undefined ? null : Number(price) * Number(alternate.quantity);
            return [alternate.number, alternate.description, alternate.unit,
              reportNumber(alternate.quantity, alternate.unit), bid.bidder,
              reportMoney(price), reportMoney(amount), alternate.included ? "Yes" : "No"];
          });
        }));
      if (project.items.length) {
        const selectedCrossoverItem = result.items.some(function (item) { return item.number === state.selectedCrossoverItem; })
          ? state.selectedCrossoverItem
          : result.items[0].number;
        const crossover = global.BidWise.calc.calculateCrossovers(project, selectedCrossoverItem);
        reportTable(adjustmentSection, ["Low bidder before", "Crossover quantity", "Low bidder after"],
          crossover.crossovers.map(function (entry) {
            return [entry.lowBefore.join(", "), reportNumber(entry.quantity, entry.unit), entry.lowAfter.join(", ")];
          }));
        const chartWrap = document.createElement("div");
        chartWrap.className = "chart-container report-chart-container";
        const canvas = document.createElement("canvas");
        canvas.id = "report-crossover-chart";
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", "Eligible complete bidders' adjusted totals by quantity, in dollars");
        chartWrap.appendChild(canvas);
        adjustmentSection.appendChild(chartWrap);
      }

      const scoreSection = reportSection(content, "4. Scores and breakdowns", !bidders.length);
      if (bidders.length) reportTable(scoreSection,
        ["Bidder", "Total planned duration (calendar days)", "Safety input (points)", "Experience input (points)",
          "Price points", "Schedule points", "Safety points", "Experience points", "Best value (points)",
          "Best-value status", "Omitted factors", "Completeness (points)", "Risk (points)", "Risk breakdown"],
        bidders.map(function (bid) {
          const score = bid.score;
          return [bid.bidder, reportNumber(bid.source.scheduleDays ?? bid.source.schedule, "calendar days"),
            reportNumber(bid.source.safetyPoints, "points"), reportNumber(bid.source.experiencePoints, "points"),
            score.factors.price === null ? "N/A — " + (score.reasons.price || "not available") : reportScore(score.factors.price),
            score.factors.schedule === null ? "N/A — " + (score.reasons.schedule || "not available") : reportScore(score.factors.schedule),
            score.factors.safety === null ? "N/A — " + (score.reasons.safety || "not available") : reportScore(score.factors.safety),
            score.factors.experience === null ? "N/A — " + (score.reasons.experience || "not available") : reportScore(score.factors.experience),
            reportScore(score.score), score.status, (score.omittedFactors || []).join(", ") || "None",
            reportScore(bid.completeness), reportScore(bid.risk),
            Object.keys(bid.riskBreakdown || {}).map(function (key) { return key + ": " + bid.riskBreakdown[key] + " points"; })];
        }));
      const bestValueWrap = document.createElement("div");
      bestValueWrap.className = "chart-container report-chart-container";
      const bestValueCanvas = document.createElement("canvas");
      bestValueCanvas.id = "report-best-value-chart";
      bestValueCanvas.setAttribute("role", "img");
      bestValueCanvas.setAttribute("aria-label", "Best-value score points by scoring factor");
      bestValueWrap.appendChild(bestValueCanvas);
      scoreSection.appendChild(bestValueWrap);

      const percentSection = reportSection(content, "5. Item percentage comparison", !result.items.length);
      if (result.items.length) reportTable(percentSection,
        ["Item No.", "Item", "Unit", "Median bid unit price ($)"].concat(bidders.map(function (bid) {
          return bid.bidder + " (% from median bid)";
        })),
        result.items.map(function (item, index) {
          return [item.number, item.description, item.unit, reportMoney(item.medianUnitPrice)].concat(
            bidders.map(function (bid) {
              const price = bid.prices[index];
              if (price === null) return "N/A — no unit price";
              if (item.medianUnitPrice === null) {
                return "N/A — needs 3 or more eligible prices and a median above $0.00";
              }
              return formatPercent((price - item.medianUnitPrice) / item.medianUnitPrice * 100);
            })
          );
        }));

      const changeSection = reportSection(content, "6. Change orders", !project.changeOrder);
      if (project.changeOrder) {
        reportTable(changeSection, ["Input", "Value"], [
          ["Awarded bidder", project.award ? project.award.bidder : "N/A — no award"],
          ["Quantity changes", (project.changeOrder.quantityChanges || []).map(function (change) {
            const item = project.items.find(function (candidate) {
              return String(candidate.number) === String(change.itemNumber);
            });
            return "Item " + change.itemNumber + ": " +
              reportNumber(Number(change.quantityChange), item ? item.unit : "units");
          }).join("; ") || "None"],
          ["New work", (project.changeOrder.newWork || []).map(function (line) {
            return line.description + ": " + reportNumber(Number(line.quantity), line.unit) +
              " × " + reportMoney(line.unitCost);
          }).join("; ") || "None"],
          ["New-work markup (%)", reportNumber(project.changeOrder.markupPercent, "%")],
          ["Added days (calendar days)", reportNumber(project.changeOrder.addedDays)],
          ["Daily cost ($ per day)", reportMoney(project.changeOrder.dailyCost)],
          ["Bond rate (%)", reportNumber(project.changeOrder.bondPercent, "%")]
        ]);
        if (project.award) {
          const awarded = result.bids.find(function (bid) { return bid.bidder === project.award.bidder && bid.eligible; });
          if (awarded) {
            const priceBid = Object.assign({}, awarded.source, {
              eligible: awarded.eligible,
              outdated: awarded.outdated,
              calculatedTotal: awarded.calculatedTotal,
              includedAlternatesTotal: awarded.includedAlternatesTotal,
              contractTotal: awarded.calculatedTotal === null ? null : awarded.calculatedTotal + awarded.includedAlternatesTotal
            });
            try {
              const changeResult = global.BidWise.calc.calculateChangeOrder({
                project: project, bid: priceBid, items: project.items, changeOrder: project.changeOrder
              });
              reportTable(changeSection, ["Component", "Amount ($)"], [
                ["Quantity changes", reportMoney(changeResult.quantityChangesTotal)],
                ["New work with markup", reportMoney(changeResult.newWorkTotal)],
                ["Time", reportMoney(changeResult.timeTotal)],
                ["Subtotal", reportMoney(changeResult.subtotal)],
                ["Bond", reportMoney(changeResult.bond)],
                ["Change order total", reportMoney(changeResult.total)],
                ["Original contract", reportMoney(changeResult.originalContract)],
                ["Revised contract", reportMoney(changeResult.revisedContract)],
                ["Change as % of original contract", changeResult.originalContract === null || changeResult.originalContract === 0
                  ? "N/A — " + (changeResult.originalContract === 0 ? "original contract is $0.00" : "original contract total is missing")
                  : formatPercent(changeResult.total / changeResult.originalContract * 100)]
              ]);
            } catch (error) {
              reportText(changeSection, "Change-order calculation unavailable: " + error.message);
            }
          } else {
            reportText(changeSection, "Change-order pricing is blocked because the awarded bid is not currently eligible.");
          }
        }
      }

      const importSection = reportSection(content, "7. Import and revision history",
        !project.bids.length && !state.importResults.length && !(project.templateRevisions || []).length);
      if (project.bids.length) reportTable(importSection,
        ["Bidder", "Source file", "Source Template ID/revision", "Import status", "Outdated review status",
          "Original submitted total ($)", "Reconstructed original-revision total ($)",
          "Current matched-items subtotal ($)", "Current-scope calculated total ($)", "Item matches and differences"],
        result.bids.map(function (bid) {
          const source = bid.source;
          const differences = (source.outdatedDifferences || []).map(function (difference) {
            return difference.recordType + " " + difference.number + ": " + difference.status +
              (difference.currentDescription ? " → " + difference.currentDescription : "");
          }).concat((source.itemMatches || []).map(function (match) {
            return "Item " + match.number + ": " + match.status;
          })).join("; ") || "No item differences";
          return [bid.bidder, source.sourceFileName || "Typed entry",
            source.sourceTemplateId || source.templateId || "Not recorded",
            source.importStatus || (source.entryType === "typed" ? "Typed" : "Current"),
            bid.outdated ? (source.outdatedReviewStatus || (bid.eligible ? "Reviewed and included" : "Review pending")) : "Not outdated",
            reportMoney(bid.submittedTotal), reportMoney(bid.reconstructedOriginalTotal),
            reportMoney(bid.matchedItemsSubtotal), reportMoney(bid.calculatedTotal), differences];
        }));
      const editRows = [];
      project.bids.forEach(function (bid) {
        (bid.editHistory || []).forEach(function (entry) {
          editRows.push([bid.bidder, bid.imported ? "Edited after import" : "Edited",
            String(entry.at || "").replace("T", " ").slice(0, 16) + (entry.at ? " UTC" : ""),
            entry.field, formatEditValue(entry.field, entry.from),
            formatEditValue(entry.field, entry.to) + (entry.clearedAmount !== undefined && entry.clearedAmount !== null
              ? " (contractor amount " + formatMoney(entry.clearedAmount) + " cleared)" : ""),
            entry.reason]);
        });
      });
      if (editRows.length) {
        reportText(importSection, "Bid edits (original values are kept in the project file):", "report-subheading");
        reportTable(importSection, ["Bidder", "Label", "Edited (UTC)", "Field", "From", "To", "Reason"], editRows);
      }
      if (state.importResults.length) reportTable(importSection,
        ["File", "Bidder", "Source Template ID/revision", "Result", "Outdated review", "Problems"],
        state.importResults.map(function (importResult) {
          return [importResult.fileName, importResult.bid && importResult.bid.bidder || "Not identified",
            importResult.bid && importResult.bid.sourceTemplateId || "Not recorded",
            importResult.status, importResult.bid && importResult.bid.outdated
              ? (importResult.bid.outdatedReviewStatus || "Review pending") : "Not outdated",
            (importResult.problems || []).map(function (problem) {
              return [problem.row ? "Row " + problem.row : "", problem.column || "", problem.message, problem.fix || ""]
                .filter(Boolean).join(" ");
            }).join("; ") || "None"];
        }));
      if (project.templateRevisions && project.templateRevisions.length) reportTable(importSection,
        ["Revision date (UTC)", "Template ID", "Project name", "Base items (count)", "Alternates (count)"],
        project.templateRevisions.map(function (entry) {
          return [entry.createdAt || entry.revisionDate || "Not recorded", entry.templateId || "Not recorded",
            entry.projectName || "Not recorded", String((entry.items || []).length), String((entry.alternates || []).length)];
        }));

      drawReportTotalChart(result);
      drawReportScoreChart(bidders, result.weights);
      drawReportCrossoverChart(result);
      document.getElementById("report-status").textContent =
        "Report ready: a summary and seven detail sections are available for printing.";
      document.getElementById("report-status").className = "status-message status-success";
    } catch (error) {
      ["report-bid-total-chart", "report-crossover-chart", "report-best-value-chart"].forEach(destroyChart);
      const errorMessage = document.createElement("p");
      errorMessage.className = "status-message status-error";
      errorMessage.textContent = "Could not build the report: " + error.message;
      content.appendChild(errorMessage);
      document.getElementById("report-status").textContent = "Report generation failed: " + error.message;
      document.getElementById("report-status").className = "status-message status-error";
    }
  }

  function drawReportScoreChart(bidders, weights) {
    const complete = bidders.filter(function (bid) { return bid.complete && bid.score.status === "Complete"; });
    drawChart("report-best-value-chart", {
      type: "bar",
      data: {
        labels: complete.map(function (bid) { return bid.bidder; }),
        datasets: scoreFactors.map(function (factor, index) {
          return {
            label: factor[1] + " contribution (points)",
            data: complete.map(function (bid) { return bid.score.factors[factor[0]] * weights[factor[0]] / 100; }),
            backgroundColor: ["#183c52", "#bd6b36", "#6c8c75", "#8268a5"][index]
          };
        })
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { stacked: true, title: { display: true, text: "Eligible bidder" } },
          y: { stacked: true, beginAtZero: true, max: 100, title: { display: true, text: "Weighted points" } }
        },
        plugins: { title: { display: true, text: "Complete best-value score breakdown" }, legend: { position: "bottom" } }
      }
    });
  }

  function drawReportCrossoverChart(result) {
    const itemNumber = result.items.some(function (item) { return item.number === state.selectedCrossoverItem; })
      ? state.selectedCrossoverItem
      : (result.items[0] && result.items[0].number);
    if (!itemNumber) {
      destroyChart("report-crossover-chart");
      return;
    }
    const itemIndex = result.items.findIndex(function (item) { return item.number === itemNumber; });
    const item = result.items[itemIndex];
    const candidates = resultBids(result).filter(function (bid) {
      return bid.complete && bid.adjustedTotal !== null && bid.prices[itemIndex] !== null;
    });
    const maxQuantity = Math.max(1, Number(item.quantity) * 2);
    const labels = Array.from({ length: 11 }, function (_, index) { return maxQuantity * index / 10; });
    drawChart("report-crossover-chart", {
      type: "line",
      data: {
        labels: labels.map(function (quantity) { return formatNumber(quantity) + " " + item.unit; }),
        datasets: candidates.map(function (bid, index) {
          const base = bid.adjustedTotal - bid.prices[itemIndex] * Number(item.quantity);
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
        scales: { x: { title: { display: true, text: "Quantity (" + item.unit + ")" } },
          y: { title: { display: true, text: "Adjusted total ($)" } } },
        plugins: { title: { display: true, text: "Eligible bidder totals by quantity for item " + item.number }, legend: { position: "bottom" } }
      }
    });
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
    if (!bid || !["safetyPoints", "experiencePoints"].includes(field)) return;
    if (input.value !== "" && value === null) {
      setAnalysisStatus("Enter a valid number for " + input.getAttribute("aria-label") + ".", "error");
      return;
    }
    if (value !== null && (value < 0 || value > 100)) {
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
    if (!document.getElementById("bid-edit-panel").hidden) closeBidEditor();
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
    ["Bidder", "Source", "Status", "Submitted Total ($)", "Actions"].forEach(function (label) {
      header.appendChild(makeCell(document, label, "th"));
    });
    head.appendChild(header);
    const body = document.createElement("tbody");
    bids.forEach(function (bid, index) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(document, bid.bidder || "Name required"));
      row.appendChild(makeCell(document, bid.sourceFileName || (bid.entryType === "typed" ? "Typed entry" : "Project file")));
      const statusText = (bid.outdated
        ? "Outdated — " + (bid.outdatedReviewStatus || "review pending")
        : (bid.importStatus || (bid.entryType === "typed" ? "Typed" : "Current")) +
          (bid.incomplete ? " — Incomplete" : ""));
      const statusCell = makeCell(document, statusText);
      if (bid.edited) {
        const editCount = (bid.editHistory || []).length;
        const badge = document.createElement("span");
        badge.className = "edited-badge";
        badge.textContent = bid.imported ? "Edited after import" : "Edited";
        badge.title = editCount + (editCount === 1 ? " change" : " changes") + " recorded. The original values are kept.";
        statusCell.append(" ", badge, " (" + editCount + (editCount === 1 ? " change)" : " changes)"));
      }
      row.appendChild(statusCell);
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
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "button button-secondary";
      edit.dataset.editBid = String(index);
      edit.textContent = "Edit";
      edit.setAttribute("aria-label", "Edit the bid from " + (bid.bidder || "this bidder"));
      if (bid.outdated) {
        edit.disabled = true;
        edit.title = "This bid uses an older sheet revision. Remove it and enter a current bid instead.";
      }
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "button button-danger";
      remove.dataset.removeBid = String(index);
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", "Remove the bid from " + (bid.bidder || "this bidder"));
      action.classList.add("bid-actions");
      action.append(edit, remove);
      if (bid.outdated) {
        const note = document.createElement("p");
        note.className = "field-help";
        note.textContent = "Older sheet revision: this bid can be removed but not edited.";
        action.appendChild(note);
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

  function setBidListStatus(message, stateName) {
    const status = document.getElementById("bid-list-status");
    status.textContent = message;
    status.className = "status-message" + (stateName ? " status-" + stateName : "");
  }

  function closeBidEditor(focusIndex) {
    const panel = document.getElementById("bid-edit-panel");
    panel.hidden = true;
    panel.replaceChildren();
    delete panel.dataset.index;
    if (focusIndex !== undefined) {
      const button = document.querySelector('[data-edit-bid="' + focusIndex + '"]');
      if (button) button.focus();
    }
  }

  function editorField(parent, labelText, input) {
    const label = document.createElement("label");
    label.append(labelText, input);
    parent.appendChild(label);
    return input;
  }

  function editorInput(type, value, attributes) {
    const input = document.createElement("input");
    input.type = type;
    input.value = value === null || value === undefined ? "" : String(value);
    Object.keys(attributes || {}).forEach(function (key) { input.setAttribute(key, attributes[key]); });
    return input;
  }

  function openBidEditor(index) {
    const bid = state.project.bids[index];
    const revision = global.BidWise.sheet.currentRevision(state.project);
    const panel = document.getElementById("bid-edit-panel");
    if (!bid) return;
    if (bid.outdated) {
      setBidListStatus("This bid uses an older sheet revision. Remove it and enter a current bid instead.", "warning");
      return;
    }
    if (!revision) {
      setBidListStatus("Save a valid sheet revision before editing bids.", "error");
      return;
    }
    panel.replaceChildren();
    panel.dataset.index = String(index);
    const heading = document.createElement("h4");
    heading.id = "bid-edit-heading";
    heading.textContent = "Edit the bid from " + bid.bidder;
    heading.tabIndex = -1;
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-labelledby", "bid-edit-heading");
    const help = document.createElement("p");
    help.className = "field-help";
    help.textContent = (bid.imported ? "This bid was imported from " + (bid.sourceFileName || "a file") + ". " : "") +
      "The original values are kept, each change is listed in the report, and the bid is labeled " +
      (bid.imported ? "“Edited after import”." : "“Edited”.") + " Leave a price blank to mark it missing.";
    panel.append(heading, help);

    const grid = document.createElement("div");
    grid.className = "form-grid";
    const fields = {
      bidder: editorField(grid, "Bidder name (1–100 characters)", editorInput("text", bid.bidder, { maxlength: "100", required: "" })),
      bidderDate: editorField(grid, "Bid date (YYYY-MM-DD)", editorInput("text", bid.bidderDate, { placeholder: "YYYY-MM-DD" })),
      scheduleDays: editorField(grid, "Total planned duration (calendar days)", editorInput("number", bid.scheduleDays, { min: "0", max: "3650", step: "1" })),
      submittedTotal: editorField(grid, "Submitted total ($)", editorInput("number", bid.submittedTotal, { min: "0", step: "any" }))
    };
    panel.appendChild(grid);

    function priceTable(title, rows, values, group) {
      if (!rows.length) return [];
      const subheading = document.createElement("h5");
      subheading.textContent = title;
      const wrapper = document.createElement("div");
      wrapper.className = "table-scroll";
      const table = document.createElement("table");
      table.className = "editor-table";
      const head = document.createElement("thead");
      const headRow = document.createElement("tr");
      ["Item", "Quantity", "Unit Price ($ per unit)"].forEach(function (label) { headRow.appendChild(makeCell(document, label, "th")); });
      head.appendChild(headRow);
      const body = document.createElement("tbody");
      const inputs = rows.map(function (item, rowIndex) {
        const row = document.createElement("tr");
        row.appendChild(makeCell(document, item.number + " — " + item.description));
        row.appendChild(makeCell(document, item.quantity + " " + item.unit));
        const cell = document.createElement("td");
        const input = editorInput("number", values[rowIndex], {
          min: "0", step: "any", "aria-label": group + " " + item.number + " unit price in dollars per " + item.unit
        });
        cell.appendChild(input);
        row.appendChild(cell);
        body.appendChild(row);
        return input;
      });
      table.append(head, body);
      wrapper.appendChild(table);
      panel.append(subheading, wrapper);
      return inputs;
    }
    const priceInputs = priceTable("Base bid prices", revision.items, bid.prices || [], "Item");
    const alternateInputs = priceTable("Alternate prices", revision.alternates, bid.alternatePrices || [], "Alternate");
    const checklistInputs = revision.checklist.map(function (key, rowIndex) {
      const select = document.createElement("select");
      [["", "No answer"], ["Yes", "Yes"], ["No", "No"]].forEach(function (choice) {
        const option = document.createElement("option");
        option.value = choice[0];
        option.textContent = choice[1];
        select.appendChild(option);
      });
      select.value = (bid.checklist || [])[rowIndex] || "";
      return { key: key, select: select };
    });
    if (checklistInputs.length) {
      const subheading = document.createElement("h5");
      subheading.textContent = "Checklist responses";
      const checklistGrid = document.createElement("div");
      checklistGrid.className = "form-grid";
      checklistInputs.forEach(function (entry) { editorField(checklistGrid, entry.key, entry.select); });
      panel.append(subheading, checklistGrid);
    }
    const reasonLabel = document.createElement("label");
    reasonLabel.className = "form-span";
    const reason = document.createElement("textarea");
    reason.rows = 2;
    reason.maxLength = 500;
    reason.required = true;
    reason.id = "bid-edit-reason";
    reasonLabel.append("Reason for edit (required, 1–500 characters)", reason);
    panel.appendChild(reasonLabel);
    const status = document.createElement("p");
    status.className = "status-message";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    const actions = document.createElement("div");
    actions.className = "designer-actions";
    const buttons = document.createElement("div");
    const save = document.createElement("button");
    save.type = "button";
    save.className = "button button-primary";
    save.textContent = "Save edit";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "button button-secondary";
    cancel.textContent = "Cancel";
    buttons.append(save, cancel);
    actions.appendChild(buttons);
    panel.append(status, actions);

    cancel.addEventListener("click", function () { closeBidEditor(index); });
    save.addEventListener("click", function () {
      try {
        const outcome = global.BidWise.sheet.updateBid(state.project, index, {
          bidder: fields.bidder.value,
          bidderDate: fields.bidderDate.value,
          scheduleDays: fields.scheduleDays.value,
          submittedTotal: fields.submittedTotal.value,
          prices: priceInputs.map(function (input) { return input.value; }),
          alternatePrices: alternateInputs.map(function (input) { return input.value; }),
          checklist: checklistInputs.map(function (entry) { return entry.select.value; })
        }, reason.value, new Date());
        closeBidEditor();
        markProjectChanged();
        renderBids();
        setBidListStatus("Saved " + outcome.changes.length + (outcome.changes.length === 1 ? " change" : " changes") +
          " to the bid from " + outcome.bid.bidder + ". The original values are kept.", "success");
        const button = document.querySelector('[data-edit-bid="' + index + '"]');
        if (button) button.focus();
      } catch (error) {
        status.textContent = "Could not save the edit: " + error.message;
        status.className = "status-message status-error";
      }
    });
    panel.hidden = false;
    heading.focus();
  }

  function removeBidAt(index) {
    const bid = state.project.bids[index];
    if (!bid) return;
    const sheetApi = global.BidWise.sheet;
    const awarded = sheetApi.isAwardedBid(state.project, bid);
    const message = "Remove the bid from " + (bid.bidder || "this bidder") + "? This cannot be undone." +
      (awarded ? "\n\nThis bid is awarded. Removing it also clears the award, award date, award reason and change order." : "");
    if (!global.confirm(message)) {
      setBidListStatus("The bid from " + (bid.bidder || "this bidder") + " was not removed.", "");
      return;
    }
    try {
      const outcome = sheetApi.removeBid(state.project, index);
      closeBidEditor();
      markProjectChanged();
      renderBids();
      setBidListStatus("Removed the bid from " + (outcome.removed.bidder || "this bidder") + "." +
        (outcome.clearedAward ? " The award" + (outcome.clearedChangeOrder ? " and change order were" : " was") + " cleared." : ""),
        outcome.clearedAward ? "warning" : "success");
      document.getElementById("stored-bids-heading").focus();
    } catch (error) {
      setBidListStatus("Could not remove the bid: " + error.message, "error");
    }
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
          const location = entry.cell
            ? "Cell " + entry.cell + " (worksheet row " + entry.row + "), "
            : entry.row ? "Row " + entry.row + ", " : "";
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
      const isExcel = /\.xlsx$/i.test(file.name) || global.BidWise.xlsx.looksLikeZip(new Uint8Array(bytes));
      let result;
      if (isExcel) {
        result = await global.BidWise.sheet.importBidXlsx(state.project, new Uint8Array(bytes), file.name);
      } else {
        const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        result = global.BidWise.sheet.importBidCsv(state.project, text, file.name, bytes);
      }
      state.importResults.push(result);
      renderImportResults();
      if (result.status === "Rejected") {
        setImportStatus((isExcel ? "Excel sheet" : "CSV") + " rejected. Review the file, cell, row and column details below.", "error");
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
        problems: [{ field: "File", message: error.message, fix: "Save the contractor file as Excel Workbook (.xlsx) or UTF-8 CSV and try again." }]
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

  function saveChangeOrderDraft() {
    state.project.changeOrder = collectChangeOrderDraft();
    markProjectChanged();
    const status = document.getElementById("change-order-status");
    status.textContent = "Change-order draft saved. Recalculate to refresh totals.";
    status.className = "status-message status-warning";
  }

  function addChangeOrderWorkLine() {
    const order = document.getElementById("change-order-editor").hidden
      ? Object.assign({ quantityChanges: [], newWork: [] }, state.project.changeOrder || {})
      : collectChangeOrderDraft();
    order.newWork = order.newWork || [];
    order.newWork.push({ description: "", unit: "LS", quantity: "", unitCost: "" });
    state.project.changeOrder = order;
    markProjectChanged();
    renderChangeOrders();
  }

  function removeChangeOrderWorkLine(index) {
    const order = collectChangeOrderDraft();
    order.newWork.splice(index, 1);
    state.project.changeOrder = order;
    markProjectChanged();
    renderChangeOrders();
  }

  function safeExportStem(value) {
    return String(value || "bidwise").trim().toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "bidwise";
  }

  function downloadCsvExport(kind) {
    const status = document.getElementById("report-status");
    try {
      if (!global.Blob || !global.URL || typeof global.URL.createObjectURL !== "function") {
        throw new Error("CSV downloads are not supported by this browser.");
      }
      const result = getAnalysisResult();
      const files = global.BidWise.exports.createExports(
        state.project, result, global.BidWise.sheet, new Date().toISOString()
      );
      const labels = {
        comparison: "comparison",
        flags: "flags",
        scores: "scores"
      };
      const content = files[kind];
      if (!content) throw new Error("Unknown CSV export type: " + kind);
      const blob = new global.Blob([content], { type: "text/csv;charset=utf-8" });
      const url = global.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = safeExportStem(state.project.project.name) + "-" + labels[kind] + ".csv";
      anchor.hidden = true;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      global.setTimeout(function () { global.URL.revokeObjectURL(url); }, 1000);
      status.textContent = "Downloaded " + anchor.download + ".";
      status.className = "status-message status-success";
    } catch (error) {
      status.textContent = "Could not export " + kind + " CSV: " + error.message;
      status.className = "status-message status-error";
    }
  }

  function printComparisonReport() {
    renderReport();
    const status = document.getElementById("report-status");
    if (status.className.indexOf("status-error") !== -1) return;
    try {
      document.body.classList.add("printing-report");
      global.print();
      global.setTimeout(function () { document.body.classList.remove("printing-report"); }, 250);
    } catch (error) {
      document.body.classList.remove("printing-report");
      status.textContent = "Could not open the print dialog: " + error.message;
      status.className = "status-message status-error";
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
  document.getElementById("reset-what-if-duration").addEventListener("click", function () {
    delete state.project.settings.whatIfDurations;
    delete state.project.settings.dailyTimeCost;
    markProjectChanged();
    renderAnalysis();
  });
  document.getElementById("crossover-item").addEventListener("change", function (event) {
    state.selectedCrossoverItem = event.currentTarget.value;
    renderAnalysis();
  });
  document.getElementById("add-change-order-work").addEventListener("click", addChangeOrderWorkLine);
  document.getElementById("calculate-change-order").addEventListener("click", function () {
    saveChangeOrderDraft();
    renderChangeOrders();
  });
  document.getElementById("change-order-work-rows").addEventListener("click", function (event) {
    const button = event.target.closest("[data-remove-change-order-work]");
    if (button) removeChangeOrderWorkLine(Number(button.dataset.removeChangeOrderWork));
  });
  document.getElementById("change-order-editor").addEventListener("change", function (event) {
    const target = event.target;
    if (target.matches("[data-change-order-quantity], [data-change-order-work-field], #change-order-markup, #change-order-days, #change-order-daily-cost, #change-order-bond")) {
      if (target.matches('[data-change-order-work-field="unit"]')) {
        const quantity = target.closest("tr").querySelector('[data-change-order-work-field="quantity"]');
        quantity.step = ["LS", "EA", "DAY"].includes(target.value) ? "1" : "0.01";
      }
      saveChangeOrderDraft();
    }
  });
  document.getElementById("print-report").addEventListener("click", printComparisonReport);
  document.getElementById("export-comparison-csv").addEventListener("click", function () { downloadCsvExport("comparison"); });
  document.getElementById("export-flags-csv").addEventListener("click", function () { downloadCsvExport("flags"); });
  document.getElementById("export-scores-csv").addEventListener("click", function () { downloadCsvExport("scores"); });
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
    if (input.matches("[data-duration-key], #daily-time-cost")) {
      saveDurationWhatIf(input);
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
    const editButton = event.target.closest("[data-edit-bid]");
    const removeButton = event.target.closest("[data-remove-bid]");
    if (editButton) {
      openBidEditor(Number(editButton.dataset.editBid));
      return;
    }
    if (removeButton) {
      removeBidAt(Number(removeButton.dataset.removeBid));
      return;
    }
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
  document.addEventListener("bidwise:theme-change", function () {
    if (["compare", "adjust", "scores"].includes(state.activeTab)) renderAnalysis();
    if (state.activeTab === "report") renderReport();
  });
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
  if (global.BidWise.help) global.BidWise.help.mount(document, global);

  global.BidWise = global.BidWise || {};
  global.BidWise.state = state;
})(window);
