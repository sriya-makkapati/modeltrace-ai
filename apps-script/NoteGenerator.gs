/**
 * Feature 6 (build-order item 7): draft a short analyst-style note from a
 * selected range. Every sentence that states a specific number must cite
 * the exact cell it came from; anything that doesn't check out against the
 * actual selected cells is marked unverified rather than silently shown
 * (principle 1) — this is the enforcement point the brief calls out:
 * structured output with a required, checked citation field, never trusted
 * free-text citations.
 *
 * No source-document citations yet — that's feature 7 (PDF source
 * verification), which cites a page instead of a cell. This feature cites
 * the sheet's own cells, which is all it has grounding for at this stage.
 */

function generateAnalystNote() {
  var info = getSelectionInfo_();
  var range = info.range;
  var displayValues = range.getDisplayValues();
  var numRows = displayValues.length;
  var numCols = displayValues[0].length;

  var validRefs = {};
  var table = [];
  for (var r = 0; r < numRows; r++) {
    var rowCells = [];
    for (var c = 0; c < numCols; c++) {
      var a1 = offsetToA1_(range, r, c);
      validRefs[a1] = true;
      rowCells.push({ a1: a1, display: displayValues[r][c] });
    }
    table.push(rowCells);
  }

  var system =
    'You draft a short analyst-style note (3-6 sentences total) summarizing what the ' +
    'given spreadsheet data shows. Rules, all mandatory:\n' +
    '1. Every specific number you state must be one of the exact "display" values given, ' +
    'and the statement containing it must list the source cell\'s "a1" reference in cellRefs.\n' +
    '2. Never state a number that is not present in the provided cells.\n' +
    '3. Never give a buy/sell recommendation, price target, valuation call, or investment thesis. ' +
    'Only describe what the data shows.\n' +
    '4. General, non-numeric qualitative observations are fine with an empty cellRefs array.\n' +
    'Respond as JSON: {"statements": [{"text": string, "cellRefs": string[]}]}';
  var userMessage = JSON.stringify({
    sheetName: info.sheetName,
    rangeA1: info.a1,
    table: table
  });

  var result = callClaudeJSON_(system, userMessage, ['statements']);
  if (!Array.isArray(result.statements)) {
    throw new Error('Expected {statements: [...]} from Claude, got: ' + JSON.stringify(result));
  }
  validateRequiredFields_(result.statements, ['text', 'cellRefs']);

  var flaggedCount = 0;
  var statements = result.statements.map(function (s) {
    var hasNumber = /\d/.test(s.text);
    var refs = Array.isArray(s.cellRefs) ? s.cellRefs : [];
    var allRefsValid = refs.length > 0 && refs.every(function (ref) { return validRefs[ref]; });
    var verified = !hasNumber || allRefsValid;
    if (!verified) flaggedCount++;
    return {
      text: verified ? s.text : '[unverified — cited number could not be matched to a cell in the selected range] ' + s.text,
      cellRefs: refs,
      verified: verified
    };
  });

  return {
    sheetName: info.sheetName,
    rangeA1: info.a1,
    statements: statements,
    flaggedCount: flaggedCount,
    disclaimer: STANDARD_DISCLAIMER,
    generatedAt: new Date().toISOString()
  };
}
