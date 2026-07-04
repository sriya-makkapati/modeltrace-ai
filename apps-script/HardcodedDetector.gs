/**
 * Feature 2 (build-order item 3): flag numeric literals that sit among
 * formula-driven neighbors — the most common source of stale or manually
 * overridden figures in a model.
 *
 * Deterministic — no AI call. Whether a cell is a literal vs. a formula is a
 * fact Apps Script already knows (getFormulas()); manufacturing an AI
 * "confidence" score for that would be exactly the false-precision failure
 * mode principle 2 warns against.
 *
 * "Surrounded by formula-driven cells" is checked spatially — the nearest
 * non-blank neighbor above/below (column direction) and left/right (row
 * direction), skipping blank spacer cells. A whole-column or whole-row
 * formula-fraction threshold was tried first, but it silently misses a
 * hardcoded cell whenever other, unrelated line items sharing that column
 * are legitimately raw inputs (e.g. a receivable-days or D/E row): those
 * dilute the column's average formula fraction below any reasonable
 * threshold even though the flagged cell's immediate neighbors are formulas.
 */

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

  var flags = [];
  for (var r = 0; r < numRows; r++) {
    for (var c = 0; c < numCols; c++) {
      if (formulas[r][c]) continue; // it's a formula cell, not a candidate
      if (!isNumericLiteral_(values[r][c])) continue;

      var above = findNearestNonBlankNeighbor_(formulas, values, r, c, -1, 0, numRows, numCols);
      var below = findNearestNonBlankNeighbor_(formulas, values, r, c, 1, 0, numRows, numCols);
      var left = findNearestNonBlankNeighbor_(formulas, values, r, c, 0, -1, numRows, numCols);
      var right = findNearestNonBlankNeighbor_(formulas, values, r, c, 0, 1, numRows, numCols);

      var colSurrounded = isSurrounded_(above, below);
      var rowSurrounded = isSurrounded_(left, right);

      if (colSurrounded || rowSurrounded) {
        var directions = [];
        var detail = [];
        if (colSurrounded) {
          directions.push('column');
          detail.push(neighborDetail_(range, above, 'above') + ', ' + neighborDetail_(range, below, 'below'));
        }
        if (rowSurrounded) {
          directions.push('row');
          detail.push(neighborDetail_(range, left, 'left') + ', ' + neighborDetail_(range, right, 'right'));
        }
        flags.push({
          a1: offsetToA1_(range, r, c),
          value: values[r][c],
          direction: directions.join(' & '),
          detail: detail.join('; ')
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
 * A cell counts as "surrounded" in a direction if both neighbors exist and
 * are formulas, or if only one neighbor exists (the cell is at the edge of
 * the scanned range) and that one is a formula. If neither neighbor exists,
 * there's no pattern to break.
 */
function isSurrounded_(neighborA, neighborB) {
  if (neighborA && neighborB) return neighborA.isFormula && neighborB.isFormula;
  if (neighborA) return neighborA.isFormula;
  if (neighborB) return neighborB.isFormula;
  return false;
}

/**
 * Walks from (r, c) in direction (dr, dc), skipping blank cells, and
 * returns the first non-blank cell found (or null if the edge of the range
 * is reached first).
 */
function findNearestNonBlankNeighbor_(formulas, values, r, c, dr, dc, numRows, numCols) {
  var rr = r + dr;
  var cc = c + dc;
  while (rr >= 0 && rr < numRows && cc >= 0 && cc < numCols) {
    if (values[rr][cc] !== '' || formulas[rr][cc]) {
      return { row: rr, col: cc, isFormula: !!formulas[rr][cc] };
    }
    rr += dr;
    cc += dc;
  }
  return null;
}

function neighborDetail_(range, neighbor, label) {
  if (!neighbor) return 'nothing ' + label;
  var kind = neighbor.isFormula ? 'formula' : 'value';
  return offsetToA1_(range, neighbor.row, neighbor.col) + ' (' + kind + ') ' + label;
}
