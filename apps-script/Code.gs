/**
 * Add-on entry points: menu, sidebar bootstrap, and small helpers for
 * annotating flagged cells directly on the sheet (background color + a
 * cell note) so warnings show up inline, not just in the sidebar list.
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('ModelTrace AI')
    .addItem('Open sidebar', 'showSidebar')
    .addToUi();
}

function showSidebar() {
  var html = HtmlService.createTemplateFromFile('Sidebar')
    .evaluate()
    .setTitle('ModelTrace AI')
    .setWidth(340);
  SpreadsheetApp.getUi().showSidebar(html);
}

/** Lets Sidebar.html pull in JavaScript.html / Stylesheet.html with <?!= include('X'); ?>. */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function apiKeyConfigured() {
  return hasApiKey();
}

/**
 * Colors and notes a list of flagged cells on the active sheet so warnings
 * are visible inline, not only in the sidebar. Never changes cell values or
 * formulas — annotation only (principle 5: the model stays in the user's
 * control).
 */
function annotateCells(items) {
  var sheet = SpreadsheetApp.getActiveSheet();
  items.forEach(function (item) {
    var range = sheet.getRange(item.a1);
    if (item.color) range.setBackground(item.color);
    if (item.note) range.setNote(item.note);
  });
  return { annotated: items.length };
}

/** Clears background color and notes ModelTrace AI added for a given list of A1 refs. */
function clearAnnotations(a1Refs) {
  var sheet = SpreadsheetApp.getActiveSheet();
  a1Refs.forEach(function (a1) {
    var range = sheet.getRange(a1);
    range.setBackground(null);
    range.setNote('');
  });
  return { cleared: a1Refs.length };
}
