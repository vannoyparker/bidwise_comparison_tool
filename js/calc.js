(function (global) {
  "use strict";

  const RULES_VERSION = 1;
  const DEFAULT_WEIGHTS = Object.freeze({
    price: 60,
    schedule: 20,
    safety: 10,
    experience: 10
  });
  const INTEGER_UNITS = new Set(["LS", "EA", "DAY"]);
  const UNITS = new Set(["LS", "EA", "LF", "SF", "SY", "CY", "TON", "GAL", "LB", "HR", "DAY", "MO"]);
  const TIE_TOLERANCE = 0.005;

  function numberOrNull(value) {
    if (value === null || value === undefined || value === "") return null;
    const text = typeof value === "string" ? value.trim() : value;
    if (text === "") return null;
    const number = typeof text === "number" ? text : Number(text);
    return Number.isFinite(number) ? number : null;
  }

  function itemNumber(item, index) {
    return String(item.number ?? item.itemNo ?? item.id ?? index + 1);
  }

  function itemDescription(item) {
    return item.description || item.name || "Item";
  }

  function isImported(bid) {
    return Boolean(bid.imported || bid.sourceFileName || bid.importStatus);
  }

  function isOutdated(bid, project) {
    const currentId = project.currentTemplateId || project.templateId;
    const sourceId = bid.sourceTemplateId || bid.templateId;
    return Boolean(
      bid.outdated ||
      bid.isOutdated ||
      bid.revisionStatus === "outdated" ||
      bid.outdatedReviewStatus === "outdated" ||
      (currentId && sourceId && currentId !== sourceId)
    );
  }

  function isEligible(bid, project) {
    if (bid.eligible === false) return false;
    if (bid.rejected || bid.importStatus === "Rejected" || bid.status === "rejected") return false;
    if (!isOutdated(bid, project)) return true;
    const reviewed = bid.outdatedReviewed === true || bid.reviewed === true ||
      bid.outdatedReviewStatus === "included";
    const included = bid.outdatedIncluded === true || bid.included === true ||
      bid.outdatedReviewStatus === "included";
    return reviewed && included;
  }

  function rawPriceFor(bid, item, index) {
    if (Array.isArray(bid.prices)) {
      return bid.prices[index];
    }
    if (Array.isArray(bid.items)) {
      const byNumber = bid.items.find(function (entry) {
        return String(entry.itemNumber ?? entry.number ?? entry.itemNo ?? "") === itemNumber(item, index);
      });
      return byNumber
        ? (byNumber.unitPrice ?? byNumber.price)
        : bid.items[index] && (bid.items[index].unitPrice ?? bid.items[index].price);
    }
    if (bid.unitPrices && typeof bid.unitPrices === "object") return bid.unitPrices[itemNumber(item, index)];
    return undefined;
  }

  function priceFor(bid, item, index) {
    const value = rawPriceFor(bid, item, index);
    const price = numberOrNull(value);
    if (price === null) {
      if (value !== null && value !== undefined && value !== "" && !isImported(bid)) {
        throw new TypeError("Unit price for item " + itemNumber(item, index) + " must be a nonnegative amount.");
      }
      return null;
    }
    if (price < 0) {
      if (isImported(bid)) return null;
      throw new RangeError("Unit price for item " + itemNumber(item, index) + " cannot be negative.");
    }
    return price;
  }

  function amountFor(bid, item, index) {
    if (Array.isArray(bid.amounts)) return numberOrNull(bid.amounts[index]);
    if (Array.isArray(bid.submittedAmounts)) return numberOrNull(bid.submittedAmounts[index]);
    if (!Array.isArray(bid.items)) return null;
    const entry = bid.items.find(function (candidate) {
      return String(candidate.itemNumber ?? candidate.number ?? candidate.itemNo ?? "") === itemNumber(item, index);
    }) || bid.items[index];
    return entry && typeof entry === "object"
      ? numberOrNull(entry.submittedAmount ?? entry.amount)
      : null;
  }

  function submittedTotalFor(bid) {
    const raw = bid.submittedTotal ?? bid.totalBid;
    const total = numberOrNull(raw);
    if (total === null) {
      if (raw !== null && raw !== undefined && raw !== "" && !isImported(bid)) {
        throw new TypeError("Submitted total must be a nonnegative amount.");
      }
      return null;
    }
    if (total < 0) {
      if (isImported(bid)) return null;
      throw new RangeError("Submitted total cannot be negative.");
    }
    return total;
  }

  function validateItem(item, index, allowZero) {
    const quantity = numberOrNull(item.quantity);
    const number = itemNumber(item, index);
    if (quantity === null || quantity < 0 || (!allowZero && quantity === 0)) {
      throw new RangeError("Quantity for item " + number + " must be " +
        (allowZero ? "zero or greater." : "greater than zero."));
    }
    const unit = String(item.unit || "").toUpperCase();
    if (!UNITS.has(unit)) throw new TypeError("Unit for item " + number + " is not supported.");
    if (INTEGER_UNITS.has(unit) && !Number.isInteger(quantity)) {
      throw new RangeError("Quantity for item " + number + " must be a whole number of " + unit + ".");
    }
    if (!INTEGER_UNITS.has(unit) && Math.abs(quantity * 100 - Math.round(quantity * 100)) > 1e-8) {
      throw new RangeError("Quantity for item " + number + " may use no more than two decimal places.");
    }
    return quantity;
  }

  function median(values) {
    if (!values.length) return null;
    const sorted = values.slice().sort(function (left, right) {
      return left - right;
    });
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  }

  function comparison(difference, baseline, missingReason) {
    if (difference === null) {
      return { difference: null, percentage: null, reason: missingReason || "A comparable total is unavailable." };
    }
    if (baseline === null) {
      return { difference: null, percentage: null, reason: missingReason || "The comparison total is unavailable." };
    }
    if (baseline === 0) {
      return { difference: difference, percentage: null, reason: "The comparison value is zero." };
    }
    return {
      difference: difference,
      percentage: difference / baseline * 100,
      direction: difference > 0 ? "above" : difference < 0 ? "below" : "equal",
      reason: null
    };
  }

  function checklistAnswers(bid, project) {
    if (Array.isArray(bid.checklist)) return bid.checklist;
    if (Array.isArray(bid.checklistResponses)) return bid.checklistResponses;
    if (bid.checklistResponses && typeof bid.checklistResponses === "object") {
      return (project.checklist || []).map(function (entry, index) {
        const key = typeof entry === "string" ? entry : entry.key || entry.label || String(index);
        return bid.checklistResponses[key];
      });
    }
    return [];
  }

  function validScore(value) {
    const score = numberOrNull(value);
    return score !== null && score >= 0 && score <= 100 ? score : null;
  }

  function getAdjustments(project, bid) {
    if (bid.leveling && typeof bid.leveling === "object") return bid.leveling;
    if (bid.adjustments && typeof bid.adjustments === "object" && !Array.isArray(bid.adjustments)) {
      return bid.adjustments;
    }
    const entries = Array.isArray(project.adjustments) ? project.adjustments : [];
    return entries.reduce(function (result, entry) {
      if (entry.bidder === bid.bidder || entry.bidId === bid.id) {
        result[String(entry.itemNumber)] = entry.amount;
      }
      return result;
    }, {});
  }

  function alternatePrice(bid, alternate, index) {
    const prices = bid.alternatePrices || bid.alternates || [];
    if (Array.isArray(prices)) {
      const entry = prices.find(function (candidate) {
        return String(candidate.alternateNumber ?? candidate.number ?? candidate.id ?? "") ===
          String(alternate.number ?? alternate.id ?? index + 1);
      }) || prices[index];
      if (entry && typeof entry === "object") return numberOrNull(entry.unitPrice ?? entry.price);
      return numberOrNull(entry);
    }
    if (prices && typeof prices === "object") {
      const key = String(alternate.number ?? alternate.id ?? index + 1);
      return numberOrNull(prices[key]);
    }
    return null;
  }

  function scoreBid(bid, result, scoreContext, weights) {
    const schedule = numberOrNull(bid.scheduleDays ?? bid.schedule);
    const safety = validScore(bid.safetyPoints ?? bid.safety);
    const experience = validScore(bid.experiencePoints ?? bid.experience);
    const factors = {
      price: null,
      schedule: null,
      safety: safety,
      experience: experience
    };
    const reasons = {};

    if (!result.complete || result.adjustedTotal === null) {
      reasons.price = "A complete current-scope total is required.";
    } else if (scoreContext.lowestAdjustedTotal === null || scoreContext.lowestAdjustedTotal === 0) {
      reasons.price = "The lowest complete adjusted total is zero or unavailable.";
    } else if (result.adjustedTotal === 0) {
      reasons.price = "This adjusted total is zero.";
    } else {
      factors.price = Math.max(0, Math.min(100, 100 * scoreContext.lowestAdjustedTotal / result.adjustedTotal));
    }

    if (schedule === null) {
      reasons.schedule = "Schedule is missing.";
    } else if (schedule <= 0) {
      reasons.schedule = "Schedule must be greater than zero days to score.";
    } else if (scoreContext.shortestSchedule === null || scoreContext.shortestSchedule === 0) {
      reasons.schedule = "The shortest eligible schedule is zero or unavailable.";
    } else {
      factors.schedule = Math.max(0, Math.min(100, 100 * scoreContext.shortestSchedule / schedule));
    }

    if (safety === null) reasons.safety = "Safety score is missing or outside 0–100 points.";
    if (experience === null) reasons.experience = "Experience score is missing or outside 0–100 points.";

    const omittedFactors = Object.keys(factors).filter(function (factor) {
      return factors[factor] === null;
    });
    const validWeight = Object.keys(factors).reduce(function (total, factor) {
      return total + (factors[factor] === null ? 0 : weights[factor]);
    }, 0);
    const validFactorCount = Object.keys(factors).length - omittedFactors.length;
    const score = validWeight > 0
      ? Object.keys(factors).reduce(function (total, factor) {
        return total + (factors[factor] === null ? 0 : factors[factor] * weights[factor]);
      }, 0) / validWeight
      : null;
    const complete = omittedFactors.length === 0 && validFactorCount === 4 &&
      Object.values(weights).reduce(function (total, weight) { return total + weight; }, 0) === 100;

    return {
      factors: factors,
      score: score === null ? null : Math.max(0, Math.min(100, score)),
      status: score === null ? "N/A" : complete ? "Complete" : "Partial",
      omittedFactors: omittedFactors,
      reasons: reasons
    };
  }

  function calculateProject(project, options) {
    if (!project || !Array.isArray(project.items) || !Array.isArray(project.bids)) {
      throw new TypeError("Project must include item and bid arrays.");
    }
    const items = project.items;
    const settings = project.settings || {};
    const threshold = numberOrNull(settings.flagThreshold) ?? 25;
    if (threshold < 5 || threshold > 50) throw new RangeError("Flag threshold must be between 5% and 50%.");
    const weights = Object.assign({}, DEFAULT_WEIGHTS, settings.scoringWeights || {});
    const weightTotal = Object.values(weights).reduce(function (total, weight) {
      const parsed = numberOrNull(weight);
      if (parsed === null || parsed < 0 || parsed > 100) throw new RangeError("Scoring weights must be from 0% to 100%.");
      return total + parsed;
    }, 0);
    if (weightTotal !== 100) throw new RangeError("Scoring weights must total 100%.");

    const allowZeroQuantities = Boolean(options && options.allowZeroQuantities);
    const quantities = items.map(function (item, index) {
      return validateItem(item, index, allowZeroQuantities);
    });
    const itemNumbers = items.map(itemNumber);
    const estimates = items.map(function (item) {
      const price = numberOrNull(item.estimateUnitPrice ?? item.estimate);
      if (price !== null && price < 0) throw new RangeError("Engineer’s estimate prices cannot be negative.");
      return price;
    });
    const estimateAmounts = estimates.map(function (price, index) {
      return price === null ? null : price * quantities[index];
    });
    const budget = numberOrNull(project.project && project.project.budget !== undefined
      ? project.project.budget
      : project.budget);
    if (budget !== null && budget < 0) throw new RangeError("Project budget cannot be negative.");
    const estimateTotal = estimateAmounts.reduce(function (total, amount) {
      return total + (amount === null ? 0 : amount);
    }, 0);
    const estimateCount = estimateAmounts.filter(function (amount) { return amount !== null; }).length;
    const comparisonEstimateTotal = estimateCount > 0 ? estimateTotal : null;
    const thresholdRatio = threshold / 100;
    const alternates = Array.isArray(project.alternates) ? project.alternates : [];
    const resultBids = project.bids.map(function (bid) {
      const eligible = isEligible(bid, project);
      const rawPrices = items.map(function (item, index) {
        return rawPriceFor(bid, item, index);
      });
      const prices = items.map(function (item, index) {
        return priceFor(bid, item, index);
      });
      const missingItems = itemNumbers.filter(function (_, index) { return prices[index] === null; });
      const itemAmounts = prices.map(function (price, index) {
        return price === null ? null : price * quantities[index];
      });
      const subtotal = itemAmounts.reduce(function (total, amount) {
        return total + (amount === null ? 0 : amount);
      }, 0);
      const complete = missingItems.length === 0 && items.length > 0;
      const leveling = getAdjustments(project, bid);
      const levelingTotal = itemNumbers.reduce(function (total, number) {
        const rawAdjustment = leveling[number];
        const adjustment = numberOrNull(rawAdjustment);
        if (adjustment === null && rawAdjustment !== null && rawAdjustment !== undefined && rawAdjustment !== "") {
          throw new TypeError("Leveling adjustment for item " + number + " must be a signed amount.");
        }
        return total + (adjustment || 0);
      }, 0);
      let includedAlternatesTotal = 0;
      let includedAlternatesComplete = true;
      const alternateDetails = alternates.map(function (alternate, index) {
        const included = alternate.included === true || alternate.include === true;
        const quantity = numberOrNull(alternate.quantity);
        const price = alternatePrice(bid, alternate, index);
        if (price !== null && price < 0) {
          throw new RangeError("Alternate unit prices cannot be negative.");
        }
        const amount = included && quantity !== null && price !== null && price >= 0 ? quantity * price : null;
        if (included) {
          if (amount === null) includedAlternatesComplete = false;
          else includedAlternatesTotal += amount;
        }
        return {
          number: String(alternate.number ?? alternate.id ?? index + 1),
          description: itemDescription(alternate),
          included: included,
          unitPrice: price,
          amount: amount
        };
      });
      const adjustedTotal = complete && includedAlternatesComplete
        ? subtotal + levelingTotal + includedAlternatesTotal
        : null;
      const submittedTotal = submittedTotalFor(bid);
      const reconstructedOriginalTotal = numberOrNull(
        bid.reconstructedOriginalTotal ?? bid.originalRevisionCalculatedTotal
      );
      const isHistorical = isOutdated(bid, project);
      const comparableTotal = isHistorical ? reconstructedOriginalTotal : (complete ? subtotal : null);
      const mathDifference = submittedTotal !== null && comparableTotal !== null
        ? submittedTotal - comparableTotal
        : null;
      const mathError = mathDifference !== null && Math.abs(mathDifference) + 1e-9 >= 1 ? mathDifference : null;
      const estimateDifference = complete && comparisonEstimateTotal !== null
        ? subtotal - comparisonEstimateTotal
        : null;
      const budgetDifference = complete && budget !== null ? subtotal - budget : null;
      const checklist = checklistAnswers(bid, project);
      const checklistDesign = project.checklist || [];
      let completeness = null;
      if (items.length > 0) {
        const itemScore = 100 * (items.length - missingItems.length) / items.length;
        if (checklistDesign.length === 0) {
          completeness = itemScore;
        } else {
          const yesCount = checklist.filter(function (answer) {
            return answer === true || String(answer).trim().toLowerCase() === "yes";
          }).length;
          completeness = 70 * (items.length - missingItems.length) / items.length +
            30 * yesCount / checklistDesign.length;
        }
      }

      return {
        bidder: bid.bidder || bid.name || "Unnamed bidder",
        source: bid,
        eligible: eligible,
        outdated: isHistorical,
        rawPrices: rawPrices,
        prices: prices,
        submittedAmounts: items.map(function (item, index) { return amountFor(bid, item, index); }),
        itemAmounts: itemAmounts,
        missingItems: missingItems,
        complete: complete,
        subtotal: subtotal,
        calculatedTotal: complete ? subtotal : null,
        submittedTotal: submittedTotal,
        reconstructedOriginalTotal: reconstructedOriginalTotal,
        matchedItemsSubtotal: isHistorical ? subtotal : null,
        mathDifference: mathDifference,
        mathError: mathError,
        estimateComparison: comparison(estimateDifference, comparisonEstimateTotal,
          complete ? (comparisonEstimateTotal === null ? "The estimate is missing for every item." : null) :
            "A complete current-scope bid total is unavailable."),
        budgetComparison: comparison(budgetDifference, budget,
          budget === null ? "No project budget is entered." :
            (complete ? null : "A complete current-scope bid total is unavailable.")),
        estimatePercentageOfTotal: estimateDifference === null || comparisonEstimateTotal === null || comparisonEstimateTotal === 0
          ? null
          : estimateDifference / comparisonEstimateTotal * 100,
        budgetPercentageOfTotal: budgetDifference === null || budget === null || budget === 0
          ? null
          : budgetDifference / budget * 100,
        levelingTotal: levelingTotal,
        includedAlternatesTotal: includedAlternatesTotal,
        alternateDetails: alternateDetails,
        adjustedTotal: adjustedTotal,
        completeness: completeness,
        flags: [],
        skips: [],
        rank: null,
        adjustedRank: null,
        rankStatus: complete && eligible ? "Unranked until compared." :
          missingItems.length ? "Incomplete: total leaves out " + missingItems.length + " items." :
            !eligible ? "Excluded until eligible." : "No bid items.",
        adjustedRankStatus: complete && eligible ? "Unranked until compared." :
          missingItems.length ? "Incomplete: total leaves out " + missingItems.length + " items." :
            !eligible ? "Excluded until eligible." : "No bid items."
      };
    });

    const eligibleBids = resultBids.filter(function (bid) { return bid.eligible; });
    const flags = [];
    const skips = [];
    const thresholdPercent = threshold;
    items.forEach(function (item, itemIndex) {
      const validPrices = eligibleBids.map(function (bid) {
        return bid.prices[itemIndex];
      }).filter(function (price) { return price !== null; });
      const itemMedian = validPrices.length >= 3 ? median(validPrices) : null;
      if (validPrices.length < 3) {
        skips.push({
          itemNumber: itemNumbers[itemIndex],
          comparison: "median",
          reason: "Fewer than 3 eligible bids have a valid price for this item."
        });
      } else if (itemMedian === 0) {
        skips.push({
          itemNumber: itemNumbers[itemIndex],
          comparison: "median",
          reason: "The median bid price is zero."
        });
      }
      if (estimates[itemIndex] === null || estimates[itemIndex] === 0) {
        skips.push({
          itemNumber: itemNumbers[itemIndex],
          comparison: "estimate",
          reason: estimates[itemIndex] === null ? "The estimate is missing." : "The estimate is zero."
        });
      }

      eligibleBids.forEach(function (bid) {
        const price = bid.prices[itemIndex];
        const base = {
          bidder: bid.bidder,
          itemNumber: itemNumbers[itemIndex],
          item: itemDescription(item),
          unit: item.unit,
          value: price
        };
        if (price === null) {
          const flag = Object.assign({}, base, {
            type: "Missing price",
            message: itemDescription(item) + ": no unit price."
          });
          flags.push(flag);
          bid.flags.push(flag);
          const rawPrice = bid.rawPrices[itemIndex];
          if (rawPrice !== null && rawPrice !== undefined && rawPrice !== "") {
            const invalidFlag = Object.assign({}, base, {
              type: "Invalid price",
              message: itemDescription(item) + ": invalid or negative unit price is treated as missing until corrected."
            });
            flags.push(invalidFlag);
            bid.flags.push(invalidFlag);
          }
          return;
        }
        if (price === 0) {
          const zeroFlag = Object.assign({}, base, {
            type: "Zero price",
            message: itemDescription(item) + ": $0.00 " + item.unit + ". Confirm with bidder."
          });
          flags.push(zeroFlag);
          bid.flags.push(zeroFlag);
        }
        const submittedAmount = bid.submittedAmounts[itemIndex];
        const calculatedAmount = bid.itemAmounts[itemIndex];
        if (submittedAmount !== null && calculatedAmount !== null &&
          Math.abs(submittedAmount - calculatedAmount) + 1e-9 >= 1) {
          const amountFlag = Object.assign({}, base, {
            type: "Item math error",
            comparedTo: calculatedAmount,
            difference: submittedAmount - calculatedAmount,
            message: itemDescription(item) + ": submitted amount $" + submittedAmount.toFixed(2) +
              " differs from the calculated amount of $" + calculatedAmount.toFixed(2) + "."
          });
          flags.push(amountFlag);
          bid.flags.push(amountFlag);
        }
        if (estimates[itemIndex] !== null && estimates[itemIndex] > 0) {
          const percent = Math.abs(price - estimates[itemIndex]) / estimates[itemIndex] * 100;
          if (percent / 100 > thresholdRatio) {
            const direction = price > estimates[itemIndex] ? "above" : "below";
            const flag = Object.assign({}, base, {
              type: "Far from the estimate",
              comparedTo: estimates[itemIndex],
              differencePercent: percent,
              message: itemDescription(item) + ": $" + price.toFixed(2) + "/" + item.unit + " is " +
                percent.toFixed(1) + "% " + direction + " the estimate of $" +
                estimates[itemIndex].toFixed(2) + "/" + item.unit + "."
            });
            flags.push(flag);
            bid.flags.push(flag);
          }
        }
        if (validPrices.length >= 3 && itemMedian !== null && itemMedian > 0) {
          const percent = Math.abs(price - itemMedian) / itemMedian * 100;
          if (percent / 100 > thresholdRatio) {
            const direction = price > itemMedian ? "above" : "below";
            const flag = Object.assign({}, base, {
              type: "Far from the other bids",
              comparedTo: itemMedian,
              differencePercent: percent,
              message: itemDescription(item) + ": $" + price.toFixed(2) + "/" + item.unit + " is " +
                percent.toFixed(1) + "% " + direction + " the median bid of $" +
                itemMedian.toFixed(2) + "/" + item.unit + "."
            });
            flags.push(flag);
            bid.flags.push(flag);
          }
        }
      });
    });

    eligibleBids.forEach(function (bid) {
      if (bid.submittedTotal === null) {
        const flag = {
          bidder: bid.bidder,
          type: "Missing total",
          message: "Submitted Total Bid is missing."
        };
        flags.push(flag);
        bid.flags.push(flag);
      } else if (bid.mathError !== null) {
        const difference = Math.abs(bid.mathError);
        const direction = bid.mathError < 0 ? "less" : "more";
        const calculated = bid.outdated ? bid.reconstructedOriginalTotal : bid.calculatedTotal;
        const flag = {
          bidder: bid.bidder,
          type: "Total math error",
          value: bid.submittedTotal,
          comparedTo: calculated,
          difference: bid.mathError,
          message: "Submitted $" + bid.submittedTotal.toFixed(2) + " is $" +
            difference.toFixed(2) + " " + direction + " than the calculated $" +
            calculated.toFixed(2) + "."
        };
        flags.push(flag);
        bid.flags.push(flag);
      }
    });

    const unbalanced = [];
    eligibleBids.forEach(function (bid) {
      const highItems = [];
      const lowItems = [];
      items.forEach(function (item, index) {
        const estimate = estimates[index];
        const price = bid.prices[index];
        if (estimate === null || estimate === 0 || price === null) return;
        const difference = (price - estimate) / estimate;
        if (difference > thresholdRatio) {
          highItems.push({
            itemNumber: itemNumbers[index],
            item: itemDescription(item),
            percentage: difference * 100
          });
        } else if (difference < -thresholdRatio) {
          lowItems.push({
            itemNumber: itemNumbers[index],
            item: itemDescription(item),
            percentage: Math.abs(difference) * 100
          });
        }
      });
      if (highItems.length && lowItems.length) {
        const flag = {
          bidder: bid.bidder,
          type: "Possibly unbalanced",
          highItems: highItems,
          lowItems: lowItems,
          message: "Possibly unbalanced: high items " +
            highItems.map(function (entry) { return entry.item + " (" + entry.percentage.toFixed(1) + "% above)"; }).join(", ") +
            "; low items " +
            lowItems.map(function (entry) { return entry.item + " (" + entry.percentage.toFixed(1) + "% below)"; }).join(", ") + "."
        };
        unbalanced.push(flag);
        bid.flags.push(flag);
        flags.push(flag);
      }
    });

    function assignRanks(totalKey, rankKey, statusKey) {
      const ranked = eligibleBids.filter(function (bid) {
        return bid.complete && bid[totalKey] !== null;
      }).sort(function (left, right) {
        return left[totalKey] - right[totalKey];
      });
      let priorTotal = null;
      let priorRank = null;
      ranked.forEach(function (bid, index) {
        if (priorTotal === null || Math.abs(bid[totalKey] - priorTotal) > TIE_TOLERANCE) {
          priorRank = index + 1;
          priorTotal = bid[totalKey];
        }
        bid[rankKey] = priorRank;
        const tieCount = ranked.filter(function (candidate) {
          return Math.abs(candidate[totalKey] - bid[totalKey]) <= TIE_TOLERANCE;
        }).length;
        bid[statusKey] = tieCount > 1
          ? (priorRank === 1 ? "Tied for lowest" : "Tied at rank " + priorRank)
          : "Ranked";
      });
      return ranked;
    }

    const rankedBids = assignRanks("calculatedTotal", "rank", "rankStatus");
    const adjustedRankedBids = assignRanks("adjustedTotal", "adjustedRank", "adjustedRankStatus");
    const lowTotal = adjustedRankedBids.length ? adjustedRankedBids[0].adjustedTotal : null;
    const schedules = eligibleBids.filter(function (bid) {
      const schedule = numberOrNull(bid.source.scheduleDays ?? bid.source.schedule);
      return bid.complete && bid.adjustedTotal !== null && schedule !== null && schedule >= 0;
    }).map(function (bid) {
      return numberOrNull(bid.source.scheduleDays ?? bid.source.schedule);
    });
    const scoreContext = {
      lowestAdjustedTotal: lowTotal,
      shortestSchedule: schedules.length ? Math.min.apply(Math, schedules) : null
    };
    resultBids.forEach(function (bid) {
      bid.score = bid.eligible
        ? scoreBid(bid.source, bid, scoreContext, weights)
        : { factors: { price: null, schedule: null, safety: null, experience: null }, score: null, status: "N/A", omittedFactors: ["Price", "Schedule", "Safety", "Experience"], reasons: { eligibility: "Bid is not eligible for current comparisons." } };
      if (bid.eligible) {
        const scoreFlagTypes = {
          schedule: "Missing schedule",
          safety: "Missing safety score",
          experience: "Missing experience score"
        };
        Object.keys(scoreFlagTypes).forEach(function (factor) {
          if (!bid.score.reasons[factor]) return;
          const flag = {
            bidder: bid.bidder,
            type: scoreFlagTypes[factor],
            message: factor.charAt(0).toUpperCase() + factor.slice(1) + ": " + bid.score.reasons[factor]
          };
          flags.push(flag);
          bid.flags.push(flag);
        });
      }
      const flaggedItemNumbers = new Set(bid.flags.filter(function (flag) {
        return flag.type === "Far from the estimate" || flag.type === "Far from the other bids";
      }).map(function (flag) {
        return flag.itemNumber;
      }));
      const riskBreakdown = {
        totalMathError: bid.mathError !== null ? 25 : 0,
        missingPrices: Math.min(30, bid.missingItems.length * 10),
        itemFlags: Math.min(20, flaggedItemNumbers.size * 5),
        unbalanced: bid.flags.some(function (flag) { return flag.type === "Possibly unbalanced"; }) ? 15 : 0,
        estimateDifference: bid.complete && comparisonEstimateTotal !== null && comparisonEstimateTotal > 0 &&
            Math.abs((bid.calculatedTotal - comparisonEstimateTotal) / comparisonEstimateTotal) > 0.1 ? 10 : 0
      };
      bid.riskBreakdown = riskBreakdown;
      bid.risk = bid.eligible
        ? Math.min(100, Object.values(riskBreakdown).reduce(function (total, points) { return total + points; }, 0))
        : null;
    });

    return {
      rulesVersion: RULES_VERSION,
      threshold: thresholdPercent,
      items: items.map(function (item, index) {
        return {
          number: itemNumbers[index],
          description: itemDescription(item),
          unit: item.unit,
          quantity: quantities[index],
          estimateUnitPrice: estimates[index],
          estimateAmount: estimateAmounts[index]
        };
      }),
      estimateTotal: estimateCount ? estimateTotal : null,
      estimateOmittedItems: itemNumbers.filter(function (_, index) { return estimates[index] === null; }),
      budget: budget,
      bids: resultBids,
      eligibleBids: eligibleBids,
      flags: flags,
      skips: skips,
      unbalanced: unbalanced,
      rankings: rankedBids.map(function (bid) {
        return { bidder: bid.bidder, total: bid.calculatedTotal, rank: bid.rank, status: bid.rankStatus };
      }),
      adjustedRankings: adjustedRankedBids.map(function (bid) {
        return { bidder: bid.bidder, total: bid.adjustedTotal, rank: bid.adjustedRank, status: bid.adjustedRankStatus };
      }),
      scoreContext: scoreContext,
      weights: weights
    };
  }

  function calculateWhatIf(project, quantityChanges) {
    const changes = quantityChanges || {};
    const updatedItems = project.items.map(function (item, index) {
      const key = itemNumber(item, index);
      if (!Object.prototype.hasOwnProperty.call(changes, key)) return Object.assign({}, item);
      const quantity = numberOrNull(changes[key]);
      if (quantity === null || quantity < 0) throw new RangeError("What-if quantity cannot be negative.");
      return Object.assign({}, item, { quantity: quantity });
    });
    return calculateProject(Object.assign({}, project, { items: updatedItems }), { allowZeroQuantities: true });
  }

  function calculateCrossovers(project, targetItemNumber) {
    const result = calculateProject(project);
    const targetIndex = project.items.findIndex(function (item, index) {
      return itemNumber(item, index) === String(targetItemNumber);
    });
    if (targetIndex < 0) throw new RangeError("Unknown item number: " + targetItemNumber);
    const candidates = result.eligibleBids.filter(function (bid) {
      return bid.complete && bid.adjustedTotal !== null && bid.prices[targetIndex] !== null;
    }).map(function (bid) {
      const item = project.items[targetIndex];
      const base = bid.adjustedTotal - bid.prices[targetIndex] * numberOrNull(item.quantity);
      return {
        bidder: bid.bidder,
        base: base,
        unitPrice: bid.prices[targetIndex],
        unit: item.unit
      };
    });
    const possible = [];
    for (let first = 0; first < candidates.length; first += 1) {
      for (let second = first + 1; second < candidates.length; second += 1) {
        const left = candidates[first];
        const right = candidates[second];
        const denominator = left.unitPrice - right.unitPrice;
        if (denominator === 0) continue;
        const quantity = (right.base - left.base) / denominator;
        if (quantity >= 0 && Number.isFinite(quantity)) possible.push(quantity);
      }
    }
    const points = Array.from(new Set(possible.map(function (quantity) {
      return quantity.toFixed(8);
    }))).map(Number).sort(function (left, right) { return left - right; });
    function lowestAt(quantity) {
      const totals = candidates.map(function (candidate) {
        return { bidder: candidate.bidder, total: candidate.base + candidate.unitPrice * quantity };
      });
      if (!totals.length) return [];
      const minTotal = Math.min.apply(Math, totals.map(function (entry) { return entry.total; }));
      return totals.filter(function (entry) {
        return Math.abs(entry.total - minTotal) <= TIE_TOLERANCE;
      }).map(function (entry) { return entry.bidder; });
    }
    const transitions = points.map(function (quantity, index) {
      const previous = index === 0 ? 0 : points[index - 1];
      const next = points[index + 1];
      const leftQuantity = quantity === 0 ? 0 : (previous + quantity) / 2;
      const rightQuantity = next === undefined
        ? quantity + Math.max(1, Math.abs(quantity) * 0.1)
        : (quantity + next) / 2;
      return {
        quantity: quantity,
        before: lowestAt(leftQuantity),
        after: lowestAt(rightQuantity)
      };
    });
    const crossovers = transitions.filter(function (transition) {
      return transition.before.join("|") !== transition.after.join("|");
    }).map(function (transition) {
      const quantity = transition.quantity;
      return {
        quantity: Number(quantity.toFixed(2)),
        unit: project.items[targetIndex].unit,
        lowBefore: transition.before,
        lowAfter: transition.after
      };
    });
    return {
      itemNumber: String(targetItemNumber),
      item: itemDescription(project.items[targetIndex]),
      unit: project.items[targetIndex].unit,
      crossovers: crossovers,
      skips: result.eligibleBids.filter(function (bid) {
        return !bid.complete || bid.prices[targetIndex] === null;
      }).map(function (bid) {
        return { bidder: bid.bidder, reason: "A complete total and a valid price for the selected item are required." };
      })
    };
  }

  function calculateChangeOrder(input) {
    const bid = input && input.bid;
    const items = input && input.items;
    const order = input && input.changeOrder;
    if (!bid || !Array.isArray(items) || !order) throw new TypeError("Awarded bid, items and change order are required.");
    if (!isEligible(bid, input.project || {})) {
      throw new Error("Change-order pricing requires an eligible awarded bid.");
    }
    const markupPercent = numberOrNull(order.markupPercent) ?? 0;
    const bondPercent = numberOrNull(order.bondPercent) ?? 0;
    const addedDays = numberOrNull(order.addedDays) ?? 0;
    const dailyCost = numberOrNull(order.dailyCost) ?? 0;
    if (markupPercent < 0 || markupPercent > 100 || bondPercent < 0 || bondPercent > 100) {
      throw new RangeError("Markup and bond rates must be between 0% and 100%.");
    }
    if (addedDays < 0 || !Number.isInteger(addedDays) || dailyCost < 0) {
      throw new RangeError("Added days must be a nonnegative whole count and daily cost cannot be negative.");
    }
    const quantityChanges = (order.quantityChanges || []).map(function (change) {
      const index = items.findIndex(function (item, itemIndex) {
        return itemNumber(item, itemIndex) === String(change.itemNumber);
      });
      if (index < 0) throw new RangeError("Unknown change-order item: " + change.itemNumber);
      const price = priceFor(bid, items[index], index);
      if (price === null) throw new Error("A current eligible unit price is required for item " + change.itemNumber + ".");
      const quantity = numberOrNull(change.quantityChange ?? change.quantity);
      if (quantity === null) throw new TypeError("Quantity change must be a number.");
      const currentQuantity = numberOrNull(items[index].quantity);
      if (currentQuantity === null) throw new TypeError("Current quantity for item " + change.itemNumber + " must be a number.");
      const revisedQuantity = validateItem(
        Object.assign({}, items[index], { quantity: currentQuantity + quantity }),
        index,
        true
      );
      return {
        itemNumber: String(change.itemNumber),
        description: itemDescription(items[index]),
        unit: items[index].unit,
        quantityChange: quantity,
        revisedQuantity: revisedQuantity,
        unitPrice: price,
        amount: quantity * price
      };
    });
    const newWork = (order.newWork || []).map(function (line) {
      const quantity = numberOrNull(line.quantity);
      const unitCost = numberOrNull(line.unitCost);
      if (quantity === null || quantity < 0 || unitCost === null || unitCost < 0) {
        throw new RangeError("New-work quantities and unit costs must be nonnegative numbers.");
      }
      if (line.unit) {
        validateItem({ number: "new work", unit: line.unit, quantity: quantity }, 0, true);
      }
      const baseAmount = quantity * unitCost;
      return Object.assign({}, line, {
        baseAmount: baseAmount,
        amount: baseAmount * (1 + markupPercent / 100)
      });
    });
    const quantityChangesTotal = quantityChanges.reduce(function (total, line) { return total + line.amount; }, 0);
    const newWorkTotal = newWork.reduce(function (total, line) { return total + line.amount; }, 0);
    const timeTotal = addedDays * dailyCost;
    const subtotal = quantityChangesTotal + newWorkTotal + timeTotal;
    const bond = subtotal > 0 ? subtotal * bondPercent / 100 : 0;
    const total = subtotal + bond;
    const calculatedTotal = numberOrNull(bid.calculatedTotal);
    const includedAlternatesTotal = numberOrNull(bid.includedAlternatesTotal) || 0;
    const originalContract = numberOrNull(bid.contractTotal) ??
      (calculatedTotal === null ? null : calculatedTotal + includedAlternatesTotal);
    return {
      quantityChanges: quantityChanges,
      quantityChangesTotal: quantityChangesTotal,
      newWork: newWork,
      newWorkTotal: newWorkTotal,
      timeTotal: timeTotal,
      subtotal: subtotal,
      bond: bond,
      total: total,
      originalContract: originalContract,
      revisedContract: originalContract === null ? null : originalContract + total
    };
  }

  const api = Object.freeze({
    rulesVersion: RULES_VERSION,
    units: Object.freeze(Array.from(UNITS)),
    calculateProject: calculateProject,
    calculateWhatIf: calculateWhatIf,
    calculateCrossovers: calculateCrossovers,
    calculateChangeOrder: calculateChangeOrder
  });
  global.BidWise = global.BidWise || {};
  global.BidWise.calc = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
