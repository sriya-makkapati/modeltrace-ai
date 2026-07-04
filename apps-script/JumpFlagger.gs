/**
 * Feature 5 (build-order item 6): flag a metric that changes sharply
 * period-over-period so the user double-checks it.
 *
 * The comparison band is a static, labeled reference range — not live
 * peer/sector data (principle 3) — since phase 1 has no data licensing.
 * Deterministic — no AI call.
 *
 * Accepted selections:
 *  - a single row or column of numbers (periods assumed sequential),
 *  - two columns (period label + one metric value per row), or
 *  - a table: period headers in the first row, one metric per subsequent
 *    row (label in column 1, optional) — the same shape the ratio
 *    calculator expects. Every labeled row with 2+ numeric periods is
 *    checked, so selecting a whole model section flags jumps in every
 *    metric, not just one.
 *
 * A single selected cell falls back to the sheet's full data range, same
 * convention as the hardcoded-cell and inconsistency checkers — selecting
 * one cell and running the check should scan the sheet, not that one cell.
 */

var JUMP_REFERENCE_RANGE_PCT = 25; // ± this percent is the labeled "typical" reference band
var JUMP_REFERENCE_LABEL =
  'reference range: roughly ±' + JUMP_REFERENCE_RANGE_PCT + '% period-over-period is typical for a ' +
  'stable line item. This is a generic labeled band, not live peer or sector data — a real jump ' +
  '(rights issue, one-off item, restatement, seasonality) can be entirely legitimate.';

function flagUnusualJumps() {
  var info = getSelectionInfo_();
  var range = info.range;

  if (range.getNumRows() === 1 && range.getNumColumns() === 1) {
    range = info.sheet.getDataRange();
  }

  var values = range.getValues();
  var numRows = values.length;
  var numCols = values[0].length;

  var lines = extractJumpLines_(values, numRows, numCols);

  var jumps = [];
  lines.forEach(function (line) {
    for (var i = 1; i < line.values.length; i++) {
      var prev = line.values[i - 1];
      var curr = line.values[i];
      if (typeof prev !== 'number' || typeof curr !== 'number') continue;

      var flag = evaluateJump_(prev, curr);
      if (flag) {
        jumps.push({
          metric: line.label,
          fromPeriod: line.periods[i - 1],
          toPeriod: line.periods[i],
          fromValue: prev,
          toValue: curr,
          percentChange: flag.percentChange,
          reason: flag.reason,
          referenceRange: JUMP_REFERENCE_LABEL
        });
      }
    }
  });

  return {
    sheetName: info.sheetName,
    scannedRange: range.getA1Notation(),
    metricsScanned: lines.length,
    flaggedCount: jumps.length,
    jumps: jumps
  };
}

function evaluateJump_(prev, curr) {
  if (prev > 0 && curr <= 0) {
    return { percentChange: null, reason: 'Sign flip: went from positive (' + prev + ') to zero or negative (' + curr + ').' };
  }
  if (prev < 0 && curr >= 0) {
    return { percentChange: null, reason: 'Sign flip: went from negative (' + prev + ') to zero or positive (' + curr + ').' };
  }
  if (prev === 0) {
    if (curr !== 0) return { percentChange: null, reason: 'Went from 0 to ' + curr + ' — percent change is undefined at a zero base.' };
    return null;
  }
  var pctChange = ((curr - prev) / Math.abs(prev)) * 100;
  if (Math.abs(pctChange) > JUMP_REFERENCE_RANGE_PCT) {
    return {
      percentChange: pctChange,
      reason: 'Changed ' + (pctChange > 0 ? '+' : '') + pctChange.toFixed(1) + '%, outside the ' + JUMP_REFERENCE_RANGE_PCT + '% reference band.'
    };
  }
  return null;
}

/** Normalizes any of the accepted selection shapes into a list of {label, periods, values} lines. */
function extractJumpLines_(values, numRows, numCols) {
  // Single row of numbers.
  if (numRows === 1) {
    return [{
      label: null,
      periods: values[0].map(function (_, i) { return 'Period ' + (i + 1); }),
      values: values[0]
    }];
  }
  // Single column of numbers.
  if (numCols === 1) {
    return [{
      label: null,
      periods: values.map(function (_, i) { return 'Period ' + (i + 1); }),
      values: values.map(function (row) { return row[0]; })
    }];
  }
  // Two columns: period label + one metric value per row (label in row 0 optional).
  if (numCols === 2) {
    var startRow = typeof values[0][1] === 'number' ? 0 : 1;
    var periods = [];
    var data = [];
    for (var r = startRow; r < numRows; r++) {
      periods.push(values[r][0] || ('Period ' + (r - startRow + 1)));
      data.push(values[r][1]);
    }
    return [{ label: null, periods: periods, values: data }];
  }

  // General table: first row = period headers, first column = a label per
  // metric line (same convention as the ratio calculator). A 2-row
  // selection (header + one metric row) is just the 1-line case of this.
  var headerRow = values[0];
  var startCol = typeof headerRow[0] === 'number' ? 0 : 1;
  var periods = headerRow.slice(startCol).map(function (h, i) { return h || ('Period ' + (i + 1)); });

  var lines = [];
  for (var r = 1; r < numRows; r++) {
    var rowValues = values[r].slice(startCol);
    var numericCount = rowValues.filter(function (v) { return typeof v === 'number'; }).length;
    if (numericCount >= 2) {
      lines.push({
        label: startCol === 1 ? (values[r][0] || null) : null,
        periods: periods,
        values: rowValues
      });
    }
  }
  if (!lines.length) {
    throw new Error(
      'No line with at least two numeric periods was found in the selected range. ' +
      'Select a table with period headers in the first row and metric labels in the ' +
      'first column, or a single metric row/column.'
    );
  }
  return lines;
}
