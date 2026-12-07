# BidWise

BidWise is an offline-capable construction bid comparison tool. It helps organize contractor bid sheets, compare prices, document flags, evaluate scores, record an award and price change orders. The user makes every award decision.

## Use the app

- Open `index.html` in a current desktop or tablet browser. The app has no package installation or server requirement.
- Use **Load demonstration data** to explore the sample project in an isolated workspace.
- Design and save a bid-sheet revision, then download the highlighted Excel sheet (.xlsx) or a CSV for contractors. Contractors fill in only the yellow cells.
- Every bid sheet asks each contractor for a total planned duration (calendar days). BidWise has no engineer's estimate: prices are checked against the median bid and totals against the approved budget.
- Import returned sheets as Excel (.xlsx) or CSV, or type bids by hand. Any bid in the list can be edited (a reason is required and the original values are kept) or removed.
- Open the **Settings** tab to replay the walkthrough, turn field tips on or off, or switch between light and dark mode. Settings stay in this browser and never go into project files.
- Save a `.json` project file as a portable backup. Autosave is kept separately in the current browser.
- Import, comparison, scoring, change-order and report data are processed locally in the browser.
- On the Adjust tab, try what-if quantities and what-if durations (calendar days) with a daily time-related cost ($ per calendar day) to see whether the low bidder changes.
- Use the Report tab to print or download the comparison, flags and scores CSV exports.

## Validation

Run `node tests/run.js` (Node 18 or newer) or open `tests/tests.html` in a browser. Both run spec validation cases 1–35.

## Offline operation

The application scripts, styles and Chart.js dependency are included in this repository. No third-party CDN or service is required to open the local app.

## GitHub Pages deployment

The workflow deploys on pushes to `main`. Before the first deployment, a repository administrator must enable Pages in **Settings → Pages → Build and deployment** and set the source to **GitHub Actions**. The workflow token cannot enable this repository setting. After enabling Pages, run the workflow from the Actions tab or push a new commit. The hosted URL is <https://vannoyparker.github.io/bidwise_comparison_tool/>.

## Validation

Run the shared validation cases with Node.js:

```sh
node tests/run.js
```

Open `tests/tests.html` in a browser to run the same cases there. Each case must pass in both runners. The independent-verification statuses in `spec.md` remain a separate review record.

## Project files

- `spec.md` contains the requirements and validation expectations.
- `prompts.md` records implementation requests and outcomes.
- `data/sample-project.json` contains the sample project data.
