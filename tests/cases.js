(function (global) {
  "use strict";

  function assert(condition, message) {
    if (!condition) throw new Error(message);
  }

  function close(actual, expected, tolerance, message) {
    assert(Math.abs(actual - expected) <= tolerance, message + " (expected " + expected + ", got " + actual + ")");
  }

  function sampleProject() {
    return {
      project: { budget: 130000 },
      items: [
        { number: "1", description: "Mobilization", unit: "LS", quantity: 1, estimateUnitPrice: 20000 },
        { number: "2", description: "Excavation", unit: "CY", quantity: 1000, estimateUnitPrice: 12 },
        { number: "3", description: "Aggregate base", unit: "TON", quantity: 500, estimateUnitPrice: 30 },
        { number: "4", description: "Asphalt paving", unit: "TON", quantity: 800, estimateUnitPrice: 100 }
      ],
      checklist: [],
      settings: { flagThreshold: 25 },
      bids: [
        { bidder: "Alpha", submittedTotal: 127500, prices: [18000, 11, 29, 105] },
        { bidder: "Bravo", submittedTotal: 128100, prices: [25000, 14, 31, 92] },
        { bidder: "Charlie", submittedTotal: 134600, prices: [22000, 17, 28, 102] }
      ]
    };
  }

  function oneItemProject(prices, estimate) {
    return {
      items: [{ number: "1", description: "Work", unit: "LS", quantity: 1, estimateUnitPrice: estimate }],
      bids: prices.map(function (price, index) {
        return { bidder: "Bidder " + (index + 1), prices: [price] };
      }),
      settings: { flagThreshold: 25 }
    };
  }

  function templateProject() {
    return {
      project: {
        name: "Road Rehab",
        bidDueDate: "2026-03-15",
        instructions: "Return as CSV, not Excel.\nEmail by due date."
      },
      items: [
        { number: "1", description: "Mobilization", unit: "LS", quantity: "1", estimateUnitPrice: 20000 },
        { number: "2", description: "Asphalt, Phase A\nOverlay Café", unit: "TON", quantity: "800", estimateUnitPrice: 100 }
      ],
      alternates: [{ number: "1", description: "Signal upgrades", unit: "EA", quantity: "2", estimateUnitPrice: 500 }],
      schedules: ["Proposed duration (calendar days)"],
      checklist: ["Bid bond", "Addenda acknowledged"],
      templateRevisions: []
    };
  }

  function bidTemplateProject(items, alternates) {
    return {
      project: { name: "Test Project", bidDueDate: "2026-03-15", instructions: "Return the completed CSV." },
      items: items.map(function (item) {
        return Object.assign({}, item, { quantity: String(item.quantity) });
      }),
      alternates: (alternates || []).map(function (item) {
        return Object.assign({}, item, { quantity: String(item.quantity) });
      }),
      schedules: ["Proposed duration (calendar days)"],
      checklist: ["Bid bond"],
      templateRevisions: [],
      bids: []
    };
  }

  function filledBidCsv(sheet, project, bidder, prices, total, alternatePrices) {
    const revision = sheet.currentRevision(project);
    const rows = sheet.parseCsv(sheet.buildCsv(revision));
    rows.forEach(function (row) {
      if (row[0] === "BIDDER" && row[1] === "Bidder name") row[7] = bidder;
      else if (row[0] === "TOTAL") row[7] = total == null ? "" : String(total);
      else if (row[0] === "SCHEDULE") row[7] = "10";
      else if (row[0] === "CHECKLIST") row[7] = "Yes";
      else if (row[0] === "ITEM") {
        const index = revision.items.findIndex(function (item) { return item.number === row[1]; });
        const price = prices[index];
        row[5] = price == null ? "" : String(price);
        row[6] = price == null ? "" : String(Number(row[4]) * price);
      } else if (row[0] === "ALTERNATE") {
        const index = revision.alternates.findIndex(function (item) { return item.number === row[1]; });
        const price = (alternatePrices || [])[index];
        row[5] = price == null ? "" : String(price);
        row[6] = price == null ? "" : String(Number(row[4]) * price);
      }
    });
    return sheet.serializeCsvRows(rows, false);
  }

  const checks = {
    1: function (calc) {
      const result = calc.calculateProject(sampleProject());
      assert(result.estimateTotal === 127000, "Estimate total should be $127,000.");
      assert(result.rankings.map(function (bid) { return bid.total; }).join(",") === "127500,128100,134600",
        "Expected sample bids to rank Alpha, Bravo, Charlie.");
      assert(result.rankings.map(function (bid) { return bid.rank; }).join(",") === "1,2,3", "Expected ranks 1, 2, 3.");
      close(result.bids[0].estimatePercentageOfTotal, 0.3937007874, 0.000001, "Alpha estimate difference percentage");
    },
    2: function (calc) {
      const project = sampleProject();
      project.bids[2].submittedTotal = 133600;
      const charlie = calc.calculateProject(project).bids[2];
      assert(charlie.mathError === -1000, "Charlie should have a $1,000 submitted-total math error.");
      assert(charlie.risk === 30, "The total math error should add 25 points to Charlie's existing 5-point risk.");
    },
    3: function (calc) {
      const crossover = calc.calculateCrossovers(sampleProject(), "4").crossovers[0];
      assert(crossover, "Expected an asphalt crossover.");
      assert(crossover.quantity === 846.15 && crossover.unit === "TON", "Expected a crossover at 846.15 TON.");
      assert(crossover.lowBefore.join(",") === "Alpha" && crossover.lowAfter.join(",") === "Bravo",
        "Alpha should be lowest before the crossover and Bravo after it.");
      const zeroQuantity = calc.calculateWhatIf(sampleProject(), { "4": 0 });
      assert(zeroQuantity.items[3].quantity === 0 && zeroQuantity.bids[0].calculatedTotal === 43500,
        "A what-if quantity may be zero without changing the saved base quantity.");
    },
    4: function (calc) {
      const result = calc.calculateChangeOrder({
        bid: {
          bidder: "Alpha",
          prices: [18000, 11, 29, 105],
          calculatedTotal: 127500,
          adjustedTotal: 128500,
          levelingTotal: 1000
        },
        items: sampleProject().items,
        changeOrder: {
          quantityChanges: [{ itemNumber: "2", quantityChange: 200 }],
          newWork: [{ description: "New work", quantity: 1, unitCost: 5000 }],
          markupPercent: 15,
          addedDays: 3,
          dailyCost: 500,
          bondPercent: 2
        }
      });
      assert(result.total === 9639, "Change order total should be $9,639.");
      assert(result.originalContract === 127500, "Leveling must not change the original contract amount.");
      assert(result.revisedContract === 137139, "Revised contract should be $137,139.");
      [
        { itemNumber: "2", quantityChange: -1001 },
        { itemNumber: "1", quantityChange: 0.5 }
      ].forEach(function (change) {
        let rejected = false;
        try {
          calc.calculateChangeOrder({
            bid: { bidder: "Alpha", prices: [18000, 11, 29, 105], calculatedTotal: 127500 },
            items: sampleProject().items,
            changeOrder: { quantityChanges: [change] }
          });
        } catch (error) {
          rejected = true;
        }
        assert(rejected, "Change orders must reject negative resulting quantities and invalid unit precision.");
      });
      const noContract = calc.calculateChangeOrder({
        bid: { bidder: "No total", prices: [100] },
        items: [{ number: "1", description: "Work", unit: "LS", quantity: 1 }],
        changeOrder: { quantityChanges: [{ itemNumber: "1", quantityChange: 0 }] }
      });
      assert(noContract.total === 0 && noContract.originalContract === null && noContract.revisedContract === null,
        "A missing original contract total must not prevent pricing; the revised total remains N/A.");
    },
    5: function (calc, sheet) {
      const sample = sampleProject();
      const project = bidTemplateProject(sample.items);
      project.project.name = "Sample Road Project";
      project.items.forEach(function (item, index) {
        item.estimateUnitPrice = sample.items[index].estimateUnitPrice;
      });
      sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      const imported = sample.bids.map(function (bid, index) {
        let csv = filledBidCsv(sheet, project, bid.bidder, bid.prices, bid.submittedTotal);
        if (index === 0) {
          const rows = sheet.parseCsv(csv);
          const firstItem = rows.find(function (row) { return row[0] === "ITEM" && row[1] === "1"; });
          firstItem[5] = "$18,000.00";
          firstItem[6] = "$18,000.00";
          csv = sheet.serializeCsvRows(rows);
        }
        const result = sheet.importBidCsv(project, csv, bid.bidder + ".csv");
        assert(result.status === "Accepted" && result.bid,
          "A valid contractor CSV should be accepted without problems.");
        return result.bid;
      });
      const result = calc.calculateProject(Object.assign({}, project, { bids: imported }));
      assert(result.rankings.map(function (bid) { return bid.total; }).join(",") === "127500,128100,134600",
        "Imported sample bids must match the sample project totals and ranking.");
    },
    6: function (calc, sheet) {
      const project = bidTemplateProject([{ number: "1", description: "Work", unit: "LS", quantity: 1 }]);
      sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      const validRows = sheet.parseCsv(filledBidCsv(sheet, project, "Alpha", [100], 100));
      const changed = validRows.map(function (row) { return row.slice(); });
      changed.find(function (row) { return row[0] === "ITEM"; })[4] = "2";
      const rejected = sheet.importBidCsv(project, sheet.serializeCsvRows(changed), "changed.csv");
      assert(rejected.status === "Rejected" && rejected.problems.some(function (entry) {
        return entry.field === "ITEM" && entry.expected === "1" && entry.received === "2";
      }), "Changed immutable quantities must be rejected with expected and received values.");
      const badHeader = validRows.map(function (row) { return row.slice(); });
      badHeader[0].pop();
      assert(sheet.importBidCsv(project, sheet.serializeCsvRows(badHeader), "layout.csv").status === "Rejected",
        "Missing columns must be rejected.");
      assert(sheet.importBidCsv(project, '"unclosed', "malformed.csv").status === "Rejected",
        "Malformed quoted CSV must be rejected.");
      const formulaProject = bidTemplateProject([{ number: "1", description: "=unsafe", unit: "LS", quantity: 1 }]);
      formulaProject.project.name = "=Project";
      sheet.createTemplateRevision(formulaProject, "2026-03-15T00:30:00Z");
      const safeRows = sheet.parseCsv(sheet.buildCsv(sheet.currentRevision(formulaProject)));
      safeRows.find(function (row) { return row[0] === "BIDDER" && row[1] === "Bidder name"; })[7] = "Alpha";
      safeRows.find(function (row) { return row[0] === "ITEM"; })[5] = "10";
      safeRows.find(function (row) { return row[0] === "TOTAL"; })[7] = "10";
      assert(sheet.importBidCsv(formulaProject, sheet.serializeCsvRows(safeRows), "safe-text.csv").status === "Accepted",
        "The exact spreadsheet-safe representation of immutable text must validate against its snapshot.");
    },
    7: function (calc) {
      const project = sampleProject();
      project.checklist = ["Signature", "Bid bond", "Addenda", "Qualifications"];
      project.bids.forEach(function (bid) {
        bid.checklist = ["Yes", "Yes", "Yes", "Yes"];
      });
      const result = calc.calculateProject(project);
      const farFlags = result.flags.filter(function (flag) {
        return flag.type === "Far from the estimate" || flag.type === "Far from the other bids";
      });
      assert(farFlags.length === 1 && farFlags[0].bidder === "Charlie" &&
        farFlags[0].itemNumber === "2" && farFlags[0].type === "Far from the estimate",
      "Only Charlie's excavation should be flagged.");
      close(farFlags[0].differencePercent, 41.6666667, 0.00001, "Charlie's excavation percentage");
      assert(result.unbalanced.length === 0, "No sample bid should be possibly unbalanced.");
      assert(result.bids.map(function (bid) { return bid.risk; }).join(",") === "0,0,5",
        "Expected sample risk scores of 0, 0 and 5.");
      assert(result.bids.every(function (bid) { return bid.completeness === 100; }),
        "All bid items and checklist answers should give full completeness.");
      close(result.bids[1].score.factors.price, 99.5316159, 0.00001, "Bravo price points");
      close(result.bids[2].score.factors.price, 94.7251114, 0.00001, "Charlie price points");
      close(result.bids[0].estimatePercentageOfTotal, 0.3937008, 0.00001, "Alpha estimate percentage");
      close(result.bids[1].estimatePercentageOfTotal, 0.8661417, 0.00001, "Bravo estimate percentage");
      close(result.bids[2].estimatePercentageOfTotal, 5.984252, 0.00001, "Charlie estimate percentage");
      const unbalanced = calc.calculateProject({
        items: [
          { number: "1", description: "High", unit: "LS", quantity: 1, estimateUnitPrice: 100 },
          { number: "2", description: "Low", unit: "LS", quantity: 1, estimateUnitPrice: 100 }
        ],
        bids: [
          { bidder: "Unbalanced", prices: [130, 70] },
          { bidder: "Reference", prices: [100, 100] }
        ]
      });
      assert(unbalanced.unbalanced.length === 1 &&
        unbalanced.unbalanced[0].bidder === "Unbalanced",
      "A bid high on one item and low on another should be screened as possibly unbalanced.");
    },
    9: function (calc, sheet) {
      const project = bidTemplateProject([
        { number: "1", description: "Mobilization", unit: "LS", quantity: 1 },
        { number: "2", description: "Excavation", unit: "CY", quantity: 10 }
      ]);
      sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      const oldCsv = filledBidCsv(sheet, project, "Alpha", [100, 5], 150);
      project.items[1].quantity = "20";
      project.project.instructions = "Updated after addendum.";
      sheet.createTemplateRevision(project, "2026-03-16T00:15:00Z");
      const result = sheet.importBidCsv(project, oldCsv, "older.csv");
      assert(result.status === "Flagged" && result.bid.outdated &&
        result.bid.prices.join(",") === "100,",
      "A valid older sheet must be flagged as outdated and map only unchanged items.");
      assert(result.bid.outdatedDifferences.some(function (difference) {
        return difference.recordType === "Project" && difference.number === "Instructions";
      }), "Outdated review must report project-level immutable differences.");
      assert(calc.calculateProject(Object.assign({}, project, { bids: [result.bid] })).bids[0].eligible === false,
        "An outdated bid must remain ineligible before explicit review.");
      sheet.reviewOutdatedBid(result.bid, false);
      assert(calc.calculateProject(Object.assign({}, project, { bids: [result.bid] })).bids[0].eligible === false,
        "Reviewing an outdated bid without inclusion must keep it ineligible.");
      sheet.reviewOutdatedBid(result.bid, true);
      assert(calc.calculateProject(Object.assign({}, project, { bids: [result.bid] })).bids[0].eligible === true,
        "Explicitly reviewing and including an outdated bid makes it eligible.");
    },
    8: function (calc, sheet) {
      const integerQuantity = sheet.validateQuantity("1", "LS");
      const decimalQuantity = sheet.validateQuantity("1.25", "CY");
      assert(integerQuantity.valid && decimalQuantity.valid,
        "Positive whole and supported decimal quantities should be accepted.");
      assert(!sheet.validateQuantity("0", "LS").valid &&
        !sheet.validateQuantity("-1", "CY").valid,
      "Zero and negative quantities must be rejected.");
      assert(!sheet.validateQuantity("1.5", "LS").valid &&
        !sheet.validateQuantity("1.234", "CY").valid,
      "Over-precision quantities must be rejected.");
    },
    12: function (calc, sheet) {
      const project = templateProject();
      project.project.name = "=SUM(1,2)";
      project.project.instructions = "@SUM(2)";
      project.items[0].description = "+unsafe text";
      project.items[1].description = 'Asphalt, Phase "A"\nOverlay Café';
      project.items[0].estimateUnitPrice = 9876;
      const revision = sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      const originalName = project.project.name;
      const codeBeforeExport = sheet.templateCheckCode(revision);
      const csv = sheet.buildCsv(revision);
      assert(csv.charCodeAt(0) === 0xFEFF && csv.includes("\r\n"),
        "CSV must use a UTF-8 BOM and CRLF line endings.");
      assert(csv.includes("\"'=SUM(1,2)\"") && csv.includes("'@SUM(2)") && csv.includes("'+unsafe text"),
        "Formula-like text must be prefixed with an apostrophe in the exported representation.");
      assert(csv.includes('"Asphalt, Phase ""A""\nOverlay Café"'),
        "CSV fields containing commas, quotes and newlines must be escaped.");
      assert(!csv.includes("9876") && project.project.name === originalName &&
        sheet.templateCheckCode(revision) === codeBeforeExport,
      "Exports must omit estimates and leave original text and Template ID inputs unchanged.");
    },
    10: function (calc, sheet) {
      const project = bidTemplateProject([{ number: "1", description: "Work", unit: "LS", quantity: 1 }]);
      sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      const csv = filledBidCsv(sheet, project, "Alpha", [100], 100);
      const first = sheet.importBidCsv(project, csv, "first.csv");
      sheet.resolveDuplicateImport(project, first.bid);
      const repeated = sheet.importBidCsv(project, csv, "second.csv");
      assert(repeated.confirmationRequired && repeated.duplicates[0].sameContent,
        "Identical file contents for the same bidder must require explicit confirmation.");
      let confirmationRequired = false;
      try {
        sheet.resolveDuplicateImport(project, repeated.bid);
      } catch (error) {
        confirmationRequired = error.message.includes("Choose whether");
      }
      assert(confirmationRequired, "Duplicate imports must not be added without a choice.");
      sheet.resolveDuplicateImport(project, repeated.bid, "keep-both");
      assert(project.bids.length === 2, "Keep both must preserve both imported bids.");
      const third = sheet.importBidCsv(project, csv, "third.csv");
      sheet.resolveDuplicateImport(project, third.bid, "replace", project.bids[0].id);
      assert(project.bids.length === 2 && project.bids[0].sourceFileName === "third.csv",
        "Replace must replace the selected duplicate without changing the bid count.");
    },
    11: function (calc, sheet) {
      const project = bidTemplateProject([{ number: "1", description: "Work", unit: "LS", quantity: 1 }]);
      sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      const rows = sheet.parseCsv(filledBidCsv(sheet, project, "Alpha", [100], 100));
      const itemRow = rows.find(function (row) { return row[0] === "ITEM"; });
      const totalRow = rows.find(function (row) { return row[0] === "TOTAL"; });
      itemRow[5] = "-5";
      totalRow[7] = "";
      const result = sheet.importBidCsv(project, sheet.serializeCsvRows(rows, false), "invalid-prices.csv");
      assert(result.status === "Flagged" && result.bid.prices[0] === null &&
        result.bid.submittedTotal === null,
      "Negative prices and missing totals must be flagged and treated as missing.");
      assert(result.problems.some(function (entry) { return entry.message.includes("Negative prices"); }) &&
        result.problems.some(function (entry) { return entry.field === "Total Bid"; }),
      "Import problems must explain negative and missing values.");
      const typed = sheet.createTypedBid(project, {
        bidder: "Typed Bidder", prices: [""], alternatePrices: [], submittedTotal: ""
      });
      assert(typed.prices[0] === null && typed.submittedTotal === null &&
        typed.entryType === "typed" && typed.incomplete,
        "Typed blank prices and totals must remain missing rather than zero.");
      let negativeRejected = false;
      try {
        sheet.createTypedBid(project, { bidder: "Typed Bidder", prices: [-1], submittedTotal: "" });
      } catch (error) {
        negativeRejected = true;
      }
      assert(negativeRejected, "Negative manually entered prices must be rejected.");
    },
    18: function (calc) {
      const project = {
        project: { budget: 0 },
        items: [
          { number: "1", description: "Zero estimate", unit: "LS", quantity: 1, estimateUnitPrice: 0 },
          { number: "2", description: "No estimate", unit: "LS", quantity: 1, estimateUnitPrice: null }
        ],
        bids: [
          { bidder: "A", prices: [0, 100] },
          { bidder: "B", prices: [0, 110] },
          { bidder: "C", prices: [10, 120] }
        ]
      };
      const result = calc.calculateProject(project);
      assert(result.estimateTotal === 0 && result.estimateOmittedItems.join(",") === "2",
        "Zero estimate must be included and the missing estimate omitted.");
      assert(result.bids[0].estimateComparison.difference === 100 &&
        result.bids[0].estimateComparison.percentage === null,
      "Estimate dollar difference should remain available while percentage is N/A.");
      assert(result.bids[0].budgetComparison.difference === 100 &&
        result.bids[0].budgetComparison.percentage === null,
      "Budget dollar difference should remain available while percentage is N/A.");
      assert(result.flags.filter(function (flag) { return flag.type === "Zero price"; }).length === 2,
        "Both zero prices should retain zero-price flags.");
      assert(result.skips.some(function (skip) { return skip.comparison === "median" && skip.reason.includes("zero"); }),
        "Zero median comparison should have a skip reason.");
      assert(result.skips.some(function (skip) { return skip.itemNumber === "2" && skip.comparison === "estimate"; }),
        "Missing estimate comparison should have a skip reason.");
    },
    19: function (calc) {
      const result = calc.calculateProject({
        items: [
          { number: "1", description: "First", unit: "LS", quantity: 1 },
          { number: "2", description: "Second", unit: "LS", quantity: 1 }
        ],
        bids: [
          { bidder: "Alpha", prices: [100, 100], scheduleDays: 10, safetyPoints: 80, experiencePoints: 90 },
          { bidder: "Bravo", prices: [10, null], scheduleDays: 10, safetyPoints: 80, experiencePoints: 90 }
        ]
      });
      const bravo = result.bids[1];
      assert(bravo.score.status === "Partial" && bravo.score.omittedFactors.join(",") === "price",
        "Bravo should have a partial score with Price omitted.");
      assert(bravo.rank === null && bravo.score.status !== "Complete", "Bravo must remain unranked.");
      close(bravo.score.factors.schedule, 100, 0.000001, "Bravo schedule points");
      close(bravo.score.score, 92.5, 0.000001, "Bravo partial best-value score");
      assert(bravo.score.score >= 0 && bravo.score.score <= 100, "Partial score must be within 0–100.");
      const noFactors = calc.calculateProject({
        items: [{ number: "1", description: "Work", unit: "LS", quantity: 1 }],
        bids: [{ bidder: "No factors", prices: [null] }]
      }).bids[0];
      assert(noFactors.score.status === "N/A" && noFactors.score.score === null,
        "A bid with no valid score factors must show N/A.");
      const zeroSchedule = calc.calculateProject({
        items: [{ number: "1", description: "Work", unit: "LS", quantity: 1 }],
        bids: [
          { bidder: "Zero days", prices: [100], scheduleDays: 0, safetyPoints: 80, experiencePoints: 90 },
          { bidder: "Five days", prices: [110], scheduleDays: 5, safetyPoints: 80, experiencePoints: 90 }
        ]
      });
      assert(zeroSchedule.bids.every(function (bid) { return bid.score.factors.schedule === null; }),
        "A zero-day shortest schedule must make schedule percentage factors N/A.");
    },
    16: function (calc, sheet) {
      const oldItems = [
        { number: "1", description: "Mobilization", unit: "LS", quantity: 1 },
        { number: "2", description: "Excavation", unit: "SY", quantity: 1000 },
        { number: "4", description: "Old item", unit: "SF", quantity: 10 }
      ];
      const project = bidTemplateProject(oldItems);
      sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      const oldCsv = filledBidCsv(sheet, project, "Old bidder", [18000, 11, 8], 18091);
      project.items = [
        { number: "1", description: "Mobilization", unit: "LS", quantity: "1" },
        { number: "2", description: "Excavation", unit: "CY", quantity: "1000" },
        { number: "3", description: "Aggregate base", unit: "TON", quantity: "500" }
      ];
      sheet.createTemplateRevision(project, "2026-03-16T00:15:00Z");
      const imported = sheet.importBidCsv(project, oldCsv, "old-scope.csv").bid;
      assert(imported.itemMatches.map(function (match) { return match.status; }).join(",") ===
        "Matched unchanged,Changed,Unmatched",
      "Only item 1 should match; changed item 2 and unmatched current item 3 stay excluded.");
      assert(imported.prices.join(",") === "18000,," &&
        imported.outdatedDifferences.some(function (row) { return row.number === "4" && row.status === "Deleted"; }) &&
        imported.outdatedDifferences.some(function (row) { return row.number === "3" && row.status === "Unmatched"; }),
      "Deleted and unmatched historical rows must be retained for review but never mapped.");
    },
    14: function (calc, sheet, storage, exportsApi) {
      const project = sampleProject();
      project.project.name = "=Unsafe Project";
      project.currentTemplateId = "RFB-CURRENT";
      project.bids.forEach(function (bid, index) {
        bid.sourceFileName = bid.bidder + ".csv";
        bid.sourceTemplateId = "RFB-CURRENT";
        bid.importStatus = "Accepted";
        bid.leveling = index === 0 ? { "1": -3 } : {};
      });
      project.bids.push({
        bidder: "Old Bidder",
        sourceFileName: "old.csv",
        sourceTemplateId: "RFB-OLD",
        importStatus: "Accepted",
        outdated: true,
        prices: [1, 2, 3, 4],
        submittedTotal: 10
      });
      const result = calc.calculateProject(project);
      const files = exportsApi.createExports(project, result, sheet, "2026-03-16T12:00:00.000Z");
      const comparison = sheet.parseCsv(files.comparison);
      const flags = sheet.parseCsv(files.flags);
      const scores = sheet.parseCsv(files.scores);
      assert(files.comparison.charCodeAt(0) === 0xFEFF && files.comparison.includes("\r\n"),
        "Comparison CSV must use a UTF-8 BOM and CRLF rows.");
      assert(comparison[0].includes("Alpha — Unit Price ($)") &&
        comparison[0].includes("Alpha — Current-Scope Calculated Total ($)"),
      "Comparison CSV must include bidder-prefixed price and total fields.");
      assert(comparison[1][1] === "'=Unsafe Project" && comparison[1][26] === "-3",
        "Comparison CSV must neutralize formula-like text and preserve signed numeric adjustments.");
      assert(comparison[comparison.length - 1][0] === "TOTAL" &&
        comparison.every(function (row) { return row.length === comparison[0].length; }),
      "Comparison CSV must use equal-width item and TOTAL rows.");
      assert(!comparison[0].some(function (header) { return header.indexOf("Old Bidder") === 0; }),
        "Unreviewed outdated bids must be excluded from comparison exports.");
      assert(flags[0].join(",") === "Bidder,Item No.,Item,Flag Type,Value,Compared To,Difference (%),Message,Note",
        "Flags CSV must include the specified columns.");
      const missingSchedule = flags.find(function (row) { return row[3] === "Missing schedule"; });
      assert(missingSchedule && missingSchedule[4] === "" && missingSchedule[5] === "" &&
        missingSchedule[6] === "",
      "Flags CSV must leave structurally inapplicable numeric values blank.");
      assert(scores.some(function (row) { return row[0] === "Old Bidder" && row[5] === "" && row[6] === ""; }),
        "Scores CSV must retain unreviewed outdated bids with blank comparison and schedule fields.");
      assert(scores[0].includes("Awarded (Yes/No)"), "Scores CSV must include award status.");
    },
    17: function (calc) {
      const project = { currentTemplateId: "RFB-CURRENT" };
      const bid = {
        bidder: "Old bidder",
        sourceTemplateId: "RFB-OLD",
        outdated: true,
        prices: [100],
        calculatedTotal: 100,
        outdatedReviewed: false,
        outdatedIncluded: false
      };
      let blocked = false;
      try {
        calc.calculateChangeOrder({
          project: project,
          bid: bid,
          items: [{ number: "1", description: "Work", unit: "LS", quantity: 1 }],
          changeOrder: { quantityChanges: [{ itemNumber: "1", quantityChange: 1 }] }
        });
      } catch (error) {
        blocked = error.message.includes("eligible");
      }
      assert(blocked, "Change-order pricing must block an unreviewed outdated bid.");
      bid.outdatedReviewed = true;
      bid.outdatedIncluded = true;
      assert(calc.calculateChangeOrder({
        project: project,
        bid: bid,
        items: [{ number: "1", description: "Work", unit: "LS", quantity: 1 }],
        changeOrder: { quantityChanges: [{ itemNumber: "1", quantityChange: 1 }] }
      }).total === 100, "Explicitly reviewed and included outdated bids may be used.");
    },
    22: function (calc) {
      const current = oneItemProject([100, 100, 100], null);
      current.bids[0].submittedTotal = 99.01;
      current.bids[1].submittedTotal = 99;
      current.bids[2].submittedTotal = 98.99;
      const currentResults = calc.calculateProject(current).bids;
      assert(currentResults[0].mathError === null, "A $0.99 total difference must not be flagged.");
      close(currentResults[1].mathError, -1, 0.0000001, "Exactly $1.00 difference");
      close(currentResults[2].mathError, -1.01, 0.0000001, "$1.01 difference");

      const historical = {
        items: [
          { number: "1", description: "Matched", unit: "LS", quantity: 1 },
          { number: "2", description: "Current item", unit: "LS", quantity: 1 }
        ],
        bids: [99.01, 99, 98.99].map(function (submittedTotal, index) {
          return {
            bidder: "Old " + index,
            outdated: true,
            outdatedReviewed: true,
            outdatedIncluded: true,
            prices: [60, null],
            submittedTotal: submittedTotal,
            reconstructedOriginalTotal: 100
          };
        })
      };
      const historicalResults = calc.calculateProject(historical).bids;
      assert(historicalResults.map(function (bid) { return bid.mathError === null; }).join(",") === "true,false,false",
        "Outdated total errors must use the reconstructed original-revision total.");
      assert(historicalResults[1].matchedItemsSubtotal === 60 && historicalResults[1].rank === null,
        "Historical matched subtotal must not be used as a rank total.");
    },
    20: function (calc, sheet) {
      const project = bidTemplateProject([
        { number: "1", description: "Mobilization", unit: "LS", quantity: 1 },
        { number: "2", description: "Excavation", unit: "CY", quantity: 10 }
      ]);
      sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      const oldCsv = filledBidCsv(sheet, project, "Old bidder", [100, 5], 149);
      project.items[1].quantity = "20";
      sheet.createTemplateRevision(project, "2026-03-16T00:15:00Z");
      const bid = sheet.importBidCsv(project, oldCsv, "outdated-total.csv").bid;
      sheet.reviewOutdatedBid(bid, true);
      const calculated = calc.calculateProject(Object.assign({}, project, { bids: [bid] })).bids[0];
      assert(bid.submittedTotal === 149 && bid.reconstructedOriginalTotal === 150 &&
        bid.matchedItemsSubtotal === 100,
      "Original submitted, reconstructed and current matched totals must remain separate.");
      assert(calculated.mathError === -1 && calculated.matchedItemsSubtotal === 100 && calculated.rank === null,
        "Check the historical submitted total only against its reconstructed total; never rank the matched subtotal.");
    },
    23: function (calc) {
      const project = oneItemProject([100, 100, 120, 10, null], 100);
      project.bids[3].outdated = true;
      project.bids[4].prices = [null];
      const result = calc.calculateProject(project);
      assert(result.rankings.map(function (bid) { return bid.rank; }).join(",") === "1,1,3",
        "Tied low bids should share rank 1 and the next bid should rank 3.");
      assert(result.bids[0].rankStatus === "Tied for lowest" && result.bids[1].rankStatus === "Tied for lowest",
        "Both tied lowest bids should be identified.");
      assert(result.bids[3].eligible === false && result.bids[3].rank === null,
        "Unreviewed outdated bid must not be eligible or ranked.");
      assert(result.bids[4].rank === null, "Incomplete bid must remain unranked.");
      const boundary = calc.calculateProject(oneItemProject([100, 100.005, 120], 100));
      assert(boundary.bids[0].rank === 1 && boundary.bids[1].rank === 1 && boundary.bids[2].rank === 3,
        "Totals within half a cent should tie and skip the next rank.");
    },
    24: function (calc) {
      [124.99, 125, 125.01].forEach(function (target, index) {
        const project = oneItemProject([100, 100, target], 100);
        const flags = calc.calculateProject(project).flags.filter(function (flag) {
          return flag.bidder === "Bidder 3";
        });
        const estimateFlags = flags.filter(function (flag) { return flag.type === "Far from the estimate"; });
        const medianFlags = flags.filter(function (flag) { return flag.type === "Far from the other bids"; });
        const expected = index === 2 ? 1 : 0;
        assert(estimateFlags.length === expected && medianFlags.length === expected,
          "Threshold must trigger against both estimate and median only above 25%.");
      });
    },
    25: function (calc) {
      const result = calc.calculateProject({
        items: [{ number: "1", description: "Work", unit: "LS", quantity: 1, estimateUnitPrice: 100 }],
        bids: [
          { bidder: "Alpha", prices: [100], scheduleDays: 10, safetyPoints: 90, experiencePoints: 70 },
          { bidder: "Bravo", prices: [120], scheduleDays: 8, safetyPoints: 80, experiencePoints: 80 }
        ]
      });
      const alpha = result.bids[0];
      assert(alpha.score.status === "Complete" && alpha.score.omittedFactors.length === 0,
        "Alpha should have a complete score with no omitted factors.");
      assert(alpha.score.factors.price === 100 && alpha.score.factors.schedule === 80 &&
        alpha.score.factors.safety === 90 && alpha.score.factors.experience === 70,
      "Expected Alpha's four factor points.");
      close(alpha.score.score, 92, 0.000001, "Alpha best-value score");
    },
    26: function (calc, sheet) {
      assert(!sheet.validateQuantity("1.5", "LS").valid,
        "An LS quantity of 1.5 must be rejected.");
      assert(sheet.validateQuantity("1.25", "CY").valid,
        "A CY quantity of 1.25 must be accepted.");
      assert(!sheet.validateQuantity("1.234", "CY").valid,
        "A CY quantity of 1.234 must be rejected.");
    },
    27: function (calc) {
      const project = {
        items: [{ number: "1", description: "Mobilization", unit: "LS", quantity: 1 }],
        alternates: [{
          number: "A",
          description: "Traffic control",
          unit: "EA",
          quantity: 2,
          included: false
        }],
        bids: [
          { bidder: "Alpha", prices: [100], alternatePrices: [10] },
          { bidder: "Bravo", prices: [110], alternatePrices: [5] }
        ]
      };
      const excluded = calc.calculateProject(project);
      assert(excluded.bids.map(function (bid) { return bid.adjustedTotal; }).join(",") === "100,110",
        "Excluded alternate must not change base totals.");
      assert(excluded.bids.every(function (bid) { return bid.includedAlternatesTotal === 0; }),
        "Excluded alternates should total $0.");
      project.alternates[0].included = true;
      const included = calc.calculateProject(project);
      assert(included.bids.map(function (bid) { return bid.includedAlternatesTotal; }).join(",") === "20,10",
        "Included alternate amounts should use quantity times unit price.");
      assert(included.bids.map(function (bid) { return bid.adjustedTotal; }).join(",") === "120,120",
        "Both included adjusted totals should be $120.");
      assert(included.bids.every(function (bid) { return bid.calculatedTotal === bid.subtotal; }),
        "Base calculated totals must remain separate from included alternates.");
    },
    13: function (calc, sheet, storage) {
      const project = storage.createEmptyProject();
      const historical = {
        calculatedAt: "2026-03-15T12:00:00.000Z",
        results: { winner: "Summit Builders", total: 12345 }
      };
      project.project.name = "Persistence test";
      project.project.budget = 50000;
      project.items = [{ number: "1", description: "Mobilization", unit: "LS", quantity: 1, estimateUnitPrice: 12345 }];
      project.bids = [{
        bidder: "Summit Builders",
        submittedTotal: 12345,
        prices: [12345],
        sourceContentHash: "a".repeat(64),
        outdatedReviewed: true,
        outdatedIncluded: true
      }];
      project.templateRevisions = [{
        templateId: "RFB-PERSISTENCE-20260315-A1B2C3D4E5F6",
        createdAt: "2026-03-15T12:00:00.000Z",
        revisionDate: "20260315",
        items: [{ number: "1", description: "Mobilization", unit: "LS", quantity: "1" }],
        alternates: [],
        schedules: [],
        checklist: []
      }];
      project.award = { bidder: "Summit Builders", reason: "Best value" };
      project.calculationHistory.push(historical);

      const file = storage.serializeProject(project);
      const reopened = storage.parseProjectFile(file);
      assert(JSON.stringify(reopened.project) === JSON.stringify(project),
        "Project-file round trip must preserve revisions, bids, award details and historical calculations.");

      const values = new Map();
      const localStorage = {
        getItem: function (key) { return values.has(key) ? values.get(key) : null; },
        setItem: function (key, value) { values.set(key, value); },
        removeItem: function (key) { values.delete(key); }
      };
      const timestamp = new Date("2026-03-15T12:30:00.000Z");
      storage.saveAutosave(project, localStorage, "real", timestamp);
      const restored = storage.loadAutosave(localStorage, "real");
      assert(restored.savedAt === timestamp.toISOString() &&
        JSON.stringify(restored.project) === JSON.stringify(project),
      "Autosave restore must preserve project data and historical calculations.");
      calc.calculateProject(restored.project);
      assert(JSON.stringify(restored.project.calculationHistory) === JSON.stringify([historical]),
        "Recalculating a reopened project must not replace its saved historical results.");
      storage.saveAutosave(storage.createDemoProject(), localStorage, "demo", timestamp);
      assert(storage.loadAutosave(localStorage, "demo") !== null &&
        storage.loadAutosave(localStorage, "real") !== null,
      "Real and demo autosaves must be stored separately.");
      storage.clearAutosave(localStorage, "demo");
      assert(storage.loadAutosave(localStorage, "demo") === null &&
        storage.loadAutosave(localStorage, "real") !== null,
      "Clearing demo data must not remove the real-project autosave.");

      project.appVersion = "99.0.0";
      const newer = storage.parseProjectFile(storage.serializeProject(project));
      assert(newer.warnings.length > 0 &&
        JSON.stringify(newer.project.calculationHistory) === JSON.stringify([historical]),
      "A newer app version must warn while preserving historical results.");
      let rejected = false;
      try {
        storage.parseProjectFile(JSON.stringify(Object.assign({}, project, { schemaVersion: 999 })));
      } catch (error) {
        rejected = error.message.indexOf("Unsupported project schema") !== -1;
      }
      assert(rejected, "Unsupported project schemas must be refused.");
    },
    15: function (calc, sheet) {
      const project = templateProject();
      assert(sheet.templateCheckCode(project) === "AF657BB7E28B",
        "Canonical V2 serialization must match the documented SHA-256 vector.");
      const revision = sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      assert(revision.templateId.endsWith("-AF657BB7E28B"),
        "Template ID must carry the canonical V2 check code.");
    },
    21: function (calc, sheet) {
      const project = templateProject();
      const first = sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      const same = sheet.createTemplateRevision(project, "2026-03-15T01:00:00Z");
      assert(first === same && project.templateRevisions.length === 1 &&
        first.revisionDate === "20260315",
      "Unchanged template content must retain its original UTC revision date and ID.");
      project.items[0].estimateUnitPrice = 22000;
      assert(sheet.createTemplateRevision(project, "2026-03-15T02:00:00Z") === first &&
        project.templateRevisions.length === 1,
      "Engineer estimate changes must not create a template revision.");
      project.items[0].description = "Mobilization revised";
      const next = sheet.createTemplateRevision(project, "2026-03-16T00:15:00Z");
      assert(next.revisionDate === "20260316" && next.templateId !== first.templateId &&
        first.items[0].description === "Mobilization" && project.templateRevisions.length === 2,
      "Immutable changes must create a new UTC-dated revision without changing the prior snapshot.");
    }
  };

  const cases = [
    [1, "Core ranking", "Sample bid totals, estimate comparison and rank order."],
    [2, "Total math error", "Flag a submitted total that differs from its calculated total."],
    [3, "What-if crossover", "Find the asphalt quantity at which the low bidder changes."],
    [4, "Change order cost", "Calculate quantity changes, new work, time, bond and revised contract."],
    [5, "Bid sheet round trip", "Export a request sheet, fill it with sample prices and import it."],
    [6, "Invalid bid sheet", "Reject changed immutable fields or layout and flag invalid prices."],
    [7, "Flags and scores", "Check estimate and median flags, unbalanced screen, scores and risk."],
    [8, "Quantity precision", "Enforce unit-specific quantity precision and positive base quantities."],
    [9, "Template revisions", "Verify template IDs, immutable fields and outdated revision handling."],
    [10, "Repeated import", "Require a replace-or-keep-both choice for duplicate imports."],
    [11, "Price fields", "Treat blank prices as missing and flag missing totals or invalid prices."],
    [12, "CSV formula safety", "Neutralize formula-like exports without changing stored values or IDs."],
    [13, "Historical calculations", "Preserve saved calculation results when reopening and recalculating."],
    [14, "Exports", "Verify comparison, flags and scores CSVs and report details."],
    [15, "Canonical Template ID", "Verify exact deterministic serialization and the documented SHA-256 vector."],
    [16, "Outdated item matching", "Match historical items only when all immutable item fields are unchanged."],
    [17, "Award eligibility", "Block award and change-order use of unreviewed outdated bids."],
    [18, "Zero comparison values", "Show N/A for zero or missing denominators and retain valid zero-price flags."],
    [19, "Partial score range", "Renormalize valid factors and keep partial scores in range and unranked."],
    [20, "Outdated total separation", "Keep submitted, reconstructed and current matched totals distinct."],
    [21, "UTC revision date", "Preserve a template revision's UTC creation date and ID."],
    [22, "Math error boundaries", "Flag differences of exactly $1.00 or more, including historical checks."],
    [23, "Ranking ties", "Share ranks and low-bid highlighting for ties; exclude incomplete and outdated bids."],
    [24, "Flag threshold boundaries", "Flag only differences strictly greater than the selected threshold."],
    [25, "Complete best-value score", "Calculate complete weighted factors and keep scores in range."],
    [26, "Quantity precision boundaries", "Accept CY 1.25 but reject LS 1.5 and CY 1.234."],
    [27, "Alternate inclusion", "Keep base and alternate totals distinct as alternates are included or excluded."]
  ].map(function (item) {
    return {
      id: item[0],
      title: item[1],
      requirement: item[2],
      status: "pending",
      test: checks[item[0]] || null
    };
  });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = cases;
  } else {
    global.BidWiseCases = cases;
  }
})(typeof window === "undefined" ? globalThis : window);
