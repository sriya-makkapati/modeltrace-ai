# PDF extraction backend (not yet built)

This is the last piece in the phase 1 build order — everything in
[`apps-script/`](../../apps-script) (formula explainer, hardcoded-cell detector,
formula inconsistency checker, ratio calculator, unusual-jump flagger, analyst-note
generator) works today without this backend, since Apps Script's `UrlFetchApp` calls
the Claude API directly.

This backend becomes necessary only for **feature 7: source verification** — matching
a value in the user's sheet to an exact page in an uploaded PDF (annual report,
quarterly result, transcript). Apps Script has no good native way to do page-aware PDF
text extraction, so that step needs a small external function.

## What it needs to do

1. Accept a PDF upload (from the Apps Script sidebar, via a signed upload or direct
   POST — Apps Script can send file bytes via `UrlFetchApp` as a blob).
2. Extract text **page by page**, keeping every extracted fact tagged with the page
   number it came from. Losing the page number here breaks principle 1 for the whole
   feature, since a citation without a page reference is not a citation.
3. Return structured JSON, e.g.:
   ```json
   {
     "pages": [
       { "page": 12, "text": "..." },
       { "page": 13, "text": "..." }
     ]
   }
   ```
4. The Apps Script side (a future `SourceVerification.gs`) is responsible for
   matching sheet values against this page text and calling Claude with the matched
   page text as grounding, requiring a `page_reference` field on any resulting
   citation, and marking a cell "unverified" rather than guessing if no confident
   page match is found. That matching/verification logic belongs in Apps Script (or
   a shared core module), not here — keep this backend a thin, single-purpose
   extraction service so it stays swappable and easy to self-host.

## Suggested implementation

Any free-tier serverless runtime works (Cloudflare Workers, Vercel Functions, Google
Cloud Functions). A reasonable starting point:

- Runtime: Node.js
- PDF text extraction: `pdf-parse` or `pdfjs-dist` for text-based PDFs; for scanned
  reports, this will eventually need OCR (e.g. Tesseract) — treat that as a fallback
  path, not a phase 1 requirement, since most annual reports and transcripts are
  text-based PDFs already.
- No database needed — extraction is stateless per request unless/until "save my
  uploaded sources across sessions" becomes a real ask.

## Status

Not implemented. This directory is a placeholder so the repo layout matches the
README before this feature is built. See `docs/BRIEF.md` section 5, feature 7, and
section 8 for the full requirements this backend must satisfy.
