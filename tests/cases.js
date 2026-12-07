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
        { number: "1", description: "Mobilization", unit: "LS", quantity: 1 },
        { number: "2", description: "Excavation", unit: "CY", quantity: 1000 },
        { number: "3", description: "Aggregate base", unit: "TON", quantity: 500 },
        { number: "4", description: "Asphalt paving", unit: "TON", quantity: 800 }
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

  function oneItemProject(prices) {
    return {
      items: [{ number: "1", description: "Work", unit: "LS", quantity: 1 }],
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
        { number: "1", description: "Mobilization", unit: "LS", quantity: "1" },
        { number: "2", description: "Asphalt, Phase A\nOverlay Café", unit: "TON", quantity: "800" }
      ],
      alternates: [{ number: "1", description: "Signal upgrades", unit: "EA", quantity: "2" }],
      schedules: ["Total planned duration (calendar days)"],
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
      schedules: ["Total planned duration (calendar days)"],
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
      assert(!("estimateTotal" in result) && result.bids.every(function (bid) { return !("estimateComparison" in bid); }),
        "Results must not contain an engineer's estimate.");
      assert(result.rankings.map(function (bid) { return bid.total; }).join(",") === "127500,128100,134600",
        "Expected sample bids to rank Alpha, Bravo, Charlie.");
      assert(result.rankings.map(function (bid) { return bid.rank; }).join(",") === "1,2,3", "Expected ranks 1, 2, 3.");
      assert(result.bids[0].budgetComparison.difference === -2500, "Alpha should be $2,500 below the $130,000 budget.");
      close(result.bids[0].budgetPercentageOfTotal, -1.9230769, 0.000001, "Alpha budget difference percentage");
    },
    2: function (calc) {
      const project = sampleProject();
      project.bids[2].submittedTotal = 133600;
      const charlie = calc.calculateProject(project).bids[2];
      assert(charlie.mathError === -1000, "Charlie should have a $1,000 submitted-total math error.");
      assert(charlie.risk === 25, "The total math error should give Charlie 25 risk points.");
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
      const farFlags = result.flags.filter(function (flag) { return flag.type === "Far from the other bids"; });
      assert(farFlags.length === 0, "No sample unit price is more than 25% from its item's median bid.");
      assert(result.items[1].medianUnitPrice === 14, "The excavation median bid should be $14.00/CY.");
      close((17 - 14) / 14 * 100, 21.4285714, 0.00001, "Charlie's excavation is 21.4% above the median");
      assert(result.unbalanced.length === 0, "No sample bid should be possibly unbalanced.");
      assert(result.bids.map(function (bid) { return bid.risk; }).join(",") === "0,0,0",
        "Expected sample risk scores of 0, 0 and 0.");
      assert(result.bids.every(function (bid) { return bid.completeness === 100; }),
        "All bid items and checklist answers should give full completeness.");
      close(result.bids[1].score.factors.price, 99.5316159, 0.00001, "Bravo price points");
      close(result.bids[2].score.factors.price, 94.7251114, 0.00001, "Charlie price points");
      close(result.bids[0].budgetPercentageOfTotal, -1.9230769, 0.00001, "Alpha budget percentage");
      close(result.bids[1].budgetPercentageOfTotal, -1.4615385, 0.00001, "Bravo budget percentage");
      close(result.bids[2].budgetPercentageOfTotal, 3.5384615, 0.00001, "Charlie budget percentage");
      const unbalanced = calc.calculateProject({
        items: [
          { number: "1", description: "High", unit: "LS", quantity: 1 },
          { number: "2", description: "Low", unit: "LS", quantity: 1 }
        ],
        bids: [
          { bidder: "Unbalanced", prices: [130, 70] },
          { bidder: "Reference A", prices: [100, 100] },
          { bidder: "Reference B", prices: [100, 100] }
        ]
      });
      assert(unbalanced.unbalanced.length === 1 &&
        unbalanced.unbalanced[0].bidder === "Unbalanced",
      "A bid more than 25% above the median on one item and more than 25% below it on another should be screened as possibly unbalanced.");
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
      assert(!/estimate/i.test(csv) && project.project.name === originalName &&
        sheet.templateCheckCode(revision) === codeBeforeExport,
      "Exports must contain no estimate and leave original text and Template ID inputs unchanged.");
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
          { number: "1", description: "Zero median", unit: "LS", quantity: 1 },
          { number: "2", description: "Normal", unit: "LS", quantity: 1 }
        ],
        bids: [
          { bidder: "A", prices: [0, 100] },
          { bidder: "B", prices: [0, 110] },
          { bidder: "C", prices: [10, 120] }
        ]
      };
      const result = calc.calculateProject(project);
      assert(result.items[0].medianUnitPrice === null && result.items[1].medianUnitPrice === 110,
        "A $0.00 median must show N/A; the second item's median is $110.00.");
      assert(result.bids[0].budgetComparison.difference === 100 &&
        result.bids[0].budgetComparison.percentage === null,
      "Budget dollar difference should remain available while percentage is N/A.");
      assert(result.flags.filter(function (flag) { return flag.type === "Zero price"; }).length === 2,
        "Both zero prices should retain zero-price flags.");
      assert(result.skips.some(function (skip) { return skip.comparison === "median" && skip.reason.includes("zero"); }),
        "Zero median comparison should have a skip reason.");
      assert(result.bids.every(function (bid) { return bid.riskBreakdown.budgetDifference === 0; }),
        "A $0 budget must skip the budget risk factor instead of dividing by zero.");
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
      assert(comparison[1][1] === "'=Unsafe Project" &&
        comparison[1][comparison[0].indexOf("Alpha — Leveling Adjustment ($)")] === "-3",
        "Comparison CSV must neutralize formula-like text and preserve signed numeric adjustments.");
      assert(comparison[comparison.length - 1][0] === "TOTAL" &&
        comparison.every(function (row) { return row.length === comparison[0].length; }),
      "Comparison CSV must use equal-width item and TOTAL rows.");
      assert(!comparison[0].some(function (header) { return header.indexOf("Old Bidder") === 0; }),
        "Unreviewed outdated bids must be excluded from comparison exports.");
      assert(flags[0].join(",") === "Bidder,Item No.,Item,Flag Type,Value,Compared To,Difference (%),Message,Note",
        "Flags CSV must include the specified columns.");
      const missingSchedule = flags.find(function (row) { return row[3] === "Missing planned duration"; });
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
      const current = oneItemProject([100, 100, 100]);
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
      const project = oneItemProject([100, 100, 120, 10, null]);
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
      const boundary = calc.calculateProject(oneItemProject([100, 100.005, 120]));
      assert(boundary.bids[0].rank === 1 && boundary.bids[1].rank === 1 && boundary.bids[2].rank === 3,
        "Totals within half a cent should tie and skip the next rank.");
    },
    24: function (calc) {
      [124.99, 125, 125.01].forEach(function (target, index) {
        const project = oneItemProject([100, 100, target]);
        const flags = calc.calculateProject(project).flags.filter(function (flag) {
          return flag.bidder === "Bidder 3";
        });
        const medianFlags = flags.filter(function (flag) { return flag.type === "Far from the other bids"; });
        const expected = index === 2 ? 1 : 0;
        assert(medianFlags.length === expected && !flags.some(function (flag) { return /estimate/i.test(flag.type); }),
          "Threshold must trigger against the median only above 25%.");
      });
    },
    25: function (calc) {
      const result = calc.calculateProject({
        items: [{ number: "1", description: "Work", unit: "LS", quantity: 1 }],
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
      project.items = [{ number: "1", description: "Mobilization", unit: "LS", quantity: 1 }];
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
      assert(sheet.templateCheckCode(project) === "DB864029F2A0",
        "Canonical V2 serialization must match the documented SHA-256 vector.");
      const revision = sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      assert(revision.templateId.endsWith("-DB864029F2A0"),
        "Template ID must carry the canonical V2 check code.");
    },
    21: function (calc, sheet) {
      const project = templateProject();
      const first = sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      const same = sheet.createTemplateRevision(project, "2026-03-15T01:00:00Z");
      assert(first === same && project.templateRevisions.length === 1 &&
        first.revisionDate === "20260315",
      "Unchanged template content must retain its original UTC revision date and ID.");
      project.project.budget = 22000;
      assert(sheet.createTemplateRevision(project, "2026-03-15T02:00:00Z") === first &&
        project.templateRevisions.length === 1,
      "Project-only changes such as the budget must not create a template revision.");
      project.items[0].description = "Mobilization revised";
      const next = sheet.createTemplateRevision(project, "2026-03-16T00:15:00Z");
      assert(next.revisionDate === "20260316" && next.templateId !== first.templateId &&
        first.items[0].description === "Mobilization" && project.templateRevisions.length === 2,
      "Immutable changes must create a new UTC-dated revision without changing the prior snapshot.");
    },
    28: function (calc, sheet) {
      const project = sampleProject();
      project.award = { bidder: "Alpha", date: "2026-03-20", reason: "Lowest complete bid" };
      project.changeOrder = { quantityChanges: [{ itemNumber: "2", quantityChange: 200 }], markupPercent: 15 };
      const keep = sampleProject();
      keep.award = { bidder: "Alpha", date: "2026-03-20", reason: "Lowest complete bid" };
      const other = sheet.removeBid(keep, 2);
      assert(!other.clearedAward && keep.award && keep.award.bidder === "Alpha",
        "Removing a bid that is not awarded must leave the award in place.");
      assert(sheet.isAwardedBid(project, project.bids[0]), "Alpha should be recognized as the awarded bid before removal.");
      const outcome = sheet.removeBid(project, 0);
      assert(outcome.removed.bidder === "Alpha" && outcome.clearedAward && outcome.clearedChangeOrder,
        "Removing the awarded bid must report that the award and change order were cleared.");
      assert(project.award === null && project.changeOrder === null,
        "Removing the awarded bid must clear the award, award date, reason and change order.");
      const result = calc.calculateProject(project);
      assert(result.rankings.map(function (bid) { return bid.bidder + ":" + bid.total + ":" + bid.rank; }).join(",") ===
        "Bravo:128100:1,Charlie:134600:2",
      "After removing Alpha, Bravo ($128,100) should rank 1 and Charlie ($134,600) rank 2.");
    },
    29: function (calc, sheet, storage, exportsApi) {
      const sample = sampleProject();
      const project = bidTemplateProject(sample.items);
      project.project.name = "Sample Road Project";
      sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      sample.bids.forEach(function (bid) {
        const imported = sheet.importBidCsv(project,
          filledBidCsv(sheet, project, bid.bidder, bid.prices, bid.submittedTotal), bid.bidder + ".csv");
        sheet.resolveDuplicateImport(project, imported.bid);
      });
      const index = project.bids.findIndex(function (bid) { return bid.bidder === "Charlie"; });
      [["15", ""], ["15", "   "], ["-15", "Bidder confirmed typo."]].forEach(function (attempt) {
        let refused = false;
        try {
          sheet.updateBid(project, index, { prices: [undefined, attempt[0]] }, attempt[1]);
        } catch (error) {
          refused = true;
        }
        assert(refused, "An edit without a reason or with a negative price must be refused.");
      });
      assert(!project.bids[index].edited && project.bids[index].prices[1] === 17,
        "A refused edit must not change the bid.");
      let longReason = false;
      try {
        sheet.updateBid(project, index, { prices: [undefined, "15"] }, "x".repeat(501));
      } catch (error) {
        longReason = true;
      }
      assert(longReason, "A reason longer than 500 characters must be refused.");
      const outcome = sheet.updateBid(project, index, { prices: [undefined, "15"] }, "Bidder confirmed typo.",
        new Date("2026-03-16T12:00:00Z"));
      const charlie = project.bids[index];
      assert(outcome.changes.length === 1 && charlie.editHistory.length === 1,
        "One price change must record exactly one history entry.");
      const entry = charlie.editHistory[0];
      assert(entry.from === 17 && entry.to === 15 && entry.reason === "Bidder confirmed typo." &&
        /Item 2 unit price \(\$\/CY\)/.test(entry.field) && entry.at === "2026-03-16T12:00:00.000Z",
      "The history entry must record the field, $17 → $15 per CY, the reason and the time.");
      assert(charlie.edited && charlie.imported && charlie.originalValues.prices[1] === 17,
        "The bid must be labeled edited after import and keep its original values.");
      const result = calc.calculateProject(project);
      const charlieResult = result.bids.find(function (bid) { return bid.bidder === "Charlie"; });
      assert(charlieResult.calculatedTotal === 132600, "Charlie's calculated total should be $132,600 after the edit.");
      const scores = exportsApi.scoresRows(project, result);
      const editedColumn = scores[0].indexOf("Edited (Yes/No)");
      assert(editedColumn >= 0 && scores.find(function (row) { return row[0] === "Charlie"; })[editedColumn] === "Yes" &&
        scores.find(function (row) { return row[0] === "Bravo"; })[editedColumn] === "No",
      "The scores CSV must show Edited Yes for Charlie and No for unedited bids.");
      project.bids.push({ bidder: "Older", outdated: true, prices: [1, 1, 1, 1] });
      let blocked = false;
      try {
        sheet.updateBid(project, project.bids.length - 1, { prices: [2] }, "Try to edit");
      } catch (error) {
        blocked = /older sheet revision/.test(error.message);
      }
      assert(blocked, "Editing a bid from an older sheet revision must be blocked.");
    },
    30: async function (calc, sheet, storage, exportsApi, xlsx) {
      const sample = sampleProject();
      const project = bidTemplateProject(sample.items);
      project.project.name = "Sample Road Project";
      const revision = sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      const blank = await xlsx.readWorkbook(sheet.buildBidSheetWorkbook(revision), { sheetName: "Bid Sheet" });
      assert(JSON.stringify(blank.rows) === JSON.stringify(sheet.parseCsv(sheet.buildCsv(revision))),
        "The Excel bid sheet must contain exactly the same rows and columns as the CSV sheet.");
      assert(blank.sheetNames.join(",") === "Bid Sheet,How to fill in", "The workbook needs the Bid Sheet and How to fill in sheets.");
      const bidDateSerial = (Date.UTC(2026, 2, 10) - Date.UTC(1899, 11, 30)) / 86400000;
      const xlsxBids = [];
      const csvBids = [];
      for (const bid of sample.bids) {
        const spec = sheet.bidSheetWorkbookSpec(revision);
        let itemIndex = 0;
        spec.sheets[0].rows.forEach(function (row) {
          const type = row[0].value;
          if (type === "BIDDER" && row[1].value === "Bidder name") row[7].value = bid.bidder;
          if (type === "BIDDER" && row[1].value === "Bid date") row[7].value = bidDateSerial;
          if (type === "ITEM") {
            row[5].value = bid.prices[itemIndex];
            row[6].value = Number(row[4].value) * bid.prices[itemIndex];
            row[4].value = Number(row[4].value); // Excel may store a typed quantity as a number
            itemIndex += 1;
          }
          if (type === "TOTAL") row[7].value = bid.submittedTotal;
          if (type === "SCHEDULE") row[7].value = 10;
          if (type === "CHECKLIST") row[7].value = "Yes";
        });
        // Save the way Excel does: shared strings and deflate compression.
        const bytes = await xlsx.writeZipDeflated(xlsx.workbookFiles(spec, { sharedStrings: true }));
        const result = await sheet.importBidXlsx(project, bytes, bid.bidder + ".xlsx");
        assert(result.status === "Accepted" && result.bid, "A filled-in Excel bid sheet should be accepted (" +
          bid.bidder + ": " + (result.problems || []).map(function (p) { return p.message; }).join(" ") + ").");
        assert(result.bid.bidderDate === "2026-03-10", "An Excel date in the Bid date cell must read as 2026-03-10.");
        xlsxBids.push(result.bid);
        csvBids.push(sheet.importBidCsv(project,
          filledBidCsv(sheet, project, bid.bidder, bid.prices, bid.submittedTotal), bid.bidder + ".csv").bid);
      }
      xlsxBids.forEach(function (bid, index) {
        const csvBid = csvBids[index];
        assert(JSON.stringify(bid.prices) === JSON.stringify(csvBid.prices) &&
          JSON.stringify(bid.amounts) === JSON.stringify(csvBid.amounts) &&
          bid.submittedTotal === csvBid.submittedTotal && bid.scheduleDays === csvBid.scheduleDays &&
          JSON.stringify(bid.checklist) === JSON.stringify(csvBid.checklist) && bid.importStatus === csvBid.importStatus,
        "Excel and CSV imports of the same bid must give the same result.");
      });
      const result = calc.calculateProject(Object.assign({}, project, { bids: xlsxBids }));
      assert(result.rankings.map(function (bid) { return bid.total; }).join(",") === "127500,128100,134600",
        "Imported Excel bids must match the case 1 totals and ranking.");
    },
    31: async function (calc, sheet, storage, exportsApi, xlsx) {
      const project = bidTemplateProject([
        { number: "1", description: "Mobilization", unit: "LS", quantity: 1 },
        { number: "2", description: "Excavation", unit: "CY", quantity: 1000 }
      ], [{ number: "1", description: "Signal upgrades", unit: "EA", quantity: 2 }]);
      project.checklist = ["Bid bond", "Addenda acknowledged"];
      const revision = sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      const spec = sheet.bidSheetWorkbookSpec(revision);
      const csvRowsList = sheet.parseCsv(sheet.buildCsv(revision));
      spec.sheets[0].rows.forEach(function (row, rowIndex) {
        row.forEach(function (cell, columnIndex) {
          const kind = rowIndex === 0 ? null : sheet.inputCellKind(csvRowsList[rowIndex][0], columnIndex);
          const expected = rowIndex === 0 ? "header" : kind || "locked";
          assert(cell.style === expected, "Cell " + xlsx.columnLetter(columnIndex) + (rowIndex + 1) + " should be " + expected + ".");
        });
      });
      const required = [];
      spec.sheets[0].rows.forEach(function (row, rowIndex) {
        row.forEach(function (cell, columnIndex) {
          if (cell.style === "required") required.push(row[0].value + ":" + xlsx.columnLetter(columnIndex) + (rowIndex + 1));
        });
      });
      assert(required.join(",") === "BIDDER:H6,BIDDER:H7,ITEM:F8,ITEM:F9,ALTERNATE:F10,TOTAL:H11,SCHEDULE:H12,CHECKLIST:H13,CHECKLIST:H14",
        "Only bidder name, bid date, unit prices, total, schedule and checklist responses may be required input cells.");
      const zip = await xlsx.readZip(sheet.buildBidSheetWorkbook(revision));
      const styles = await zip.text("xl/styles.xml");
      const xfs = (/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(styles)[1].match(/<xf\b[\s\S]*?(?:\/>|<\/xf>)/g));
      assert(/locked="0"/.test(xfs[xlsx.styles.required]) && /locked="0"/.test(xfs[xlsx.styles.optional]) &&
        !/locked="0"/.test(xfs[xlsx.styles.locked]) && !/locked="0"/.test(xfs[xlsx.styles.header]),
      "Only the yellow input styles may be unlocked.");
      const sheetXml = await zip.text("xl/worksheets/sheet1.xml");
      assert(/<sheetProtection\b/.test(sheetXml) && !/password/.test(sheetXml), "The bid sheet must be protected without a password.");
      assert(/<dataValidation\b[^>]*type="list"[^>]*sqref="H13 H14"[\s\S]*?"Yes,No"/.test(sheetXml),
        "Checklist responses must have a Yes/No dropdown.");
      assert(/state="frozen"/.test(sheetXml), "The header row must be frozen.");

      const changed = sheet.bidSheetWorkbookSpec(revision);
      changed.sheets[0].rows[8][4].value = "1200"; // Excavation quantity, cell E9
      changed.sheets[0].rows[5][7].value = "Alpha";
      const rejected = await sheet.importBidXlsx(project, xlsx.buildWorkbook(changed), "changed.xlsx");
      const quantityProblem = (rejected.problems || []).find(function (item) { return item.cell === "E9"; });
      assert(rejected.status === "Rejected" && quantityProblem && quantityProblem.expected === "1000" &&
        quantityProblem.received === "1200" && quantityProblem.worksheetRow === 9 && /column E/.test(quantityProblem.column),
      "A changed quantity must be rejected with the expected and received values, worksheet row 9 and column E.");
      const csvBytes = new TextEncoder().encode(sheet.buildCsv(revision));
      const renamed = await sheet.importBidXlsx(project, csvBytes, "renamed.xlsx");
      assert(renamed.status === "Rejected" && /not a valid \.xlsx workbook/.test(renamed.problems[0].message),
        "A file renamed to .xlsx that is not a workbook must be rejected.");
    },
    32: function (calc, sheet, storage, exportsApi, xlsx, help) {
      function memoryStore() {
        const data = {};
        return {
          getItem: function (key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
          setItem: function (key, value) { data[key] = String(value); },
          removeItem: function (key) { delete data[key]; },
          keys: function () { return Object.keys(data); }
        };
      }
      const store = memoryStore();
      const defaults = help.load(store);
      assert(defaults.theme === null && defaults.showFieldTips && defaults.showWalkthroughOnFirstVisit && !defaults.walkthroughSeen,
        "First visit: follow the system theme, show tips and show the walkthrough.");
      assert(help.resolveTheme(defaults, true) === "dark" && help.resolveTheme(defaults, false) === "light",
        "With no saved theme the app must follow the computer's setting.");
      help.save({ theme: "dark", showFieldTips: false, walkthroughSeen: true }, store);
      const project = storage.createDemoProject();
      storage.saveAutosave(project, store, "demo", new Date("2026-03-16T12:00:00Z"));
      storage.saveAutosave(storage.createEmptyProject(), store, "real", new Date("2026-03-16T12:00:00Z"));
      storage.clearAutosave(store, "demo");
      storage.clearAutosave(store, "real");
      const reloaded = help.load(store);
      assert(reloaded.theme === "dark" && reloaded.showFieldTips === false && reloaded.walkthroughSeen === true,
        "Settings must survive a reload and must not change when project or demo autosaves are saved or cleared.");
      assert(store.keys().join(",") === help.SETTINGS_KEY, "Only the settings key should remain after the autosaves are cleared.");
      const file = storage.serializeProject(project);
      assert(!/bidwise-app-settings|showFieldTips|walkthrough|"theme"/.test(file), "Settings must never be written into project files.");
      assert(help.resolveTheme(reloaded, false) === "dark", "A saved theme overrides the computer's setting.");
      const tour = help.createWalkthroughController();
      const first = tour.start();
      assert(first.number === 1 && first.total === 9 && first.first && tour.back().number === 1,
        "Start walkthrough must open at step 1 of 9.");
      let step = first;
      for (let count = 1; count < 9; count += 1) step = tour.next();
      assert(step.number === 9 && step.last && step.tab === "settings" && tour.next() === null && !tour.isOpen(),
        "The walkthrough must end on the Settings step and then close.");
    },
    33: function (calc, sheet, storage, exportsApi) {
      const legacy = sampleProject();
      legacy.items.forEach(function (item) { item.estimateUnitPrice = 1; });
      const result = calc.calculateProject(legacy);
      assert(!result.flags.some(function (flag) { return /estimate/i.test(flag.type + " " + flag.message); }) &&
        !Object.keys(result).some(function (key) { return /estimate/i.test(key); }),
      "An old project's leftover estimate prices must be ignored: no estimate flags, totals or comparisons.");
      const files = exportsApi.createExports(legacy, result, sheet, "2026-03-16T12:00:00.000Z");
      assert(!/estimate/i.test(files.comparison + files.flags + files.scores),
        "Comparison, flags and scores CSVs must not mention an estimate.");
      assert(!/estimate/i.test(JSON.stringify(storage.createEmptyProject()) + JSON.stringify(storage.createDemoProject())),
        "New and demo projects must not contain estimate fields.");
      const median = calc.calculateProject({
        items: [{ number: "1", description: "Work", unit: "CY", quantity: 10 }],
        bids: [{ bidder: "A", prices: [10] }, { bidder: "B", prices: [10] }, { bidder: "C", prices: [12.6] }]
      });
      const flag = median.flags.find(function (entry) { return entry.type === "Far from the other bids"; });
      assert(flag && flag.bidder === "C" && flag.comparedTo === 10 && /26\.0% above the median bid of \$10\.00\/CY/.test(flag.message),
        "A $12.60/CY price is flagged as 26.0% above the $10.00/CY median bid.");
      const overBudget = sampleProject();
      overBudget.project.budget = 110000;
      const risks = calc.calculateProject(overBudget).bids.map(function (bid) { return bid.riskBreakdown.budgetDifference; });
      assert(risks.join(",") === "10,10,10",
        "Totals more than 10% from a $110,000 budget ($127,500 is 15.9% above) add 10 risk points.");
      assert(calc.calculateProject(sampleProject()).bids.every(function (bid) { return bid.riskBreakdown.budgetDifference === 0; }),
        "Totals within 10% of the $130,000 budget add no budget risk points.");
    },
    34: function (calc, sheet, storage) {
      assert(sheet.PLANNED_DURATION_LABEL === "Total planned duration (calendar days)",
        "The bid sheet duration row is named Total planned duration (calendar days).");
      assert(JSON.stringify(storage.createEmptyProject().schedules) === JSON.stringify([sheet.PLANNED_DURATION_LABEL]) &&
        JSON.stringify(storage.createDemoProject().schedules) === JSON.stringify([sheet.PLANNED_DURATION_LABEL]),
      "New and demo projects ask for exactly one total planned duration.");
      const project = bidTemplateProject([{ number: "1", description: "Work", unit: "LS", quantity: 1 }]);
      project.schedules = [sheet.PLANNED_DURATION_LABEL];
      const revision = sheet.createTemplateRevision(project, "2026-03-15T00:30:00Z");
      const rows = sheet.parseCsv(sheet.buildCsv(revision));
      const durationRows = rows.filter(function (row) { return row[0] === "SCHEDULE"; });
      assert(durationRows.length === 1 && durationRows[0][1] === sheet.PLANNED_DURATION_LABEL &&
        sheet.inputCellKind("SCHEDULE", 7) === "required",
      "The sheet has one yellow Total planned duration response cell.");
      function importWith(days, bidder) {
        const filled = sheet.parseCsv(filledBidCsv(sheet, project, bidder, [100], 100));
        filled.find(function (row) { return row[0] === "SCHEDULE"; })[7] = days;
        return sheet.importBidCsv(project, sheet.serializeCsvRows(filled, false), bidder + ".csv");
      }
      const fast = importWith("100", "Fast");
      const slow = importWith("125", "Slow");
      assert(fast.status === "Accepted" && fast.bid.scheduleDays === 100 && slow.bid.scheduleDays === 125,
        "Imported planned durations of 100 and 125 calendar days are stored on the bids.");
      const bad = importWith("12.5", "Bad");
      assert(bad.bid.scheduleDays === null && bad.problems.some(function (entry) { return entry.field === "Total planned duration"; }),
        "A fractional planned duration is flagged and treated as missing.");
      const scored = calc.calculateProject(Object.assign({}, project, { bids: [fast.bid, slow.bid] }));
      assert(scored.bids[0].plannedDurationDays === 100 && scored.bids[0].score.factors.schedule === 100 &&
        scored.bids[1].score.factors.schedule === 80,
      "The schedule score comes from the bid sheet: 100 days scores 100 points and 125 days scores 80 points.");
      const index = project.bids.push(fast.bid) - 1;
      sheet.updateBid(project, index, { scheduleDays: "90" }, "Bidder confirmed 90 days.", new Date("2026-03-16T12:00:00Z"));
      assert(project.bids[index].scheduleDays === 90 &&
        project.bids[index].editHistory[0].field === "Total planned duration (calendar days)",
      "Changing a planned duration is an edit with a reason and history, not a Scores-tab input.");
    },
    35: function (calc) {
      const project = sampleProject();
      [120, 100, 110].forEach(function (days, index) { project.bids[index].scheduleDays = days; });
      const before = JSON.stringify(project);
      const base = calc.calculateWhatIf(project, {}, { dailyCost: 500, days: {} });
      assert(base.bids.every(function (bid) { return bid.duration.timeAdjustment === 0; }) &&
        base.adjustedRankings.map(function (bid) { return bid.total; }).join(",") === "127500,128100,134600",
      "With every what-if duration equal to the planned duration, totals and ranks are unchanged.");
      const scenario = calc.calculateWhatIf(project, {}, { dailyCost: 500, days: { "0": 130 } });
      const alpha = scenario.bids[0];
      assert(alpha.duration.changeDays === 10 && alpha.duration.timeAdjustment === 5000 && alpha.adjustedTotal === 132500,
        "Alpha at 130 days (+10 calendar days × $500/day) adds $5,000 for a what-if total of $132,500.");
      assert(scenario.adjustedRankings.map(function (bid) { return bid.bidder + ":" + bid.rank; }).join(",") === "Bravo:1,Alpha:2,Charlie:3",
        "The what-if ranks become Bravo, Alpha, Charlie.");
      const shorter = calc.calculateWhatIf(project, {}, { dailyCost: 500, days: { "2": 100 } });
      assert(shorter.bids[2].duration.timeAdjustment === -5000 && shorter.bids[2].adjustedTotal === 129600,
        "Charlie at 100 days (−10 calendar days) subtracts $5,000 for $129,600.");
      assert(JSON.stringify(project) === before && calc.calculateProject(project).bids[0].adjustedTotal === 127500,
        "What-if durations never change the saved bids or base totals.");
      [{ dailyCost: -1, days: {} }, { dailyCost: 500, days: { "0": 10.5 } }, { dailyCost: 500, days: { "0": -1 } },
        { dailyCost: 500, days: { "0": 3651 } }].forEach(function (input) {
        let rejected = false;
        try { calc.calculateWhatIf(project, {}, input); } catch (error) { rejected = true; }
        assert(rejected, "Negative daily costs and durations that are not whole numbers from 0 to 3,650 days are rejected.");
      });
      project.bids[1].scheduleDays = null;
      const missing = calc.calculateWhatIf(project, {}, { dailyCost: 500, days: { "1": 200 } }).bids[1];
      assert(missing.duration.timeAdjustment === 0 && missing.adjustedTotal === 128100 && /No total planned duration/.test(missing.duration.reason),
        "A bid with no planned duration gets no time-related change and says why.");
    }

  };

  const cases = [
    [1, "Core ranking", "Sample bid totals, budget comparison and rank order."],
    [2, "Total math error", "Flag a submitted total that differs from its calculated total."],
    [3, "What-if crossover", "Find the asphalt quantity at which the low bidder changes."],
    [4, "Change order cost", "Calculate quantity changes, new work, time, bond and revised contract."],
    [5, "Bid sheet round trip", "Export a request sheet, fill it with sample prices and import it."],
    [6, "Invalid bid sheet", "Reject changed immutable fields or layout and flag invalid prices."],
    [7, "Flags and scores", "Check median flags, the median-based unbalanced screen, scores and risk."],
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
    [27, "Alternate inclusion", "Keep base and alternate totals distinct as alternates are included or excluded."],
    [28, "Remove an awarded bid", "Removing the awarded bid clears the award and change order and re-ranks the remaining bids."],
    [29, "Edit an imported bid", "Edits need a reason, keep the original values, record history and update totals and exports."],
    [30, "Excel bid sheet round trip", "A filled-in .xlsx bid sheet is accepted and matches the CSV import and case 1 totals."],
    [31, "Excel input cells and rejection", "Only highlighted cells are unlocked; changed layout and non-workbook files are rejected."],
    [32, "Settings persistence", "Theme, tips and walkthrough settings persist separately from projects and the tour starts at step 1."],
    [33, "No engineer's estimate", "No estimate fields, flags, totals or export columns; flags use the median bid and the risk factor uses the budget."],
    [34, "Total planned duration", "Every bid sheet asks for one planned duration that feeds the schedule score; the Scores tab no longer takes it."],
    [35, "Duration what-if", "What-if durations change totals by (what-if days − planned days) × daily cost and re-rank without changing bids."]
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
