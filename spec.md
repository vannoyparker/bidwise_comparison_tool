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
- `tests/cases.js` holds validation cases 1–7 and the extra checks (blank prices, negative values, ties).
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
- Flag threshold: number box from 5% to 50%, default 25%.
- Scoring weights: editable number boxes from 0% to 100%, defaulting to price 60%, schedule 20%, safety 10% and experience 10%. The weights must total 100%.
- Awarded bidder: dropdown containing the bidders already entered; no default. Leave blank until the user selects one; it may remain blank if the project has not been awarded.
- Award date: calendar picker with no default. Leave blank until the contract is awarded; it may remain blank if the project has not been awarded.
- Reason for award: multiline text field, 1–1,000 characters, required when an awarded bidder is selected.
- Flag note: optional text field, up to 500 characters, one per flag.
- Change order quantity changes: use the existing-item quantity-change field above.
- Change order new work: add itemized lines with a description, unit, quantity and unit cost using the bid-item fields above.
- Change order markup and bond rate: number boxes from 0% to 100%, default 0%.
- Change order added days: integer number box from 0 to 3,650 days, default 0.
- Change order daily cost: nonnegative amount per day in USD, number box, default $0, with no product-defined upper limit.

## Processing
In the formulas below, *T* is the flag threshold (default 25%, adjustable from 5% to 50%). "More than" means strictly more, so a price exactly 25% above the estimate is not flagged.

### Before bidding

#### Bid sheet template
- Builds the request for bids sheet from the design, in the layout set out in File Formats: header rows, item rows, a Total Bid ($) row, then the extra field rows.
- Item No., Description, Unit and Quantity are locked. Unit Price ($), Amount ($), Total Bid ($), schedule days and checklist answers are left blank for the contractor.
- **Template ID:** `RFB-<SHORT NAME>-<YYYYMMDD>-<check code>`. The 4-character check code is calculated from every item's number, description, unit and quantity, in order. The same design always gives the same code, and any change to those columns gives a new one.
- **Revisions:** after an addendum, the revised design gets a new template ID. Earlier IDs are kept in the project's revision history.

### After bidding

#### Sheet reading
Each imported CSV goes through these checks in order:
1. **Read the file:** standard CSV with commas and quoted text. A CSV saved from Excel is fine.
2. **Template ID:**
   - Missing or unknown ID: **rejected**.
   - An ID from an earlier revision: **flagged** as "This sheet is from an earlier revision (addendum)."
3. **Layout:** the columns, the item rows and the extra field rows must match the design. A missing or extra column or row is **rejected**.
4. **Locked cells:** Item No., Description, Unit and Quantity must match the design, ignoring extra spaces. A changed locked cell is **rejected**, because the bid would be for different work.
5. **Contractor cells:**
   - Prices can include `$`, commas and spaces.
   - Blank: missing.
   - Text, or a negative number (including one in parentheses): **flagged**, and the cell is treated as missing.
6. **Bidder name:**
   - Blank: flagged, and the user is asked to type it.
   - Same name as a bid already imported: the user chooses to replace that bid or keep both.

| Result | Meaning |
|---|---|
| **Accepted** | Imported with no problems |
| **Flagged** | Imported, with the problem cells marked |
| **Rejected** | Not imported |

Every problem lists the file, row, column, what's wrong and how to fix it. Typed-in bids skip steps 1–4.

#### Totals and ranking
- **Item amount** = quantity × unit price, calculated by the app.
- **Calculated total** = the sum of the item amounts for the base bid. Alternates are added only when included (see Leveling, alternates and what-if).
- Rankings use the calculated total, never the submitted total.
- **Ranking:** bids are ranked from lowest to highest. Totals within half a cent of each other tie and share a rank, and the next rank is skipped (1, 1, 3).
- **Incomplete bids:** a bid with any missing price is labeled "Incomplete: total leaves out N items." It is listed below the complete bids and not ranked, because its total is too low.

#### Math errors
- **Item level:** if the contractor filled in an Amount, the app compares it with quantity × unit price. A difference of $1.00 or more is flagged. The app uses the unit price, and the flag shows both numbers so the user can decide.
- **Total level:** the submitted Total Bid ($) is compared with the calculated total. A difference of $1.00 or more is flagged with the amount and direction, for example "Submitted $133,600 is $1,000 less than the calculated $134,600."
- Differences under $1.00 are treated as rounding.
- A blank submitted total is flagged as missing, not as a math error.

