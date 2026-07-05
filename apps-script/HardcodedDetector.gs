/**
 * Feature 2 (build-order item 3): flag a numeric literal in a row where the
 * other periods use a formula — a line item that was hardcoded for just
 * one period when every other period computes it.
 *
 * Deterministic — no AI call.
 *
 * Only checks the row direction (left/right neighbors — the same line item
 * in adjacent periods), never the column direction (up/down neighbors —
 * different line items in the same period). An earlier version checked
 * both and produced mostly false positives on a real equity model: input
 * rows (historical figures typed straight from a 10-K — Revenue, Net
 * Income, Cash Flow) sit directly next to calculation rows (Gross Profit,
 * Net Margin) as completely normal, correct model structure. Comparing a
 * cell to the row above or below it conflates two unrelated line items and
 * flags a legitimate raw input as "hardcoded" just because a calculation
 * row happens to be adjacent.
 *
 * Within one line item's row, though, every period is expected to follow
 * the same formula-or-input pattern — that's the only axis where
 * consistency is actually a reasonable expectation. A period that breaks
 * from "formula" to "typed-in number" (or vice versa) is the real signal:
 * e.g. a Net Margin row that's `=NetIncome/Revenue` in every period except
 * one, where someone typed `12.6%` directly. This assumes the standard
 * layout used across ModelTrace AI's other features — one line item per
 * row, one period per column (see RatioCalculator.gs, JumpFlagger.gs).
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

      var left = findNearestNonBlankNeighbor_(formulas, values, r, c, 0, -1, numRows, numCols);
      var right = findNearestNonBlankNeighbor_(formulas, values, r, c, 0, 1, numRows, numCols);

      if (isSurrounded_(left, right)) {
        flags.push({
          a1: offsetToA1_(range, r, c),
          value: values[r][c],
          detail: neighborDetail_(range, left, 'left') + ', ' + neighborDetail_(range, right, 'right')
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
 * A cell counts as "surrounded" if both row neighbors exist and are
 * formulas, or if only one neighbor exists (the cell is at the edge of the
 * scanned range) and that one is a formula. If neither neighbor exists,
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
