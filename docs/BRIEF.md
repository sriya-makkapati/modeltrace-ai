# Project brief: ModelTrace AI — source-verified equity model checker for Google Sheets

This is the founding brief for the project. It supersedes an earlier "retail
investment toolkit" direction — the audience and surface changed based on further
validation (see Section 2). Kept verbatim for contributors joining later.

## 1. One-line mission

Build a Google Sheets add-on that sits alongside a user's equity research model and
checks it: verifies numbers against uploaded source documents (annual reports,
quarterly results, transcripts), flags hardcoded cells and formula inconsistencies,
detects unit/period mismatches, and surfaces red flags against reference ranges —
without ever generating a buy/sell recommendation.

## 2. Why this, and why this audience

This project went through two earlier directions before landing here.

**Earlier direction 1** was a retail-facing website bundling calculators
(SIP/EMI/CAGR), a manual-input valuation panel, and an AI equity report generator,
aimed at individual investors managing their own money.

**Earlier direction 2 (this one)** reframes the same core insight — that AI-generated
financial analysis is distrusted because it hallucinates numbers and shows no
traceability — around a different audience and surface: finance students, CFA
candidates, equity research interns, and junior analysts who are actively building
spreadsheet models, not casually checking a stock.

Reasons for the pivot:

1. **A real, verified acquisition comp exists for this exact category.** AlphaSense
   acquired Carousel, an AI-powered Excel modeling tool that extracts data from
   filings and presentations and checks formula logic, announced October 2025.
   Financial terms were not disclosed, so this isn't proof of a specific valuation,
   but it is solid proof that "AI model-checking assistant for financial
   spreadsheets" is a category serious acquirers are actively consolidating.
2. **Lower regulatory exposure.** A tool that audits a user's own spreadsheet model
   and flags inconsistencies reads as a study/verification aid, not personalized
   investment advice — safer than a retail-facing "fair value" or "buy/sell" surface,
   which risks crossing into SEBI-regulated investment advice territory.
3. **A narrower, more defensible first user.** Students, interns, and junior analysts
   are underserved by institutional tools (AlphaSense, S&P Capital IQ Pro, Hebbia are
   priced for funds and large teams), while retail investors are already served by
   many free tools (Screener.in, Tickertape, Groww).
4. **The workflow fits the surface better.** Formula-level checks (hardcoded cells,
   unit mismatches, ratio verification) are naturally spreadsheet-native and
   inline with the cell in question — not chat-based or dashboard-based. A Sheets
   sidebar replicates this interaction pattern well; a retail website can't.

## 3. The evidence behind the pain points (with honest confidence levels)

- **Confirmed independently:** LLMs asked for financial data about public companies
  produce inaccurate numbers a meaningful fraction of the time (a widely cited 2024
  study found roughly a third of the time), sometimes inventing tickers or citing
  nonexistent reports. This is the core justification for "every number must be
  traceable."
- **Confirmed independently:** institutional tools (AlphaSense, Hebbia, S&P Capital
  IQ Pro, NotebookLM, DataSnipper) already solve source-traceability for AI-generated
  financial content, but only at enterprise/institutional price points.
- **Confirmed independently:** the AlphaSense-Carousel acquisition happened and
  matches this product category closely.
- **Directionally credible but not independently re-verified:** Reddit threads
  (r/fintech, r/ValueInvesting, r/stocks, r/artificial, r/microsoft_365_copilot) were
  cited as describing analysts' frustration with AI research tools — useful for
  extraction/sanity-checking, not trusted without visible sourcing; "AI that replaces
  analysts" viewed skeptically vs. "AI that speeds up tedious verification work"
  viewed favorably. Could not be directly re-fetched to confirm exact wording. Treat
  the general theme as well-supported by the confirmed evidence above, and treat any
  specific quote as unverified secondhand paraphrase until checked directly.

## 4. Core design principles

See the top-level [README.md](../README.md) — kept in sync there since that's the
version contributors see first.

## 5. Phase 1 scope

Target platform: **Google Sheets add-on** (Google Apps Script + a sidebar UI), not
Excel. Excel is a later phase once the Sheets version is validated.

Core MVP features, in build order:

