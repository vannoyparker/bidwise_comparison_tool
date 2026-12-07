(function (root) {
  "use strict";

  const UNITS = Object.freeze(["LS", "EA", "LF", "SF", "SY", "CY", "TON", "GAL", "LB", "HR", "DAY", "MO"]);
  const INTEGER_UNITS = new Set(["LS", "EA", "DAY"]);
  const HEADER = ["Record Type", "Key", "Description", "Unit", "Quantity", "Unit Price ($)", "Amount ($)", "Response"];
  const encoder = typeof TextEncoder === "undefined" ? null : new TextEncoder();
  const HASH_CONSTANTS = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function utf8(value) {
    if (!encoder) throw new Error("This browser does not support UTF-8 encoding.");
    return encoder.encode(String(value));
  }

  function concatenate(parts) {
    const length = parts.reduce(function (total, part) { return total + part.length; }, 0);
    const result = new Uint8Array(length);
    let offset = 0;
    parts.forEach(function (part) {
      result.set(part, offset);
      offset += part.length;
    });
    return result;
  }

  function valueBytes(value) {
    const bytes = utf8(value);
    return concatenate([utf8(String(bytes.length) + ":"), bytes, new Uint8Array([10])]);
  }

  function serializeTemplate(input) {
    const design = input.snapshot || input;
    const projectName = design.projectName ?? (design.project && design.project.name) ?? "";
    const bidDueDate = design.bidDueDate ?? (design.project && design.project.bidDueDate) ?? "";
    const instructions = design.instructions ?? (design.project && design.project.instructions) ?? "";
    const items = design.items || [];
    const alternates = design.alternates || [];
    const schedules = design.schedules || [];
    const checklist = design.checklist || [];
    const parts = [utf8("BIDWISE-RFB-TEMPLATE-ID-V2\nPROJECT\n")];

    [projectName, bidDueDate, instructions].forEach(function (field) {
      parts.push(valueBytes(field));
    });
    parts.push(utf8("ITEMS\n" + items.length + "\n"));
    items.forEach(function (item, index) {
      [
        item.number ?? item.itemNo ?? String(index + 1),
        item.description ?? "",
        item.unit ?? "",
        item.quantity ?? ""
      ].forEach(function (field) { parts.push(valueBytes(field)); });
    });
    parts.push(utf8("ALTERNATES\n" + alternates.length + "\n"));
    alternates.forEach(function (alternate, index) {
      [
        alternate.number ?? String(index + 1),
        alternate.description ?? "",
        alternate.unit ?? "",
        alternate.quantity ?? ""
      ].forEach(function (field) { parts.push(valueBytes(field)); });
    });
    parts.push(utf8("SCHEDULES\n" + schedules.length + "\n"));
    schedules.forEach(function (schedule) { parts.push(valueBytes(rowKey(schedule))); });
    parts.push(utf8("CHECKLISTS\n" + checklist.length + "\n"));
    checklist.forEach(function (item) { parts.push(valueBytes(rowKey(item))); });
    parts.push(utf8("END\n"));
    return concatenate(parts);
  }

  function rowKey(row) {
    if (row && typeof row === "object") return row.key ?? row.label ?? row.description ?? "";
    return row ?? "";
  }

  function sha256(bytes) {
    const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
    const padded = new Uint8Array(paddedLength);
    padded.set(bytes);
    padded[bytes.length] = 0x80;
    const bitLength = bytes.length * 8;
    const high = Math.floor(bitLength / 0x100000000);
    const low = bitLength >>> 0;
    const end = paddedLength - 8;
    padded[end] = high >>> 24;
    padded[end + 1] = high >>> 16;
    padded[end + 2] = high >>> 8;
    padded[end + 3] = high;
    padded[end + 4] = low >>> 24;
    padded[end + 5] = low >>> 16;
    padded[end + 6] = low >>> 8;
    padded[end + 7] = low;

    const hash = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const words = new Uint32Array(64);
    for (let chunk = 0; chunk < padded.length; chunk += 64) {
      for (let index = 0; index < 16; index += 1) {
        const offset = chunk + index * 4;
        words[index] = ((padded[offset] << 24) | (padded[offset + 1] << 16) |
          (padded[offset + 2] << 8) | padded[offset + 3]) >>> 0;
      }
      for (let index = 16; index < 64; index += 1) {
        const a = words[index - 15];
        const b = words[index - 2];
        const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
        const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
        words[index] = (words[index - 16] + s0 + words[index - 7] + s1) >>> 0;
      }

      let a = hash[0];
      let b = hash[1];
      let c = hash[2];
      let d = hash[3];
      let e = hash[4];
      let f = hash[5];
      let g = hash[6];
      let h = hash[7];
      for (let index = 0; index < 64; index += 1) {
        const sum1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const choose = (e & f) ^ (~e & g);
        const temp1 = (h + sum1 + choose + HASH_CONSTANTS[index] + words[index]) >>> 0;
        const sum0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const majority = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (sum0 + majority) >>> 0;
        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }
      hash[0] = (hash[0] + a) >>> 0;
      hash[1] = (hash[1] + b) >>> 0;
      hash[2] = (hash[2] + c) >>> 0;
      hash[3] = (hash[3] + d) >>> 0;
      hash[4] = (hash[4] + e) >>> 0;
      hash[5] = (hash[5] + f) >>> 0;
      hash[6] = (hash[6] + g) >>> 0;
      hash[7] = (hash[7] + h) >>> 0;
    }

    return hash.map(function (word) { return word.toString(16).padStart(8, "0"); }).join("");
  }

  function templateCheckCode(design) {
    return sha256(serializeTemplate(design)).slice(0, 12).toUpperCase();
  }

  function validateQuantity(value, unit) {
    const text = String(value ?? "");
    if (!UNITS.includes(String(unit))) return { valid: false, error: "Choose a supported unit." };
    if (!/^\d+(?:\.\d+)?$/.test(text)) return { valid: false, error: "Enter a positive quantity using digits and a decimal point." };
    const quantity = Number(text);
    if (!Number.isFinite(quantity) || quantity <= 0) return { valid: false, error: "Quantity must be greater than zero." };
    const decimals = (text.split(".")[1] || "").length;
    if (INTEGER_UNITS.has(String(unit)) && decimals > 0) {
      return { valid: false, error: unit + " quantities must be whole numbers." };
    }
    if (!INTEGER_UNITS.has(String(unit)) && decimals > 2) {
      return { valid: false, error: unit + " quantities may have no more than two decimal places." };
    }
    return { valid: true, value: quantity, error: "" };
  }

  function templateSnapshot(project) {
    return {
      projectName: String((project.project && project.project.name) ?? ""),
      bidDueDate: String((project.project && project.project.bidDueDate) ?? ""),
      instructions: String((project.project && project.project.instructions) ?? ""),
      items: (project.items || []).map(function (item) {
        return {
          number: String(item.number ?? item.itemNo ?? ""),
          description: String(item.description ?? ""),
          unit: String(item.unit ?? ""),
          quantity: String(item.quantity ?? "")
        };
      }),
      alternates: (project.alternates || []).map(function (alternate) {
        return {
          number: String(alternate.number ?? ""),
          description: String(alternate.description ?? ""),
          unit: String(alternate.unit ?? ""),
          quantity: String(alternate.quantity ?? "")
        };
      }),
      schedules: (project.schedules || []).map(rowKey).map(String),
      checklist: (project.checklist || []).map(rowKey).map(String)
    };
  }

  function validateDesign(project) {
    const errors = [];
    const snapshot = templateSnapshot(project);
    if (!snapshot.projectName.trim()) errors.push("Enter a project name.");
    const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(snapshot.bidDueDate)
      ? new Date(snapshot.bidDueDate + "T00:00:00Z")
      : null;
    if (!dueDate || Number.isNaN(dueDate.getTime()) ||
      dueDate.toISOString().slice(0, 10) !== snapshot.bidDueDate) {
      errors.push("Enter a valid bid due date.");
    }
    if (snapshot.items.length === 0) errors.push("Add at least one base item.");
    snapshot.items.concat(snapshot.alternates).forEach(function (item) {
      if (!item.number.trim()) errors.push("Every base item and alternate needs a number.");
      if (!item.description.trim()) errors.push("Every base item and alternate needs a description.");
      const quantity = validateQuantity(item.quantity, item.unit);
      if (!quantity.valid) errors.push(item.number + ": " + quantity.error);
    });
    return { valid: errors.length === 0, errors: errors, snapshot: snapshot };
  }

  function shortName(name) {
    const normalized = String(name).normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
    return normalized.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "PROJECT";
  }

  function bytesEqual(left, right) {
    if (!left || !right || left.length !== right.length) return false;
    for (let index = 0; index < left.length; index += 1) {
      if (left[index] !== right[index]) return false;
    }
    return true;
  }

  function currentRevision(project) {
    const revisions = project.templateRevisions || [];
    if (!revisions.length) return null;
    const validation = validateDesign(project);
    if (!validation.valid) return null;
    const latest = revisions[revisions.length - 1];
    return bytesEqual(serializeTemplate(validation.snapshot), serializeTemplate(latest)) ? latest : null;
  }

  function createTemplateRevision(project, now) {
    const validation = validateDesign(project);
    if (!validation.valid) throw new Error(validation.errors.join(" "));
    const snapshot = validation.snapshot;
    const revisions = project.templateRevisions || (project.templateRevisions = []);
    const latest = revisions[revisions.length - 1];
    if (latest && bytesEqual(serializeTemplate(snapshot), serializeTemplate(latest))) return latest;

    const createdAt = now === undefined ? new Date() : new Date(now);
    if (Number.isNaN(createdAt.getTime())) throw new Error("Revision creation time must be a valid date.");
    const date = createdAt.toISOString().slice(0, 10).replace(/-/g, "");
    const revision = Object.assign({}, snapshot, {
      createdAt: createdAt.toISOString(),
      revisionDate: date,
      templateId: "RFB-" + shortName(snapshot.projectName) + "-" + date + "-" + templateCheckCode(snapshot)
    });
    revisions.push(revision);
    project.currentTemplateId = revision.templateId;
    return revision;
  }

  function formulaSafe(value) {
    const text = String(value ?? "");
    return /^[\t\r\n ]*[=+\-@]/.test(text) ? "'" + text : text;
  }

  function csvCell(value) {
    const text = formulaSafe(value);
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }

  function csvRows(revision) {
    const rows = [HEADER];
    rows.push(["TEMPLATE", "Template ID", "", "", "", "", "", revision.templateId]);
    rows.push(["PROJECT", "Project name", "", "", "", "", "", revision.projectName]);
    rows.push(["PROJECT", "Bid due date", "", "", "", "", "", revision.bidDueDate]);
    rows.push(["PROJECT", "Instructions", "", "", "", "", "", revision.instructions]);
    rows.push(["BIDDER", "Bidder name", "", "", "", "", "", ""]);
    rows.push(["BIDDER", "Bid date", "", "", "", "", "", ""]);
    revision.items.forEach(function (item) {
      rows.push(["ITEM", item.number, item.description, item.unit, item.quantity, "", "", ""]);
    });
    revision.alternates.forEach(function (alternate) {
      rows.push(["ALTERNATE", alternate.number, alternate.description, alternate.unit, alternate.quantity, "", "", ""]);
    });
    rows.push(["TOTAL", "Total Bid ($)", "", "", "", "", "", ""]);
    revision.schedules.forEach(function (key) {
      rows.push(["SCHEDULE", key, "", "", "", "", "", ""]);
    });
    revision.checklist.forEach(function (key) {
      rows.push(["CHECKLIST", key, "", "", "", "", "", ""]);
    });
    return rows;
  }

  function buildCsv(revision) {
    if (!revision || !revision.templateId) throw new Error("Save a valid template revision before exporting the sheet.");
    return "\uFEFF" + csvRows(revision).map(function (row) {
      return row.map(csvCell).join(",");
    }).join("\r\n") + "\r\n";
  }

  function createElement(document, name, text, className) {
    const element = document.createElement(name);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function renderPreview(container, revision) {
    const document = container.ownerDocument;
    container.replaceChildren();
    if (!revision) {
      container.appendChild(createElement(document, "p",
        "Complete the required fields, then save a template revision to preview and export the contractor sheet."));
      return;
    }
    const heading = createElement(document, "div", undefined, "sheet-preview-heading");
    heading.appendChild(createElement(document, "h3", revision.projectName));
    heading.appendChild(createElement(document, "p", "Due " + revision.bidDueDate + " · Template ID " + revision.templateId));
    container.appendChild(heading);
    const table = createElement(document, "table", undefined, "data-table sheet-preview-table");
    table.setAttribute("aria-label", "Contractor request sheet preview");
    const head = createElement(document, "thead");
    const headerRow = createElement(document, "tr");
    HEADER.forEach(function (label) { headerRow.appendChild(createElement(document, "th", label)); });
    head.appendChild(headerRow);
    const body = createElement(document, "tbody");
    csvRows(revision).slice(1).forEach(function (row) {
      const tableRow = createElement(document, "tr");
      row.forEach(function (cell) { tableRow.appendChild(createElement(document, "td", cell)); });
      body.appendChild(tableRow);
    });
    table.append(head, body);
    container.appendChild(table);
  }

  function addRowInput(document, row, field, value, options) {
    const cell = createElement(document, "td");
    const input = document.createElement(options && options.select ? "select" : "input");
    input.dataset.field = field;
    input.setAttribute("aria-label", (options && options.label) || field);
    if (options && options.select) {
      options.select.forEach(function (choice) {
        const option = createElement(document, "option", choice);
        option.value = choice;
        input.appendChild(option);
      });
    } else {
      input.type = options && options.type || "text";
      if (options && options.inputMode) input.inputMode = options.inputMode;
      if (options && options.min !== undefined) input.min = String(options.min);
      if (options && options.step !== undefined) input.step = String(options.step);
    }
    input.value = String(value ?? "");
    cell.appendChild(input);
    row.appendChild(cell);
    return input;
  }

  function renderRows(document, tbody, rows, type) {
    tbody.replaceChildren();
    rows.forEach(function (item, index) {
      const row = createElement(document, "tr");
      row.dataset.kind = type;
      row.dataset.index = String(index);
      const number = addRowInput(document, row, "number", item.number, { label: type + " number" });
      number.readOnly = true;
      addRowInput(document, row, "description", item.description, { label: type + " description" });
      addRowInput(document, row, "unit", item.unit, { label: type + " unit", select: UNITS });
      addRowInput(document, row, "quantity", item.quantity, { label: type + " quantity", inputMode: "decimal" });
      addRowInput(document, row, "estimateUnitPrice", item.estimateUnitPrice, {
        label: type + " engineer estimate per unit", type: "number", min: 0, step: "any"
      });
      const actionCell = createElement(document, "td");
      const remove = createElement(document, "button", "Remove", "button button-secondary row-remove");
      remove.type = "button";
      remove.dataset.removeRow = type;
      remove.dataset.index = String(index);
      remove.setAttribute("aria-label", "Remove " + type.toLowerCase() + " " + item.number);
      actionCell.appendChild(remove);
      row.appendChild(actionCell);
      tbody.appendChild(row);
    });
  }

  function nextNumber(rows) {
    return String(rows.reduce(function (max, row) {
      const number = Number(row.number);
      return Number.isInteger(number) && number > max ? number : max;
    }, 0) + 1);
  }

  function parseLines(value) {
    return String(value).split(/\r?\n/).filter(function (line) { return line.length > 0; });
  }

  function mountDesigner(project, options) {
    const document = options.document;
    const form = document.getElementById("designer-form");
    const itemBody = document.getElementById("item-rows");
    const alternateBody = document.getElementById("alternate-rows");
    const preview = document.getElementById("sheet-preview");
    const status = document.getElementById("designer-status");
    const templateId = document.getElementById("template-id");
    const download = document.getElementById("download-sheet");
    const print = document.getElementById("print-sheet-button");
    const addItem = document.getElementById("add-item");
    const addAlternate = document.getElementById("add-alternate");
    const revisionButton = document.getElementById("save-revision");
    if (!project.items.length) {
      project.items.push({ number: "1", description: "", unit: "LS", quantity: "1", estimateUnitPrice: null });
    }
    project.alternates = project.alternates || [];
    project.schedules = project.schedules || [];
    project.checklist = project.checklist || [];
    project.templateRevisions = project.templateRevisions || [];
    document.getElementById("project-name").value = project.project.name || "";
    document.getElementById("bid-due-date").value = project.project.bidDueDate || "";
    document.getElementById("project-instructions").value = project.project.instructions || "";
    document.getElementById("schedule-definitions").value = project.schedules.map(rowKey).join("\n");
    document.getElementById("checklist-definitions").value = project.checklist.map(rowKey).join("\n");

    function syncProject() {
      project.project.name = document.getElementById("project-name").value;
      project.project.bidDueDate = document.getElementById("bid-due-date").value;
      project.project.instructions = document.getElementById("project-instructions").value;
      project.schedules = parseLines(document.getElementById("schedule-definitions").value);
      project.checklist = parseLines(document.getElementById("checklist-definitions").value);
      [itemBody, alternateBody].forEach(function (tbody) {
        Array.from(tbody.querySelectorAll("tr")).forEach(function (row) {
          const targetRows = row.dataset.kind === "alternate" ? project.alternates : project.items;
          const target = targetRows[Number(row.dataset.index)];
          if (!target) return;
          row.querySelectorAll("[data-field]").forEach(function (input) {
            const field = input.dataset.field;
            if (field === "estimateUnitPrice") {
              target[field] = input.value === "" ? null : Number(input.value);
            } else {
              target[field] = input.value;
            }
          });
        });
      });
    }

    function refresh(message) {
      if (typeof message !== "string") message = "";
      syncProject();
      const validation = validateDesign(project);
      const revision = currentRevision(project);
      templateId.textContent = revision ? revision.templateId : "Not issued";
      download.disabled = !revision;
      print.disabled = !revision;
      renderPreview(preview, revision);
      const errors = validation.errors;
      if (!validation.valid) {
        status.textContent = "Design needs attention: " + errors.join(" ");
        status.className = "status-message status-error";
      } else if (!revision) {
        status.textContent = "Unsaved template changes. Save a revision before exporting.";
        status.className = "status-message status-warning";
      } else {
        status.textContent = message || "Template revision is saved and ready to export.";
        status.className = "status-message status-success";
      }
    }

    function renderAllRows() {
      renderRows(document, itemBody, project.items, "item");
      renderRows(document, alternateBody, project.alternates, "alternate");
      refresh();
    }

    renderAllRows();
    form.addEventListener("input", refresh);
    form.addEventListener("change", refresh);
    addItem.addEventListener("click", function () {
      syncProject();
      project.items.push({
        number: nextNumber(project.items),
        description: "",
        unit: "LS",
        quantity: "1",
        estimateUnitPrice: null
      });
      renderAllRows();
      itemBody.lastElementChild.querySelector('[data-field="description"]').focus();
    });
    addAlternate.addEventListener("click", function () {
      syncProject();
      project.alternates.push({
        number: nextNumber(project.alternates),
        description: "",
        unit: "EA",
        quantity: "1",
        estimateUnitPrice: null
      });
      renderAllRows();
      alternateBody.lastElementChild.querySelector('[data-field="description"]').focus();
    });
    form.addEventListener("click", function (event) {
      const button = event.target.closest("[data-remove-row]");
      if (!button) return;
      syncProject();
      const rows = button.dataset.removeRow === "alternate" ? project.alternates : project.items;
      rows.splice(Number(button.dataset.index), 1);
      renderAllRows();
    });
    revisionButton.addEventListener("click", function () {
      try {
        syncProject();
        const revision = createTemplateRevision(project);
        refresh("Saved template revision " + revision.revisionDate + ".");
      } catch (error) {
        status.textContent = "Could not save template revision: " + error.message;
        status.className = "status-message status-error";
      }
    });
    download.addEventListener("click", function () {
      try {
        const revision = currentRevision(project);
        const csv = buildCsv(revision);
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = shortName(revision.projectName).toLowerCase() + "-rfb-" + revision.templateId + ".csv";
        anchor.click();
        URL.revokeObjectURL(url);
      } catch (error) {
        status.textContent = "Could not export sheet: " + error.message;
        status.className = "status-message status-error";
      }
    });
    print.addEventListener("click", function () { document.defaultView.print(); });
    refresh();
  }

  const api = Object.freeze({
    units: UNITS,
    buildCsv: buildCsv,
    createTemplateRevision: createTemplateRevision,
    currentRevision: currentRevision,
    mountDesigner: mountDesigner,
    serializeTemplate: serializeTemplate,
    templateCheckCode: templateCheckCode,
    validateDesign: validateDesign,
    validateQuantity: validateQuantity
  });
  root.BidWise = root.BidWise || {};
  root.BidWise.sheet = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