#### Estimate comparison
- **Per bid:** difference = calculated total − estimate total, shown in $ and as % of the estimate total, to 1 decimal place, with "above" or "below".
- **Per item:** the same comparison using the unit prices.
- An item with no estimate price is left out of the estimate total, and a note says so.
- **Budget:** if an approved project budget is entered, each bid is also shown $ and % over or under that budget.

#### Flags
Each item in each bid is checked:

| Flag | Rule | Example message |
|---|---|---|
| Missing price | Unit price blank, or treated as missing | "Asphalt paving: no unit price" |
| Zero price | Unit price is $0.00 | "Mobilization: $0.00 LS. Confirm with bidder." |
| Far from the estimate | \|price − estimate\| ÷ estimate is more than *T* | "Excavation: $17.00/CY is 41.7% above the estimate of $12.00/CY" |
| Far from the other bids | \|price − median\| ÷ median is more than *T* | "Mobilization: $9,000.00 LS is 59.1% below the median bid of $22,000.00" |

- **Median:** the median of every bidder's unit price for that item, this bidder included. It is used only when at least 3 bidders priced the item. Otherwise the check is skipped and a note says why.
- An item with no estimate price skips the estimate check.

#### Unbalanced bid screen
- A bid is flagged "Possibly unbalanced" if it has at least one item more than *T* above the estimate **and** at least one item more than *T* below it.
- The flag lists the high and low items with their percentages.
- This is a math screen only. It does not decide whether a bid is materially unbalanced. The user does.

#### Leveling, alternates and what-if
- **Leveling:** the signed $ adjustment the user enters for a bidder's item is added to that item's amount.
- **Alternates:** each alternate's amount (quantity × the bidder's alternate unit price) is added only when that alternate is set to Include.
- **Adjusted total** = calculated total + leveling adjustments + included alternates. Original and adjusted totals and ranks are shown side by side. Clearing all adjustments returns to the original bids.
- **What-if quantities:** the user changes one or more item quantities, and every total and rank updates right away. Original quantities are kept.
- **Low bidder crossover:** for a chosen item, the app finds every quantity from 0 up where the low bidder changes.
  - For each pair of bidders A and B: *q* = (B's total without the item − A's total without the item) ÷ (A's unit price − B's unit price).
  - It lists the quantities, in order, where the lowest total switches, rounded to 2 decimals, with the unit. Example: "Asphalt paving: Alpha is lowest up to 846.15 TON, Bravo above that."
  - If the bidders' unit prices for the item are equal, there is no crossover for that pair.

#### Best-value score (0–100, higher is better)
Each factor is first turned into 0–100 points, then weighted:

| Factor | Points | Default weight |
|---|---|---|
| Price | 100 × lowest adjusted total ÷ this bid's adjusted total | 60% |
| Schedule | 100 × shortest schedule (days) ÷ this bid's schedule (days) | 20% |
| Safety | The 0–100 score the user entered | 10% |
| Experience | The 0–100 score the user entered | 10% |

- **Best value** = sum of weight × points, shown to 1 decimal place, with each factor's points shown beside it.
- A blank schedule, safety or experience value scores 0 points for that factor and is flagged. A schedule of 0 days can't be scored and is flagged.
- The lowest adjusted total and shortest schedule come from complete bids only. Incomplete bids are scored but labeled "Incomplete."

#### Completeness score (0–100, higher is better)
- **Completeness** = 70 × (items priced ÷ total items) + 30 × (checklist items answered Yes ÷ total checklist items), rounded to a whole number.
- A $0.00 price counts as priced. A blank checklist answer counts as not Yes.
- If the design has no checklist items, the full 100 points come from items priced.

#### Risk score (0–100, higher is worse)
Points are added for each problem, up to 100:

| Problem | Points |
|---|---|
| Math error in the total ($1.00 or more) | 25 |
| Missing price | 10 each, up to 30 |
| Item flagged as far from the estimate or the other bids (counted once per item) | 5 each, up to 20 |
| Possibly unbalanced | 15 |
| Calculated total more than 10% above or below the estimate total | 10 |

