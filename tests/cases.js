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
