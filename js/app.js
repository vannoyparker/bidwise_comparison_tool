(function (global) {
  "use strict";

  const tabs = Array.from(document.querySelectorAll("[role='tab'][data-tab]"));
  const panels = Array.from(document.querySelectorAll("[role='tabpanel'][data-panel]"));
  const glossary = document.getElementById("glossary");
  const glossaryScrim = document.getElementById("glossary-scrim");
  const glossaryOpen = document.getElementById("glossary-open");
  const glossaryClose = document.getElementById("glossary-close");

  const state = {
    project: global.BidWise.storage.createEmptyProject(),
    activeTab: "designer",
    importResults: [],
    pendingImport: null
  };

  global.BidWise.sheet.mountDesigner(state.project, { document: document });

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
  document.getElementById("bid-list").addEventListener("click", function (event) {
    const includeButton = event.target.closest("[data-include-outdated]");
    const excludeButton = event.target.closest("[data-exclude-outdated]");
    const button = includeButton || excludeButton;
    if (!button) return;
    const bid = state.project.bids[Number(button.dataset.includeOutdated || button.dataset.excludeOutdated)];
    try {
      global.BidWise.sheet.reviewOutdatedBid(bid, Boolean(includeButton));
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
    setImportStatus("Current sheet revision saved. Returned bids can now be entered.", "success");
  });
  renderTypedRows();
  renderBids();

  global.BidWise = global.BidWise || {};
  global.BidWise.state = state;
})(window);