The breakdown is shown with the score, so the user can see where every point came from.

#### Change order cost
Priced against the awarded bid. Until a bidder is awarded, the Change Orders tab asks the user to record the award first.

| Part | Formula |
|---|---|
| Quantity changes | Sum of (quantity change × awarded unit price). Decreases give credits. |
| New work | Sum of (quantity × unit cost) × (1 + markup %). Markup applies only to new work, since bid prices already include it. |
| Time | Added days × daily cost |
| Subtotal | Quantity changes + new work + time |
| Bond | Bond rate × subtotal. No bond on a credit (subtotal below $0). |
| **Change order total** | Subtotal + bond |
| **Revised contract** | Awarded bid's adjusted total + change order total |

Example (validation case 4):
- Quantity changes: 200 CY × $11.00 = $2,200
- New work: $5,000 × 1.15 = $5,750
- Time: 3 days × $500 = $1,500
- Subtotal: $9,450. Bond: 2% × $9,450 = $189
- Change order total: **$9,639**. Revised contract: $127,500 + $9,639 = **$137,139**

## Outputs
Every number shown or exported carries its unit, `$` or `%` (see Rules and Assumptions).

### Before bidding
- **Request for bids sheet** *(Bid Sheet Designer)*: a CSV download named `<project>-RFB-<template ID>.csv`, laid out as in File Formats. **Print sheet** prints the same sheet on letter-size paper. The engineer's estimate is never included.

### After bidding

