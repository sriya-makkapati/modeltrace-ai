/**
 * Thin wrapper around the Claude API, called directly from Apps Script via
 * UrlFetchApp. No separate backend is needed for this — Apps Script's
 * external-request scope is enough for a JSON-in/JSON-out API call.
 *
 * A backend only becomes necessary for page-aware PDF text extraction
 * (see backend/pdf-extraction), which Apps Script can't do natively.
 */

var CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';
var CLAUDE_DEFAULT_MODEL = 'claude-sonnet-5';
var CLAUDE_ANTHROPIC_VERSION = '2023-06-01';

/**
 * Run once from the Apps Script editor's function picker to store your key,
 * or set CLAUDE_API_KEY directly under Project Settings > Script Properties.
 * Never hardcode a key in source.
 */
function setApiKey(key) {
  if (!key) throw new Error('Pass your Claude API key as an argument, e.g. setApiKey("sk-ant-...")');
  PropertiesService.getScriptProperties().setProperty('CLAUDE_API_KEY', key);
}

function hasApiKey() {
  return !!PropertiesService.getScriptProperties().getProperty('CLAUDE_API_KEY');
}

function getApiKey_() {
  var key = PropertiesService.getScriptProperties().getProperty('CLAUDE_API_KEY');
  if (!key) {
    throw new Error(
      'No Claude API key configured. In the Apps Script editor, run setApiKey("sk-ant-...") ' +
      'once from the function picker, or add CLAUDE_API_KEY under Project Settings > Script Properties.'
    );
  }
  return key;
}

/**
 * Calls Claude with a system prompt + user message, returns the raw text of
 * the first content block. Throws with the response body on any non-200.
 */
function callClaude_(systemPrompt, userMessage, options) {
  options = options || {};
  var payload = {
    model: options.model || CLAUDE_DEFAULT_MODEL,
    max_tokens: options.maxTokens || 1024,
    system: systemPrompt,
    messages: [{ role: 'user', content: userMessage }]
  };
  var requestOptions = {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'x-api-key': getApiKey_(),
      'anthropic-version': CLAUDE_ANTHROPIC_VERSION
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };
  var response = UrlFetchApp.fetch(CLAUDE_API_URL, requestOptions);
  var code = response.getResponseCode();
  var body = response.getContentText();
  if (code !== 200) {
    throw new Error('Claude API error (' + code + '): ' + body);
  }
  var parsed = JSON.parse(body);
  var block = parsed.content && parsed.content[0];
  if (!block || typeof block.text !== 'string') {
    throw new Error('Unexpected Claude response shape: ' + body);
  }
  return block.text;
}

/**
 * Calls Claude and requires a JSON response. `requiredFields`, if given, is
 * validated against every item in the response (see validateRequiredFields_
 * in Utils.gs) before returning — this is the enforcement point for
 * "never trust a free-text citation without a required, checked field."
 */
function callClaudeJSON_(systemPrompt, userMessage, requiredFields, options) {
  var jsonInstruction =
    '\n\nRespond with ONLY valid JSON matching the requested shape. No markdown ' +
    'code fences, no commentary before or after the JSON.';
  var raw = callClaude_(systemPrompt + jsonInstruction, userMessage, options);
  var cleaned = stripCodeFences_(raw);
  var parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    throw new Error('Claude did not return valid JSON. Raw response: ' + raw);
  }
  if (requiredFields && requiredFields.length) {
    validateRequiredFields_(parsed, requiredFields);
  }
  return parsed;
}
