(function (global) {
  "use strict";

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
      status: "pending"
    };
  });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = cases;
  } else {
    global.BidWiseCases = cases;
  }
})(typeof window === "undefined" ? globalThis : window);
