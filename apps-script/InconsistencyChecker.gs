/**
 * Feature 3 (build-order item 4): find a formula pattern that breaks
 * partway down a column or across a row — e.g. 9 cells use the same
 * relative formula and 1 doesn't.
 *
 * Deterministic — no AI call. Apps Script's getFormulasR1C1() already
 * normalizes each formula relative to its own cell, so "same relative
 * formula" reduces to plain string equality. No manual offset math needed.
 */

var INCONSISTENCY_MIN_FORMULA_CELLS = 3; // minimum formula cells in a line before checking for a pattern
var INCONSISTENCY_MIN_MAJORITY_FRACTION = 0.5; // majority pattern must cover at least this share of formula cells

function checkFormulaInconsistencies() {
  var info = getSelectionInfo_();
  var range = info.range;

  if (range.getNumRows() === 1 && range.getNumColumns() === 1) {
    range = info.sheet.getDataRange();
  }

  var r1c1 = range.getFormulasR1C1();
  var numRows = range.getNumRows();
  var numCols = range.getNumColumns();

  var flagsByCell = {};

  findLineBreaks_(r1c1, numRows, numCols, 'col').forEach(function (f) {
    addOrMergeFlag_(flagsByCell, range, f, 'column');
  });
  findLineBreaks_(r1c1, numRows, numCols, 'row').forEach(function (f) {
    addOrMergeFlag_(flagsByCell, range, f, 'row');
  });

  var flags = Object.keys(flagsByCell).map(function (key) { return flagsByCell[key]; });
  flags.sort(function (a, b) { return a.row - b.row || a.col - b.col; });

  return {
    sheetName: info.sheetName,
    scannedRange: range.getA1Notation(),
    flaggedCount: flags.length,
    flags: flags.map(function (f) {
      return {
        a1: offsetToA1_(range, f.row, f.col),
        formula: f.formula,
        expectedPattern: f.expectedPattern,
        directions: f.directions.join(' & ')
      };
    })
  };
}

/** Scans every column (or row) for a dominant formula pattern and returns the outliers. */
function findLineBreaks_(r1c1, numRows, numCols, axis) {
  var count = axis === 'col' ? numCols : numRows;
  var otherCount = axis === 'col' ? numRows : numCols;
  var breaks = [];

  for (var i = 0; i < count; i++) {
    var entries = []; // { row, col, formula }
    for (var j = 0; j < otherCount; j++) {
      var row = axis === 'col' ? j : i;
      var col = axis === 'col' ? i : j;
      var formula = r1c1[row][col];
      if (formula) entries.push({ row: row, col: col, formula: formula });
    }

    if (entries.length < INCONSISTENCY_MIN_FORMULA_CELLS) continue;

    var counts = {};
    entries.forEach(function (e) {
      counts[e.formula] = (counts[e.formula] || 0) + 1;
    });
    var majorityFormula = null;
    var majorityCount = 0;
    Object.keys(counts).forEach(function (f) {
      if (counts[f] > majorityCount) {
        majorityCount = counts[f];
        majorityFormula = f;
      }
    });
    if (majorityCount / entries.length < INCONSISTENCY_MIN_MAJORITY_FRACTION) continue;

    entries.forEach(function (e) {
      if (e.formula !== majorityFormula) {
        breaks.push({ row: e.row, col: e.col, formula: e.formula, expectedPattern: majorityFormula });
      }
    });
  }
  return breaks;
}

function addOrMergeFlag_(flagsByCell, range, brk, direction) {
  var key = brk.row + ':' + brk.col;
  if (flagsByCell[key]) {
    if (flagsByCell[key].directions.indexOf(direction) === -1) {
      flagsByCell[key].directions.push(direction);
    }
  } else {
    flagsByCell[key] = {
      row: brk.row,
      col: brk.col,
      formula: brk.formula,
      expectedPattern: brk.expectedPattern,
      directions: [direction]
    };
  }
}
