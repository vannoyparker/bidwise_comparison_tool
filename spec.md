# Construction Bid Comparator

## Purpose
Help an estimator or project owner compare contractor bids, spot problems and see what could change which bidder is lowest. The user makes the final decision.

### The problem
When bids come in, someone usually retypes each contractor's prices into a spreadsheet, checks the math by hand and compares the bids to the engineer's estimate. That's slow and easy to get wrong. It also makes it hard to tell how close the ranking really is, whether a low bid hides unbalanced prices, or whether the low bid is the best value.

### Who it's for
- **Main user:** the estimator or project manager comparing bids. This could be at a public agency or private owner comparing contractors, or at a general contractor comparing subcontractors.
- **Readers of the report:** a supervisor, owner or board who needs to see how the bids compare and why.

### What it helps the user do
1. **Get bids in one format:** send every bidder the same sheet, then read the returned sheets in without retyping.
2. **Catch problems early:** math errors, missing prices, prices far from the estimate or the other bids, unbalanced bids, and missing checklist items.
3. **Understand the ranking:** see how far apart the bids are and which leveling, alternates or quantity changes would change the low bidder.
4. **Look beyond price:** weigh schedule, safety and experience alongside price.
5. **Plan after award:** price change orders with the chosen bidder's own unit prices.
6. **Document the comparison:** print a report that shows the numbers and the reasons behind every flag.

### What it is not
A decision aid, not a decision-maker. It does not pick the winner, decide whether a bid is responsive or legally acceptable, or accuse a bidder of anything. A flag means "look closer," not "reject."

### Success looks like
- A typical project (up to 50 items and 10 bidders) goes from returned sheets to a full comparison in under 10 minutes.
- Every total matches a hand calculation (see Validation).
- Every flag says what was found and why.
- Someone who didn't do the comparison can follow it from the printed report alone.

## Workflow
The tabs follow these steps from left to right. The user can go back to any earlier step, and later steps update to match.

1. **Design the sheet** *(Bid Sheet Designer)*
   - User: names the project, then adds items with descriptions, units and quantities, plus the engineer's estimate unit price for each. Chooses extra fields (schedule days, checklist items), writes instructions and sets a bid due date.
   - App: shows a live preview of the sheet contractors will get. The estimate is never shown on it.
   - Done when: every item has a description, unit and quantity greater than 0.

2. **Send the sheet** *(Bid Sheet Designer)*
   - User: downloads the request for bids sheet as a CSV, or prints it, and sends it to contractors by email, outside the app.
   - App: stamps the sheet with its template ID and saves the design in the project.
   - If an addendum changes an item, unit or quantity, the user edits the design and sends the new sheet. It gets a new template ID, and sheets returned on the old one are flagged.

3. **Bring bids in** *(Bid Entry)*
   - User: saves each CSV that contractors email back, then imports it, or types a bid in by hand.
   - App: checks imported sheets against the template ID and layout, and lists each one as accepted, flagged or rejected, with what to fix. Typed bids skip the template check, but still go through the price checks (blank, text and negative values).
   - Done when: at least two bids are in. Rejected sheets can be fixed and imported again.

4. **Compare** *(Compare)*
   - App: calculates the totals and rankings, the difference from the estimate, math errors, warning flags and the unbalanced bid screen. The low bidder is highlighted.
   - User: reviews the flags and their reasons.

5. **Adjust** *(Adjust)*
   - User: applies leveling adjustments and alternates, and tries what-if quantities.
   - App: recalculates the totals and rankings and shows where the low bidder changes. The original bids stay unchanged, so adjustments can be cleared.

6. **Score** *(Scores)*
   - User: enters the schedule, safety and experience inputs, and sets the weights if not using the defaults.
   - App: shows the best-value, completeness and risk scores side by side with price.

7. **Record the award** *(Scores)*
   - User: marks the chosen bidder as awarded. The app never picks one.
   - App: saves the choice and the date in the project and shows them on the report. The chosen bidder doesn't have to be the low bidder or the top scorer.

8. **After award** *(Change Orders, Report)*
   - User: prices change orders against the awarded bid, then prints or exports the report.
   - App: uses the awarded bidder's unit prices and shows the revised contract total.
   - Change orders often come weeks later. The user saves the project file and opens it again when needed.

**At any step:** Save project downloads the `.json` file, and the browser autosaves. The Report tab can print whatever is done so far.

**Shortcut:** Load sample data fills in steps 1–3 with the validation data, for demos and testing.

## Out of Scope
These are things the app does not do. Where the user still has to do something, it says what happens instead.

### Email and bid delivery
The app never connects to email. Email is how sheets travel, but it happens entirely in the user's own email program:

