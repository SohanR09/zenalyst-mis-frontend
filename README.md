# Zenalyst Mini MIS: dashboard

React 18 + Vite + Tailwind CSS + Recharts. It reads everything from the backend API (`zenalyst-mis-backend`), so it shows exactly the numbers in the output files.

## Run it

```bash
# 1. backend (in zenalyst-mis-backend), once seeded:
npm start                     # API on http://localhost:4000

# 2. dashboard (in this folder)
npm install
npm run dev                   # http://localhost:5173
```

In development Vite forwards `/api` to `http://localhost:4000`, so no CORS setup is needed. If the backend runs elsewhere, copy `.env.example` to `.env` and set `API_PROXY_TARGET`.
Production build: `npm run build` then `npm run preview` (http://localhost:4173, same proxy).

## How it meets the brief

| Brief (section 04, step 5, and "What good looks like") | Where |
| --- | --- |
| One page with a **month filter** | Month selector in the top bar; it stays selected across pages and is kept in the URL (`?month=2026-08`) |
| Shows the **MIS figures** | Dashboard: all nine figures, as exact rupee amounts, with change vs last month |
| A **trend across the three months** | Dashboard trend card: revenue vs expenses, cash (net flow + closing balance), receivables vs payables; selected month highlighted |
| The **list of exceptions** | Dashboard exceptions card (filter by type), plus the full Exceptions page |
| **Same numbers as the output files** | Figures come from `GET /api/dashboard`, which reads the stored run; the download buttons rebuild `matches.csv`, `exceptions.csv` and `mis_summary.json` from the same data. Checked: identical for July, August and September |

## Pages

| Page | What you can do |
| --- | --- |
| **Dashboard** | MIS cards, 3-month trend, top 5 vendors, link mix (exact / fuzzy / review), exceptions with type filter, file downloads (including bank_reconciliation.csv) |
| **Exceptions** | Counts per type with a plain explanation, filter by type, source, month or all months, search, paging, CSV download |
| **Reconciliation** | Every link with its rule, reason, confidence and cash applied; filter by pair, type, rule; search |
| **Invoices (SAP)** | Status at month end (open / part paid / settled), cash due after TDS, cash applied, settled date |
| **Vouchers (Tally)** | The bank book with its SAP and bank link counts and any exception |
| **Bank lines** | Statement with reconciled / unreconciled status and category |
| **Bank reconciliation** (bonus) | Book balance → reconciling items (in books not yet in bank, in bank not yet in books, amount differences) → bank balance, with the check line; groups expand, IDs open the trace panel, CSV / JSON download. A summary strip on the dashboard links to it |
| **Rule engine** (bonus) | The rules file and its compiled rule set (category / reference / flags, in the order they apply), everything flagged instead of guessed (unclear, conflicting, unresolved, unused rules) with example records, and every standard record with the rule that produced each value (hover the C2 / R3 chip). Filter by category, flag, source and month; download standard_records.csv, rules_review.md, rules_compiled.json |
| **Docs** | The documentation from the backend's `docs/` folder, rendered (tables, code, diagrams), with a document list and an "On this page" outline. Loaded only when opened; diagrams draw when scrolled into view |
| **Runs & data quality** | Re-run import + reconciliation with one button (optionally applying the rules file), run history, links per engine pass, import counts (proves no duplicates), data issues, party master with Tally spellings and TDS rates |
| **Trace panel** | Click any ID anywhere, or type one in the top search (`RCT-0417`, `9000045129`, `T26070400053`), to see invoice → voucher → bank line with the reason for every link, the settlement and the original CSV row. `Esc` closes it |

Routes are real URLs (`/exceptions?month=2026-08`). `vercel.json` (Vercel) and `public/_redirects` (Netlify / Cloudflare Pages) serve `index.html` for every path, so a refresh keeps the page. Filters live in the URL, so any view can be bookmarked or shared. Every list has loading, error (with "Try again") and empty states. On a phone, tables turn into labelled cards.

## Screen recording (up to 5 minutes)

1. **0:00** In a terminal: `run --input data --output output` in the backend, then `npm run evaluate` showing 90 / 90 on July.
2. **0:45** Dashboard, July: the nine figures; open `output/mis_summary.json` side by side to show they match.
3. **1:30** Switch the month to August, then September; show the trend chart's three views.
4. **2:15** Click an exception (PMT-1841 duplicate, or PMT-1888 amount mismatch) to open the trace panel and explain the rule.
5. **3:00** Search `9000045129` to walk worked example 1 (invoice → RCT-0417 → bank line, 2% TDS).
6. **3:45** Reconciliation page: filter by rule (e.g. `TB2_MANY_VOUCHERS`) for worked example 2.
7. **4:15** Runs page: press Run now to show "0 new, 0 changed" (no duplicates) and the links per pass.

## Structure

```
src/lib/api.js          every API call in one place
src/lib/state.jsx       selected month, trace panel and filters, kept in the URL
src/lib/useApi.js       data loading hook (keeps old data while reloading, ignores stale answers)
src/lib/format.js       Indian rupee formatting (₹4,96,32,299.00 / ₹4.96 Cr), dates
src/components/         Layout (nav, month picker, search, API status), ui (tables, badges…), charts, TraceDrawer
src/pages/              Dashboard, Exceptions, Matches, Invoices, Vouchers, Bank, Runs, Trace
```
