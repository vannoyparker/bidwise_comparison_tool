(function (global) {
  "use strict";

  function value(value) {
    return value === null || value === undefined ? "N/A" : value;
  }

  function textSafeRows(rows) {
    return rows.map(function (row) {
      return row.map(function (cell) {
        if (typeof cell !== "string") return cell;
        return /^[\t\r\n ]*[=+\-@]/.test(cell) ? "'" + cell : cell;
      });
    });
  }

  function csv(rows, sheet) {
    return sheet.serializeCsvRows(textSafeRows(rows), false);
  }

  function itemStatus(bid, number) {
    if (!bid.outdated) return "Current";
    const match = (bid.source.itemMatches || []).find(function (entry) {
      return String(entry.number) === String(number);
    });
    return match ? match.status : "Unmatched";
  }

  function levelingFor(bid, number) {
    const leveling = bid.source.leveling || {};
    return Number(leveling[number] ?? 0);
  }

  function noteFor(project, flag) {
    const key = JSON.stringify([flag.bidder || "", flag.itemNumber || "", flag.type || "", flag.item || ""]);
    return (project.flagNotes || {})[key] || "";
  }

  function comparisonRows(project, result, exportedAt) {
    const eligible = result.bids.filter(function (bid) { return bid.eligible; });
    const common = [
      "Record Type", "Project Name", "Bid Due Date", "Exported At", "Currency", "Current Template ID",
      "Flag Threshold (%)", "Project Budget ($)", "Engineer's Estimate Total ($)",
      "Price Weight (%)", "Schedule Weight (%)", "Safety Weight (%)", "Experience Weight (%)",
      "Item No.", "Description", "Unit", "Quantity", "Estimate Unit Price ($)", "Estimate Amount ($)"
    ];
    const groupFields = [
      "Source Template ID/revision", "Import Status", "Outdated Review Status", "Item Match Status",
      "Unit Price ($)", "Submitted Amount ($)", "Calculated Amount ($)", "Leveling Adjustment ($)",
      "Adjusted Item Amount ($)", "Item Flags", "Submitted Total ($)",
      "Reconstructed Original-Revision Total ($)", "Current Matched-Items Subtotal ($)",
      "Current-Scope Calculated Total ($)", "Math Error ($)", "Total Leveling Adjustment ($)",
      "Included Alternates Total ($)", "Adjusted Total ($)", "Difference from Estimate ($)",
      "Difference from Estimate (%)", "Difference from Budget ($)", "Difference from Budget (%)",
      "Rank", "Rank Status", "Schedule (calendar days)", "Safety Input (points)",
      "Experience Input (points)", "Price Points", "Schedule Points", "Safety Points",
      "Experience Points", "Best-Value Score (0-100)", "Best-Value Score Status",
      "Omitted Score Factors", "Completeness Score (0-100)", "Risk Score (0-100)",
      "Risk Breakdown", "Awarded (Yes/No)", "Award Date"
    ];
    const headers = common.concat(eligible.flatMap(function (bid) {
      return groupFields.map(function (field) { return bid.bidder + " — " + field; });
    }));
    const currentRevision = global.BidWise.sheet.currentRevision(project);
    const metadata = [
      project.project.name || "",
      project.project.bidDueDate || "",
      exportedAt,
      project.project.currency || "USD",
      project.currentTemplateId || project.templateId || (currentRevision && currentRevision.templateId) || "",
      result.threshold,
      value(result.budget),
      value(result.estimateTotal),
      result.weights.price,
      result.weights.schedule,
      result.weights.safety,
      result.weights.experience
    ];
    const rows = [headers];

    function commonCells(recordType, item) {
      return [recordType].concat(metadata, item ? [
        item.number, item.description, item.unit, item.quantity,
        value(item.estimateUnitPrice), value(item.estimateAmount)
      ] : ["", "", "", "", "", ""]);
    }

    result.items.forEach(function (item, itemIndex) {
      const row = commonCells("ITEM", item);
      eligible.forEach(function (bid) {
        const status = itemStatus(bid, item.number);
        const usable = !bid.outdated || status === "Matched unchanged";
        const price = usable ? bid.prices[itemIndex] : null;
        const submittedAmount = usable ? bid.submittedAmounts[itemIndex] : null;
        const calculatedAmount = usable ? bid.itemAmounts[itemIndex] : null;
        const adjustment = usable ? levelingFor(bid, item.number) : null;
        const adjustedAmount = calculatedAmount === null ? null : calculatedAmount + adjustment;
        const flags = (bid.flags || []).filter(function (flag) {
          return String(flag.itemNumber || "") === String(item.number);
        }).map(function (flag) { return flag.type + ": " + flag.message; });
        const itemFields = [
          bid.source.sourceTemplateId || bid.source.templateId || "",
          bid.source.importStatus || (bid.source.entryType === "typed" ? "Typed" : "Current"),
          bid.outdated ? (bid.source.outdatedReviewStatus || "Review pending") : "Not outdated",
          status,
          value(price),
          value(submittedAmount),
          value(calculatedAmount),
          value(adjustment),
          value(adjustedAmount),
          flags.join(" | "),
        ];
        row.push.apply(row, itemFields.concat(Array(groupFields.length - itemFields.length).fill("")));
      });
      rows.push(row);
    });

    const total = commonCells("TOTAL", null);
    eligible.forEach(function (bid) {
      const award = project.award && project.award.bidder === bid.bidder;
      const score = bid.score || {};
      const factors = score.factors || {};
      const breakdown = bid.riskBreakdown || {};
      total.push(
        bid.source.sourceTemplateId || bid.source.templateId || "",
        bid.source.importStatus || (bid.source.entryType === "typed" ? "Typed" : "Current"),
        bid.outdated ? (bid.source.outdatedReviewStatus || "Reviewed and included") : "Not outdated",
        "",
        "", "", "", "", "", "",
        value(bid.submittedTotal),
        bid.outdated ? value(bid.reconstructedOriginalTotal) : "",
        bid.outdated ? value(bid.matchedItemsSubtotal) : "",
        value(bid.calculatedTotal),
        value(bid.mathError),
        value(bid.levelingTotal),
        value(bid.includedAlternatesTotal),
        value(bid.adjustedTotal),
        value(bid.estimateComparison && bid.estimateComparison.difference),
        value(bid.estimatePercentageOfTotal),
        value(bid.budgetComparison && bid.budgetComparison.difference),
        value(bid.budgetPercentageOfTotal),
        bid.adjustedRank === null ? "N/A" : bid.adjustedRank,
        bid.adjustedRankStatus || bid.rankStatus || "N/A",
        bid.source.scheduleDays ?? bid.source.schedule ?? "N/A",
        bid.source.safetyPoints ?? "N/A",
        bid.source.experiencePoints ?? "N/A",
        value(factors.price),
        value(factors.schedule),
        value(factors.safety),
        value(factors.experience),
        value(score.score),
        score.status || "N/A",
        (score.omittedFactors || []).join(", "),
        value(bid.completeness),
        value(bid.risk),
        Object.keys(breakdown).map(function (key) { return key + ": " + breakdown[key]; }).join("; "),
        award ? "Yes" : "No",
        award ? project.award.date || "" : ""
      );
    });
    rows.push(total);
    return rows;
  }

  function flagsRows(project, result) {
    const rows = [[
      "Bidder", "Item No.", "Item", "Flag Type", "Value", "Compared To",
      "Difference (%)", "Message", "Note"
    ]];
    (result.flags || []).forEach(function (flag) {
      rows.push([
        flag.bidder || "",
        flag.itemNumber || "",
        flag.item || "",
        flag.type || "",
        flag.value === null || flag.value === undefined ? "" : flag.value,
        flag.comparedTo === null || flag.comparedTo === undefined ? "" : flag.comparedTo,
        flag.differencePercent === undefined ? "" : flag.differencePercent,
        flag.message || "",
        noteFor(project, flag)
      ]);
    });
    return rows;
  }

  function scoresRows(project, result) {
    const rows = [[
      "Bidder", "Source File Name", "Source Template ID/revision", "Import Status",
      "Outdated Review Status", "Adjusted Total ($)", "Schedule (days)", "Price Points",
      "Schedule Points", "Safety Points", "Experience Points", "Best Value",
      "Best-Value Score Status", "Omitted Score Factors", "Completeness", "Risk",
      "Risk Breakdown", "Edited (Yes/No)", "Awarded (Yes/No)"
    ]];
    result.bids.filter(function (bid) {
      return Boolean(bid.source.imported || bid.source.sourceFileName || bid.source.importStatus);
    }).forEach(function (bid) {
      const source = bid.source;
      const unreviewedOutdated = bid.outdated && !bid.eligible;
      const score = bid.score || {};
      const factors = score.factors || {};
      rows.push([
        bid.bidder,
        source.sourceFileName || "",
        source.sourceTemplateId || source.templateId || "",
        source.importStatus || (source.rejected ? "Rejected" : "Imported"),
        bid.outdated ? (source.outdatedReviewStatus || (source.outdatedIncluded ? "Reviewed and included" : "Review pending")) : "Not outdated",
        unreviewedOutdated ? "" : value(bid.adjustedTotal),
        unreviewedOutdated ? "" : (source.scheduleDays ?? source.schedule ?? "N/A"),
        unreviewedOutdated ? "" : value(factors.price),
        unreviewedOutdated ? "" : value(factors.schedule),
        unreviewedOutdated ? "" : value(factors.safety),
        unreviewedOutdated ? "" : value(factors.experience),
        unreviewedOutdated ? "" : value(score.score),
        unreviewedOutdated ? "" : (score.status || "N/A"),
        unreviewedOutdated ? "" : (score.omittedFactors || []).join(", "),
        unreviewedOutdated ? "" : value(bid.completeness),
        unreviewedOutdated ? "" : value(bid.risk),
        unreviewedOutdated ? "" : Object.keys(bid.riskBreakdown || {}).map(function (key) {
          return key + ": " + bid.riskBreakdown[key];
        }).join("; "),
        source.edited ? "Yes" : "No",
        project.award && project.award.bidder === bid.bidder ? "Yes" : "No"
      ]);
    });
    return rows;
  }

  function createExports(project, result, sheet, exportedAt) {
    const timestamp = exportedAt || new Date().toISOString();
    return {
      comparison: csv(comparisonRows(project, result, timestamp), sheet),
      flags: csv(flagsRows(project, result), sheet),
      scores: csv(scoresRows(project, result), sheet)
    };
  }

  const api = Object.freeze({
    comparisonRows: comparisonRows,
    flagsRows: flagsRows,
    scoresRows: scoresRows,
    createExports: createExports
  });
  global.BidWise = global.BidWise || {};
  global.BidWise.exports = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