| Step | Inside the app | Outside the app (user's email) |
|---|---|---|
| Sending sheets | Exports the blank request for bids sheet as a CSV file | The user attaches the CSV to an email and sends it to contractors |
| Receiving bids | Imports the filled-in CSV files | Contractors email the filled-in CSV back. The user saves each attachment to their computer, then imports it |

Out of scope:
- Sending, receiving or reading email, or connecting to any email account
- Keeping a contractor contact list or mailing list
- Tracking who received a sheet, who opened it or who replied
- Sending reminders, addenda notices or award notices
- Collecting bids through an online form or portal
- Recording when a bid arrived, or enforcing the bid due date. The due date is printed on the sheet, and the user decides what to do with late bids.

### File types
- Reading bids saved as PDF, Excel (`.xlsx`), scanned or photographed. The returned file must be a CSV. The sheet's instructions tell contractors to keep it as CSV.
- Reading sheets edited into a different layout. These are rejected with a message saying what changed (see File Formats).

### Accounts, storage and teamwork
- Logins, user accounts or a database. Work is saved in a project file and the browser (see Platform and Data).
- More than one person editing at once. Teammates can share the project file, but one person edits at a time.

### Decisions
- Choosing the winner, by AI or otherwise. The user marks the award.
- Deciding whether a bid is responsive, or whether it should be legally rejected.

### After award
- Tracking change order history or approvals. The app prices one change order at a time against the awarded bid.
- Contract documents, payments or project scheduling.

## Platform and Data

### Technology
- Plain HTML, CSS and JavaScript. No framework, no build step and nothing to install to use the app.
- Scripts load with ordinary `<script>` tags, not JavaScript modules, because browsers block modules on pages opened as local files.
- All the math lives in one file with no screen code (`js/calc.js`), so the same code runs in the browser and in the Node tests.

### Folder layout
```
index.html            the app
styles.css            look and print styles
js/calc.js            totals, flags, scores, change orders (no screen code)
js/sheet.js           building and reading bid sheet CSVs
js/storage.js         save, open and autosave
js/app.js             tabs, tables, forms and charts
lib/chart.umd.min.js  Chart.js, a pinned version saved locally (MIT license)
data/sample-project.json   the validation sample data
tests/cases.js        the validation cases, shared by both test runners
tests/tests.html      runs the cases in a browser
tests/run.js          runs the cases in Node: node tests/run.js
```

### Opening the app
- **Local:** download or clone the folder and double-click `index.html`. Works with no internet.
- **Web link:** the same files are published with GitHub Pages from the repo's `main` branch, so the instructor and teammates can open a link without downloading anything.
- Both ways run identical code. GitHub Pages only serves the files. Bid data is never uploaded, even when the app is opened from the link.

### Browsers and devices
- The two latest versions of Chrome, Edge, Firefox and Safari, including Safari on iPad.
- **Laptop/desktop:** designed for screens 1280 px wide and up.
- **Tablet:** works in landscape at 1024 px and up. Buttons and inputs are at least 44 px tall for touch. Wide tables scroll sideways with the item column pinned.
- Phones and portrait tablets will open the app but aren't designed for. A note suggests turning the tablet sideways or using a laptop.

### Privacy and offline use
- The app makes no network requests. Chart.js and every other file come from the project folder.
- Bid data stays on the user's computer, in the project file and the browser's storage.

### Saving and opening projects
- **Save project:** downloads `<project-name>-<YYYY-MM-DD>.json`. This file is the real backup and the way to share work with a teammate.
- **Open project:** pick a `.json` file. The app checks that it's a project file. A file from a newer app version opens with a warning. Anything else is refused with a message.
- **Autosave:** about 1 second after each change, the current project is saved in the browser's local storage. Only the most recent project is kept. On the next visit, the app asks "Restore your last session from \<date, time\>?"
- **Limits to know:**
  - The local-file copy and the GitHub Pages copy keep separate autosaves.
  - Clearing browser data deletes the autosave.
  - Before the tab closes with changes that haven't been saved to a file, the app warns the user.
- **Size:** a 50-item, 10-bidder project is well under 1 MB, far below the browser's storage limit (about 5 MB).

### Testing
- `tests/cases.js` holds validation cases 1–6 and the extra checks (blank prices, negative values, ties).
- **Browser:** open `tests/tests.html` to see pass/fail for every case. Nothing to install.
- **Terminal:** `node tests/run.js` runs the same cases (Node 18 or newer). It exits with an error if any case fails.
- Per AGENTS.md, the tests are rerun after every change, and failing work is not pushed.

## Inputs
### Before bidding
- Currency: USD only, using the money precision in `Rules and Assumptions`.
- Project name: text field, 1-100 characters, no default.
- Bid due date: calendar picker, no default.
- Instructions to contractors: multiline text field, no default.
- Item description: text field, 1-100 characters, no default.
- Unit: dropdown using the US-customary unit list in `Rules and Assumptions`; no default. Quantity precision for each unit still needs to be defined.
- Quantity: number box, 0 or greater, blank until entered; allow decimals when supported by the selected unit. Zero is allowed in Inputs, although the Workflow's sheet-design completion condition requires quantities greater than 0; reconcile this mismatch.
- Engineer's estimate unit price: nonnegative amount in USD, number box, blank until entered, with no product-defined upper limit. Reject negative prices.
- Extra fields: owner-defined metadata, with a 1-100 character label and a type selected from text, number, Yes/No, or date. Default type is text; values start blank. Use a matching text field, number box, dropdown, or date picker. Numeric custom fields may have a per-field minimum and maximum; otherwise, use supported numeric precision. Contractors cannot edit custom fields under the existing sheet-reading rule.
- Approved project budget: separate from the engineer's estimate; nonnegative total in USD, number box, blank until entered, with no product-defined upper limit.

### After bidding
- Bidder count: integer number box, minimum 1 with no fixed upper limit; start with 3 bidders. Each bidder has a name in a 1-100 character text field, blank until entered.
- Each bidder's unit prices and submitted total: nonnegative amounts in USD, number boxes, blank until entered; no product-defined upper limit. Reject negative prices; allow and flag a $0 bid price as specified in `Rules and Assumptions`.
- CSV file import: choose a returned CSV with a file picker; no file is selected by default. Typed entry is also available.
- Leveling adjustment: signed amount by bidder and bid item, number box, default $0, with no product-defined upper limit.
- Alternates: description, unit, quantity, estimate and bidder prices use the bid-item fields above. Choose whether to include each alternate with an Include/Exclude dropdown, default Exclude.
- Quantity changes: signed change to an item's quantity, number box, default 0, with unit-appropriate decimals. The resulting quantity must not be negative.
- Checklist: signature, bid bond, addenda and qualifications each have a Yes/No dropdown and an optional comments text field. Leave each answer blank until entered.
- Schedule: proposed duration in calendar days, integer number box from 0 to 3,650, blank until entered.
- Safety and experience: number boxes from 0 to 100 points, blank until entered.
- Scoring weights: editable number boxes from 0% to 100%, defaulting to price 60%, schedule 20%, safety 10% and experience 10%. The weights must total 100%.
- Awarded bidder: dropdown containing the bidders already entered; no default. Leave blank until the user selects one; it may remain blank if the project has not been awarded.
- Award date: calendar picker with no default. Leave blank until the contract is awarded; it may remain blank if the project has not been awarded.
- Change order quantity changes: use the existing-item quantity-change field above.
- Change order new work: add itemized lines with a description, unit, quantity and unit cost using the bid-item fields above.
- Change order markup and bond rate: number boxes from 0% to 100%, default 0%.
- Change order added days: integer number box from 0 to 3,650 days, default 0.
- Change order daily cost: nonnegative amount per day in USD, number box, default $0, with no product-defined upper limit.

## Processing
### Before bidding
- **Bid sheet template:** build a fixed-layout sheet from the user's design, with locked item, unit and quantity columns and blank cells for contractors to fill in. Each sheet carries a template ID.

### After bidding
- **Sheet reading:** check that a returned sheet matches the template ID and layout. Reject a sheet that doesn't match, or flag the cells that don't, and say what to fix. Contractors can only enter prices, schedule days and checklist answers.
- **Totals:** quantity x unit price for each item, added up and ranked from low to high
- **Math errors:** compare submitted and calculated totals
- **Estimate comparison:** percent above or below the engineer's estimate
- **Flags:** missing prices, and prices more than 25% above or below the estimate or the median bid price
- **Unbalanced bid screen:** flag a bid with prices both more than 25% above and more than 25% below the estimate
- **Leveling, alternates and what-if:** recalculate totals and rankings, and find where the low bidder changes
- **Best-value score:** weigh price (60%), schedule (20%), safety (10%) and experience (10%)
- **Change order cost:** quantity changes at bid prices, plus marked-up new work, time costs and bond
- **Completeness score (0-100):** based on priced items and checklist
- **Risk score (0-100):** based on math errors, missing items, unusual prices and difference from the estimate

## Outputs
### Before bidding
- Request for bids sheet, downloaded as a CSV (and optionally printable) to send to contractors, with instructions and a bid due date

### After bidding
- Import results showing which returned sheets were accepted, and any errors
- Bid comparison table with totals and rankings
- Warning flags with reasons
- Best-value, completeness and risk scores
- Change order breakdown and revised contract totals
- Charts
- Printable summary report (including the awarded bidder and the date) and CSV export

## File Formats
**Request for bids sheet (CSV)**, one per bidder:
- Header rows: Template ID, Project name, Bid due date, Instructions, and blanks for Bidder name and Date. The instructions tell contractors to fill in only the open cells, keep the file as CSV, and email it back by the due date.
- Item table columns: Item No. | Description | Unit | Quantity | Unit Price ($) | Amount ($). The first four are locked. The contractor fills in the last two.
- A Total Bid ($) row, filled in by the contractor.
- Extra field rows: Schedule (calendar days), then each checklist item answered Yes/No.
- The engineer's estimate is **never** put on the sheet sent to contractors.

**Template ID:** made up of the project short name, the date and a short check code calculated from the locked columns (for example `RFB-PAVING-20261202-7K3Q`). If an item, unit or quantity changes, the check code no longer matches, so the edit is caught even if the ID was copied.

**Import rules:** the template ID and layout must match. Prices can include `$` and commas. A blank price counts as missing. Text in a price cell is an error. The import results name the file, row and column of every problem.

**Project file (.json):** includes the app version, sheet design and its revision history (template IDs), bids, adjustments, scoring weights, the award and change orders.

**Exports:** a comparison CSV with one row per item, columns for each bidder and the estimate, and a totals row. The summary report prints through the browser, including to PDF.

## Rules and Assumptions
- **Units:** US customary only. Unit list: LS, EA, LF, SF, SY, CY, TON, GAL, LB, HR, DAY, MO.
- **Money:** US dollars. Calculations run at full precision and are rounded only for display: unit prices to cents, totals to whole dollars, percentages to one decimal place.
- **Labels:** every number shown has a unit, `$` or `%`.
- **Blanks:** a blank price is missing. It is never treated as $0.
- **Zero and negative:** a $0 price is allowed but flagged. Negative prices and quantities are rejected.
- **Ties:** equal totals share a rank, and the next rank is skipped (1, 1, 3).
- **Flags:** the 25% threshold is compared against both the engineer's estimate and the median bid price for that item.
- **Weights:** best-value weights must add up to 100%. The defaults are 60/20/10/10.
- **Scores:** for completeness, higher is better. For risk, higher is worse. Both are labeled that way on screen.
- **Decisions:** the app never picks a winner and never says a bid must be legally rejected.

## Look and Feel
- Clean, professional single-page web app
- Tabs: Bid Sheet Designer, Bid Entry, Compare, Adjust, Scores, Change Orders and Report
- Bid Sheet Designer is the first tab, with a live preview of the sheet
- A small **Glossary** button in the header opens a side panel without leaving the current tab. Terms: bid item, lump sum (LS), unit price, amount (extended price), engineer's estimate, low bidder, leveling, alternate, unbalanced bid, bid bond, addenda, change order, markup.
- Easy-to-read tables with labeled units and dollar amounts
- Low bidder highlighted
- Warnings shown with both color and text
- A button to load sample data

## Validation
Sample data (made up). Confirm the expected values by hand and add a trusted source.

| Item | Unit | Qty | Estimate | Alpha | Bravo | Charlie |
|---|---|---|---|---|---|---|
| Mobilization | LS | 1 | $20,000 | $18,000 | $25,000 | $22,000 |
| Excavation | CY | 1,000 | $12 | $11 | $14 | $17 |
| Aggregate base | TON | 500 | $30 | $29 | $31 | $28 |
| Asphalt paving | TON | 800 | $100 | $105 | $92 | $102 |

1. **Ranking:** Alpha $127,500, then Bravo $128,100, then Charlie $134,600. The estimate is $127,000.
2. **Math error:** if Charlie submits $133,600, flag a $1,000 difference.
3. **What-if:** Alpha and Bravo tie at about 846.15 tons of asphalt. Above that, Bravo is lowest.
4. **Change order:** for Alpha, add 200 CY of excavation, $5,000 of new work at 15% markup, 3 days at $500 per day and a 2% bond on the whole change. The change order is $9,639, and the revised contract is $137,139.
5. **Bid sheet round trip:** design a sheet, fill it in with the sample prices, and import it. The results should match case 1.
6. **Bad sheet:** a sheet with a changed quantity, a missing column or text in a price cell should be rejected or flagged with a clear message.

Also check that blank prices are flagged, negative bid prices and quantities are rejected, and tied bids share a rank.

## Sources
- *To be confirmed:* FHWA, *Guidelines on Preparing Engineer's Estimate, Bid Reviews and Evaluation* (2004), for unbalanced bid and bid review practice.
- Course materials for CCE 220.
- A hand-check spreadsheet of the validation cases, kept in the repo.
- Chart.js (chartjs.org), MIT license, version recorded in `lib/`.

## Open Questions
1. How are price, schedule, safety and experience each turned into 0–100 before weighting for best value? This formula is missing.
2. Which items, and how many points each, make up the completeness and risk scores?
3. Can the user change the 25% thresholds?
4. How big must a math error be before it's flagged? Proposed: $1 or more, to ignore rounding.
5. Which trusted source will confirm the validation numbers?