1. Explain selected formula
2. Find formula inconsistencies (a pattern that breaks partway down a column/row)
3. Detect hardcoded cells (numeric literals surrounded by formula-driven cells)
4. Calculate and sanity-check key ratios (CAGR, margins, debt/equity, interest
   coverage, receivable days), with explicit flags for wrong unit (crore vs. million)
   or wrong period (quarterly vs. annual)
5. Flag unusual jumps (sharp period-over-period changes), shown against a reference
   range where available
6. Generate a short analyst-style note from a selected range, every number carrying
   a source citation or an "unverified" flag
7. Attach source notes to cells from an uploaded source PDF (annual report, quarterly
   result, transcript) — if no confident match is found, flag "unverified" rather
   than silently skipping or guessing

"Done" for phase 1: a user can open a Sheet with an equity model, install the
add-on, upload one or two source PDFs, and get formula/hardcoded-cell warnings
inline, source citations on matched cells, ratio checks against reference ranges,
and a short exportable note — without the tool ever telling them what to do with the
stock.

## 6. Explicitly out of scope for phase 1

- Excel/Office add-in (phase 2)
- Live market data or automated real peer-company data (labeled reference ranges only)
- Any retail-facing website, calculator suite, or valuation panel
- User accounts or team/collaboration features beyond Google Sheets sharing
- Buy/sell recommendations or investment thesis generation (a "thesis challenger"
  that questions the user's own stated thesis is fine; generating one for them isn't)

## 7. Legal and positioning guardrails

- Position consistently as a **verification and learning tool for people building
  their own models** — not investment advice or research-as-a-service
- Every generated note/summary carries a visible disclaimer: not investment advice,
  not independently audited
- Never imply guaranteed accuracy — "unverified" and "extraction confidence"
  language appears wherever the system isn't certain, rather than defaulting to
  silence
- Not yet reviewed by a lawyer. A real legal/compliance review should happen before
  any public or monetized launch, especially once real peer/market data or a paid
  tier is introduced

## 8. Technical approach

- **Frontend:** Google Apps Script sidebar (HTML service)
- **Backend:** a lightweight serverless function only for what Apps Script can't do
  natively — page-aware PDF text extraction, so every extracted fact retains a page
  reference. (Note: the Claude API call itself does *not* need a separate backend —
  Apps Script's `UrlFetchApp` can call it directly, so features 1–6 need no backend
  at all.)
- **Citation enforcement:** require structured output (JSON with a `page_reference`
  field) for any generated claim tied to a source document; validate the field is
  present before displaying it. Never trust free-text citations without a required,
  checked field.
- **Hosting:** free-tier serverless functions are sufficient for phase 1 traffic
- **No database required for phase 1** unless persistence (saved source documents
  across sessions) turns out to be trivial to add
- **Open source:** public-contribution-ready repo, permissive license (MIT), clear
  separation between the Apps Script UI layer and the extraction/checking backend

## 9. Estimated costs for phase 1

| Item | Cost |
|---|---|
| Google Apps Script (frontend) | Free |
| Sidebar UI | Free |
| AI API usage during testing/early use | roughly ₹500–3,000/month |
| Backend hosting (serverless) | ₹0–2,000/month |
| Domain (if a landing page is added) | ₹800–1,500/year |
| Database | Free initially, not required for MVP |
| **Total to get a working phase 1 MVP live** | **roughly ₹1,000–6,000/month**, scaling with actual usage |

## 10. Initial target users, in priority order

1. BBA/MBA finance students and CFA candidates building practice models
2. Equity research interns
3. Junior analysts at smaller firms without institutional tool budgets
4. Retail investors and professional funds — not the initial focus

## 11. Later phases (context only — not building yet)

- **Phase 2:** Excel/Office add-in; real (licensed) peer/sector comparison data to
  replace static reference ranges; a "thesis challenger" feature
- **Phase 3:** paid tier or API for teams (research desks, smaller funds, coaching
  programs) — the eventual monetization and realistic acquisition angle, which is
  why the backend extraction/checking logic should stay a clean, embeddable core
  rather than tightly coupled to the Apps Script sidebar UI

## 12. Naming note

Working name: **ModelTrace AI**. The name communicates "trace every number, check
every formula, trust the model." Deliberately not named after a feature list (e.g.
"Equity Model Checker") since the differentiated promise is the verification
philosophy, not the feature set.
