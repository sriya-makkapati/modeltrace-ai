/**
 * Shared helpers used across feature files. Kept free of HtmlService/UI
 * concerns so this logic stays usable if the checking core is ever split
 * out from the Apps Script sidebar (see README "Contributing").
 */

/** Standard disclaimer appended to any generated note or summary (principle 4 & 7). */
var STANDARD_DISCLAIMER =
  'Not investment advice. This is a drafting aid for a model you are building ' +
  'yourself; it has not been independently audited. Figures without a cell or ' +
  'source citation are marked "unverified" rather than omitted.';

/** Info about the sheet's active selection, used by most feature entry points. */
function getSelectionInfo_() {
  var sheet = SpreadsheetApp.getActiveSheet();
  var range = sheet.getActiveRange();
  if (!range) {
    throw new Error('Select a cell or range first.');
  }
  return {
    sheet: sheet,
    range: range,
    a1: range.getA1Notation(),
    sheetName: sheet.getName()
  };
}

/** Single-cell convenience wrapper around getSelectionInfo_. */
function getSelectedCellInfo_() {
  var info = getSelectionInfo_();
  var cell = info.range.getCell(1, 1);
  return {
    sheetName: info.sheetName,
    a1: cell.getA1Notation(),
    formula: cell.getFormula(),
    value: cell.getValue(),
    displayValue: cell.getDisplayValue()
  };
}

/** True if a raw cell value counts as a "numeric literal" for hardcoded-cell purposes. */
function isNumericLiteral_(value) {
  return typeof value === 'number' && !isNaN(value);
}

/**
 * Converts a 0-indexed {row, col} offset within a range into an A1 reference
 * on the range's parent sheet.
 */
function offsetToA1_(range, rowOffset, colOffset) {
  var cell = range.getCell(rowOffset + 1, colOffset + 1);
  return cell.getA1Notation();
}

/** Strips ```json ... ``` or ``` ... ``` fences some models add despite instructions. */
function stripCodeFences_(text) {
  var trimmed = (text || '').trim();
  var fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1] : trimmed;
}

/**
 * Verifies that every item in `parsed` (an object, or an array of objects)
 * has all of `requiredFields` present as keys (not necessarily truthy —
 * an explicit null/empty string for "no citation found" is valid; a missing
 * key is not). Throws if any item is missing a required field, since
 * downstream code must never silently display a claim with no citation slot.
 */
function validateRequiredFields_(parsed, requiredFields) {
  var items = Array.isArray(parsed) ? parsed : [parsed];
  items.forEach(function (item, idx) {
    requiredFields.forEach(function (field) {
      if (!item || !Object.prototype.hasOwnProperty.call(item, field)) {
        throw new Error(
          'Model response item ' + idx + ' is missing required field "' + field +
          '" — refusing to display an unverifiable claim.'
        );
      }
    });
  });
}

/** Basic keyword-based line-item matcher used by the ratio calculator. */
var LINE_ITEM_ALIASES = {
  revenue: ['revenue', 'net sales', 'total income', 'sales', 'turnover'],
  netIncome: ['net income', 'net profit', 'profit after tax', 'pat'],
  totalDebt: ['total debt', 'total borrowings', 'borrowings'],
  totalEquity: ['shareholders equity', "shareholders' equity", 'total equity', 'net worth'],
  ebit: ['ebit', 'operating profit', 'operating income'],
  interestExpense: ['interest expense', 'finance cost', 'finance costs', 'interest cost'],
  receivables: ['trade receivables', 'accounts receivable', 'debtors', 'receivables']
};

function matchLineItem_(label) {
  var normalized = (label || '').toString().trim().toLowerCase();
  if (!normalized) return null;
  var bestKey = null;
  var bestLen = 0;
  Object.keys(LINE_ITEM_ALIASES).forEach(function (key) {
    LINE_ITEM_ALIASES[key].forEach(function (alias) {
      if (normalized.indexOf(alias) !== -1 && alias.length > bestLen) {
        bestKey = key;
        bestLen = alias.length;
      }
    });
  });
  return bestKey;
}

var UNIT_HINTS = {
  crore: ['crore', 'cr.', ' cr', '(cr)', 'crores'],
  lakh: ['lakh', 'lacs', 'lakhs'],
  million: ['million', 'mn', '(mn)', 'mm'],
  billion: ['billion', 'bn', '(bn)'],
  thousand: ['thousand', "'000", '(000)']
};

function detectUnitHint_(text) {
  var normalized = (text || '').toString().toLowerCase();
  var found = null;
  Object.keys(UNIT_HINTS).forEach(function (unit) {
    UNIT_HINTS[unit].forEach(function (hint) {
      if (normalized.indexOf(hint) !== -1) found = unit;
    });
  });
  return found;
}

var QUARTERLY_HINTS = ['q1', 'q2', 'q3', 'q4', 'quarter', '3m', 'three months'];
var ANNUAL_HINTS = ['fy', 'annual', '12m', 'year ended', 'full year'];

function detectPeriodType_(text) {
  var normalized = (text || '').toString().toLowerCase();
  var isQuarterly = QUARTERLY_HINTS.some(function (h) { return normalized.indexOf(h) !== -1; });
  var isAnnual = ANNUAL_HINTS.some(function (h) { return normalized.indexOf(h) !== -1; });
  if (isQuarterly && !isAnnual) return 'quarterly';
  if (isAnnual && !isQuarterly) return 'annual';
  return 'unknown';
}
