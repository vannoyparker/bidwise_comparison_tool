# Construction Bid Comparator

## Purpose
Help an estimator or project owner compare contractor bids, spot problems and see what could change which bidder is lowest. The user makes the final decision.

## Inputs
- Request for bids sheet design: the user chooses the items, units, quantities and extra fields (such as schedule days and checklist items), then names the project
- Bid items: description, unit, quantity and engineer's estimate unit price
- Each bidder's unit prices and submitted total
- CSV file import of returned bid sheets (or typed entry)
- Leveling adjustments, alternates and quantity changes
- Checklist: signature, bid bond, addenda and qualifications
- Schedule, safety score, experience score and scoring weights
- Change order: quantity changes, new work costs, markup, bond rate, added days and daily cost

## Calculations
- **Bid sheet template:** build a fixed-layout sheet from the user's design, with locked item, unit and quantity columns and blank cells for contractors to fill in. Each sheet carries a template ID.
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
- Request for bids sheet, downloaded as a CSV (and optionally printable) to send to contractors, with instructions and a bid due date
- Import results showing which returned sheets were accepted, and any errors
- Bid comparison table with totals and rankings
- Warning flags with reasons
- Best-value, completeness and risk scores
- Change order breakdown and revised contract totals
- Charts
- Printable summary report and CSV export

## Look and Feel
- Clean, professional single-page web app
- Tabs: Bid Sheet Designer, Bid Entry, Compare, Adjust, Scores, Change Orders and Report
- Bid Sheet Designer is the first tab, with a live preview of the sheet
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

## Out of Scope
- Emailing sheets to contractors or collecting bids online
- Reading sheets saved as PDF, scanned or photographed, or edited into a different layout
- Logins or a database
- Reading PDF bids
- AI choosing the winner
- Deciding whether a bid should be legally rejected
- Multiple users editing at once
- Tracking change order history
