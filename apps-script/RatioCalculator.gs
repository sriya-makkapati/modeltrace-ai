/**
 * Feature 4 (build-order item 5): compute CAGR, margins, debt/equity,
 * interest coverage, and receivable days from the sheet's own data, and
 * flag likely unit or period mismatches in the inputs.
 *
 * Deterministic arithmetic — no AI call. Manufacturing an AI "confidence"
 * score on top of a plain division would violate principle 2.
 *
 * Expected selection shape: first row = period headers (e.g. FY23, FY24,
 * Q1 FY25), first column = line-item labels (e.g. "Revenue", "Net Profit"),
 * matched case-insensitively via the aliases in Utils.gs.
 */

function calculateRatios() {
  var info = getSelectionInfo_();
  var values = info.range.getValues();

  if (values.length < 2 || values[0].length < 2) {
    throw new Error(
      'Select a range with period headers in the first row and line-item labels in ' +
      'the first column (e.g. Revenue, Net Profit, Total Debt) plus at least one data column.'
    );
  }

  var headerRow = values[0].slice(1);
  var periodTypes = headerRow.map(detectPeriodType_);
  var numPeriods = headerRow.length;

  var metrics = {}; // key -> { label, unitHint, values: [] }
  var unmatchedLabels = [];

  for (var r = 1; r < values.length; r++) {
    var label = values[r][0];
    var key = matchLineItem_(label);
    var rowValues = values[r].slice(1);
    if (key) {
      metrics[key] = {
        label: label,
        unitHint: detectUnitHint_(label),
        values: rowValues
      };
    } else if (label) {
      unmatchedLabels.push(label);
    }
  }

  var warnings = [];
  periodTypes.forEach(function (t, i) {
    if (t === 'unknown') {
      warnings.push('Could not tell if period "' + headerRow[i] + '" is quarterly or annual from its header — ratios that depend on period length (e.g. receivable days) assume annual (365 days) unless the header says otherwise.');
    }
  });
  if (periodTypes.indexOf('quarterly') !== -1 && periodTypes.indexOf('annual') !== -1) {
    warnings.push('This range mixes quarterly and annual period headers (' + headerRow.join(', ') + ') — period-over-period ratios below may not be comparing like with like.');
  }

  var ratios = {
    netMargin: computePerPeriodRatio_(metrics.netIncome, metrics.revenue, headerRow, warnings, 'net margin', 'Net Income', 'Revenue'),
    debtToEquity: computePerPeriodRatio_(metrics.totalDebt, metrics.totalEquity, headerRow, warnings, 'debt/equity', 'Total Debt', 'Total Equity'),
    interestCoverage: computePerPeriodRatio_(metrics.ebit, metrics.interestExpense, headerRow, warnings, 'interest coverage', 'EBIT', 'Interest Expense'),
    receivableDays: computeReceivableDays_(metrics.receivables, metrics.revenue, headerRow, periodTypes, warnings),
    cagr: computeCagr_(metrics.revenue, headerRow, periodTypes, warnings)
  };

  return {
    sheetName: info.sheetName,
    scannedRange: info.range.getA1Notation(),
    periods: headerRow,
    matchedLineItems: Object.keys(metrics).map(function (k) { return { key: k, label: metrics[k].label }; }),
    unmatchedLabels: unmatchedLabels,
    ratios: ratios,
    warnings: warnings
  };
}

/** Computes numerator/denominator per period, flagging a unit mismatch if the two rows carry different unit hints. */
function computePerPeriodRatio_(numerator, denominator, headerRow, warnings, ratioName, numLabel, denLabel) {
  if (!numerator || !denominator) {
    return { available: false, reason: 'Missing "' + numLabel + '" or "' + denLabel + '" row.' };
  }
  checkUnitMismatch_(numerator, denominator, numLabel, denLabel, warnings);

  var perPeriod = headerRow.map(function (period, i) {
    var n = numerator.values[i];
    var d = denominator.values[i];
    if (typeof n !== 'number' || typeof d !== 'number' || d === 0) {
      return { period: period, value: null };
    }
    return { period: period, value: n / d };
  });
  return { available: true, name: ratioName, perPeriod: perPeriod };
}

