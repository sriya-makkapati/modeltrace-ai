/**
 * Feature 1: explain the selected cell's formula in plain language.
 *
 * This does not touch source documents or make any claim about whether the
 * formula's result is "good" — it only explains mechanically what the
 * formula does, referencing the cell's own inputs.
 */

/** Entry point called from the sidebar. Returns a plain object for google.script.run. */
function explainSelectedFormula() {
  var cell = getSelectedCellInfo_();

  if (!cell.formula) {
    return {
      sheetName: cell.sheetName,
      a1: cell.a1,
      formula: '',
      hasFormula: false,
      explanation: 'This cell contains a typed-in value (' + cell.displayValue +
        '), not a formula, so there is nothing to explain.'
    };
  }

  var context = buildFormulaContext_(cell);
  var system =
    'You explain a single spreadsheet formula to a finance student in plain, ' +
    'precise language. Describe what the formula computes and which cells it ' +
    'reads from, in 2-4 short sentences. Do not evaluate whether the result is ' +
    'good, bad, correct, or suspicious for the business — only describe the ' +
    'mechanics. Do not give investment advice or any buy/sell view. ' +
    'Respond as JSON: {"explanation": string}.';
  var userMessage = JSON.stringify(context);

  var result = callClaudeJSON_(system, userMessage, ['explanation']);

  return {
    sheetName: cell.sheetName,
    a1: cell.a1,
    formula: cell.formula,
    hasFormula: true,
    currentValue: cell.displayValue,
    explanation: result.explanation
  };
}

/** Gathers the formula plus the values of any cells it directly references, for grounding. */
function buildFormulaContext_(cell) {
  var sheet = SpreadsheetApp.getActiveSheet();
  var refs = extractCellReferences_(cell.formula);
  var referencedValues = refs.map(function (ref) {
    try {
      var range = sheet.getRange(ref);
      return { ref: ref, value: range.getDisplayValue() };
    } catch (e) {
      return { ref: ref, value: null };
    }
  });
  return {
    cell: cell.a1,
    formula: cell.formula,
    currentResult: cell.displayValue,
    referencedCells: referencedValues
  };
}

/** Extracts simple A1-style references (e.g. B2, Sheet1!C3, $D$4) from a formula string. */
function extractCellReferences_(formula) {
  var pattern = /(?:'[^']+'|[A-Za-z_][A-Za-z0-9_]*)?!?\$?[A-Z]{1,3}\$?[1-9][0-9]{0,6}/g;
  var matches = formula.match(pattern) || [];
  var seen = {};
  var unique = [];
  matches.forEach(function (m) {
    if (!seen[m]) {
      seen[m] = true;
      unique.push(m);
    }
  });
  return unique.slice(0, 20); // cap context size for very wide formulas
}