#### Import results *(Bid Entry)*
- Summary line, for example "3 accepted, 1 flagged, 1 rejected."
- Table: File | Bidder | Result (Accepted, Flagged or Rejected) | Problems (row, column, what's wrong, how to fix it).

#### Bid comparison table *(Compare)*
- **One row per item:** Item No., Description, Unit, Quantity, then Estimate Unit Price ($/unit) and Amount ($), then each bidder's Unit Price ($/unit) and Amount ($).
- **Footer rows:** Calculated Total ($), Submitted Total ($), Math Error ($), vs. Estimate (% above or below) and Rank.
- **Highlighting:**
  - The low bidder's column is highlighted.
  - Flagged cells get a color **and** an icon. Hovering over or tapping a cell shows the flag message.
  - Incomplete bids sit on the right and are labeled "Incomplete."
- **Adjust tab:** original and adjusted totals and ranks side by side, plus the low bidder crossover list.

#### Warning flags list *(Compare)*
- One line per flag: Bidder | Item | Flag type | Message | Note.
- Can be filtered by bidder and by flag type.
- The user can add an optional note to any flag, for example "Called bidder, price confirmed." Notes print on the report.

#### Scores *(Scores)*
- One row per bidder:
  - Price, schedule, safety and experience points, and the best-value score
  - Completeness score
  - Risk score, with its breakdown
- Column labels say "higher is better" or "higher is worse."
- The weights and the flag threshold in use are shown above the table.

#### Award *(Scores)*
- Shows the awarded bidder, the award date and the **reason for award**. The reason is required when marking the award.
- If the awarded bidder is not the low bidder or the top best-value score, a plain note says so, for example "Awarded bidder is ranked 2 on price." It is a fact, not a warning.

#### Change order breakdown *(Change Orders)*
- A table with each part: quantity changes, new work with markup, time, subtotal, bond and the change order total.
- Below it: original contract ($), change order ($), revised contract ($), and the change as % of the original contract.

#### Charts
| Chart | Tab | Shows |
|---|---|---|
| Bid totals vs. estimate | Compare | A bar for each bidder's adjusted total ($), with lines at the estimate total and the budget (if entered). The low bidder is in the highlight color. |
| Item % from estimate | Compare | A grid of items × bidders, each cell colored by % above or below the estimate. Cells over the threshold are outlined and labeled with their %. |
| What-if crossover | Adjust | Each bidder's total ($) as one item's quantity changes, with crossover points marked and labeled (for example "846.15 TON"). |
| Best-value breakdown | Scores | A stacked bar per bidder showing points from price, schedule, safety and experience. |

- Every chart has a title, axis labels with units, a legend and value labels.
- Color is never the only signal: each chart also uses labels or patterns.
- The item % grid is a colored table, not a Chart.js chart.

#### Printed report *(Report)*
- **Paper:** letter size, landscape, 0.5 in margins.
- **On every page:** a header with the project name, template ID and print date. A footer with "Page X of Y" and "The award decision was made by the user, not the app."
- **Page 1 — Summary:**
  - The project, bid due date, estimate total, budget and number of bids.
  - One row per bidder: adjusted total ($), vs. estimate (%), rank, best value, completeness, risk and flag count.
  - The award and its reason.
  - The threshold and weights used.
  - The bid totals chart.
- **Detail pages:**
  1. Item comparison table
  2. All flags, with the user's notes
  3. Adjustments (leveling, alternates and what-if), with the crossover chart
  4. Scores and breakdowns, with the best-value chart
  5. Item % from estimate grid
  6. Change orders (if any)
  7. Import results and the sheet's revision history
- The report prints whatever is done so far. Unfinished sections say "Not completed yet."

#### CSV exports *(Report)*
| File | Rows | Columns |
|---|---|---|
| `<project>-comparison.csv` | One per item, then total rows | Item No., Description, Unit, Quantity, Estimate Unit Price ($), Estimate Amount ($), then `<Bidder> Unit Price ($)` and `<Bidder> Amount ($)` for each bidder. Total rows: Calculated Total ($), Submitted Total ($), Math Error ($), vs. Estimate (%), Rank |
| `<project>-flags.csv` | One per flag | Bidder, Item No., Item, Flag Type, Value, Compared To, Difference (%), Message, Note |
| `<project>-scores.csv` | One per bidder | Bidder, Adjusted Total ($), Schedule (days), Price Points, Schedule Points, Safety Points, Experience Points, Best Value, Completeness, Risk, Risk Breakdown, Awarded (Yes/No) |

- Numbers are written as plain numbers, without `$` or commas, so Excel can calculate with them. The unit goes in the column header.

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

**Exports:** see Outputs: CSV exports and Printed report.

## Rules and Assumptions
- **Units:** US customary only. Unit list: LS, EA, LF, SF, SY, CY, TON, GAL, LB, HR, DAY, MO.
- **Money:** US dollars. Calculations run at full precision and are rounded only for display: unit prices to cents, totals to whole dollars, percentages to one decimal place.
- **Labels:** every number shown has a unit, `$` or `%`.
- **Blanks:** a blank price is missing. It is never treated as $0.
- **Zero and negative:** a $0 price is allowed but flagged. Negative prices and quantities are rejected.
- **Ties:** equal totals share a rank, and the next rank is skipped (1, 1, 3).
- **Flags:** the threshold defaults to 25% and can be set from 5% to 50%. It is compared against both the engineer's estimate and the median bid price for that item. The threshold in use is saved in the project and printed on the report.
- **Math errors:** differences under $1.00 are treated as rounding. When a unit price and its amount disagree, the app uses the unit price and flags the difference.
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
7. **Flags and scores (threshold 25%):**
   - Only Charlie's excavation is flagged: $17.00/CY is 41.7% above the $12.00/CY estimate. It is 21.4% above the $14.00/CY median, so the median check doesn't flag it.
   - No bid is possibly unbalanced.
   - Totals vs. the estimate: Alpha 0.4% above, Bravo 0.9% above, Charlie 6.0% above.
   - Price points: Alpha 100.0, Bravo 99.5, Charlie 94.7.
   - Risk: Alpha 0, Bravo 0, Charlie 5. Charlie's risk is 30 with the case 2 math error.
   - Completeness: 100 for every bid, when all checklist items are Yes.

Also check that blank prices are flagged, negative bid prices and quantities are rejected, and tied bids share a rank.

## Sources
- *To be confirmed:* FHWA, *Guidelines on Preparing Engineer's Estimate, Bid Reviews and Evaluation* (2004), for unbalanced bid and bid review practice.
- Course materials for CCE 220.
- A hand-check spreadsheet of the validation cases, kept in the repo.
- Chart.js (chartjs.org), MIT license, version recorded in `lib/`.

## Open Questions
1. Which trusted source will confirm the validation numbers?
