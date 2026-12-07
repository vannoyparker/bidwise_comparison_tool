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

## 4 — 2026-11-30
- **Entered by:** Sienna Richards
- **Request:** Pull the latest changes from GitHub and summarize what teammates changed since the last session.
- **Changes:** Pulled and reviewed commit cd412834a84f0a168a40f80a7589aedc0cfa7a44.
- **Result:** Worked. Pull succeeded and the worktree is clean. Validation not run because spec.md doesn't exist yet.


## 6 — 2026-11-30
- **Entered by:** Sienna Richards
- **Request:** Pull the latest changes from GitHub and summarize what teammates changed since the last session.
- **Changes:** Pulled and reviewed commits adding spec.md and updating prompts.md.
- **Result:** Worked. The sample calculations were checked manually; application behavior cannot be validated because no app code exists yet.


## 10 — 2026-12-02
- **Entered by:** Sienna Richards
- **Request:** Work only on the Inputs section; identify unclear or missing inputs and suggest a range, default and control for each, without building anything.
- **Changes:** Updated only the Inputs section with recommended ranges, defaults and controls, incorporating the user's decisions. No application code or other spec sections were changed.
- **Result:** Worked. Sample calculation cases were rechecked; application behavior cannot be tested because the repository has no app implementation. Unit and currency lists and numeric precision remain to be finalized.


## 27 — 2026-12-02
- **Entered by:** Sienna Richards
- **Request:** Pull the latest changes from GitHub and summarize what teammates changed since my last session.
- **Changes:** Pulled and reviewed Parker Vannoy's detailed Processing rules and formulas, including the new flags-and-scores validation case.
- **Result:** Worked. Pull succeeded and the sample calculation checks passed. CSV import behavior cannot be executed because the repository contains no application implementation.


## 28 — 2026-12-02
- **Entered by:** Sienna Richards
- **Request:** Review and propose improvements to File Formats in spec.md; report issues and decisions, without changing the section or committing/pushing.
- **Changes:** Reviewed the full spec and drafted a proposed File Formats revision. No spec changes were made.
- **Result:** Awaiting user approval before replacing File Formats. No application code was changed, and nothing was committed or pushed.


## 29 — 2026-12-02
- **Entered by:** Sienna Richards
- **Request:** Revise the proposed File Formats section using the team's decisions, define CSV defaults and export fields, and list remaining decisions without changing other spec sections or committing/pushing.
- **Changes:** Prepared a complete revised File Formats proposal. No spec sections were edited.
- **Result:** Awaiting approval. The existing Inputs section still allows zero quantities, so a later approved edit is needed to align it with Workflow and CSV Import Rules.


## 30 — 2026-12-02
- **Entered by:** Sienna Richards
- **Request:** Incorporate the team's File Formats decisions, identify undefined export fields and consistency updates, and wait for approval without editing other spec sections or committing/pushing.
- **Changes:** Prepared the final proposed File Formats section and a list of calculation/processing gaps and cross-section updates. No spec sections were edited.
- **Result:** Awaiting approval before replacing File Formats. No application code was changed, and nothing was committed or pushed.


## 31 — 2026-12-02
- **Entered by:** Sienna Richards
- **Request:** Replace File Formats with the approved design, review other sections and recommend exact consistency edits without changing them, and do not write code, commit or push.
- **Changes:** Replaced only File Formats with the approved CSV, JSON, import, replay, and export requirements. Reviewed the requested sections and prepared exact follow-up recommendations.
- **Result:** File Formats updated and `git diff --check` passed. The documented Node validation could not run because Node is unavailable and the repository has no `tests/` files. Consistency edits to other sections await approval; no application code was changed, committed or pushed.


