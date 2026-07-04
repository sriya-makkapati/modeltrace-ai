/**
 * Feature 2 (build-order item 3): flag numeric literals that sit among
 * formula-driven neighbors — the most common source of stale or manually
 * overridden figures in a model.
 *
 * Deterministic — no AI call. Whether a cell is a literal vs. a formula is a
 * fact Apps Script already knows (getFormulas()); manufacturing an AI
 * "confidence" score for that would be exactly the false-precision failure
 * mode principle 2 warns against.
 */

var HARDCODE_LINE_THRESHOLD = 0.6; // fraction of non-blank cells in the line that must be formulas
var HARDCODE_MIN_FORMULA_CELLS = 2; // minimum formula cells in a line before it counts as a pattern

function detectHardcodedCells() {
  var info = getSelectionInfo_();
  var range = info.range;

  // A single selected cell isn't enough context to see a pattern; fall back
  // to the sheet's full data range so the check is still useful.
  if (range.getNumRows() === 1 && range.getNumColumns() === 1) {
    range = info.sheet.getDataRange();
  }

  var formulas = range.getFormulas();
  var values = range.getValues();
  var numRows = range.getNumRows();
  var numCols = range.getNumColumns();

  var colStats = computeLineFormulaStats_(formulas, values, numRows, numCols, 'col');
  var rowStats = computeLineFormulaStats_(formulas, values, numRows, numCols, 'row');

  var flags = [];
  for (var r = 0; r < numRows; r++) {
    for (var c = 0; c < numCols; c++) {
      var formula = formulas[r][c];
      var value = values[r][c];
      if (formula) continue; // it's a formula cell, not a candidate
      if (!isNumericLiteral_(value)) continue;

      var col = colStats[c];
      var row = rowStats[r];
      var colIsPattern = col.formulaCount >= HARDCODE_MIN_FORMULA_CELLS &&
        col.formulaFraction >= HARDCODE_LINE_THRESHOLD;
      var rowIsPattern = row.formulaCount >= HARDCODE_MIN_FORMULA_CELLS &&
        row.formulaFraction >= HARDCODE_LINE_THRESHOLD;

      if (colIsPattern || rowIsPattern) {
        var directions = [];
        if (colIsPattern) directions.push('column');
        if (rowIsPattern) directions.push('row');
        flags.push({
          a1: offsetToA1_(range, r, c),
          value: value,
          direction: directions.join(' & '),
          columnFormulaPct: Math.round(col.formulaFraction * 100),
          rowFormulaPct: Math.round(row.formulaFraction * 100)
        });
      }
    }
  }

  return {
    sheetName: info.sheetName,
    scannedRange: range.getA1Notation(),
    flaggedCount: flags.length,
    flags: flags
  };
}

/**
 * For each index along `axis` ('col' or 'row'), counts how many non-blank
 * cells are formulas vs. literals.
 */
function computeLineFormulaStats_(formulas, values, numRows, numCols, axis) {
  var count = axis === 'col' ? numCols : numRows;
  var stats = [];
  for (var i = 0; i < count; i++) {
    var nonBlank = 0;
    var formulaCount = 0;
    if (axis === 'col') {
      for (var r = 0; r < numRows; r++) {
        if (values[r][i] !== '' || formulas[r][i]) {
          nonBlank++;
          if (formulas[r][i]) formulaCount++;
        }
      }
    } else {
      for (var c = 0; c < numCols; c++) {
        if (values[i][c] !== '' || formulas[i][c]) {
          nonBlank++;
          if (formulas[i][c]) formulaCount++;
        }
      }
    }
    stats.push({
      formulaCount: formulaCount,
      nonBlankCount: nonBlank,
      formulaFraction: nonBlank > 0 ? formulaCount / nonBlank : 0
    });
  }
  return stats;
}
