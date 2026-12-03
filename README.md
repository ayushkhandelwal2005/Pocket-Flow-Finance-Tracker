# Pocket Flow — Personal Finance Tracker

A static, browser-only Personal Finance Tracker inspired by Moneta, pre-configured for **India (INR ₹)**, **multi-account tracking**, **Sand** theme (with Sage, Ocean, Lavender, and Midnight themes), and **Allowance / Family Support + Investment Returns** income sources.

## Features
- **Overview Dashboard**: Net cash flow, total income, total expenses, savings rate, monthly income vs expense chart, category breakdown chart, budget progress, recent transactions, and dynamic spending observations across 5 date windows (`This month`, `Last 30 days`, `This quarter`, `This year`, `All time`).
- **Transactions & Multi-Account Transfers**: Add income, expenses, and transfers (transfers never inflate income or expenses), search/filter, reclassify categories, delete, and export CSV.
- **CSV Statement Import Wizard**: Upload any bank CSV via PapaParse, map arbitrary columns (`Date`, `Description`, `Debit`, `Credit`, `Amount`, `Balance`, `Reference Number`, `Account Name`), validate dates & amounts, detect duplicates, inspect skipped rows, and auto-categorize via merchant rules.
- **Financial Analytics**: 5 interactive Chart.js visualizations powered strictly by actual ledger records.
- **Budget Management**: Monthly category limits with automatic updates, utilisation percentages, and overspending indicators.
- **Spending Insights**: Heuristic recurring payment detection (`Likely` vs `Possible`) and statistical unusual spending flags.
- **AI Financial Analyst**: Built-in local financial Q&A engine (no API key required) plus optional browser-direct OpenAI, xAI Grok, and Google Gemini integration (API key kept in tab memory only; only aggregated summaries sent).
- **Data Management**: JSON backup export/restore, full CSV export, PDF & TXT monthly reports (jsPDF), and workspace reset.

## Run Locally
1. Open `index.html` directly in any modern browser, **or** serve locally:
   ```bash
   python3 -m http.server 8080
   ```
   Then visit `http://localhost:8080`.
2. Run automated unit tests (requires Node.js 18+):
   ```bash
   node tests/test_logic.js
   ```

## Deploy on GitHub Pages
1. Push the contents of this folder (`index.html`, `styles.css`, `app.js`, `sample-transactions.csv`, `README.md`, `tests/`) to a GitHub repository.
2. Go to **Settings → Pages → Build and deployment → Source: Deploy from a branch** (`main` / `/ (root)`).
3. Save and open the published `https://<username>.github.io/<repo>/` URL. No build step or backend credentials required.

## Storage & Privacy Limitations
- All transactions, budgets, categories, and settings are stored in browser `localStorage` (unencrypted, single-browser, no automatic cross-device sync).
- No direct bank connections or real user authentication exist in this static edition.
- Exported JSON backups are unencrypted—store them privately.
- Optional AI provider API keys are held in tab memory only and cleared on refresh/close.
- Future multi-device sync requires a separately hosted backend and authenticated database.