## 32 — 2026-12-02
- **Entered by:** Sienna Richards
- **Request:** Apply the approved Stage 2 consistency changes across Inputs, Workflow, Processing, Rules and Assumptions, Outputs, Platform and Data, and Validation without writing code or committing/pushing.
- **Changes:** Updated the approved sections for quantity precision, template revisions, CSV validation, eligible-bid scoring/charts, export contents, project-only custom metadata, and historical calculation replay. Clarified the scores CSV after the user's decision to include unreviewed outdated bids with status and blank current-score fields.
- **Result:** Spec consistency updates completed and contradictions reviewed. `git diff --check` passes and the stale-rule scan found no matches; the Node validation runner is unavailable. No application code was changed, and nothing was committed or pushed.


## 33 — 2026-12-02
- **Entered by:** Sienna Richards
- **Request:** Resolve the approved Template ID serialization, outdated-item matching, and award/change-order eligibility decisions; align related spec sections and add validation cases without writing code or committing/pushing.
- **Changes:** Defined a versioned, fixed-order UTF-8 serialization with explicit length prefixes and separators; specified matching only by stable item number plus unchanged description, unit and quantity; blocked award/change-order use of unreviewed outdated bids while preserving existing current-bid rules; aligned Workflow, Inputs, Processing, Outputs, File Formats, Platform and Data, and Rules and Assumptions; added validation cases for all three decisions.
- **Result:** Worked. The documented SHA-256 vector (`E7D834982ADF`) and whitespace check pass. The Node validation runner could not run because Node is unavailable. No application code was changed, and nothing was committed or pushed.


## 34 — 2026-12-02
- **Entered by:** Sienna Richards
- **Request:** Finalize Rules and Assumptions for units, rounding, blanks, zero/negative values, denominators, ties, flags, math errors, scores, eligibility and award decisions; align related sections, remove unsupported spreadsheet references, and do not write code or commit/push.
- **Changes:** Updated Rules and Assumptions and aligned Inputs, Processing, Outputs and Validation; clarified missing/zero comparison handling and crossover behavior; removed the unsupported hand-check spreadsheet reference.
- **Result:** Specification consistency review completed and `git diff --check` passes. Node.js and the documented test runner are unavailable. No application code was changed, and nothing was committed or pushed.


## 35 — 2026-12-02
- **Entered by:** Sienna Richards
- **Request:** Incorporate the approved decisions on the FHWA source, partial best-value scores, outdated-bid totals and Template ID revision dates; align the specification, preserve existing requirements, and do not write code or commit/push.
- **Changes:** Replaced the superseded FHWA citation and marked sample calculations unverified; defined normalized partial scores and non-ranking use; separated historical submitted, reconstructed and current matched/current-scope totals; defined snapshot-stored UTC revision dates; aligned Workflow, Inputs, Processing, Outputs, File Formats, Platform and Data, Rules and Assumptions, Validation and Sources.
- **Result:** Specification updates completed and `git diff --check` passes. Node.js and the documented browser/terminal test runners are unavailable, so validation cases could not be executed. No application code was changed, and nothing was committed or pushed.


## 36 — 2026-12-02
- **Entered by:** Sienna Richards
- **Request:** Complete the Look and Feel task with the nine approved design requirements, check consistency with Screens, Outputs, Inputs and Platform and Data, and do not modify application code or commit/push.
- **Changes:** Updated Look and Feel for appearance, navigation, live preview, glossary, tables/highlighting, warnings, isolated demo data and accessibility. Aligned Workflow, Outputs and Platform and Data; reviewed Inputs and found no changes necessary.
- **Result:** `git diff --check` passes. Application validation is unavailable because the repository has no tests and Node.js is unavailable. No application code was changed, and nothing was committed or pushed.


## 37 — 2026-12-02
- **Entered by:** Sienna Richards
- **Request:** Organize and clarify Validation cases without removing existing tests, add six boundary/coverage cases and independent-verification status labels, review consistency, and do not modify application code or commit/push.
- **Changes:** Reorganized Validation into six logical subsections while retaining cases 1–21 and their numbers; added cases 22–27; marked all cases Not independently verified; clarified boundary expectations for math differences, ties, flags, scoring, quantity precision and alternates.
- **Result:** `git diff --check` passes. No automated tests were run because this checkout has no `tests/` directory or Node.js executable. No application code was changed, and nothing was committed or pushed.
