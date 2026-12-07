# Prompt Log

Every request sent to an agent is logged here, newest at the bottom. See AGENTS.md.

Entry format:

```
## <#> — <YYYY-MM-DD>
- **Entered by:** <git config user.name>
- **Request:** <what was asked>
- **Changes:** <files created/edited and what changed>
- **Result:** <worked / failed / partial, plus validation status>
```

---

## 41 — 2026-12-06
- **Entered by:** Trace Jackson
- **Request:** Pull the current spec and prompt log, then start building the app in stages and commit and push each completed stage.
- **Changes:** Added the offline app shell with seven workflow tabs and glossary, shared project data model, sample project fixture, pinned local Chart.js asset and license, and browser/Node validation-case registries for all 27 spec cases.
- **Result:** Partial. The app opens offline, the browser checks for tabs/glossary passed, and the Node registry check passed. GitHub Pages is not enabled (site endpoint returns 404); this session has no authenticated GitHub settings access to enable it.


## 42 — 2026-12-06
- **Entered by:** Trace Jackson
- **Request:** Continue the staged build with the next spec step and commit/push each completed step.
- **Changes:** Implemented calculation rules for totals, base and adjusted rankings, ties, math errors, estimate and budget comparisons, flags, unbalanced bids, what-if quantities and crossovers, alternate/leveling totals, best-value/completeness/risk scores, and change-order costs. Added executable shared checks for spec cases 1–4, 7, 18, 19, and 22–25 and 27.
- **Result:** Worked. All 12 Step 2 calculation cases pass in both browser and Node runners; independent-verification statuses remain pending as required by the spec.


## 43 — 2026-12-06
- **Entered by:** Trace Jackson
- **Request:** Use V2 Template ID serialization for contractor-facing alternates and align the spec before starting Step 3.
- **Changes:** Aligned the workflow, bid sheet format, revision rules, canonical V2 serialization and validation vector with contractor-facing alternate rows. Alternate estimates and project-only metadata are excluded from the sheet and Template ID.
- **Result:** Worked. `git diff --check` passes, all 12 executable Stage 2 validation cases pass, and the V2 case 15 vector independently recomputes to `AF657BB7E28B`. The 27 independent-verification statuses remain pending; Stage 3 implementation has not started.


## 44 — 2026-12-06
- **Entered by:** Trace Jackson
- **Request:** Continue the staged build with the next spec step and commit/push each completed step.
- **Changes:** Built the Bid Sheet Designer with stable base-item and alternate numbering, unit-specific positive quantity validation, live contractor preview, immutable template snapshots with UTC revision dates, canonical V2 SHA-256 Template IDs, spreadsheet-safe fixed-width CSV export, and print-only sheet styling. Added executable checks for cases 8, 12, 15, 21 and 26.
- **Result:** Worked. All 17 executable validation cases pass in Node and the browser runner. Browser checks confirmed saving/export readiness, invalid LS quantity rejection, valid CY quantity acceptance, new IDs for immutable edits, and no new revision for estimate-only edits. The 10 unimplemented cases and all 27 independent-verification statuses remain pending.


## 45 — 2026-12-06
- **Entered by:** Trace Jackson
- **Request:** Continue the staged build through spec steps 3–8, committing and pushing each completed step.
- **Changes:** Completed Step 4 with a strict UTF-8/RFC-style CSV parser, saved-revision/layout/immutable-cell validation, price and total checks, source fingerprints, duplicate replace-or-keep-both decisions, outdated item/alternate matching and review, typed bids, and Bid Entry screens. Added executable checks for cases 5, 6, 9, 10, 11, 16 and 20.
- **Result:** Worked. All 24 executable validation cases pass in Node and the browser runner; browser checks confirmed typed bid entry, a valid CSV import and duplicate confirmation. The remaining 3 cases and all 27 independent-verification statuses remain pending.


## 46 — 2026-12-07
- **Entered by:** Trace Jackson
- **Request:** Continue through spec steps 3–8, implementing each stage and committing and pushing it after validation.
- **Changes:** Completed Step 5 with versioned project JSON serialization and validation, project file open/download, one-second local autosave and the dated restore prompt, saved calculation-history preservation, and an isolated demo workspace that can be reopened, reset or cleared. Added reloadable designer controls and executable round-trip/autosave checks for case 13.
- **Result:** Worked. All 25 executable validation cases pass in Node and the browser runner. Browser checks verified the save-file JSON Blob/name, valid and rejected project-file opening, autosave and restoration, and real/demo workspace isolation; 2 validation cases and all 27 independent-verification statuses remain pending.


## 47 — 2026-12-07
- **Entered by:** Trace Jackson
- **Request:** Continue Steps 3–8 from the spec, completing each stage and committing and pushing it after validation. This entry covers Step 6: Compare, Adjust and Scores, award and charts.
- **Changes:** Completed comparison totals and item-percent views, eligibility-aware rankings, flag filters and saved notes, leveling and alternate controls, quantity scenarios and crossover analysis, editable scoring inputs and weights, risk/completeness/best-value views, award recording with required reason and preserved-ineligible award warnings, and the total, crossover and best-value charts. Updated validation-page stage label and analysis styling.
- **Result:** Worked. All 25 executable validation cases pass in Node and the browser runner. Browser checks covered totals and ranks, the 846.15 TON crossover, included alternates, zero-quantity what-if, invalid quantity precision, zero-budget N/A explanation, flag filtering/notes, scoring inputs, award-reason enforcement, outdated award eligibility and refresh after clearing demo data. Two cases remain pending for Step 7 (exports/report and change-order eligibility); all 27 independent-verification statuses remain pending.


## 48 — 2026-12-07
- **Entered by:** Trace Jackson
- **Request:** Continue Steps 3–8 from the spec, completing each stage and committing and pushing it after validation. This entry covers Step 7: Change Orders, printed report and CSV exports.
- **Changes:** Added eligible-award-based change-order inputs and calculation with signed quantity/precision checks, new-work markup, time, bond, contract totals and N/A handling. Added the printable summary plus seven detail sections, repeated print header/footer, and comparison, flags and scores CSV downloads with BOM, CRLF, formula-safe text and numeric fields. Added export and change-order validation coverage.
- **Result:** Worked. All 27 executable cases pass in the Node and browser validation runners; all 27 independent-verification statuses remain pending. Browser checks confirmed the $9,639 change-order example and $137,139 revised contract, all eight report sections, chart rendering, CSV downloads and print invocation.


## 49 — 2026-12-07
- **Entered by:** Trace Jackson
- **Request:** Continue Steps 3–8 from the spec, completing each stage and committing and pushing it after validation. This entry covers Step 8: final verification and release.
- **Changes:** Added the project README and a GitHub Actions workflow to publish the app to GitHub Pages from the `main` branch.
- **Result:** All 27 executable cases pass in Node and the browser runner. The sample totals, estimate, crossover, change-order total and revised contract were independently recomputed. Offline asset, tablet-sized viewport and keyboard-navigation checks passed; physical iPad testing and all independent-verification statuses remain pending. The deployment workflow is ready, but both runs failed because the repository has Pages disabled and the workflow token cannot enable it (`Resource not accessible by integration`); the Pages URL still returns HTTP 404. The repository administrator must set **Settings → Pages → Build and deployment → Source: GitHub Actions**, then run the workflow.
