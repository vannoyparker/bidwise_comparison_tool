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

  function csvCell(value, spreadsheetSafe) {
    const text = spreadsheetSafe === false ? String(value ?? "") : formulaSafe(value);
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }

  function serializeCsvRows(rows, spreadsheetSafe) {
    return "\uFEFF" + rows.map(function (row) {
      return row.map(function (cell) { return csvCell(cell, spreadsheetSafe); }).join(",");
    }).join("\r\n") + "\r\n";
  }

  function parseCsv(text) {
    const source = String(text ?? "").replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;
    let quoteClosed = false;

    function finishField() {
      row.push(field);
      field = "";
      quoteClosed = false;
    }

    function finishRow() {
      finishField();
      if (row.some(function (cell) { return cell !== ""; })) rows.push(row);
      row = [];
    }

    for (let index = 0; index < source.length; index += 1) {
      const character = source[index];
      if (quoted) {
        if (character === '"') {
          if (source[index + 1] === '"') {
            field += '"';
            index += 1;
          } else {
            quoted = false;
            quoteClosed = true;
          }
        } else {
          field += character;
        }
        continue;
      }

      if (quoteClosed) {
        if (character === ",") finishField();
        else if (character === "\n") finishRow();
        else if (character === "\r" && source[index + 1] === "\n") {
          finishRow();
          index += 1;
        } else {
          throw new SyntaxError("Unexpected character after a quoted CSV field at record " + (rows.length + 1) + ".");
        }
        continue;
      }

      if (character === '"') {
        if (field !== "") throw new SyntaxError("Unexpected quote in an unquoted CSV field at record " + (rows.length + 1) + ".");
        quoted = true;
      } else if (character === ",") {
        finishField();
      } else if (character === "\n") {
        finishRow();
      } else if (character === "\r" && source[index + 1] === "\n") {
        finishRow();
        index += 1;
      } else if (character === "\r") {
        throw new SyntaxError("A carriage return must be followed by a line feed at record " + (rows.length + 1) + ".");
      } else {
        field += character;
      }
    }
    if (quoted) throw new SyntaxError("Unclosed quoted CSV field at record " + (rows.length + 1) + ".");
    if (quoteClosed || field !== "" || row.length) finishRow();
    while (rows.length && rows[rows.length - 1].every(function (cell) { return cell === ""; })) rows.pop();
    return rows;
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
    return serializeCsvRows(csvRows(revision));
  }

  function problem(row, column, field, message, expected, received, fix) {
    return {
      row: row,
      column: column,
      field: field,
      message: message,
      expected: expected,
      received: received,
      fix: fix || "Correct this value and import the bid sheet again."
    };
  }

  function rejectImport(filename, problems) {
    return { status: "Rejected", fileName: filename, bid: null, problems: problems, duplicates: [] };
  }

  function safeCellMatches(received, expected) {
    return received === expected || received === formulaSafe(expected);
  }

  function validateSheetRows(revision, rows) {
    const expectedRows = csvRows(revision);
    const problems = [];
    if (rows.length !== expectedRows.length) {
      problems.push(problem(
        null, null, "Layout",
        "The number or order of rows does not match the saved template revision.",
        expectedRows.length - 1 + " data rows", rows.length - 1 + " data rows"
      ));
      return problems;
    }

    rows.forEach(function (actual, rowIndex) {
      const expected = expectedRows[rowIndex];
      if (actual.length !== HEADER.length) {
        problems.push(problem(rowIndex + 1, null, "Layout",
          "Every bid sheet row must have exactly eight columns.",
          HEADER.length + " columns", actual.length + " columns"));
        return;
      }
      const recordType = expected[0];
      const editable = recordType === "ITEM" || recordType === "ALTERNATE"
        ? new Set([5, 6])
        : ["BIDDER", "TOTAL", "SCHEDULE", "CHECKLIST"].includes(recordType)
          ? new Set([7])
          : new Set();
      expected.forEach(function (value, columnIndex) {
        if (editable.has(columnIndex)) return;
        if (!safeCellMatches(actual[columnIndex], String(value ?? ""))) {
          problems.push(problem(
            rowIndex + 1,
            HEADER[columnIndex],
            recordType,
            "An immutable field or reserved cell does not match the saved template.",
            String(value ?? ""),
            actual[columnIndex],
            "Restore the saved template value; do not change its layout or immutable cells."
          ));
        }
      });
    });
    return problems;
  }

  function parseMoney(value) {
    const original = String(value ?? "").trim();
    if (!original) return { empty: true, value: null };
    let text = original.replace(/\s/g, "");
    if (text.startsWith("$")) text = text.slice(1);
    if (text.includes("$") || !/^-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(text)) {
      return { empty: false, value: null, error: "Enter an amount using a period for decimals and valid comma grouping." };
    }
    const amount = Number(text.replace(/,/g, ""));
    if (!Number.isFinite(amount)) return { empty: false, value: null, error: "Enter a finite amount." };
    if (amount < 0) return { empty: false, value: null, error: "Negative prices are not allowed; this value is treated as missing." };
    return { empty: false, value: amount };
  }

  function readImportedMoney(value, row, column, problems) {
    const parsed = parseMoney(value);
    if (parsed.error) {
      problems.push(problem(row, column, column, parsed.error, null, value));
      return null;
    }
    return parsed.value;
  }

  function rowFor(rows, type, key) {
    return rows.find(function (row) { return row[0] === type && row[1] === key; });
  }

  function rowsByNumber(rows) {
    const lookup = new Map();
    rows.forEach(function (row) { lookup.set(String(row.number), row); });
    return lookup;
  }

  function matchRows(oldRows, currentRows) {
    const oldByNumber = rowsByNumber(oldRows);
    const currentByNumber = rowsByNumber(currentRows);
    const oldStatus = oldRows.map(function (oldRow) {
      const current = currentByNumber.get(String(oldRow.number));
      if (!current) return { number: oldRow.number, status: "Deleted", old: oldRow, current: null };
      const unchanged = oldRow.description === current.description &&
        oldRow.unit === current.unit && String(oldRow.quantity) === String(current.quantity);
      return { number: oldRow.number, status: unchanged ? "Matched unchanged" : "Changed", old: oldRow, current: current };
    });
    const currentStatus = currentRows.map(function (currentRow) {
      const old = oldByNumber.get(String(currentRow.number));
      if (!old) return { number: currentRow.number, status: "Unmatched", current: currentRow, old: null };
      const unchanged = old.description === currentRow.description &&
        old.unit === currentRow.unit && String(old.quantity) === String(currentRow.quantity);
      return { number: currentRow.number, status: unchanged ? "Matched unchanged" : "Changed", current: currentRow, old: old };
    });
    return { old: oldStatus, current: currentStatus };
  }

  function addRevisionMatches(bid, sourceRevision, currentRevision, itemPrices, itemAmounts, alternatePrices, alternateAmounts) {
    const itemMatches = matchRows(sourceRevision.items, currentRevision.items);
    const alternateMatches = matchRows(sourceRevision.alternates, currentRevision.alternates);
    const itemPriceByNumber = new Map(sourceRevision.items.map(function (item, index) {
      return [String(item.number), { price: itemPrices[index], amount: itemAmounts[index] }];
    }));
    const alternatePriceByNumber = new Map(sourceRevision.alternates.map(function (item, index) {
      return [String(item.number), { price: alternatePrices[index], amount: alternateAmounts[index] }];
    }));

    bid.historicalPrices = itemPrices;
    bid.historicalAmounts = itemAmounts;
    bid.historicalAlternatePrices = alternatePrices;
    bid.historicalAlternateAmounts = alternateAmounts;
    bid.historicalItems = sourceRevision.items.map(function (item, index) {
      return Object.assign({}, item, { unitPrice: itemPrices[index], amount: itemAmounts[index] });
    });
    bid.historicalAlternates = sourceRevision.alternates.map(function (item, index) {
      return Object.assign({}, item, { unitPrice: alternatePrices[index], amount: alternateAmounts[index] });
    });
    bid.itemMatches = itemMatches.current;
    bid.alternateMatches = alternateMatches.current;
    bid.prices = itemMatches.current.map(function (match) {
      const price = itemPriceByNumber.get(String(match.number));
      return match.status === "Matched unchanged" && price ? price.price : null;
    });
    bid.amounts = itemMatches.current.map(function (match) {
      const price = itemPriceByNumber.get(String(match.number));
      return match.status === "Matched unchanged" && price ? price.amount : null;
    });
    bid.alternatePrices = alternateMatches.current.map(function (match) {
      const price = alternatePriceByNumber.get(String(match.number));
      return match.status === "Matched unchanged" && price ? price.price : null;
    });
    bid.alternateAmounts = alternateMatches.current.map(function (match) {
      const price = alternatePriceByNumber.get(String(match.number));
      return match.status === "Matched unchanged" && price ? price.amount : null;
    });
    bid.matchedItemsSubtotal = itemMatches.current.reduce(function (total, match) {
      if (match.status !== "Matched unchanged") return total;
      const price = itemPriceByNumber.get(String(match.number));
      return total + (price && price.price !== null ? Number(match.current.quantity) * price.price : 0);
    }, 0);
    const originalComplete = itemPrices.every(function (price) { return price !== null; });
    bid.reconstructedOriginalTotal = originalComplete
      ? sourceRevision.items.reduce(function (total, item, index) {
        return total + Number(item.quantity) * itemPrices[index];
      }, 0)
      : null;
    function differences(matches, recordType) {
      return matches.old.filter(function (match) { return match.status !== "Matched unchanged"; })
        .map(function (match) {
          return {
            recordType: recordType,
            number: match.number,
            status: match.status,
            description: match.old.description,
            oldUnit: match.old.unit,
            oldQuantity: match.old.quantity,
            currentDescription: match.current && match.current.description,
            currentUnit: match.current && match.current.unit,
            currentQuantity: match.current && match.current.quantity
          };
        }).concat(matches.current.filter(function (match) { return match.status === "Unmatched"; })
          .map(function (match) {
            return {
              recordType: recordType,
              number: match.number,
              status: "Unmatched",
              description: match.current.description,
              currentUnit: match.current.unit,
              currentQuantity: match.current.quantity
            };
          }));
    }
    bid.outdatedDifferences = differences(itemMatches, "Item")
      .concat(differences(alternateMatches, "Alternate"));
    [
      ["Project name", sourceRevision.projectName, currentRevision.projectName],
      ["Bid due date", sourceRevision.bidDueDate, currentRevision.bidDueDate],
      ["Instructions", sourceRevision.instructions, currentRevision.instructions]
    ].forEach(function (field) {
      if (field[1] !== field[2]) {
        bid.outdatedDifferences.unshift({
          recordType: "Project",
          number: field[0],
          status: "Changed",
          description: field[1],
          currentDescription: field[2]
        });
      }
    });
  }

  function normalizedBidderName(name) {
    return String(name ?? "").trim().toLowerCase();
  }

  function findDuplicateBids(project, bid) {
    const name = normalizedBidderName(bid.bidder);
    return (project.bids || []).map(function (existing, index) {
      return { bid: existing, index: index };
    }).filter(function (entry) {
      const sameContent = bid.sourceContentHash && entry.bid.sourceContentHash === bid.sourceContentHash;
      const sameName = name && normalizedBidderName(entry.bid.bidder) === name;
      return sameContent || sameName;
    }).map(function (entry) {
      return {
        id: entry.bid.id || String(entry.index),
        bidder: entry.bid.bidder,
        sourceFileName: entry.bid.sourceFileName || "",
        sameContent: bid.sourceContentHash && entry.bid.sourceContentHash === bid.sourceContentHash,
        index: entry.index
      };
    });
  }

  let bidSequence = 0;
  function assignBidId(bid) {
    bidSequence += 1;
    if (!bid.id) bid.id = "bid-" + Date.now() + "-" + bidSequence;
    return bid;
  }

  function importBidCsv(project, text, fileName, sourceBytes) {
    const filename = String(fileName || "bid.csv");
    let rows;
    try {
      rows = parseCsv(text);
    } catch (error) {
      return rejectImport(filename, [problem(null, null, "CSV", error.message, null, null)]);
    }
    return importBidRows(project, rows, filename, sourceBytes ? new Uint8Array(sourceBytes) : utf8(text));
  }

  // Shared checks for every returned bid sheet, whether it arrived as CSV or .xlsx.
  function importBidRows(project, rows, fileName, sourceBytes) {
    const filename = String(fileName || "bid.csv");
    if (!rows.length) return rejectImport(filename, [problem(1, null, "File", "The file is empty.", null, null)]);
    const header = rows[0];
    if (new Set(header).size !== header.length) {
      return rejectImport(filename, [problem(1, null, "Header", "Duplicate column headers are not allowed.", HEADER.join(", "), header.join(", "))]);
    }
    if (header.length !== HEADER.length || header.some(function (cell, index) { return cell !== HEADER[index]; })) {
      return rejectImport(filename, [problem(1, null, "Header", "The columns do not match the required eight-column layout.", HEADER.join(", "), header.join(", "))]);
    }
    const templateRow = rows.slice(1).find(function (row) { return row[0] === "TEMPLATE" && row[1] === "Template ID"; });
    const templateId = templateRow && templateRow[7];
    const revisions = project.templateRevisions || [];
    const matchingRevisions = revisions.filter(function (revision) { return revision.templateId === templateId; });
    if (!templateId || !matchingRevisions.length) {
      return rejectImport(filename, [problem(2, "Response", "Template ID", "The Template ID is missing or is not in this project's saved revisions.", null, templateId || "")]);
    }
    const current = currentRevision(project);
    if (!current) {
      return rejectImport(filename, [problem(null, null, "Template revision", "Save the current sheet design before importing bids.", null, null)]);
    }
    let sourceRevision = null;
    let validationProblems = [];
    matchingRevisions.some(function (revision) {
      const problems = validateSheetRows(revision, rows);
      if (!problems.length) {
        sourceRevision = revision;
        return true;
      }
      validationProblems = problems;
      return false;
    });
    if (!sourceRevision) return rejectImport(filename, validationProblems);

    const importedProblems = [];
    const itemPriceRows = rows.filter(function (row) { return row[0] === "ITEM"; });
    const alternatePriceRows = rows.filter(function (row) { return row[0] === "ALTERNATE"; });
    const prices = itemPriceRows.map(function (row) {
      return readImportedMoney(row[5], rows.indexOf(row) + 1, "Unit Price ($)", importedProblems);
    });
    const amounts = itemPriceRows.map(function (row) {
      return readImportedMoney(row[6], rows.indexOf(row) + 1, "Amount ($)", importedProblems);
    });
    const alternatePrices = alternatePriceRows.map(function (row) {
      return readImportedMoney(row[5], rows.indexOf(row) + 1, "Unit Price ($)", importedProblems);
    });
    const alternateAmounts = alternatePriceRows.map(function (row) {
      return readImportedMoney(row[6], rows.indexOf(row) + 1, "Amount ($)", importedProblems);
    });
    const bidderRow = rowFor(rows, "BIDDER", "Bidder name");
    const bidder = bidderRow ? bidderRow[7] : "";
    if (!bidder.trim()) {
      importedProblems.push(problem(rows.indexOf(bidderRow) + 1, "Response", "Bidder name", "Bidder name is required.", null, bidder));
    } else if (bidder.length > 100) {
      importedProblems.push(problem(rows.indexOf(bidderRow) + 1, "Response", "Bidder name", "Bidder name cannot exceed 100 characters.", "1–100 characters", bidder));
    }
    const totalRow = rowFor(rows, "TOTAL", "Total Bid ($)");
    const submittedTotal = readImportedMoney(totalRow && totalRow[7], rows.indexOf(totalRow) + 1, "Response (Total Bid)", importedProblems);
    if (submittedTotal === null) {
      importedProblems.push(problem(rows.indexOf(totalRow) + 1, "Response", "Total Bid", "Submitted Total Bid is missing.", null, totalRow && totalRow[7]));
    }
    const scheduleRow = rows.find(function (row) { return row[0] === "SCHEDULE"; });
    let scheduleDays = null;
    if (scheduleRow && scheduleRow[7].trim()) {
      const scheduleValue = Number(scheduleRow[7]);
      if (Number.isInteger(scheduleValue) && scheduleValue >= 0 && scheduleValue <= 3650) scheduleDays = scheduleValue;
      else importedProblems.push(problem(rows.indexOf(scheduleRow) + 1, "Response", "Schedule", "Enter a whole number from 0 to 3,650 days.", null, scheduleRow[7]));
    }
    const checklist = rows.filter(function (row) { return row[0] === "CHECKLIST"; }).map(function (row) {
      const answer = row[7].trim().toLowerCase();
      if (!answer) return null;
      if (answer === "yes") return "Yes";
      if (answer === "no") return "No";
      importedProblems.push(problem(rows.indexOf(row) + 1, "Response", "Checklist", "Checklist answers must be Yes or No.", "Yes or No", row[7]));
      return null;
    });
    const bid = assignBidId({
      bidder: bidder,
      bidderDate: (rowFor(rows, "BIDDER", "Bid date") || [])[7] || "",
      prices: prices,
      amounts: amounts,
      alternatePrices: alternatePrices,
      alternateAmounts: alternateAmounts,
      submittedTotal: submittedTotal,
      scheduleDays: scheduleDays,
      checklist: checklist,
      imported: true,
      importStatus: "Accepted",
      sourceFileName: filename,
      sourceTemplateId: sourceRevision.templateId,
      sourceContentHash: sha256(sourceBytes instanceof Uint8Array ? sourceBytes : new Uint8Array(sourceBytes || [])),
      revisionStatus: "current",
      outdated: false,
      outdatedReviewed: false,
      outdatedIncluded: false,
      importProblems: importedProblems
    });
    bid.incomplete = prices.some(function (price) { return price === null; });
    const sameRevision = bytesEqual(serializeTemplate(sourceRevision), serializeTemplate(current));
    if (!sameRevision) {
      bid.outdated = true;
      bid.revisionStatus = "outdated";
      bid.outdatedReviewStatus = "pending";
      bid.outdatedDifferences = [];
      addRevisionMatches(bid, sourceRevision, current, prices, amounts, alternatePrices, alternateAmounts);
      importedProblems.push(problem(null, null, "Revision",
        "This bid uses an older saved revision and is excluded until its differences are reviewed and explicitly included.",
        current.templateId, sourceRevision.templateId));
    } else {
      bid.itemMatches = current.items.map(function (item) { return { number: item.number, status: "Current" }; });
      bid.alternateMatches = current.alternates.map(function (item) { return { number: item.number, status: "Current" }; });
    }
    bid.importStatus = importedProblems.length ? "Flagged" : "Accepted";
    bid.duplicates = findDuplicateBids(project, bid);
    if (bid.duplicates.length) {
      importedProblems.push(problem(null, null, "Duplicate",
        "A bid from this bidder or identical file already exists; choose replace or keep both.",
        null, bid.duplicates.map(function (duplicate) { return duplicate.bidder; }).join(", ")));
      bid.importStatus = "Flagged";
    }
    return {
      status: bid.importStatus,
      fileName: filename,
      bid: bid,
      problems: importedProblems,
      duplicates: bid.duplicates,
      confirmationRequired: bid.duplicates.length > 0
    };
  }

  function resolveDuplicateImport(project, bid, choice, existingId) {
    const duplicates = findDuplicateBids(project, bid);
    if (duplicates.length && choice !== "replace" && choice !== "keep-both") {
      throw new Error("Choose whether to replace an existing bid or keep both.");
    }
    const imported = assignBidId(bid);
    project.bids = project.bids || [];
    if (choice === "replace" && duplicates.length) {
      const selected = duplicates.find(function (duplicate) { return duplicate.id === existingId; }) || duplicates[0];
      imported.duplicateDecision = { choice: choice, replacedBidId: selected.id, decidedAt: new Date().toISOString() };
      project.bids[selected.index] = imported;
      return { bid: imported, replaced: true };
    }
    if (duplicates.length) {
      imported.duplicateDecision = {
        choice: choice,
        existingBidIds: duplicates.map(function (duplicate) { return duplicate.id; }),
        decidedAt: new Date().toISOString()
      };
    }
    project.bids.push(imported);
    return { bid: imported, replaced: false };
  }

  function reviewOutdatedBid(bid, include) {
    if (!bid || !bid.outdated) throw new TypeError("Only an outdated bid can be reviewed.");
    bid.outdatedReviewed = true;
    bid.outdatedIncluded = Boolean(include);
    bid.outdatedReviewStatus = include ? "included" : "excluded";
    return bid;
  }

  function manualAmount(value, label) {
    if (value === null || value === undefined || String(value).trim() === "") return null;
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount < 0) throw new RangeError(label + " must be a nonnegative amount or blank.");
    return amount;
  }

  function createTypedBid(project, input) {
    const revision = currentRevision(project);
    if (!revision) throw new Error("Save a valid current template revision before entering a bid.");
    const bidder = String(input.bidder ?? "").trim();
    if (!bidder || bidder.length > 100) throw new TypeError("Bidder name must be 1–100 characters.");
    const prices = revision.items.map(function (_, index) {
      return manualAmount((input.prices || [])[index], "Item " + revision.items[index].number + " unit price");
    });
    const alternatePrices = revision.alternates.map(function (_, index) {
      return manualAmount((input.alternatePrices || [])[index], "Alternate " + revision.alternates[index].number + " unit price");
    });
    const scheduleDays = input.scheduleDays === "" || input.scheduleDays == null
      ? null
      : Number(input.scheduleDays);
    if (scheduleDays !== null && (!Number.isInteger(scheduleDays) || scheduleDays < 0 || scheduleDays > 3650)) {
      throw new RangeError("Schedule must be a whole number from 0 to 3,650 days.");
    }
    const checklist = revision.checklist.map(function (_, index) {
      const answer = String((input.checklist || [])[index] ?? "");
      if (!answer) return null;
      if (answer !== "Yes" && answer !== "No") throw new TypeError("Checklist answers must be Yes or No.");
      return answer;
    });
    return assignBidId({
      bidder: bidder,
      bidderDate: String(input.bidderDate ?? ""),
      prices: prices,
      amounts: revision.items.map(function () { return null; }),
      alternatePrices: alternatePrices,
      alternateAmounts: revision.alternates.map(function () { return null; }),
      submittedTotal: manualAmount(input.submittedTotal, "Submitted total"),
      scheduleDays: scheduleDays,
      checklist: checklist,
      imported: false,
      entryType: "typed",
      incomplete: prices.some(function (price) { return price === null; }),
      sourceTemplateId: revision.templateId,
      revisionStatus: "current",
      outdated: false
    });
  }

  // ---------- Highlighted Excel bid sheet ----------
  function xlsxApi() {
    if (root.BidWise && root.BidWise.xlsx) return root.BidWise.xlsx;
    if (typeof require === "function") return require("./xlsx.js");
    throw new Error("The Excel helper (js/xlsx.js) is not loaded.");
  }

  // Which cells a contractor fills in: "required" (yellow), "optional" (light yellow) or null (locked).
  function inputCellKind(recordType, columnIndex) {
    if (recordType === "ITEM" || recordType === "ALTERNATE") {
      if (columnIndex === 5) return "required";
      if (columnIndex === 6) return "optional";
      return null;
    }
    if (["BIDDER", "TOTAL", "SCHEDULE", "CHECKLIST"].includes(recordType) && columnIndex === 7) return "required";
    return null;
  }

  const BID_SHEET_NAME = "Bid Sheet";
  const XLSX_COLUMN_WIDTHS = [14, 22, 42, 8, 11, 15, 13, 36];

  function buildBidSheetWorkbook(revision) {
    return xlsxApi().buildWorkbook(bidSheetWorkbookSpec(revision));
  }

  function bidSheetWorkbookSpec(revision) {
    if (!revision || !revision.templateId) throw new Error("Save a valid template revision before exporting the sheet.");
    const rows = csvRows(revision);
    const checklistRefs = [];
    const sheetRows = rows.map(function (row, rowIndex) {
      if (rowIndex === 0) return row.map(function (value) { return { value: value, style: "header" }; });
      if (row[0] === "CHECKLIST") checklistRefs.push("H" + (rowIndex + 1));
      return row.map(function (value, columnIndex) {
        const kind = inputCellKind(row[0], columnIndex);
        return { value: String(value ?? ""), style: kind || "locked" };
      });
    });
    const help = [
      [{ value: "How to fill in this BidWise bid sheet", style: "title" }, { value: "" }],
      [{ value: "" }, { value: "" }],
      [{ value: "Yellow", style: "legendRequired" }, { value: "Required. Fill in your bidder name, bid date (YYYY-MM-DD), every unit price ($ per unit), Total Bid ($), schedule (calendar days) and each checklist answer (Yes or No)." }],
      [{ value: "Light yellow", style: "legendOptional" }, { value: "Optional. Amount ($) = Quantity × Unit Price. BidWise recalculates it and only shows yours for comparison." }],
      [{ value: "Gray", style: "legendLocked" }, { value: "Locked. Set by the owner. Do not change, add or delete rows or columns, or the bid sheet will be rejected." }],
      [{ value: "" }, { value: "" }],
      [{ value: "Prices", style: "header" }, { value: "Enter dollars only, such as 17 or 1,250.50. Do not enter negative numbers." }],
      [{ value: "Returning", style: "header" }, { value: "Save this file as Excel Workbook (.xlsx) or CSV, keep the file name, and email it back to the owner by the bid due date." }],
      [{ value: "Template ID", style: "header" }, { value: revision.templateId }],
      [{ value: "Bid due date", style: "header" }, { value: revision.bidDueDate }]
    ];
    return {
      sheets: [
        {
          name: BID_SHEET_NAME,
          rows: sheetRows,
          columnWidths: XLSX_COLUMN_WIDTHS,
          freezeRows: 1,
          protect: true,
          selected: true,
          listValidations: checklistRefs.length ? [{
            ref: checklistRefs.join(" "),
            values: ["Yes", "No"],
            errorTitle: "Yes or No",
            error: "Checklist answers must be Yes or No."
          }] : []
        },
        { name: "How to fill in", rows: help, columnWidths: [16, 110], protect: true }
      ]
    };
  }

  function columnIndexForProblem(column) {
    if (column === null || column === undefined) return -1;
    const exact = HEADER.indexOf(column);
    if (exact >= 0) return exact;
    const text = String(column);
    if (text.startsWith("Response")) return 7;
    if (text.startsWith("Unit Price")) return 5;
    if (text.startsWith("Amount")) return 6;
    return -1;
  }

  function addWorksheetCells(result) {
    const xlsx = xlsxApi();
    (result.problems || []).forEach(function (item) {
      const columnIndex = columnIndexForProblem(item.column);
      if (item.row && columnIndex >= 0) {
        item.cell = xlsx.columnLetter(columnIndex) + item.row;
        item.column = HEADER[columnIndex] + " (column " + xlsx.columnLetter(columnIndex) + ")";
      }
      if (item.row) item.worksheetRow = item.row;
    });
    return result;
  }

  function normalizeWorksheetRows(rows) {
    const normalized = rows.map(function (row) {
      const cells = (row || []).map(function (cell) { return String(cell ?? ""); });
      while (cells.length > HEADER.length && cells[cells.length - 1] === "") cells.pop();
      while (cells.length < HEADER.length) cells.push("");
      return cells;
    });
    while (normalized.length && normalized[normalized.length - 1].every(function (cell) { return cell === ""; })) normalized.pop();
    return normalized;
  }

  async function importBidXlsx(project, bytes, fileName) {
    const filename = String(fileName || "bid.xlsx");
    const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
    const xlsx = xlsxApi();
    const notWorkbook = problem(null, null, "File",
      "This file is not a valid .xlsx workbook.", "Excel Workbook (.xlsx) or CSV", filename,
      "Open the bid sheet in Excel, save it as Excel Workbook (.xlsx) or CSV, and import it again.");
    if (!xlsx.looksLikeZip(view)) return rejectImport(filename, [notWorkbook]);
    let workbook;
    try {
      // Row 7, column H is the Bid date response; read an Excel date number there as YYYY-MM-DD.
      workbook = await xlsx.readWorkbook(view, { sheetName: BID_SHEET_NAME, dateCells: ["7:7"] });
    } catch (error) {
      const missingSheet = /worksheet/.test(error.message);
      return rejectImport(filename, [missingSheet
        ? problem(null, null, "Worksheet", error.message, BID_SHEET_NAME, null,
          "Use the BidWise bid sheet without renaming or deleting the \"" + BID_SHEET_NAME + "\" worksheet.")
        : notWorkbook]);
    }
    return addWorksheetCells(importBidRows(project, normalizeWorksheetRows(workbook.rows), filename, view));
  }

  // ---------- Editing and removing bids ----------
  function isAwardedBid(project, bid) {
    return Boolean(bid && project.award && project.award.bidder && project.award.bidder === bid.bidder);
  }

  function removeBid(project, index) {
    const bids = project.bids || [];
    const bid = bids[index];
    if (!bid) throw new RangeError("That bid is no longer in the list.");
    const awarded = isAwardedBid(project, bid);
    bids.splice(index, 1);
    const clearedChangeOrder = awarded && Boolean(project.changeOrder);
    if (awarded) {
      project.award = null;
      project.changeOrder = null;
    }
    return { removed: bid, clearedAward: awarded, clearedChangeOrder: clearedChangeOrder };
  }

  const EDIT_REASON_MAX = 500;

  function editableSnapshot(bid) {
    return JSON.parse(JSON.stringify({
      bidder: bid.bidder ?? "",
      bidderDate: bid.bidderDate ?? "",
      prices: bid.prices || [],
      amounts: bid.amounts || [],
      alternatePrices: bid.alternatePrices || [],
      alternateAmounts: bid.alternateAmounts || [],
      submittedTotal: bid.submittedTotal ?? null,
      scheduleDays: bid.scheduleDays ?? null,
      checklist: bid.checklist || []
    }));
  }

  function updateBid(project, index, input, reason, now) {
    const bid = (project.bids || [])[index];
    if (!bid) throw new RangeError("That bid is no longer in the list.");
    if (bid.outdated) {
      throw new Error("This bid uses an older sheet revision. Remove it and enter a current bid instead.");
    }
    const why = String(reason ?? "").trim();
    if (!why) throw new TypeError("Enter a reason for the edit (1–500 characters).");
    if (why.length > EDIT_REASON_MAX) throw new RangeError("The reason for the edit cannot exceed 500 characters.");
    const revision = currentRevision(project);
    const items = revision ? revision.items : (bid.prices || []).map(function (_, i) { return { number: String(i + 1), unit: "" }; });
    const alternates = revision ? revision.alternates : (bid.alternatePrices || []).map(function (_, i) { return { number: String(i + 1), unit: "" }; });
    const checklistKeys = revision ? revision.checklist : (bid.checklist || []).map(function (_, i) { return "Checklist " + (i + 1); });
    const values = input || {};
    const at = (now instanceof Date ? now : new Date()).toISOString();
    const changes = [];
    function note(field, from, to, extra) {
      const same = (from ?? null) === (to ?? null);
      if (!same) changes.push(Object.assign({ at: at, field: field, from: from ?? null, to: to ?? null, reason: why }, extra || {}));
    }

    const next = editableSnapshot(bid);
    if (values.bidder !== undefined) {
      const bidder = String(values.bidder).trim();
      if (!bidder || bidder.length > 100) throw new TypeError("Bidder name must be 1–100 characters.");
      next.bidder = bidder;
    }
    if (values.bidderDate !== undefined) next.bidderDate = String(values.bidderDate ?? "").trim();
    if (values.prices !== undefined) {
      items.forEach(function (item, i) {
        if (values.prices[i] === undefined) return;
        next.prices[i] = manualAmount(values.prices[i], "Item " + item.number + " unit price");
      });
    }
    if (values.alternatePrices !== undefined) {
      alternates.forEach(function (item, i) {
        if (values.alternatePrices[i] === undefined) return;
        next.alternatePrices[i] = manualAmount(values.alternatePrices[i], "Alternate " + item.number + " unit price");
      });
    }
    if (values.submittedTotal !== undefined) next.submittedTotal = manualAmount(values.submittedTotal, "Submitted total");
    if (values.scheduleDays !== undefined) {
      const days = values.scheduleDays === "" || values.scheduleDays === null ? null : Number(values.scheduleDays);
      if (days !== null && (!Number.isInteger(days) || days < 0 || days > 3650)) {
        throw new RangeError("Schedule must be a whole number from 0 to 3,650 days.");
      }
      next.scheduleDays = days;
    }
    if (values.checklist !== undefined) {
      checklistKeys.forEach(function (_, i) {
        if (values.checklist[i] === undefined) return;
        const answer = String(values.checklist[i] ?? "");
        if (answer && answer !== "Yes" && answer !== "No") throw new TypeError("Checklist answers must be Yes or No.");
        next.checklist[i] = answer || null;
      });
    }

    const before = editableSnapshot(bid);
    note("Bidder name", before.bidder, next.bidder);
    note("Bid date", before.bidderDate, next.bidderDate);
    items.forEach(function (item, i) {
      const unit = item.unit ? "/" + item.unit : "";
      // A changed unit price makes the contractor's own Amount stale, so it is cleared and noted in the same entry.
      const clearAmount = before.prices[i] !== next.prices[i] && next.amounts[i] !== null && next.amounts[i] !== undefined;
      note("Item " + item.number + " unit price ($" + unit + ")", before.prices[i], next.prices[i],
        clearAmount ? { clearedAmount: next.amounts[i] } : null);
      if (clearAmount) next.amounts[i] = null;
    });
    alternates.forEach(function (item, i) {
      const unit = item.unit ? "/" + item.unit : "";
      const clearAmount = before.alternatePrices[i] !== next.alternatePrices[i] &&
        next.alternateAmounts[i] !== null && next.alternateAmounts[i] !== undefined;
      note("Alternate " + item.number + " unit price ($" + unit + ")", before.alternatePrices[i], next.alternatePrices[i],
        clearAmount ? { clearedAmount: next.alternateAmounts[i] } : null);
      if (clearAmount) next.alternateAmounts[i] = null;
    });
    note("Submitted total ($)", before.submittedTotal, next.submittedTotal);
    note("Schedule (calendar days)", before.scheduleDays, next.scheduleDays);
    checklistKeys.forEach(function (key, i) { note("Checklist: " + rowKey(key), before.checklist[i] ?? null, next.checklist[i] ?? null); });
    if (!changes.length) throw new Error("No values changed. Change at least one value before saving the edit.");

    if (!bid.originalValues) bid.originalValues = before;
    const oldBidder = bid.bidder;
    Object.assign(bid, next);
    bid.edited = true;
    bid.editedAt = at;
    bid.editHistory = (bid.editHistory || []).concat(changes);
    bid.incomplete = bid.prices.some(function (price) { return price === null || price === undefined; });
    if (project.award && project.award.bidder === oldBidder && oldBidder !== bid.bidder) project.award.bidder = bid.bidder;
    return { bid: bid, changes: changes };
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
    const legend = createElement(document, "ul", undefined, "sheet-legend");
    legend.setAttribute("aria-label", "Sheet cell colors");
    [
      ["sheet-cell-required", "Yellow: contractor must fill in"],
      ["sheet-cell-optional", "Light yellow: optional (Amount)"],
      ["sheet-cell-locked", "Gray: set by the owner, locked"]
    ].forEach(function (entry) {
      const item = createElement(document, "li");
      item.appendChild(createElement(document, "span", undefined, "sheet-swatch " + entry[0]));
      item.appendChild(document.createTextNode(entry[1]));
      legend.appendChild(item);
    });
    container.appendChild(legend);
    const table = createElement(document, "table", undefined, "data-table sheet-preview-table");
    table.setAttribute("aria-label", "Contractor request sheet preview");
    const head = createElement(document, "thead");
    const headerRow = createElement(document, "tr");
    HEADER.forEach(function (label) { headerRow.appendChild(createElement(document, "th", label)); });
    head.appendChild(headerRow);
    const body = createElement(document, "tbody");
    csvRows(revision).slice(1).forEach(function (row) {
      const tableRow = createElement(document, "tr");
      row.forEach(function (cell, columnIndex) {
        const kind = inputCellKind(row[0], columnIndex);
        const td = createElement(document, "td", cell, "sheet-cell-" + (kind || "locked"));
        if (kind) {
          td.dataset.input = kind;
          const hint = createElement(document, "span", kind === "required" ? "Fill in" : "Optional", "sheet-cell-hint");
          if (!cell) td.appendChild(hint);
        }
        tableRow.appendChild(td);
      });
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
    const downloadXlsx = document.getElementById("download-sheet-xlsx");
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
      if (downloadXlsx) downloadXlsx.disabled = !revision;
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

    function loadProjectIntoForm() {
      document.getElementById("project-name").value = project.project.name || "";
      document.getElementById("bid-due-date").value = project.project.bidDueDate || "";
      document.getElementById("project-instructions").value = project.project.instructions || "";
      document.getElementById("schedule-definitions").value = project.schedules.map(rowKey).join("\n");
      document.getElementById("checklist-definitions").value = project.checklist.map(rowKey).join("\n");
      renderAllRows();
    }

    function notifyProjectChanged() {
      document.dispatchEvent(new document.defaultView.Event("bidwise:project-change"));
    }

    function handleProjectInput() {
      refresh();
      notifyProjectChanged();
    }

    form.addEventListener("input", handleProjectInput);
    form.addEventListener("change", handleProjectInput);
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
      notifyProjectChanged();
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
      notifyProjectChanged();
      alternateBody.lastElementChild.querySelector('[data-field="description"]').focus();
    });
    form.addEventListener("click", function (event) {
      const button = event.target.closest("[data-remove-row]");
      if (!button) return;
      syncProject();
      const rows = button.dataset.removeRow === "alternate" ? project.alternates : project.items;
      rows.splice(Number(button.dataset.index), 1);
      renderAllRows();
      notifyProjectChanged();
    });
    revisionButton.addEventListener("click", function () {
      try {
        syncProject();
        const revision = createTemplateRevision(project);
        refresh("Saved template revision " + revision.revisionDate + ".");
        document.dispatchEvent(new document.defaultView.Event("bidwise:revision-saved"));
        notifyProjectChanged();
      } catch (error) {
        status.textContent = "Could not save template revision: " + error.message;
        status.className = "status-message status-error";
      }
    });
    function saveBlob(blob, extension) {
      const revision = currentRevision(project);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = shortName(revision.projectName).toLowerCase() + "-rfb-" + revision.templateId + extension;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }
    download.addEventListener("click", function () {
      try {
        const csv = buildCsv(currentRevision(project));
        saveBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), ".csv");
      } catch (error) {
        status.textContent = "Could not export sheet: " + error.message;
        status.className = "status-message status-error";
      }
    });
    if (downloadXlsx) {
      downloadXlsx.addEventListener("click", function () {
        try {
          const bytes = buildBidSheetWorkbook(currentRevision(project));
          saveBlob(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), ".xlsx");
        } catch (error) {
          status.textContent = "Could not export Excel sheet: " + error.message;
          status.className = "status-message status-error";
        }
      });
    }
    print.addEventListener("click", function () { document.defaultView.print(); });
    loadProjectIntoForm();
    return { load: loadProjectIntoForm, sync: syncProject };
  }

  const api = Object.freeze({
    units: UNITS,
    buildCsv: buildCsv,
    createTypedBid: createTypedBid,
    createTemplateRevision: createTemplateRevision,
    currentRevision: currentRevision,
    findDuplicateBids: findDuplicateBids,
    importBidCsv: importBidCsv,
    importBidRows: importBidRows,
    importBidXlsx: importBidXlsx,
    inputCellKind: inputCellKind,
    buildBidSheetWorkbook: buildBidSheetWorkbook,
    bidSheetWorkbookSpec: bidSheetWorkbookSpec,
    removeBid: removeBid,
    updateBid: updateBid,
    isAwardedBid: isAwardedBid,
    mountDesigner: mountDesigner,
    parseCsv: parseCsv,
    resolveDuplicateImport: resolveDuplicateImport,
    reviewOutdatedBid: reviewOutdatedBid,
    serializeCsvRows: serializeCsvRows,
    serializeTemplate: serializeTemplate,
    templateCheckCode: templateCheckCode,
    validateDesign: validateDesign,
    validateQuantity: validateQuantity
  });
  root.BidWise = root.BidWise || {};
  root.BidWise.sheet = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
