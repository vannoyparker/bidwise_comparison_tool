# Construction Bid Comparator

## Purpose
Help an estimator or project owner compare contractor bids, spot problems and see what could change which bidder is lowest. The user makes the final decision.

### The problem
When bids come in, someone usually retypes each contractor's prices into a spreadsheet, checks the math by hand and compares the bids to each other and to the budget. That's slow and easy to get wrong. It also makes it hard to tell how close the ranking really is, whether a low bid hides unbalanced prices, or whether the low bid is the best value.

### Who it's for
- **Main user:** the estimator or project manager comparing bids. This could be at a public agency or private owner comparing contractors, or at a general contractor comparing subcontractors.
- **Readers of the report:** a supervisor, owner or board who needs to see how the bids compare and why.

### What it helps the user do
1. **Get bids in one format:** send every bidder the same sheet, then read the returned sheets in without retyping.
2. **Catch problems early:** math errors, missing prices, prices far from the other bids, unbalanced bids, and missing checklist items.
3. **Understand the ranking:** see how far apart the bids are and which leveling, alternates, quantity changes or duration changes would change the low bidder.
4. **Look beyond price:** weigh each bidder's total planned duration, safety and experience alongside price.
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
   - User: names the project, then adds base items and optional alternates with descriptions, units and quantities. Adds checklist items, writes instructions and sets a bid due date. Owner-defined custom metadata stays project-only.
   - App: shows a live preview of the sheet contractors will get. Every sheet includes one **Total planned duration (calendar days)** row that each contractor fills in; the user does not design it. BidWise has no engineer's estimate field. Project-only custom metadata is not included in the CSV or its Template ID check code.
   - Done when: every base item and designed alternate has a description, unit and quantity greater than 0.

2. **Send the sheet** *(Bid Sheet Designer)*
   - User: downloads the request for bids sheet as a highlighted Excel workbook (.xlsx, recommended) or a CSV, or prints it, and sends it to contractors by email, outside the app.
   - App: stamps the sheet with its template ID and saves the design and its UTC creation date in the project snapshot. Re-downloading the same revision retains its date and ID.
   - If an addendum changes any immutable field in the contractor-facing sheet, including project name, bid due date, instructions, item or alternate number, description, unit, quantity or checklist definitions, the user edits the design and sends a new sheet. The new design gets a new template ID and a saved revision snapshot. Changes to project-only custom metadata or the budget do not change the contractor sheet or Template ID.
   - Sheets returned on an older revision may be imported after validation against that revision's snapshot. They are flagged as outdated, and the user must review the differences and explicitly confirm before they are included in current comparisons.

3. **Bring bids in** *(Bid Entry)*
   - User: saves each .xlsx or CSV sheet that contractors email back, then imports it, or types a bid in by hand. Any bid in the list can be edited (with a required reason) or removed.
   - App: checks imported sheets against the template ID, layout and saved revision snapshot, and lists each one as accepted, flagged or rejected, with what to fix. A known older revision is flagged and excluded from current comparisons until the user reviews its differences and explicitly confirms inclusion. A changed immutable field is rejected with the exact differences.
   - For an older revision, base items and alternates match automatically only when their number, description, unit and quantity are unchanged. Changed, deleted or unmatched rows are shown for manual review. Their old prices are retained as historical data but never mapped into current comparisons; a current item or alternate without an unchanged match has a missing price until the user enters a current-revision price.
   - The app detects identical file contents for the same bidder and project and asks whether to replace the existing bid or keep both. Typed bids skip CSV layout checks but still go through price and quantity checks.
   - Done when: at least two bids are eligible for comparison. Outdated bids do not count until reviewed and explicitly included. Rejected sheets can be fixed and imported again.

4. **Compare** *(Compare)*
   - App: calculates totals and rankings, budget differences, math errors, warning flags and the unbalanced bid screen using eligible bids only. Outdated bids are excluded until explicitly included after review. For an included outdated bid, the original submitted total and current matched-items subtotal are displayed separately and are not used as a complete current-scope rank. Highlight only the lowest eligible, complete, comparable current-revision bid; highlight ties equally, and never highlight outdated or incomplete bids as low bidders.
   - User: reviews the flags and their reasons.

5. **Adjust** *(Adjust)*
   - User: applies leveling adjustments and alternates, and tries what-if quantities and what-if durations (calendar days) with a daily time-related cost ($ per calendar day).
   - App: recalculates the totals and rankings and shows where the low bidder changes. The original bids stay unchanged, so adjustments can be cleared.

6. **Score** *(Scores)*
   - User: enters the safety and experience inputs, and sets the weights if not using the defaults.
   - App: takes each bid's total planned duration from its bid sheet (shown read-only; it is changed only with Edit on Bid Entry) and shows the best-value, completeness and risk scores side by side with price for eligible bids. A partial best-value score uses only valid factors with their weights renormalized to 100%, identifies omitted factors, and is not ranked or used for award comparisons. Outdated bids are excluded until explicitly included after review.

7. **Record the award** *(Scores)*
   - User: marks the chosen bidder as awarded. The app never picks one.
   - App: offers only eligible bidders for selection, saves the choice and date in the project and shows them on the report. The chosen bidder doesn't have to be the low bidder or the top scorer; a partial best-value score is not used as an award comparison.

8. **After award** *(Change Orders, Report)*
   - User: prices change orders against an eligible awarded bid, then prints or exports the report.
   - App: uses the awarded bidder's eligible unit prices and shows the revised contract total. An outdated bid cannot be selected for an award or used for a change order until reviewed and explicitly included.
   - Change orders often come weeks later. The user saves the project file and opens it again when needed.

**At any step:** Save project downloads the `.json` file, and the browser autosaves. The Report tab can print whatever is done so far.

**Shortcut:** Load demonstration data opens a clearly labeled, isolated demo workspace using the validation data. It does not merge with or overwrite a real project or its autosave. The demo can be reset or cleared independently, and returning to the real project preserves its information.

## Out of Scope
These are things the app does not do. Where the user still has to do something, it says what happens instead.

### Email and bid delivery
The app never connects to email. Email is how sheets travel, but it happens entirely in the user's own email program:

| Step | Inside the app | Outside the app (user's email) |
|---|---|---|
| Sending sheets | Exports the blank request for bids sheet as a highlighted .xlsx workbook or a CSV file | The user attaches the file to an email and sends it to contractors |
| Receiving bids | Imports the filled-in .xlsx or CSV files | Contractors email the filled-in file back. The user saves each attachment to their computer, then imports it |

Out of scope:
- Sending, receiving or reading email, or connecting to any email account
- Keeping a contractor contact list or mailing list
- Tracking who received a sheet, who opened it or who replied
- Sending reminders, addenda notices or award notices
- Collecting bids through an online form or portal
- Recording when a bid arrived, or enforcing the bid due date. The due date is printed on the sheet, and the user decides what to do with late bids.

### File types
- Reading bids saved as PDF, older Excel (`.xls`), Numbers or OpenDocument files, scanned or photographed. The returned file must be the app's `.xlsx` workbook or a CSV. The sheet's instructions tell contractors to keep one of those two formats.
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
js/sheet.js           building and reading bid sheet CSVs, bid edits and removal
js/xlsx.js            writing and reading the highlighted .xlsx bid sheet (no library)
js/storage.js         save, open and autosave
js/exports.js         CSV exports
js/help.js            walkthrough, field tips and app settings (theme)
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
- The layout responds to available screen width. Phones and portrait tablets can open it but are not the primary design target; wide tables scroll horizontally, and a note suggests landscape orientation or a laptop for comparison work.

### Privacy and offline use
- The app makes no network requests. Chart.js and every other file come from the project folder.
- Bid data stays on the user's computer, in the project file and the browser's storage.

### Saving and opening projects
- **Save project:** downloads `<project-name>-<YYYY-MM-DD>.json`. This file is the real backup and the way to share work with a teammate.
- **Saved contents:** include app, schema and calculation-rules versions; full historical template snapshots, including each revision's UTC creation date; bids and import metadata, including source-content fingerprints, outdated-review decisions and per-item match status; all calculation inputs and settings; award reason and flag notes; partial-score status and omitted factors; separate outdated-bid original submitted, reconstructed original-revision, current matched-items and complete current-scope totals; and historical calculation results.
- **Open project:** pick a `.json` file. The app validates it before opening. A file from a newer app version opens with a warning and displays its saved historical results. Recalculation with newer rules is a separate action that preserves the historical results. Anything else is refused with a message.
- **Autosave:** about 1 second after each change, the current real project, including its historical calculation results, is saved in the browser's local storage. The real-project autosave is kept separately from the isolated demonstration workspace; loading, editing, resetting or clearing demo data never replaces or mixes with real-project data. The demo can be reopened or reset separately. On the next visit, the app asks "Restore your last real session from \<date, time\>?"
- **Limits to know:**
  - The local-file copy and the GitHub Pages copy keep separate autosaves.
  - Clearing browser data deletes both the real-project and demonstration-workspace autosaves.
  - Before the tab closes with changes that haven't been saved to a file, the app warns the user.
- **App settings:** theme (light or dark), whether the walkthrough opens on first visit, whether it has been seen, and whether field tips show are saved in the browser's local storage under their own key. They are never written to project files and are never changed by Open project, demo controls or clearing a project.
- **Size:** a 50-item, 10-bidder project is well under 1 MB, far below the browser's storage limit (about 5 MB).

### Testing
- `tests/cases.js` holds the validation cases and the extra checks (blank prices, negative values, ties, canonical Template ID serialization and UTC revision dates, outdated-item matching and total separation, partial-score handling, and award/change-order eligibility).
- **Browser:** open `tests/tests.html` to see pass/fail for every case. Nothing to install.
- **Terminal:** `node tests/run.js` runs the same cases (Node 18 or newer). It exits with an error if any case fails.
- Per AGENTS.md, the tests are rerun after every change, and failing work is not pushed.

## Inputs
### Before bidding
- Currency: USD only, using the money precision in `Rules and Assumptions`.
- Project name: text field, 1-100 characters, no default.
- Bid due date: calendar picker, no default.
- Template revision creation date: system-generated UTC calendar date when that revision is first created, saved in its snapshot, and not editable. Re-downloading the same revision does not change it.
- Instructions to contractors: multiline text field, no default.
- Item description: text field, 1-100 characters, no default.
- Unit: dropdown using the US-customary unit list in `Rules and Assumptions`; no default. LS, EA and DAY quantities are whole numbers; LF, SF, SY, CY, TON, GAL, LB, HR and MO quantities allow up to two decimal places.
- Quantity: number box, greater than 0, blank until entered. Reject zero and negative bid-item quantities. Allow only the precision defined for the selected unit.
- Engineer's estimate: none. BidWise does not collect, store or compare an engineer's estimate. Price checks use the median of the eligible bids, and total checks use the approved budget. An older project file that still contains estimate prices opens normally; those values are ignored and dropped.
- Total planned duration: a fixed contractor-facing row on every bid sheet, labeled `Total planned duration (calendar days)`. The user does not enter or edit it in the designer.
- Alternates: optional contractor-facing rows, each with an app-assigned stable number and a description, unit and quantity using the corresponding bid-item fields above. Existing alternate numbers are preserved when rows are reordered or deleted. Alternate number, description, unit and quantity appear on the request sheet.
- Extra fields: owner-defined, project-only metadata, with a 1-100 character label and a type selected from text, number, Yes/No, or date. Default type is text; values start blank. Use a matching text field, number box, dropdown, or date picker. Numeric custom fields may have a per-field minimum and maximum; otherwise, use supported numeric precision. These fields are saved in the project file but do not appear in contractor CSVs or affect Template IDs. Contractor-facing extra fields are the schedule and checklist fields defined in the bid-sheet design.
- Approved project budget: nonnegative total in USD, number box, blank until entered, with no product-defined upper limit.

### After bidding
- Bidder count: integer number box, minimum 1 with no fixed upper limit; start with 3 bidders. Each bidder has a name in a 1-100 character text field, blank until entered.
- Each bidder's unit prices and submitted total: nonnegative amounts in USD, number boxes, blank until entered; no product-defined upper limit. Reject negative values entered by hand. For imported CSVs, flag negative prices, treat them as missing until corrected, and allow and flag a $0 bid price as specified in `Rules and Assumptions`.
- Bid sheet import: choose a returned `.xlsx` or CSV file with a file picker (accepts `.xlsx` and `.csv`); no file is selected by default. Typed entry is also available.
- Bid edit: an Edit form for any bid in the Bid Entry list, prefilled with its bidder name, bid date, total planned duration (calendar days), submitted total, base and alternate unit prices and checklist answers. Same rules as typed entry. Reason for edit: multiline text field, 1–500 characters, required to save.
- Bid removal: a Remove button for any bid, with a confirmation that names the bidder.
- Leveling adjustment: signed amount by bidder and bid item, number box, default $0, with no product-defined upper limit.
- Alternate inclusion: choose Include/Exclude for each designed alternate, default Exclude. Contractor prices come from the matching `ALTERNATE` row on the returned sheet and use the bid-item price rules above.
- Quantity changes: signed change to an item's quantity, number box, default 0, with unit-appropriate decimals. The resulting quantity must not be negative. Items reduced to zero remain in the project for historical reference.
- Checklist: signature, bid bond, addenda and qualifications each have a Yes/No dropdown and an optional comments text field. Leave each answer blank until entered.
- Total planned duration: the contractor's planned calendar days to finish the work, from the bid sheet's `SCHEDULE` row (or the typed-entry number box), whole number from 0 to 3,650, blank until entered. It is shown read-only on the Scores tab and changed only with Edit (reason required).
- What-if duration: one number box per eligible bidder on the Adjust tab, whole calendar days from 0 to 3,650, defaulting to that bid's total planned duration. Disabled with a note for a bid with no planned duration. Saved in the project settings, never in the bid.
- Daily time-related cost: one number box on the Adjust tab, nonnegative dollars per calendar day, default $0, with no product-defined upper limit. Used only for what-if durations.
- Safety and experience: number boxes from 0 to 100 points, blank until entered.
- Flag threshold: number box from 5% to 50%, default 25%.
- Scoring weights: editable number boxes from 0% to 100%, defaulting to price 60%, schedule 20%, safety 10% and experience 10%. The weights must total 100%.
- Awarded bidder: dropdown containing eligible bidders only (current-revision bids and older-revision bids reviewed and explicitly included); no default. Leave blank until the user selects one; it may remain blank if the project has not been awarded. If a previously awarded bid later becomes outdated, preserve and display the award record but mark it ineligible and block change-order pricing until review and explicit inclusion.
- Award date: calendar picker with no default. Leave blank until the contract is awarded; it may remain blank if the project has not been awarded.
- Reason for award: multiline text field, 1–1,000 characters, required when an awarded bidder is selected.
- Flag note: optional text field, up to 500 characters, one per flag.
- Change order quantity changes: use the existing-item quantity-change field above.
- Change order new work: add itemized lines with a description, unit, quantity and unit cost using the bid-item fields above.
- Change order markup and bond rate: number boxes from 0% to 100%, default 0%.
- Change order added days: integer number box from 0 to 3,650 days, default 0.
- Change order daily cost: nonnegative amount per day in USD, number box, default $0, with no product-defined upper limit.

### App settings *(Settings tab)*
- Theme: Light/Dark toggle switch. Default follows the computer's system setting on first visit.
- Show the walkthrough when the app first opens: checkbox, default on.
- Start walkthrough: button, available at any time.
- Show field tips: checkbox, default on.

## Processing
In the formulas below, *T* is the flag threshold (default 25%, adjustable from 5% to 50%). "More than" means strictly more, so a price exactly 25% above the median bid is not flagged. BidWise has no engineer's estimate: item checks compare each price with the median of the eligible bids, and total checks compare with the approved budget.

### Before bidding

#### Bid sheet template
- Builds the request for bids sheet in the fixed-width `Record Type` layout in File Formats. Immutable project, item and alternate fields are locked by import validation, not by CSV cell protection. Unit Price, Total Bid, the total planned duration and checklist responses are contractor-entry fields. Every sheet has exactly one `SCHEDULE` row, `Total planned duration (calendar days)`; the designer has no schedule-question box. Amount is optional; the app calculates it and checks a contractor-entered Amount when present.
- **Template ID:** `RFB-<SHORT NAME>-<YYYYMMDD>-<12-CHARACTER CHECK CODE>`. The check code is the first 12 uppercase hexadecimal characters of SHA-256 over the deterministic serialization defined in File Formats. Project-only custom metadata is excluded. Identical exact field values always produce the same check code. Because a 12-character prefix can theoretically collide, the code is only a consistency check; validating immutable fields against the saved snapshot is authoritative.
- **Revision date:** `YYYYMMDD` is the UTC calendar date when that template revision is first created. Save it in the revision snapshot. Re-downloading that revision retains its original date and Template ID. A change to immutable template content creates a new revision whose date is its UTC creation date; two revisions created on the same UTC day may share the date component. The bid due date is separate and remains part of the check-code inputs.
- **Revisions:** any change to an immutable contractor-facing project, item or alternate field creates a new Template ID and full saved snapshot. Changes to project-only custom metadata or the budget do not create a template revision. Keep historical snapshots so returned sheets can be checked against the revision they used.

### After bidding

#### Sheet reading
Each imported `.xlsx` or CSV file goes through these checks in order. Both formats are first turned into the same eight-column rows, then checked by one shared routine (`importBidRows`), so a sheet gets the same Accepted, Flagged or Rejected result whichever format it arrives in.
1. **Read the file:**
   - CSV: follow File Formats' UTF-8, comma-delimited, quoted CSV rules. A CSV saved from Excel is fine if it retains the required layout.
   - `.xlsx`: read the first worksheet ("Bid Sheet") as described in File Formats. A file that isn't a valid `.xlsx`, or has no "Bid Sheet" worksheet, is **rejected**.
2. **Template ID:**
   - Missing or unknown ID: **rejected**.
   - An ID from a known earlier revision: validate against that revision's snapshot, then **flag** it as outdated and show its differences from the current revision. Do not include it in current comparisons until the user reviews the differences and explicitly confirms inclusion.
3. **Layout:** the eight columns, record types, rows, base-item and alternate order, and extra-field rows must match the saved revision. A missing, extra or duplicate column or row is **rejected**.
4. **Immutable cells:** Template ID, contractor-facing project information, item and alternate numbers, descriptions, units, quantities and schedule/checklist definitions must match the saved snapshot exactly. Do not ignore spaces or case. Reject any difference and show expected and received values with the file, row, column and field location. Project-only custom metadata is not part of the CSV or comparison. For formula-safe exported text, accept only the expected safe representation or the unchanged canonical value.
5. **Older-revision item matching:** after the old sheet passes validation against its own snapshot, compare each historical item and alternate to the current design by its exact number. Treat it as a match only when description, unit and quantity also exactly match. A same-number row with changed immutable fields, a deleted historical row, or a current row without a historical match is flagged for manual review. Never map an old price to a different or changed current item or alternate. After explicit review and inclusion of the outdated bid, only unchanged matched prices enter current comparisons; unmatched current rows remain missing and make the bid incomplete under the usual rules. Changed or deleted historical rows remain historical-only; their preserved prices may be used to reconstruct the original-revision total, never current comparisons.
6. **Contractor cells:**
   - Prices may include `$`, grouping commas and spaces; the decimal separator is a period.
   - Blank Unit Price: missing; keep the bid incomplete and do not treat it as zero.
   - Text or a negative price: **flagged**, treated as missing, and requires correction before it counts as valid.
   - Amount is optional. If supplied, compare it with quantity × Unit Price.
   - A missing Total Bid is flagged. If supplied, compare it with the calculated total.
   - Bid-item quantities must be greater than zero and conform to the unit precision in File Formats.
7. **Bidder name:**
   - Blank: flagged, and the user is asked to type it.
   - Same name as a bid already imported: the user chooses to replace that bid or keep both.
8. **Repeated import:** if the file contents are identical and the bidder and project match an existing import, warn the user and require confirmation to replace the existing bid or keep both.

| Result | Meaning |
|---|---|
| **Accepted** | Imported with no problems |
| **Flagged** | Imported, with the problem cells marked |
| **Rejected** | Not imported |

Every problem lists the file, row, column, what's wrong and how to fix it. Typed-in bids skip steps 1–4. Changed immutable fields and layout errors are rejected. Price errors are flagged and treated as missing until corrected. A valid older-revision bid is imported as outdated but excluded from current comparisons until the user reviews and explicitly confirms it.

#### Editing and removing bids
- **Edit:**
  - Applies the same price and value rules as typed entry: negative values are rejected, and a blank price is missing.
  - The first time a bid is edited, its values at that moment are saved once as the bid's original values.
  - Each changed field is recorded in the bid's edit history with the date and time, field, old value, new value and reason.
  - The bid is labeled **Edited after import** (imported bids) or **Edited** (typed bids). Completeness, incomplete status, math errors, flags, ranks and scores are recalculated.
  - The repeated-import fingerprint keeps the original file's value.
  - An outdated bid (reviewed or not) can't be edited, because its prices belong to an older sheet revision and are matched item by item. The app says: "This bid uses an older sheet revision. Remove it and enter a current bid instead."
  - When a unit price changes, the contractor's own Amount ($) for that line is cleared (it no longer matches) and noted in the same history entry.
- **Remove:**
  - The confirmation names the bidder.
  - If the bid is awarded, the confirmation also says that removing it clears the award, award date, award reason and change order. Confirming removes the bid and clears all of those.
  - Every result is recalculated after a removal, and the project autosaves.

#### Totals and ranking
- **Item amount** = quantity × unit price, calculated by the app.
- **Current-scope calculated total** = the sum of current-scope item amounts for the base bid. For an explicitly included outdated bid, only unchanged matched item prices may contribute; unmatched current items remain missing until current-revision prices are entered and make the bid incomplete. Alternates are added only when included (see Leveling, alternates and what-if).
- **Outdated-bid totals:** preserve the contractor's original submitted total unchanged. Separately show the current matched-items subtotal, computed only from unchanged matched items. These represent different scopes: do not compare their difference as a math error or use either figure as a complete current-scope rank. A current-scope rank requires a separate complete current-scope calculation; incomplete bids remain unranked.
- **Original-revision total check:** when checking an outdated bid's submitted total, compare it only with a reconstructed total for that bid's original revision and its original item scope. If that total cannot be reconstructed, show N/A with an explanation. Never compare the original submitted total with the current matched-items subtotal.
- Only eligible bids are candidates for current outputs. Item-level calculations use valid current or unchanged matched data; total-based rankings, comparisons, score factors and charts require complete current-scope values. A bid is eligible if it uses the current revision, or if it is an older known revision that the user has reviewed and explicitly included. Rejected bids and unreviewed outdated bids are excluded.
- Rankings use only a complete current-scope calculated total, never a submitted total or the current matched-items subtotal.
- **Ranking:** bids are ranked from lowest to highest. Totals within half a cent of each other tie and share a rank, and the next rank is skipped (1, 1, 3).
- **Incomplete bids:** a bid with any missing price is labeled "Incomplete: total leaves out N items." It is listed below the complete bids and not ranked, because its total is too low.

#### Math errors
- **Item level:** if the contractor filled in an Amount, the app compares it with quantity × unit price. A difference of $1.00 or more is flagged. The app uses the unit price, and the flag shows both numbers so the user can decide.
- **Total level:** for a current-revision bid, compare the submitted Total Bid ($) with its current-scope calculated total. For an outdated bid, compare the original submitted total only with the reconstructed total for its original revision. A difference of $1.00 or more is flagged with the amount and direction, for example "Submitted $133,600 is $1,000 less than the calculated $134,600." Never flag the difference between an outdated bid's original submitted total and current matched-items subtotal as a math error.
- Differences under $1.00 are treated as rounding.
- A blank submitted total is flagged as missing, not as a math error.

#### Budget and median comparison
- **Per item:** each unit price is compared with that item's median bid (defined under Flags) as a percentage to 1 decimal place, with "above" or "below". If the median is unavailable (fewer than 3 eligible prices) or $0.00, show N/A and explain why.
- **Budget:** if an approved project budget is entered, each current-revision bid and each outdated bid with a complete current-scope total is also shown in dollars and, when the budget is nonzero, as a percentage over or under that budget. If an outdated bid has no complete current-scope total, show N/A and explain why; do not compare either historical total or its matched-items subtotal with the budget. If the budget is zero, show N/A for the percentage and explain why. If no budget is entered, do not calculate the comparison and show N/A for its percentage.

#### Flags
Each item in each eligible bid is checked:

| Flag | Rule | Example message |
|---|---|---|
| Missing price | Unit price blank, or treated as missing | "Asphalt paving: no unit price" |
| Zero price | Unit price is $0.00 | "Mobilization: $0.00 LS. Confirm with bidder." |
| Far from the other bids | \|price − median\| ÷ median is more than *T*; skip if the median is zero or missing and explain why | "Mobilization: $9,000.00 LS is 59.1% below the median bid of $22,000.00" |

- **Median:** the median of every eligible bidder's valid unit price for that item, this bidder included. Include $0 prices; exclude missing or invalid prices. Use the median only when at least 3 eligible bidders priced the item. Otherwise skip the check and explain why. If the resulting median is zero, skip the percentage comparison and explain why.

#### Unbalanced bid screen
- A bid is flagged "Possibly unbalanced" if it has at least one item more than *T* above that item's median bid **and** at least one item more than *T* below it, using only items with an available, nonzero median (at least 3 eligible prices). Items without a usable median are skipped, with the reason shown under Flags.
- The flag lists the high and low items with their percentages.
- This is a math screen only. It does not decide whether a bid is materially unbalanced. The user does.

#### Leveling, alternates and what-if
- **Leveling:** the signed $ adjustment the user enters for a bidder's item is added to that item's amount.
- **Alternates:** each alternate's amount (quantity × the bidder's alternate unit price) is added only when that alternate is set to Include.
- **Adjusted total** = current-scope calculated total + leveling adjustments + included alternates. Original and adjusted totals and ranks are shown side by side only when a complete current-scope total is available. Clearing all adjustments returns to the original bids.
- **What-if quantities:** the user changes one or more item quantities, and every total and rank updates right away. Original quantities are kept. A what-if scenario may test quantity 0; this does not make zero an acceptable base bid-item quantity.
- **What-if durations:** the user enters a daily time-related cost ($ per calendar day, default $0) and, for any bidder, a what-if duration (calendar days, defaulting to that bid's total planned duration).
  - **Change (calendar days)** = what-if duration − total planned duration.
  - **Time-related cost change ($)** = change (calendar days) × daily time-related cost. A shorter what-if duration gives a negative change.
  - **What-if adjusted total** = adjusted total at the what-if quantities + time-related cost change. What-if ranks use it with the same tie rule.
  - A bid with no total planned duration gets no time-related change, and the app says why.
  - What-if durations and the daily cost are saved in the project settings. They never change the bid, the schedule score, the original or adjusted totals, or the contract amount. Reset what-if durations clears them.
- **Low bidder crossover:** for a chosen item, the app finds every quantity from 0 up where the low bidder changes, using only eligible bids with complete current-scope prices. Incomplete bids and outdated matched-items subtotals are not treated as complete totals.
  - For each pair of bidders A and B: *q* = (B's total without the item − A's total without the item) ÷ (A's unit price − B's unit price).
  - It lists the quantities, in order, where the lowest total switches, rounded to 2 decimals, with the unit. Example: "Asphalt paving: Alpha is lowest up to 846.15 TON, Bravo above that."
  - If either bidder's unit price is missing, skip that pair and explain why. If their unit prices are equal, there is no crossover for that pair; never divide by zero.

#### Best-value score (0–100, higher is better)
Each factor is first turned into 0–100 points, then weighted:

| Factor | Points | Default weight |
|---|---|---|
| Price | 100 × lowest adjusted total ÷ this bid's adjusted total | 60% |
| Schedule | 100 × shortest total planned duration (calendar days) ÷ this bid's total planned duration (calendar days) | 20% |
| Safety | The 0–100 score the user entered | 10% |
| Experience | The 0–100 score the user entered | 10% |

- **Complete best-value score** = sum of (factor weight × factor points) ÷ 100 when every factor is valid and weights total 100%. **Partial best-value score** = sum of (valid factor weight × factor points) ÷ sum of valid factor weights. This renormalizes valid weights to 100%. Show the score to 1 decimal place, label it **Partial**, and identify every omitted factor. If no factors are valid, or the valid factors' weights sum to zero, show N/A rather than divide by zero. A partial score is not ranked and is not used for award comparisons.
- A blank total planned duration, safety or experience value is missing, not zero; show N/A for that factor and flag it ("Missing planned duration" for the duration). A planned duration of 0 days also cannot be scored and is flagged. If the lowest adjusted total or shortest schedule is zero or missing, show N/A for that percentage factor and explain why. Never divide by zero.
- If a factor is N/A, do not substitute zero for it; omit it and renormalize the remaining valid factor weights as defined above.
- The lowest adjusted total and shortest schedule come from eligible complete bids only. Incomplete bids are identified; any score based on incomplete information is labeled "Partial." Outdated bids are not scored for current comparisons until explicitly included after review.
- Incomplete bids remain unranked. Best-value scores and their factors must remain within 0–100. Do not present an out-of-range calculation as a valid score.
- The Scores screen shows eligible bids only. The scores CSV retains one row per imported bidder; for an unreviewed outdated bid, it includes source/import status fields and leaves current-comparison totals, schedule inputs and score fields blank.

#### Completeness score (0–100, higher is better)
- **Completeness** = 70 × (items priced ÷ total items) + 30 × (checklist items answered Yes ÷ total checklist items), rounded to a whole number.
- A $0.00 price counts as priced. A blank checklist answer counts as not Yes.
- If the design has no checklist items, the full 100 points come from items priced.
- If there are no bid items, the completeness score is N/A with an explanation; do not divide by zero.

#### Risk score (0–100, higher is worse)
Points are added for each problem, up to 100:

| Problem | Points |
|---|---|
| Math error in the total ($1.00 or more) | 25 |
| Missing price | 10 each, up to 30 |
| Item flagged as far from the other bids (counted once per item) | 5 each, up to 20 |
| Possibly unbalanced | 15 |
| Complete current-scope calculated total more than 10% above or below the approved budget | 10 |

If no budget is entered or the budget is zero, skip the budget risk factor and explain why. For an outdated bid without a complete current-scope total, skip this risk factor and explain why. The breakdown is shown with the score, so the user can see where every point came from.

#### Change order cost
Priced against the eligible awarded bid. An outdated bid cannot be selected for award or used as a change-order source until the user reviews its differences and explicitly includes it. If an awarded bid later becomes outdated, preserve the award record but disable change-order pricing until that review and inclusion are complete. Until an eligible bidder is awarded, the Change Orders tab asks the user to record the award first.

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

#### Calculation history
- Save each calculation result with its calculation-rules version, inputs and settings, and resulting totals, flags, rankings and scores.
- When a project opens in a newer app, show its saved historical results. Recalculation with newer rules is a separate user action and creates a new result without replacing the historical one.

## Outputs
Every displayed number carries an appropriate unit or label: dollars, percentages, physical units, ranks, scores or counts (see Rules and Assumptions).

### Before bidding
- **Request for bids sheet** *(Bid Sheet Designer)*:
  - **Download Excel sheet (.xlsx)**, the main button: `<project>-RFB-<template ID>.xlsx`, with the cells contractors fill in highlighted and everything else locked (see File Formats).
  - **Download CSV**: `<project>-RFB-<template ID>.csv`, the same layout without color.
  - **Print sheet** prints the same sheet on letter-size paper. The on-screen preview and the printed sheet highlight the same input cells as the workbook.
  - Every sheet includes the yellow **Total planned duration (calendar days)** cell.

### After bidding

#### Import results *(Bid Entry)*
- Summary line, for example "3 accepted, 1 flagged, 1 rejected."
- Table: File | Bidder | Source Template ID/revision | Result (Accepted, Flagged or Rejected) | Outdated review status | Item match status | Problems (row, column, what's wrong, how to fix it).
- Outdated bids show project, base-item and alternate differences from the current revision, including changed, deleted and unmatched rows, and remain excluded from comparisons until the user reviews and explicitly confirms inclusion. After inclusion, show the original submitted total and current matched-items subtotal as separate amounts with a note that they represent different scopes. Identical file contents for the same bidder and project trigger a replace-or-keep-both confirmation.

#### Bids in this project *(Bid Entry)*
- One row per bid: Bidder | Source | Status | Submitted Total ($) | Actions.
- Status shows Accepted, Flagged, Typed, Outdated or Incomplete, plus **Edited after import** or **Edited** with the number of changes.
- Actions: **Edit** and **Remove** on every bid (Edit is disabled for outdated bids), plus the outdated review buttons where they apply.

#### Bid comparison table *(Compare)*
- **One row per current item:** Item No., Description, Unit, Quantity and median bid unit price ($/unit, N/A with the reason when unavailable), then each eligible bidder's Item Match Status, Unit Price, submitted Amount when supplied, calculated Amount and item flags. For an included outdated bid, only unchanged matched item prices appear; changed or unmatched historical prices remain excluded and current items without a match are missing prices.
- Percentage fields with zero or missing comparison values display N/A, never zero. Show why a comparison was skipped in the relevant status note or report detail.
- **Footer rows:** For current-revision bids, show Submitted Total ($), Current-Scope Calculated Total ($), Math Error ($), leveling total, included-alternates total, adjusted total, total planned duration (calendar days), difference from budget, Rank and Rank Status. For outdated bids, show Original Submitted Total ($), Reconstructed Original-Revision Total ($) when available, Current Matched-Items Subtotal ($), and a separate Current-Scope Calculated Total ($) only when complete current-scope prices are available. Explain the different scopes. Never flag the difference between original submitted total and matched-items subtotal as a math error; do not rank either figure. If no complete current-scope total exists, show N/A for Rank with an explanation.
- **Highlighting:**
  - Highlight the lowest eligible, complete, comparable current-revision bid; highlight tied low bids equally. Never highlight outdated or incomplete bids as low bidders.
  - Flagged cells get a color **and** an icon. Hovering over or tapping a cell shows the flag message.
  - Incomplete bids sit on the right and are labeled "Incomplete."
- **Adjust tab:** original and adjusted current-scope totals and ranks side by side when complete, plus the low bidder crossover list. For outdated bids, keep the original submitted total and matched-items subtotal separate and do not rank either figure.
- Percentage comparisons that cannot be calculated show N/A, with an explanation in the related status detail or report; never show them as zero.

#### Warning flags list *(Compare)*
- One line per flag: Bidder | Item | Flag type | Message | Note.
- Can be filtered by bidder and by flag type.
- The user can add an optional note to any flag, for example "Called bidder, price confirmed." Notes print on the report.

#### Adjust results *(Adjust)*
- What-if quantities: one row per item with its current and what-if quantity (unit).
- What-if durations: a daily time-related cost box ($ per calendar day) and one row per eligible bidder with Total planned duration (calendar days), What-if duration (calendar days), Change (calendar days) and Time-related cost change ($).
- Original and adjusted comparison: one row per eligible bidder with original current-scope total ($) and rank, adjusted total ($) and rank, time-related cost change ($), what-if adjusted total ($) and what-if rank.

#### Scores *(Scores)*
- Bidder evaluation inputs: one row per eligible bidder with the total planned duration (calendar days, read-only, from the bid sheet), safety points (0–100) and experience points (0–100).
- One row per eligible bidder:
  - Price, schedule, safety and experience points, and the best-value score
  - Completeness score
  - Risk score, with its breakdown
- Scores based on incomplete information are labeled "Partial" and list omitted factors. Partial best-value scores are not ranked or used for award comparisons; factors that cannot be calculated display N/A, not zero. Incomplete bids remain unranked.
- Outdated bids are excluded from these scores until explicitly included after review.
- Column labels say "higher is better" or "higher is worse."
- The weights and the flag threshold in use are shown above the table.

#### Award *(Scores)*
- Shows the awarded bidder, the award date and the **reason for award**. The reason is required when marking the award.
- Only eligible bidders can be selected. A current-revision bid retains the existing award eligibility rules; an outdated bid must be reviewed and explicitly included first.
- A partial best-value score is informational only and is not used to compare award candidates; the user still makes and records the award decision.
- If the awarded bidder is not the low bidder or the top best-value score, a plain note says so, for example "Awarded bidder is ranked 2 on price." It is a fact, not a warning.

#### Change order breakdown *(Change Orders)*
- A table with each part: quantity changes, new work with markup, time, subtotal, bond and the change order total. Quantity changes use only an eligible awarded unit price; if an item has no unchanged matched price, require a current-revision price before calculating that change.
- Show the awarded bidder, source template revision and eligibility/review status. Disable pricing when the recorded award is an outdated bid that has not been reviewed and explicitly included.
- Below it: original contract ($), change order ($), revised contract ($), and the change as % of the original contract. If the original contract is zero or missing, show N/A for the percentage and explain why.

#### Charts
| Chart | Tab | Shows |
|---|---|---|
| Bid totals vs. budget | Compare | A bar for each eligible bidder with a complete current-scope adjusted total ($), with a bar for the approved budget (if entered). Outdated bids without a complete current-scope total show N/A rather than a matched-items subtotal. Use the low-bid highlight only for the lowest eligible, complete, comparable current-revision bid; highlight ties equally and never highlight outdated or incomplete bids as low bidders. |
| Item % from median bid | Compare | A grid of items × eligible bidders, each cell showing % above or below that item's median bid. Cells without a usable median (fewer than 3 eligible prices, or a $0.00 median) show N/A and why; cells over the threshold are outlined and labeled with their %. |
| What-if crossover | Adjust | Each eligible bidder with complete current-scope prices as one item's quantity changes, with crossover points marked and labeled (for example "846.15 TON"). Incomplete bids and outdated matched-items subtotals are excluded. |
| Best-value breakdown | Scores | A stacked bar per eligible bidder with a complete score, showing points from price, schedule, safety and experience. Partial scores appear in the score table and report with omitted factors, not as comparable chart totals. |

- Every chart has a title, axis labels with units, a legend and value labels.
- Color is never the only signal: each chart also uses labels or patterns.
- The item % grid is a colored table, not a Chart.js chart.

#### Printed report *(Report)*
- **Paper:** letter size, landscape, 0.5 in margins.
- **On every page:** a header with the project name, template ID and print date. A footer with "Page X of Y" and "The award decision was made by the user, not the app."
- **Page 1 — Summary:**
  - The project, bid due date, budget, number of eligible bids and number of outdated bids still excluded.
  - One row per eligible bidder: adjusted total ($), total planned duration (calendar days), vs. budget ($ and %), rank, best value and its Complete/Partial/N/A status, omitted scoring factors, completeness, risk and flag count. Partial scores are not ranked or used for award comparisons.
  - The award and its reason.
  - The threshold and weights used.
  - The bid totals chart.
- **Detail pages:**
  1. Item comparison table
  2. All flags, with the user's notes
  3. Adjustments (leveling, alternates, what-if quantities and what-if durations with the daily time-related cost), with alternate descriptions, units, quantities, bidder prices, inclusion status and amounts, plus the crossover chart
  4. Scores and breakdowns, with the best-value chart
  5. Item % from median bid grid
  6. Change orders (if any)
  7. Import results, outdated-revision and item-match differences, review/inclusion status, original submitted total, reconstructed original-revision total when available, current matched-items subtotal, the sheet's revision history, and every bid edit (bidder, date and time, field, old value, new value and reason)
- The report prints whatever is done so far. Unfinished sections say "Not completed yet."
- Percentage comparisons that cannot be calculated show N/A with the reason; they are never shown as zero.

#### CSV exports *(Report)*
| File | Rows | Columns |
|---|---|---|
| `<project>-comparison.csv` | One per item, then one `TOTAL` row | The common project and item columns and bidder-prefixed groups defined in File Formats, including source revision and import status, item match status, unit prices and amounts, adjustments, flags, distinct historical and current totals, included-alternates total, budget differences, rank status, score status and omitted factors, and award fields |
| `<project>-flags.csv` | One per flag | Bidder, Item No., Item, Flag Type, Value, Compared To, Difference (%), Message, Note |
| `<project>-scores.csv` | One per imported bidder | Bidder, Source File Name, Source Template ID/revision, Import Status, Outdated Review Status, Adjusted Total ($), Total Planned Duration (calendar days), Price Points, Schedule Points, Safety Points, Experience Points, Best Value, Best-Value Score Status, Omitted Score Factors, Completeness, Risk, Risk Breakdown, Edited (Yes/No), Awarded (Yes/No). For unreviewed outdated bids, current-comparison totals, schedule inputs and score fields are blank. |

- Numeric values are written as plain numbers, without `$` or grouping commas, so spreadsheet software can calculate with them; the column header supplies the unit or label. Use N/A, not zero, when a required percentage or score cannot be calculated, and include the reason in the report or status detail.

## File Formats

### Request for Bids Sheet (.csv)
Create one contractor-facing CSV per bidder.

Use a fixed-width layout with these columns in this exact order:

`Record Type, Key, Description, Unit, Quantity, Unit Price ($), Amount ($), Response`

Every row has the same eight columns. Use these record types:
- `TEMPLATE`: `Key` is `Template ID`; `Response` contains the ID.
- `PROJECT`: `Key` is Project name, Bid due date or Instructions; `Response` contains the value.
- `BIDDER`: `Key` is Bidder name or Bid date; the contractor fills in `Response`.
- `ITEM`: `Key` is Item No.; Description, Unit and Quantity contain the item information. Unit Price and Amount are the contractor-entry columns.
- `ALTERNATE`: `Key` is Alternate No.; Description, Unit and Quantity contain the alternate information. Unit Price and Amount are the contractor-entry columns.
- `TOTAL`: `Key` is `Total Bid ($)`; the contractor enters the submitted total in `Response`.
- `SCHEDULE`: exactly one row. `Key` is `Total planned duration (calendar days)`; the contractor enters a whole number of calendar days (0–3,650) in `Response`. A value that is not a whole number in that range is flagged and treated as missing.
- `CHECKLIST`: `Key` contains the checklist item; the contractor enters `Yes` or `No` in `Response`.

The sheet includes the project and bidder rows, one `ITEM` row per base bid item, one `ALTERNATE` row per alternate after all `ITEM` rows, and the total, total planned duration and checklist rows. Instructions tell contractors which cells to fill, to keep the returned file as CSV, and to email it by the due date. The Template ID, project information, item and alternate number/description/unit/quantity and checklist labels are immutable. Bidder name/date, price fields, total, total planned duration and checklist responses are contractor-entry fields.

Unit Price is required for a complete base-item or alternate price. The app calculates Amount; a contractor-entered Amount is optional and is checked when present. A missing Total Bid is flagged.

Bid item quantities must be greater than zero. Use this quantity precision:

| Unit | Allowed quantity precision |
|---|---|
| LS, EA, DAY | Whole quantities |
| LF, SF, SY, CY, TON, GAL, LB, HR, MO | Up to two decimal places |

Store quantities at the allowed precision and calculate without rounding intermediate values. Display quantities at the precision shown above; money and percentage rounding follows Rules and Assumptions.

Use ISO dates (`YYYY-MM-DD`). Template IDs use this format:

`RFB-<SHORT NAME>-<YYYYMMDD>-<12-CHARACTER CHECK CODE>`

`YYYYMMDD` is the UTC calendar date when this template revision is first created. Save the date in its snapshot. Re-downloading the same revision retains its original date and Template ID. A change to immutable template content creates a new revision and uses that revision's UTC creation date; two revisions created on the same UTC day may share the date component. The bid due date is separate and remains included in the check-code inputs.

The check code is the first 12 uppercase hexadecimal characters of SHA-256 over this exact canonical byte sequence. `ASCII(...)` means the literal ASCII bytes shown; `||` means byte concatenation; `LF` is one `0A` byte:

```text
ASCII("BIDWISE-RFB-TEMPLATE-ID-V2\nPROJECT\n")
|| value(Project Name) || value(Bid Due Date) || value(Instructions)
|| ASCII("ITEMS\n" + decimal(item count) + "\n")
|| for each item in saved sheet order:
     value(Item No.) || value(Description) || value(Unit) || value(Quantity)
|| ASCII("ALTERNATES\n" + decimal(alternate count) + "\n")
|| for each alternate in saved sheet order:
     value(Alternate No.) || value(Description) || value(Unit) || value(Quantity)
|| ASCII("SCHEDULES\n" + decimal(schedule count) + "\n")
|| for each SCHEDULE row in saved sheet order: value(Key)
|| ASCII("CHECKLISTS\n" + decimal(checklist count) + "\n")
|| for each CHECKLIST row in saved sheet order: value(Key)
|| ASCII("END\n")
```

For a string `s`, `value(s)` is `ASCII(decimal(byteLength(UTF8(s))) + ":") || UTF8(s) || LF`. Lengths and row counts use ASCII base-10 digits with no leading zeroes, except that zero is written `0`. Empty values are encoded as `ASCII("0:") || LF`. The project section has exactly three values in the order shown. Item, alternate, schedule and checklist rows retain their order from the saved template snapshot. The section markers identify schedule and checklist record types; their exact `Key` values are serialized. Alternate rows serialize the exact `Key`, Description, Unit and Quantity values shown in immutable cells. Any change to a record's definition or response semantics requires a new version tag. No byte-order mark is included.

Use the exact original values saved in the template snapshot and written in immutable cells. Do not trim, change capitalization, normalize Unicode, alter whitespace or line endings, CSV-escape, or add the spreadsheet-safety apostrophe before encoding. The due date is its exact ISO `YYYY-MM-DD` value; item and alternate quantities use their exact saved/displayed value. Project-only custom metadata, the budget, bidder data, contractor-entered values and the Template ID itself are excluded. Any change to this serialization format requires a new version tag. The code is a consistency check, **not a security feature**; the app must validate immutable values against the saved template snapshot.

### Request for Bids Sheet (.xlsx)
The app also writes the same sheet as an Excel workbook, so the cells contractors fill in can be highlighted. It is built in the browser with no outside library, so the app still works offline.

**Sheet 1, "Bid Sheet":**
- Exactly the same eight columns, record types and rows, in the same order, as the CSV above. Immutable values are written as text so Excel doesn't reformat them.
- Required input cells, highlighted yellow and unlocked:
  - `BIDDER` Response for Bidder name and Bid date. Bid date is formatted as text, entered as `YYYY-MM-DD`.
  - `ITEM` and `ALTERNATE` Unit Price ($)
  - `TOTAL` Response
  - `SCHEDULE` Response (Total planned duration, calendar days)
  - `CHECKLIST` Response, with a Yes/No dropdown
- Optional input cells, `ITEM` and `ALTERNATE` Amount ($), are a lighter yellow and unlocked.
- Every other cell is gray and locked. The worksheet is protected with no password, so only the input cells can be typed in. The header row is frozen and the columns are sized to fit.

**Sheet 2, "How to fill in":** a color legend ("Fill in only the yellow cells; light yellow is optional"), the bid due date, and instructions to return the file by email as `.xlsx` or CSV without adding, removing or reordering rows or columns. The app never imports this sheet.

**Reading a returned workbook:**
- Unzip it with the browser's built-in decompression. Read the shared strings and the "Bid Sheet" cells into eight-column rows. Empty cells become blank values.
- Number cells become plain decimal text with no grouping, so they pass the same price rules as CSV.
- If Excel stored Bid date as a date number, convert it to `YYYY-MM-DD`.
- Formula cells use their saved value. A formula with no saved value counts as blank.
- The rows then go through the same Sheet reading checks as a CSV. Problems give the worksheet row and column letter.
- The repeated-import fingerprint is the SHA-256 of the file's bytes.

### CSV Import Rules
- Export CSVs as UTF-8 with a byte-order mark, comma delimiter, CRLF line endings and RFC 4180-style quoting. Quote fields when needed and double embedded quotes.
- Accept UTF-8 with or without a byte-order mark, CRLF or LF line endings, and valid quoted fields. Ignore entirely blank trailing lines. Reject unsupported encodings, malformed quoting, duplicate or missing headers, unexpected columns or rows, and layouts that do not match a known template.
- Accept prices with an optional `$`, grouping commas and spaces; use a period as the decimal separator. A blank price is missing, never zero. A zero price is allowed and flagged under Rules and Assumptions.
- Flag invalid price text and negative prices, treat those cells as missing until corrected, and require correction before they count as valid prices. Do not silently coerce invalid values.
- Require quantities greater than zero. Reject a zero or negative base-item or alternate quantity.
- Validate current-revision sheets against their saved snapshots. Reject any changed immutable field and show the exact differences, including expected and received values and the file, row, column and field location.
- A known older revision may be imported after validation against its historical snapshot. Clearly mark it outdated, show project, base-item and alternate differences from the current revision, and exclude it from current comparisons until the user reviews those differences and explicitly confirms inclusion. A mismatch against the historical snapshot is rejected.
- Match old and current base items and alternates only by exact number when description, unit and quantity are also unchanged. Flag rows with changed fields, deleted old rows and unmatched current rows for manual review. Never map a changed or unmatched old price into a current item or alternate. After explicit inclusion, only unchanged matched prices enter current comparisons; a current item or alternate without a match is missing until a current-revision price is entered. Keep unmatched historical rows out of current totals and comparisons.
- Detect identical file contents associated with the same bidder and project. Warn the user and require confirmation to replace the existing bid or keep both. For other duplicate bidder/project combinations, use the same explicit replace-or-keep-both choice.
- Blank unit prices are allowed and leave the bid incomplete, not zero. Incomplete bids remain unranked according to Processing. A missing Total Bid is flagged.
- Compare a supplied Amount and Total Bid with app-calculated amounts and totals as specified in Processing.
- Report every problem with the file name, row, column, what is wrong and how to fix it.

For exported CSVs, neutralize text that could be interpreted as a spreadsheet formula by prefixing the exported representation with an apostrophe. Preserve original stored text values and calculate Template IDs from the original canonical values. On import, recognize the export-only prefix only when it matches the safe representation derived from the saved snapshot; otherwise compare the original value and reject any mismatch. Validation must verify formula-like text is neutralized in exported CSVs and that stored values and Template ID checks remain unchanged.

### Project File (.json)
The project file preserves:
- `appVersion`, `schemaVersion` and calculation-rules version.
- Project metadata, currency, budget, instructions, base-item and alternate data, and complete current and historical sheet-design snapshots.
- Template IDs, layouts, immutable fields, extra-field definitions and UTC creation dates for every revision.
- Bid values, bidder, total planned duration and checklist information, import status, source file type (`.xlsx`, CSV or typed), original values and edit history for edited bids, source template revision and source metadata, plus outdated-review/inclusion decisions and per-item matching outcomes. Store a SHA-256 content fingerprint for repeated-import detection.
- Leveling adjustments, alternates, what-if quantities, what-if durations and the daily time-related cost, scoring weights, flag threshold, award and award date, reason for award, flag notes and change orders.
- Calculation inputs, settings, per-factor validity and omitted-factor status, partial-score status, separate original submitted/reconstructed original-revision/current matched-items/current-scope totals for outdated bids, and historical result snapshots needed to reproduce prior calculations.

When opened in a newer app, preserve and display saved historical calculation results. Offer recalculation under the newer rules as a separate user action, preserving historical results when new results are created.

Validate a project file before opening it. If its schema is invalid or unsupported, display an understandable error and do not overwrite existing project data.

### Exports
All CSV exports use the formatting and spreadsheet-safety rules above. Write numeric values as plain numbers, without `$` or grouping commas, so spreadsheet software can calculate with them; column headers provide appropriate units or labels. Use N/A, not zero, when a required percentage or score cannot be calculated, and include the reason in the report or status detail. Leave only structurally inapplicable cells blank. Do not round intermediate calculations.

#### Comparison CSV
Use the approved wide format: one row per bid item and a final `TOTAL` row, with a bidder-prefixed group of columns for each eligible bidder. Unreviewed outdated bids appear in import/revision results, not in the comparison CSV. Include these common columns:
- Record Type, Project Name, Bid Due Date, Exported At, Currency, Current Template ID, Flag Threshold (%), Project Budget ($), and Price, Schedule, Safety and Experience Weights (%).
- Item No., Description, Unit, Quantity and Median Bid Unit Price ($).

Each bidder-prefixed group includes:
- Source Template ID/revision, Import Status and Outdated Review Status.
- Item Match Status, Unit Price ($), Submitted Amount ($), Calculated Amount ($), Leveling Adjustment ($), Adjusted Item Amount ($) and Item Flags. Use `Current`, `Matched unchanged`, `Changed`, or `Unmatched` as applicable; do not populate prices from changed or unmatched historical items.
- On the `TOTAL` row: Submitted Total ($), Current-Scope Calculated Total ($), Math Error ($), Total Leveling Adjustment ($), Included Alternates Total ($), Adjusted Total ($), Difference from Budget ($ and %), Rank, Rank Status, Schedule (calendar days), Safety and Experience Inputs (points), Price/Schedule/Safety/Experience Points, Best-Value Score (0-100), Best-Value Score Status, Omitted Score Factors, Completeness Score (0-100), Risk Score (0-100) and Risk Breakdown.
- For an outdated bidder, `Submitted Total ($)` is the original submitted total and is preserved unchanged. Also provide `Reconstructed Original-Revision Total ($)` when available, `Current Matched-Items Subtotal ($)`, and `Current-Scope Calculated Total ($)` only when complete current-scope prices are available. These totals have distinct scopes; compare the original submitted total only with its reconstructed original-revision total. Do not rank the original submitted total or matched-items subtotal. If a complete current-scope total is available, show and rank it separately.
- Include `Rank Status`, `Best-Value Score Status` (Complete, Partial or N/A) and `Omitted Score Factors`. A partial score is not ranked or used for award comparisons.
- Awarded (Yes/No) and Award Date.

Populate item-level fields on item rows and summary fields on the `TOTAL` row. Leave structurally inapplicable cells blank; use N/A for a percentage or score that cannot be calculated. Include only the included-alternates total in this CSV. Detailed alternate information appears in the printable report.

#### Other CSV exports
- `<project>-flags.csv`: one row per flag, with Bidder, Item No., Item, Flag Type, Value, Compared To, Difference (%), Message and Note.
- `<project>-scores.csv`: one row per imported bidder, including outdated bids not yet reviewed. Include Bidder, Source File Name, Source Template ID/revision, Import Status, Outdated Review Status, Adjusted Total ($), Total Planned Duration (calendar days), Price Points, Schedule Points, Safety Points, Experience Points, Best Value, Best-Value Score Status, Omitted Score Factors, Completeness, Risk, Risk Breakdown, Edited (Yes/No) and Awarded (Yes/No). For an eligible bid, use N/A for a score factor that cannot be calculated; label partial scores and identify omitted factors. Partial scores are not ranked or used for award comparisons. For an unreviewed outdated bid, populate its bidder and import metadata/status fields but leave current-comparison totals, schedule inputs and score fields blank.

#### Printable report/PDF
Print the report through the browser. Include:
- Project name, bid due date, print date, currency, current and source template revisions, budget, flag threshold and scoring weights.
- A comparison of eligible bidders with import status; submitted, calculated and adjusted totals; leveling and included-alternates totals; total planned durations; budget differences; rank; scores and score status; and award status, date and reason. For outdated bids, show original submitted total and current matched-items subtotal separately, explain their different scopes, and show the reconstructed original-revision total and complete current-scope total when available. List unreviewed outdated bids separately in the import/revision details.
- Item-level quantities, units, median bid and bidder prices and amounts, adjustments, and flags with reasons.
- The duration what-if: daily time-related cost and, per bidder, planned and what-if durations (calendar days), change (calendar days), time-related cost change ($) and what-if adjusted total ($).
- N/A and the reason for any percentage comparison or score factor that could not be calculated.
- Total planned duration, safety and experience inputs; factor points and weights; completeness details; and risk score and breakdown.
- Partial best-value scores with omitted factors clearly identified; do not rank or use them for award comparisons.
- Detailed alternate descriptions, units, quantities, bidder prices, inclusion status and amounts.
- Award information and, when present, change-order quantity changes, new-work quantities and costs, markup, added days, daily cost, bond, subtotal, change-order total and revised contract total.
- Charts with titles and labeled US customary units. Preserve sufficient detail and flag explanations for readers to follow the comparison without the app.

## Rules and Assumptions
- **Units and quantities:** US customary units only: LS, EA, LF, SF, SY, CY, TON, GAL, LB, HR, DAY and MO. LS, EA and DAY quantities must be whole numbers; all other listed units allow up to two decimal places. Base bid-item quantities must be greater than zero. Do not round intermediate quantity calculations.
- **Money and rounding:** all money is in US dollars. Calculations use full precision and round only for display: unit prices to cents, totals to whole dollars and percentages to one decimal place.
- **Labels:** every displayed number has an appropriate unit or label, including dollars, percentages, physical units, ranks, scores and counts.
- **Blanks:** blank prices and other missing inputs represent missing information, never zero.
- **Zero and negative values:** a $0 bid price is allowed, flagged and included when calculating median bid prices. Negative manually entered prices are rejected; negative imported CSV prices are flagged and treated as missing until corrected. Zero or negative base bid-item quantities are rejected. Quantity changes may reduce an item's quantity to zero, but not below; an item reduced to zero remains in the project for historical reference.
- **Zero denominators:** the app must never divide by zero. If a percentage calculation requires a zero or missing comparison value, display N/A, skip the affected comparison or flag, and explain why it could not be calculated. Never treat missing values as zero.
- **Ties:** equal totals share a rank, and the next rank is skipped (1, 1, 3).
- **Flags:** the threshold defaults to 25% and can be set from 5% to 50%. Compare each unit price against the median bid price for that item (there is no engineer's estimate). If the median is zero or unavailable, skip that comparison and explain why. Save the selected threshold in the project and include it in the printable report.
- **Math errors:** differences under $1.00 are treated as rounding; differences of exactly $1.00 or greater are flagged. When a unit price and its amount disagree, use the unit price and flag the difference.
- **Weights:** best-value weights must add up to 100%. The defaults are 60/20/10/10.
- **Scores:** completeness scores are higher-is-better; risk scores are higher-is-worse. Label both clearly. Best-value factors and scores must remain within 0–100. When factors are N/A, calculate a partial score using only valid factors and renormalize their weights to 100%; label it Partial and list omitted factors. If no factors are valid or valid-factor weights total zero, show N/A. Partial scores are not ranked or used for award comparisons. Incomplete bids remain unranked.
- **Outdated totals:** preserve an outdated bid's original submitted total unchanged and show its current matched-items subtotal separately. They represent different scopes; never treat their difference as a math error or either figure as a complete current-scope rank. Compare the original submitted total only with the reconstructed total for its original revision.
- **Eligibility:** current-revision bids retain the existing eligibility rules. An outdated bid is ineligible for current comparisons, award selection and change-order use until its differences are reviewed and it is explicitly included; this does not add a rank or score threshold for current-revision bids.
- **Decisions:** the app never picks a winner and never says a bid must be legally rejected.

## Look and Feel
- **Overall appearance:** Clean, professional single-page web app with readable text, consistent spacing, sufficient contrast and a responsive layout. It adapts across the supported laptop, desktop and tablet sizes in Platform and Data; smaller screens remain usable, with wide tables scrollable.
- **Navigation:** Eight tabs in this order: Bid Sheet Designer, Bid Entry, Compare, Adjust, Scores, Change Orders, Report and Settings. Bid Sheet Designer opens first. Clearly indicate the active tab. Switching tabs preserves all entered information.
- **Tab headers:** each tab starts with its title and a one-line description of what to do there. No build-stage numbers or "Build stage N of 8" labels appear anywhere in the app.
- **Walkthrough:** a guided tour of about 9 steps: welcome, the tabs, Bid Sheet Designer and the Excel download, Bid Entry (import, edit and remove), Compare, Adjust, Scores and award, Report, then Save project and Settings.
  - Each step switches to the right tab, outlines the element it describes and shows a card with Back, Next and Skip.
  - It opens automatically on the first visit, unless turned off in Settings, and can be started again at any time from Settings.
  - Esc closes it, keyboard focus stays inside the card, and each step's text is announced to screen readers.
- **Field tips:** a small (?) button next to tricky fields: flag threshold, approved budget, leveling, alternate inclusion, what-if quantities, daily time-related cost, scoring weights, safety and experience points, reason for award, markup, bond rate, Template ID, and checklist questions.
  - Clicking, tapping or pressing Enter opens a one-line tip. Esc or clicking elsewhere closes it.
  - The tip is linked to its field for screen readers. Tips can be hidden in Settings.
- **Light and dark mode:** a Light/Dark toggle in Settings switches the whole app, charts included. Text meets WCAG AA contrast in both themes. Printing always uses the light theme.
- **Bid Sheet Designer:** Show a live preview that updates when the user changes base items, alternates, units, quantities or template fields, including project name, bid due date, instructions and checklist definitions. The fixed Total planned duration row always shows in the preview.
- **Glossary:** A small button in the header opens a side panel without leaving the current tab or losing information. Include these terms: bid item, lump sum (LS), unit price, amount (extended price), total planned duration, low bidder, leveling, alternate, unbalanced bid, bid bond, addenda, change order and markup.
- **Tables and low-bid highlighting:** Use readable tables, clear headings, labeled units and dollar amounts, and consistent monetary formatting following Rules and Assumptions. Highlight the lowest eligible, complete, comparable current-revision bid. Highlight tied low bids equally. Never highlight outdated or incomplete bids as low bidders.
- **Warnings:** Use both color and descriptive text; never communicate a warning through color alone.
- **Demonstration data:** Provide a clearly labeled **Load demonstration data** button and separate **Reset demo** and **Clear demo data** controls. Use an isolated demo workspace; never silently mix it with real project data or overwrite real project information or its autosave.
- **Accessibility:** Use readable text, sufficient contrast, clear buttons, visible keyboard focus and keyboard-friendly navigation.

## Validation
Test cases have expected results, but those results are not automatically verified. Status tracks independent recomputation of expected behavior, not whether software tests have run:
- **Not independently verified:** no independent recomputation and review has been recorded.
- **Independently verified:** a reviewer has recomputed the expected result from the stated inputs and formulas and recorded the check.

The sample data and all calculation expectations below are illustrative. No case is currently marked Independently verified. Before treating a calculation as verified, a reviewer must independently recompute it from the stated inputs and formulas. The cited FHWA document is construction bid-review guidance, not proof of BidWise's sample calculations.

Approved budget: $130,000.

| Item | Unit | Qty | Alpha | Bravo | Charlie | Median bid |
|---|---|---|---|---|---|---|
| Mobilization | LS | 1 | $18,000 | $25,000 | $22,000 | $22,000 |
| Excavation | CY | 1,000 | $11 | $14 | $17 | $14 |
| Aggregate base | TON | 500 | $29 | $31 | $28 | $29 |
| Asphalt paving | TON | 800 | $105 | $92 | $102 | $102 |

### Core calculations and ranking

1. **Ranking:** Alpha $127,500, then Bravo $128,100, then Charlie $134,600. Alpha is $2,500 (1.9%) below the $130,000 budget. No result contains an engineer's estimate. **Status: Not independently verified.**
2. **Math error:** if Charlie submits $133,600, flag a $1,000 difference. **Status: Not independently verified.**
3. **What-if:** Alpha and Bravo tie at about 846.15 tons of asphalt. Above that, Bravo is lowest. **Status: Not independently verified.**
4. **Change order:** for Alpha, add 200 CY of excavation, $5,000 of new work at 15% markup, 3 days at $500 per day and a 2% bond on the whole change. The change order is $9,639, and the revised contract is $137,139. **Status: Not independently verified.**
22. **Math difference threshold boundaries:** for a complete current-revision bid with a calculated total of $100.00, test submitted totals of $99.01, $99.00 and $98.99. The $0.99 difference is not flagged; differences of exactly $1.00 and $1.01 are flagged. Repeat those same submitted-total values with an outdated bid whose original-revision reconstructed total is $100.00 and current matched-items subtotal is $60.00. Compare the submitted total only with the applicable reconstructed total for its own revision; do not compare across scopes or revisions. The outdated bid remains incomplete and unranked when a current item is missing. **Status: Not independently verified.**
23. **Ranking ties:** use three eligible, complete, comparable current-revision bids with totals of $100, $100 and $120, plus an unreviewed outdated bid and an incomplete bid. The first two bids share rank 1 and are both identified and highlighted as tied for lowest; the third receives rank 3. The outdated and incomplete bids do not affect the ranking and are not highlighted as low bidders. **Status: Not independently verified.**

### Input validation and quantity precision

Also check that blank prices are flagged, negative typed-in prices are rejected, negative imported prices are flagged and treated as missing, zero and negative bid-item quantities are rejected, and tied bids share a rank. **Status: Not independently verified.**

8. **Quantity precision:** accept whole quantities for LS, EA and DAY; accept up to two decimal places for LF, SF, SY, CY, TON, GAL, LB, HR and MO. Reject zero, negative and over-precision bid-item quantities. **Status: Not independently verified.**
26. **Quantity precision boundaries:** test an LS quantity of 1.5, a CY quantity of 1.25, and a CY quantity of 1.234. Reject LS 1.5 because LS requires a whole number; accept CY 1.25; reject CY 1.234 because CY allows no more than two decimal places. **Status: Not independently verified.**

### Flags, scores, and comparisons

7. **Flags and scores (threshold 25%):**
   - No item is flagged as far from the other bids. The largest difference, Charlie's excavation, is $17.00/CY, 21.4% above the $14.00/CY median, which is not more than 25%.
   - No bid is possibly unbalanced. A separate check: with two LS items and three bids of $130/$70, $100/$100 and $100/$100, the first bid is 30.0% above the $100.00 median on one item and 30.0% below it on the other, so it is screened as possibly unbalanced.
   - Totals vs. the $130,000 budget: Alpha 1.9% below, Bravo 1.5% below, Charlie 3.5% above.
   - Price points: Alpha 100.0, Bravo 99.5, Charlie 94.7.
   - Risk: Alpha 0, Bravo 0, Charlie 0. Charlie's risk is 25 with the case 2 math error.
   - Completeness: 100 for every bid, when all checklist items are Yes.
   **Status: Not independently verified.**
18. **Zero comparison values:** use two LS items, each with quantity 1, and an approved project budget of $0.00. For the first item, enter unit prices of $0.00, $0.00 and $10.00/LS for three eligible bidders; for the second item enter $100.00/LS, $110.00/LS and $120.00/LS. The first item's median is $0.00 because the two zero prices are included; the second item's median is $110.00. Show N/A and explain why the first item's median comparison and the budget percentage are skipped; show the budget dollar difference ($100.00 for the first bidder); skip the budget risk factor; retain zero-price flags; and do not divide by zero or substitute zero for a missing comparison. **Status: Not independently verified.**
19. **Partial score range:** use two LS items, each with quantity 1. Alpha enters $100.00/LS for both items and has a 10-day total planned duration, 80 safety points and 90 experience points. Bravo enters $10.00/LS for the first item, leaves the second price blank, and has the same schedule and scores. Bravo's price factor is N/A because it is incomplete. Its schedule, safety and experience factors are 100, 80 and 90 points. Renormalize their 20%, 10% and 10% weights to 100%; the expected partial score is 92.5 points, labeled Partial with Price listed as omitted. Bravo remains unranked, and its partial score is not used for award comparisons. Missing prices are not zero, and no score may be outside 0–100. If no factors are valid, display N/A. These expected values remain unverified until an independent reviewer recomputes them. **Status: Not independently verified.**
24. **Flag threshold boundaries:** at the default 25% threshold, use three eligible current-revision prices: $100.00, $100.00, and, in separate runs, $124.99, $125.00 or $125.01. The median remains $100.00 in each run. The target price is not flagged just below 25% or at exactly 25%; it is flagged just above 25% against the median. This follows the existing rule that "more than" is strictly greater than the threshold; equality does not trigger a flag, so no additional decision is needed. **Status: Not independently verified.**
25. **Complete best-value score:** use two complete current-revision bids for one LS item with quantity 1. Alpha bids $100.00 and has a 10-day total planned duration, 90 safety points and 70 experience points. Bravo bids $120.00 and has an 8-day total planned duration, with valid safety and experience inputs. Use the default weights: Price 60%, Schedule 20%, Safety 10%, Experience 10%. Alpha's factors are 100, 80, 90 and 70 points; the complete weighted score is 92.0 points. Label the score Complete, include all four factors, and keep it within 0–100. **Status: Not independently verified.**

### Templates, imports, and revision integrity

5. **Bid sheet round trip:** design a sheet, fill it in with the sample prices, and import it. The results should match case 1. **Status: Not independently verified.**
6. **Bad sheet:** a changed immutable quantity or a missing column is rejected with the exact difference or layout error. Text in a price cell is flagged, treated as missing and requires correction. **Status: Not independently verified.**
9. **Template integrity and revisions:** verify the 12-character SHA-256 check code; reject changed immutable project, item or alternate fields with exact expected and received values; import a valid older revision as outdated, show its differences, and exclude it until explicit review and confirmation. Verify that changing project-only custom metadata or the budget does not change the contractor CSV or Template ID. **Status: Not independently verified.**
10. **Repeated import:** importing identical file contents for the same bidder and project warns and requires confirmation to replace the existing bid or keep both. **Status: Not independently verified.**
11. **Price fields:** a blank Unit Price leaves the bid incomplete; a blank Amount is allowed; a missing Total Bid is flagged. Invalid text and negative imported prices are flagged and treated as missing until corrected. **Status: Not independently verified.**
12. **CSV formula safety:** export formula-like text with a spreadsheet-safe representation; verify original stored text and the Template ID check remain unchanged and no formula is executed. **Status: Not independently verified.**
15. **Canonical Template ID serialization:** use Project Name `Road Rehab`, Bid Due Date `2026-03-15`, and Instructions `Return as CSV, not Excel.\nEmail by due date.`. Add these items in order: Item No. `1`, Description `Mobilization`, Unit `LS`, Quantity `1`; Item No. `2`, Description `Asphalt, Phase A\nOverlay Café`, Unit `TON`, Quantity `800`. Add Alternate No. `1`, Description `Signal upgrades`, Unit `EA`, Quantity `2`. Add the schedule key `Total planned duration (calendar days)` and checklist keys `Bid bond` and `Addenda acknowledged`, in that order. In these text values, `\n` denotes one LF character. The expected 12-character V2 check code is `DB864029F2A0`. (Before Step 10 the schedule key was `Proposed duration (calendar days)` and the code was `AF657BB7E28B`; the serialization format did not change.) Repeating these exact values must produce the same serialized bytes and code. Adding a trailing space or changing capitalization must preserve that exact difference in the serialization, not normalize it away. Expected result source: the canonical V2 serialization rules in File Formats and SHA-256 over the specified byte sequence. **Status: Not independently verified.**
21. **Template revision UTC date:** freeze the clock at `2026-03-15T00:30:00Z` when creating a template with bid due date `2026-03-20`; its Template ID date component is `20260315`, and the due date remains a separate check-code input. Re-download the same revision and verify its saved UTC creation date and Template ID do not change. Change an immutable item description and create a revision at `2026-03-16T00:15:00Z`; verify a new snapshot is created with date component `20260316`, a new check code, and the original snapshot remains unchanged. **Status: Not independently verified.**

### Outdated bids and award eligibility

16. **Outdated item matching:** current revision has Item No. `1` Mobilization (`LS`, Quantity `1`), Item No. `2` Excavation (`CY`, Quantity `1,000`), and Item No. `3` Aggregate base (`TON`, Quantity `500`). The older bid has Item No. `1` with unchanged fields and a price of `$18,000/LS`; Item No. `2` Excavation (`SY`, Quantity `1,000`) priced at `$11/SY`; and Item No. `4` Old item (`SF`, Quantity `10`) priced at `$8/SF`. Before review, exclude the whole bid. After the user reviews and explicitly includes it, match only Item No. `1`; flag Item No. `2` as changed, Item No. `4` as deleted, and current Item No. `3` as unmatched. Only the unchanged Item No. `1` price enters current comparisons; the changed/deleted prices are historical-only, Item Nos. `2` and `3` are missing, and the bid is incomplete and unranked. No old price is mapped to a different current item. **Status: Not independently verified.**
17. **Award and change-order eligibility:** enter one current-revision bidder and one outdated bidder that has not been reviewed. The current bidder remains selectable under existing eligibility rules; the outdated bidder is absent from award and change-order source choices, and an attempt to use it is blocked with an explanation. After review and explicit inclusion, the outdated bidder becomes selectable subject to the existing bid rules. If a previously awarded bid later becomes outdated, retain the award record but disable change-order pricing until review and inclusion. **Status: Not independently verified.**
20. **Outdated total separation:** the original revision has Item 1 Mobilization (LS, quantity 1, unit price $100) and Item 2 Excavation (CY, quantity 10, unit price $5). The original submitted total is $149. The current revision retains Item 1 unchanged but changes Item 2 quantity to 20. After review and inclusion, preserve the original submitted total as $149, reconstruct the original-revision total as $150, and flag the $1 math difference against that historical total. Show a current matched-items subtotal of $100. Do not compare $149 with $100 or flag that difference as a math error. Item 2 is missing for current scope, so the bid is incomplete and unranked; preserve its historical price and do not use either displayed total as a complete current-scope rank. Expected values remain unverified until independently recomputed. **Status: Not independently verified.**

### Historical calculations and exports

13. **Historical calculations:** reopen a saved project in a newer app and verify its saved results remain visible; separately recalculate and verify the prior results are preserved. **Status: Not independently verified.**
14. **Exports:** verify the comparison CSV's common and bidder-prefixed fields, `TOTAL` row and included-alternates total; the flags CSV fields; the scores CSV's source/status fields and blank score fields for unreviewed outdated bids; and the printable report's detailed alternate and outdated-revision information. **Status: Not independently verified.**
27. **Alternate inclusion and exclusion:** create a base item, Mobilization (`LS`, quantity `1`), and an alternate, Traffic control (`EA`, quantity `2`). Alpha bids `$100/LS` for the base and `$10/EA` for the alternate; Bravo bids `$110/LS` for the base and `$5/EA` for the alternate. With the alternate excluded, the base totals remain `$100` and `$110`, the included-alternates total is `$0` for each bidder, and the adjusted totals are `$100` and `$110`. Include the alternate: base totals remain `$100` and `$110`, included-alternates totals become `$20` and `$10`, and adjusted totals become `$120` for each bidder. Verify the comparison and CSV distinguish base totals, included-alternates totals and adjusted totals; the printable report shows the alternate's description, unit, quantity, bidder prices, inclusion status and amounts. These expected values follow the existing alternate formula and remain unverified. **Status: Not independently verified.**

### Usability update (Step 9)

28. **Removing an awarded bid:** using the sample data, award Alpha with a reason and price the case 4 change order, then remove Alpha. The confirmation says the award and change order will be cleared. After confirming, Alpha is gone, the award, award date, reason and change order are cleared, and Bravo ($128,100) and Charlie ($134,600) rank 1 and 2. Removing a bid that isn't awarded leaves any existing award unchanged. **Status: Not independently verified.**
29. **Bid edit history:** import Charlie's sample sheet, then edit Excavation from $17.00/CY to $15.00/CY with the reason "Bidder confirmed typo." Charlie's calculated total becomes $132,600 and the bid shows **Edited after import**. The original $17.00/CY is kept in its original values, the edit history has one entry (field, $17.00, $15.00, reason, date and time), and the report and scores CSV (Edited = Yes) show the edit. Saving without a reason, or with a negative price, is refused. Editing an outdated bid is blocked with the explanation in Processing. **Status: Not independently verified.**
30. **Excel round trip:** download the sample project's `.xlsx` sheet, fill in Alpha's sample prices, total and checklist in the yellow cells, save it as `.xlsx` with normal Excel compression, and import it. It is Accepted, and the totals and ranks match case 1. The same sheet saved as CSV gives the identical result. **Status: Not independently verified.**
31. **Excel sheet integrity:** in the downloaded workbook, only the highlighted cells can be edited, and the Checklist responses offer Yes and No. An `.xlsx` with a changed quantity is rejected with the expected and received values, worksheet row and column letter. A non-`.xlsx` file renamed to `.xlsx` is rejected as not a valid workbook. **Status: Not independently verified.**
32. **Settings persistence:** switch to Dark, turn off field tips and the first-visit walkthrough, then reload. All three settings are kept. Save and reopen a project file, load and clear the demo, and open another project: the settings don't change, and they never appear in a project file. Start walkthrough in Settings opens the tour at step 1 at any time. **Status: Not independently verified.**

### Estimate removal and total planned duration (Step 10)

33. **No engineer's estimate:** open a project that still has old estimate prices on its items. No estimate field appears in the designer, no result, flag, chart, report section or CSV mentions an estimate, and new and demo projects contain no estimate fields. With three bids of $10.00, $10.00 and $12.60/CY, the $12.60 price is flagged "Far from the other bids": 26.0% above the $10.00/CY median bid. With the sample bids and a $110,000 budget, every total is more than 10% above the budget (Alpha $127,500 is 15.9% above), so each gets the 10-point budget risk factor; with the $130,000 budget none does. **Status: Not independently verified.**
34. **Total planned duration on the bid sheet:** every new sheet has exactly one `SCHEDULE` row, `Total planned duration (calendar days)`, as a yellow required cell. Import two sheets with 100 and 125 days: the bids store 100 and 125 calendar days, the Scores tab shows them read-only, and their schedule points are 100 and 80. A value of 12.5 is flagged under "Total planned duration" and treated as missing. Changing a bid's duration to 90 days with Edit requires a reason and records "Total planned duration (calendar days)" in the edit history. **Status: Not independently verified.**
35. **Duration what-if:** use the sample bids with planned durations Alpha 120, Bravo 100 and Charlie 110 calendar days and a daily time-related cost of $500 per calendar day. With every what-if duration equal to the planned duration, totals and ranks are unchanged. Set Alpha's what-if duration to 130 days: change +10 calendar days, time-related cost change +$5,000, what-if adjusted total $132,500, and what-if ranks Bravo 1, Alpha 2, Charlie 3. Set Charlie's to 100 days instead: −10 calendar days, −$5,000, $129,600. The saved bids and base totals never change. A negative daily cost, and what-if durations that are not whole numbers from 0 to 3,650 days, are rejected. A bid with no planned duration gets no time-related change and says why. **Status: Not independently verified.**

## Sources
- Federal Highway Administration, [*Guidelines on Preparing Engineer's Estimate, Bid Reviews and Evaluation*](https://www.fhwa.dot.gov/programadmin/contracts/ta508046.cfm), construction bid-review guidance. It replaces the 2004 guidance and provides context for bid review; it does not verify BidWise's sample calculations.
- Course materials for CCE 220.
- Chart.js (chartjs.org), MIT license, version recorded in `lib/`.

## Open Questions
No open product decisions are currently recorded. The sample calculation values remain unverified until a reviewer independently recomputes them from the stated inputs and formulas.

## Build Plan
BidWise was built in 8 steps over about one week. Step 9 (a usability update) and Step 10 (estimate removal and total planned duration) were added after the first release. Each step ends with something that can be checked, and is pushed only when its validation cases pass (see AGENTS.md).

### Spec decisions to fold in (made 2026-12-02, for Sienna)
- **Alternates:** add `ALTERNATE` rows to the bid sheet CSV, after the ITEM rows and priced like items. The serialization tag changes to V2, and case 15's expected code is recomputed.
- **Contract amount:** the original contract is the awarded bid's calculated total plus included alternates. Leveling never changes contract money. Case 4 stays $137,139.
- **Quantity changes:** what-if quantities (Adjust tab) and change-order quantity changes are separate fields.
- **Name:** the app is called BidWise, and the spec title changes to match.

### Steps
1. **Skeleton, data model and test harness:**
   - The folder layout from Platform and Data.
   - The 7 tabs and the Glossary panel.
   - Chart.js saved locally.
   - One shared project data object.
   - All validation cases in `tests/cases.js`, marked pending.
   - GitHub Pages turned on.
   - *Done when:* the app opens offline and from the Pages link, and both test runners run.
2. **Calculation engine (`js/calc.js`):** totals, ranking and ties, math errors, budget differences, flags, the unbalanced screen, leveling, alternates, what-if and crossover, best-value, completeness and risk scores, and change order cost. *Must pass:* 1–4, 7, 18, 19, 22–25, 27.
3. **Bid Sheet Designer and sheet export:**
   - Base-item and alternate rows with unit precision, and the live preview.
   - Template revisions with UTC dates.
   - The SHA-256 check code, built in so it works on local files and in Node.
   - The CSV writer, with formula safety.
   - Print sheet.
   - *Must pass:* 8, 12, 15, 21, 26.
4. **Import and Bid Entry:**
   - Reading and checking returned CSVs: Accepted, Flagged or Rejected.
   - Typed-in bids.
   - Repeated-import detection.
   - Outdated-revision review and item matching.
   - *Must pass:* 5, 6, 9, 10, 11, 16, 20.
5. **Saving, autosave and demo workspace:**
   - Saving and opening project files, with checks.
   - Autosave and the restore prompt.
   - A separate demo workspace.
   - *Must pass:* 13, and a save → open round trip.
6. **Compare, Adjust and Scores tabs, award and charts:**
   - The comparison table with low-bid highlighting, and the flags list with notes.
   - The Adjust tab and the scores table.
   - The award, with a required reason.
   - The 4 charts.
   - Tablet and keyboard support.
   - *Must pass:* 17, and earlier results shown correctly on screen.
7. **Change Orders, printed report and CSV exports:**
   - The Change Orders tab.
   - The letter-size landscape report: a summary page and 7 detail sections.
   - The 3 CSV exports.
   - *Must pass:* 4, 12, 14.
8. **Final verification and release:**
   - All cases pass in `tests/tests.html` and `node tests/run.js`.
   - Browser, iPad, offline and keyboard checks.
   - Independent verification of the expected values.
   - The GitHub Pages link confirmed, and a README added.
9. **Usability update** (added 2026-12-07, after the first release):
   - **Remove build-stage labels:** delete every "Build stage N of 8" label and stage number from the tab headers in `index.html`. Keep each tab's title and description, and rename the `.stage-card` styles to `.tab-intro`.
   - **Edit and remove bids:**
     - Edit and Remove buttons on every bid in Bid Entry, including CSV and `.xlsx` imports.
     - Edits need a reason, keep the original values and an edit history, and label the bid "Edited."
     - Removing an awarded bid warns first, then clears the award and change order too.
     - New `sheet.updateBid()` and `sheet.removeBid()`.
   - **Highlighted Excel bid sheet:**
     - New `js/xlsx.js` writes the `.xlsx` workbook with yellow, unlocked input cells, locked gray cells, a Yes/No checklist dropdown and a "How to fill in" sheet. It also reads returned workbooks.
     - Split `importBidCsv()` so CSV and `.xlsx` share `importBidRows()`.
     - The Designer gets a Download Excel sheet button. The preview and Print sheet highlight the same cells. Bid Entry accepts `.xlsx` and `.csv`.
   - **Settings tab** (8th tab):
     - New `js/help.js` with the first-visit walkthrough (replayable from Settings at any time) and (?) field tips with an on/off switch.
     - A Light/Dark toggle. Move the hard-coded colors in `styles.css` to theme variables, re-theme the charts, and always print in light colors.
     - Settings are saved in the browser separately from projects.
   - **Spec, report and exports:** edits are listed in report section 7, and the scores CSV gets an Edited column. Update `storage.js` so edit history is saved.
   - *Must pass:* 28–32, with 1–27 still passing in both test runners.
10. **Estimate removal and total planned duration** (added 2026-12-07):
    - **Remove the engineer's estimate:** take the estimate columns off the item and alternate tables in the Bid Sheet Designer, and drop estimate fields from new, demo and reopened projects. Item flags use only the median bid. The unbalanced screen uses items more than *T* above and below the median. The 10-point risk factor compares the total with the approved budget. The Compare table, item grid, total chart, report and CSV exports show the median bid and the budget instead. The comparison CSV replaces the estimate columns with Median Bid Unit Price ($).
    - **Total planned duration on every bid sheet:** replace the Schedule questions box with one fixed `SCHEDULE` row, `Total planned duration (calendar days)`, a yellow required cell that contractors fill in. It feeds the schedule score. The Scores tab shows it read-only; it is changed only with Edit (reason required). Case 15's vector is recomputed for the new key.
    - **What-if durations (Adjust tab):** a daily time-related cost ($ per calendar day) and a what-if duration per bidder. Time-related cost change = (what-if days − planned days) × daily cost, added to the what-if adjusted total and ranks. Saved in project settings, listed in report section 3.
    - *Must pass:* 33–35, with 1–32 still passing in both test runners.

### Schedule
| Day | Step |
|---|---|
| 1 | Step 1 |
| 2 | Step 2 |
| 3 | Step 3 |
| 4 | Step 4 |
| 5 | Steps 5–6 |
| 6 | Step 7 |
| 7 | Step 8 |
| 8–9 | Step 9 (usability update) |
| 9 | Step 10 (estimate removal and total planned duration) |

### If we fall behind
Cut in this order. Each item stays in the spec, marked "not yet built."
1. Outdated-revision review. Older sheets get rejected with a message instead.
2. Recalculating saved results under newer rules.
3. Report polish beyond the summary page and item table.
4. iPad testing.

## Team Workflow
| Person | Role |
|---|---|
| Sienna Richards | Owns the spec (spec.md): keeps it complete and consistent, and folds in new decisions |
| Parker Vannoy | Owns the build plan: keeps the steps, schedule and cut list up to date |
| Trace (joins the repo 2026-12-03) and Parker Vannoy | Build the app in the 10 steps of the Build Plan |
| Sienna, Parker and Trace | Run every validation case together and make minor adjustments to the app |

- **Building:** Trace and Parker split the steps between them. Before starting a step, pull and add a prompts.md entry saying who is taking it. Steps 2 and 3 can be built at the same time.
- **Spec changes during the build:** if building turns up a gap or contradiction, tell Sienna. Sienna updates spec.md before the code goes ahead.
- **Validation and adjustments:**
  - After Step 7, all three run every validation case in both test runners and check the app by hand.
  - Fixes are kept to minor adjustments. Anything bigger goes back through Sienna (spec) and Parker (build plan).
  - A case is marked "Independently verified" only after someone who didn't write that code has recomputed its expected values.
- **Step 9 spec edits:** Parker added the Step 9 requirements to Workflow, Out of Scope, Platform and Data, Inputs, Processing, Outputs, File Formats, Look and Feel and Validation (cases 28–32) on 2026-12-07. Sienna, as spec owner, should review them for consistency before Step 9 is built.
- **Step 10 spec edits:** Parker removed the engineer's estimate and added the total planned duration and what-if durations across Purpose, Workflow, Inputs, Processing, Outputs, File Formats, Rules, Look and Feel and Validation (cases 1, 7, 9, 15, 18, 24 revised; 33–35 added) on 2026-12-07. Sienna, as spec owner, should review them for consistency.
- **Every change:** follow AGENTS.md. Pull first, rerun validation, push only passing work, and log in prompts.md.
