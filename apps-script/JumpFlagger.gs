/**
 * Feature 5 (build-order item 6): flag a metric that changes sharply
 * period-over-period so the user double-checks it.
 *
 * The comparison band is a static, labeled reference range — not live
 * peer/sector data (principle 3) — since phase 1 has no data licensing.
 * Deterministic — no AI call.
 *
 * Accepted selections:
 *  - a single row or column of numbers (periods assumed sequential), or
 *  - two rows (header row + one metric row) or two columns (header col +
 *    one metric col), where the metric line may start with a text label
 *    that is dropped automatically — the same shape used by the ratio
 *    calculator, so a metric row from that table can be reused here.
 */

var JUMP_REFERENCE_RANGE_PCT = 25; // ± this percent is the labeled "typical" reference band
var JUMP_REFERENCE_LABEL =
  'reference range: roughly ±' + JUMP_REFERENCE_RANGE_PCT + '% period-over-period is typical for a ' +
  'stable line item. This is a generic labeled band, not live peer or sector data — a real jump ' +
  '(rights issue, one-off item, restatement, seasonality) can be entirely legitimate.';

function flagUnusualJumps() {
  var info = getSelectionInfo_();
  var values = info.range.getValues();
  var numRows = values.length;
  var numCols = values[0].length;

  var series = extractJumpSeries_(values, numRows, numCols);

  var jumps = [];
  for (var i = 1; i < series.values.length; i++) {
    var prev = series.values[i - 1];
    var curr = series.values[i];
    if (typeof prev !== 'number' || typeof curr !== 'number') continue;

    var flag = evaluateJump_(prev, curr);
    if (flag) {
      jumps.push({
        fromPeriod: series.labels[i - 1],
        toPeriod: series.labels[i],
        fromValue: prev,
        toValue: curr,
        percentChange: flag.percentChange,
        reason: flag.reason,
        referenceRange: JUMP_REFERENCE_LABEL
      });
    }
  }

  return {
    sheetName: info.sheetName,
    scannedRange: info.range.getA1Notation(),
    periods: series.labels,
    values: series.values,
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

/** Normalizes any of the accepted selection shapes into parallel {labels, values} arrays. */
function extractJumpSeries_(values, numRows, numCols) {
  // Single row of numbers.
  if (numRows === 1) {
    return {
      labels: values[0].map(function (_, i) { return 'Period ' + (i + 1); }),
      values: values[0]
    };
  }
  // Single column of numbers.
  if (numCols === 1) {
    return {
      labels: values.map(function (_, i) { return 'Period ' + (i + 1); }),
      values: values.map(function (row) { return row[0]; })
    };
  }
  // Two rows: header row + one metric row (label in col 0 optional).
  if (numRows === 2) {
    var headerRow = values[0];
    var dataRow = values[1];
    var startCol = typeof dataRow[0] === 'number' ? 0 : 1;
    return {
      labels: headerRow.slice(startCol).map(function (h, i) { return h || ('Period ' + (i + 1)); }),
      values: dataRow.slice(startCol)
    };
  }
  // Two columns: header column + one metric column (label in row 0 optional).
  if (numCols === 2) {
    var startRow = typeof values[0][1] === 'number' ? 0 : 1;
    var labels = [];
    var data = [];
    for (var r = startRow; r < numRows; r++) {
      labels.push(values[r][0] || ('Period ' + (r - startRow + 1)));
      data.push(values[r][1]);
    }
    return { labels: labels, values: data };
  }

  throw new Error(
    'Select a single row or column of period values, or a 2-row/2-column range ' +
    '(period headers + one metric line) to check for unusual jumps.'
  );
}