function computeReceivableDays_(receivables, revenue, headerRow, periodTypes, warnings) {
  if (!receivables || !revenue) {
    return { available: false, reason: 'Missing "Receivables" or "Revenue" row.' };
  }
  checkUnitMismatch_(receivables, revenue, 'Receivables', 'Revenue', warnings);

  var perPeriod = headerRow.map(function (period, i) {
    var rec = receivables.values[i];
    var rev = revenue.values[i];
    if (typeof rec !== 'number' || typeof rev !== 'number' || rev === 0) {
      return { period: period, value: null };
    }
    var days = periodTypes[i] === 'quarterly' ? 91 : 365;
    return { period: period, value: (rec / rev) * days, assumedPeriodDays: days };
  });
  return { available: true, name: 'receivable days', perPeriod: perPeriod };
}

function computeCagr_(revenue, headerRow, periodTypes, warnings) {
  if (!revenue) {
    return { available: false, reason: 'Missing "Revenue" row.' };
  }
  var numericIndices = [];
  revenue.values.forEach(function (v, i) {
    if (typeof v === 'number') numericIndices.push(i);
  });
  if (numericIndices.length < 2) {
    return { available: false, reason: 'Need at least two numeric periods of Revenue to compute CAGR.' };
  }
  var startIdx = numericIndices[0];
  var endIdx = numericIndices[numericIndices.length - 1];
  var startValue = revenue.values[startIdx];
  var endValue = revenue.values[endIdx];
  var numPeriodsElapsed = endIdx - startIdx;

  if (startValue <= 0) {
    return { available: false, reason: 'Starting revenue value is zero or negative — CAGR is undefined.' };
  }

  var uniquePeriodTypes = {};
  periodTypes.slice(startIdx, endIdx + 1).forEach(function (t) { uniquePeriodTypes[t] = true; });
  if (Object.keys(uniquePeriodTypes).length > 1) {
    warnings.push('CAGR range spans mixed/uncertain period types (' + headerRow.slice(startIdx, endIdx + 1).join(', ') + ') — treating each column as one year. Verify this matches your actual reporting periods.');
  }
  var isQuarterly = periodTypes[startIdx] === 'quarterly' && periodTypes[endIdx] === 'quarterly';
  var years = isQuarterly ? numPeriodsElapsed / 4 : numPeriodsElapsed;
  if (years <= 0) {
    return { available: false, reason: 'Could not determine a positive number of years between the first and last revenue period.' };
  }

  var cagr = Math.pow(endValue / startValue, 1 / years) - 1;
  return {
    available: true,
    name: 'CAGR',
    fromPeriod: headerRow[startIdx],
    toPeriod: headerRow[endIdx],
    years: years,
    value: cagr
  };
}

/**
 * Flags a likely unit mismatch two ways: explicit unit-hint text disagreement
 * (e.g. one row says "Cr", the other says "Mn"), or — if neither row has an
 * explicit hint — a magnitude heuristic comparing typical value size. The
 * magnitude check is intentionally conservative and always labeled as a
 * heuristic, never a confirmed mismatch (principle 3: reference range, not
 * pass/fail).
 */
function checkUnitMismatch_(rowA, rowB, labelA, labelB, warnings) {
  if (rowA.unitHint && rowB.unitHint && rowA.unitHint !== rowB.unitHint) {
    warnings.push(
      'Possible unit mismatch: "' + labelA + '" looks like it\'s in ' + rowA.unitHint +
      ' while "' + labelB + '" looks like it\'s in ' + rowB.unitHint + '. Double-check before trusting ratios using both.'
    );
    return;
  }
  if (!rowA.unitHint && !rowB.unitHint) {
    var medianA = medianOfNumbers_(rowA.values);
    var medianB = medianOfNumbers_(rowB.values);
    if (medianA && medianB) {
      var ratio = Math.max(medianA, medianB) / Math.min(medianA, medianB);
      if (ratio >= 1000) {
        warnings.push(
          'Heuristic check: "' + labelA + '" and "' + labelB + '" differ in typical size by ' +
          Math.round(ratio) + 'x, which can happen if one is in crore/million and the other in ' +
          'absolute units or lakhs. Neither row states its unit explicitly — verify manually before trusting ratios using both.'
        );
      }
    }
  }
}

function medianOfNumbers_(values) {
  var nums = values.filter(function (v) { return typeof v === 'number' && v !== 0; }).map(Math.abs).sort(function (a, b) { return a - b; });
  if (!nums.length) return null;
  var mid = Math.floor(nums.length / 2);
  return nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
}
