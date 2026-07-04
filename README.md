# ModelTrace AI

A Google Sheets add-on that checks your equity research model — it verifies numbers
against source documents you upload, flags hardcoded cells and formula
inconsistencies, sanity-checks ratios, and drafts source-cited notes. It never tells
you what to do with the stock.

**Trace every number. Check every formula. Trust the model.**

## Why this exists

AI-generated financial analysis is distrusted for a good reason: general-purpose LLMs
asked about public-company financials get numbers wrong a meaningful fraction of the
time, and show no way to check their work. Institutional tools (AlphaSense, Hebbia,
S&P Capital IQ Pro) solve this with source-traceability, but only at price points and
team sizes built for funds — not for a finance student, CFA candidate, or research
intern building a practice model on their own.

ModelTrace AI is a narrower bet: instead of generating analysis, it checks the model
*you've already built*, and instead of asserting numbers from memory, it only ever
attaches a number to your sheet if it can point to the exact page it came from.

## Design principles (non-negotiable)

Every feature in this repo must satisfy all five. If a contribution violates one of
these, it should be rejected in review regardless of how useful it otherwise is.

1. **Every extracted number must be traceable to an exact page/location in a source
   document the user uploaded.** If the system can't find a source, it says so
   explicitly. It never presents a memorized or inferred figure as fact.
2. **Confidence scores mean extraction confidence, never investment-judgment
   confidence.** "92% confident" can only mean "92% sure this is the number printed on
   that page" — never "92% sure this is a good number for the business."
3. **Red flags and ratio checks are shown against a labeled reference range, not a
   pass/fail.** If real peer/sector data isn't wired in, the comparison value is
   explicitly labeled "reference range," never implied to be live peer data.
4. **No buy/sell recommendations, ever.** This tool explains, verifies, and flags. It
   does not conclude "this is a good investment." A "thesis challenger" that asks the
   user probing questions about their own stated thesis is fine; generating a thesis
   for them is not.
5. **The user's model stays editable and in their control.** This is an assistant
   that annotates and checks. It never silently rewrites the user's spreadsheet.

## Status: Phase 1 (in progress)

Build order for phase 1 (see [`apps-script/`](apps-script)):

1. Sidebar shell
2. Formula explainer
3. Hardcoded-cell detector
4. Formula inconsistency checker
5. Ratio calculator (with unit/period mismatch flags)
6. Unusual-jump flagger
7. Analyst-note generator
8. PDF source verification (needs the backend in [`backend/pdf-extraction`](backend/pdf-extraction))

Everything through step 7 runs entirely inside Google Apps Script — Apps Script's
`UrlFetchApp` calls the Claude API directly, so no separate backend is needed yet.
A backend only becomes necessary at step 8, for page-aware PDF text extraction (a
Google Apps Script native library can't do this well).

Out of scope for phase 1: Excel/Office add-in, live market data, real peer-company
data, user accounts, buy/sell recommendations. See [`docs/BRIEF.md`](docs/BRIEF.md)
for the full product brief and reasoning.

## Repository layout

```
apps-script/            Google Apps Script project (the Sheets add-on itself)
  appsscript.json        Manifest
  Code.gs                 Menu + sidebar bootstrap
  ClaudeClient.gs          Claude API wrapper (UrlFetchApp), structured-output helper
  FormulaExplainer.gs       Feature: explain selected formula
  HardcodedDetector.gs      Feature: flag hardcoded cells among formula-driven ones
  InconsistencyChecker.gs   Feature: detect broken formula patterns in a range
  RatioCalculator.gs        Feature: CAGR/margins/D-E/interest coverage/receivable days
  JumpFlagger.gs            Feature: flag sharp period-over-period changes
  NoteGenerator.gs          Feature: analyst-style note from a selected range
  SourceVerification.gs     Feature: attach page-cited source notes (calls the backend)
  Utils.gs                  Shared range/formula helpers
  Sidebar.html               Sidebar shell
  JavaScript.html             Client-side sidebar logic
  Stylesheet.html              Sidebar CSS
backend/pdf-extraction/  Serverless function for page-aware PDF text extraction
docs/BRIEF.md            Full product brief
```

## Setup (development)

### 1. Apps Script side

This project uses [`clasp`](https://github.com/google/clasp) to keep the Apps Script
project in source control.

```bash
npm install -g @google/clasp
clasp login
cd apps-script
clasp create --type sheets --title "ModelTrace AI"
# copy the scriptId it prints into apps-script/.clasp.json (gitignored)
clasp push
```

Open the bound Google Sheet, reload it, and use the **ModelTrace AI** menu to open the
sidebar.

### 2. Claude API key

The add-on calls the Claude API directly from Apps Script. Store your key in the
script's Properties Service rather than in code:

- In the Apps Script editor: **Project Settings → Script Properties → Add script
  property** → key `CLAUDE_API_KEY`, value your API key.
- Or run `setApiKey('sk-ant-...')` once from the Apps Script editor's function
  picker (defined in `Code.gs`), which does the same thing programmatically.

Never commit an API key to this repo.

### 3. Backend (only needed for PDF source verification)

See [`backend/pdf-extraction/README.md`](backend/pdf-extraction/README.md).

## Disclaimer

ModelTrace AI is a verification and learning aid for people building their own
spreadsheet models. It is not investment advice, is not a substitute for independent
diligence, and every note it generates is a draft that has not been independently
audited. Where the system isn't sure — about a number's source, an extraction, or a
ratio's context — it says "unverified" rather than staying silent.

## Contributing

Pull requests welcome. Please read the five design principles above before proposing
a feature — in particular, no PR that produces a buy/sell signal or hides "unverified"
state will be merged. Keep the extraction/checking core (Apps Script `.gs` files
that don't touch `HtmlService`) usable independently of the sidebar UI, since a future
phase adds an Excel add-in and a team API on top of the same core.

## License

MIT — see [LICENSE](LICENSE).
