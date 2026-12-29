# PolicyCrash — HR Policy Simulator

**Actual workflow video:** [Watch the captioned terminal walkthrough (MP4)](docs/project-walkthrough.mp4) — Actual policy simulation, pay versus leave-only differences and export. Recorded local interaction with synthetic data; no narration.

## Project overview

![Actual synthetic crash-test summary](preview.svg)

**Break the rule, not the people.** PolicyCrash is an offline, reproducible stress-test prototype for HR and business policy design. Before rolling out a fictional attendance, paid-leave or overtime policy, it applies that rulebook to synthetic matched employee cases, detects failed design invariants, models financial effects, and shows exactly what changed.

This is an original new AI-assisted portfolio implementation, not previous employer work, a production payroll system, a legal compliance certification, or a claim of worldwide novelty.

## Installation and working demonstration (no installation)

1. **[Download the standalone HTML application](policycrash-standalone.html)** using GitHub's download button on the file page. Open the downloaded HTML file in a modern browser (Chrome, Firefox, Safari, Edge). It runs completely offline.
2. Alternatively use **Code → Download ZIP**, extract it, and open `index.html`. All source files are included. No API key, signup, build tool, or network is needed.
3. Click **Show pair 0057 (equal pay, unequal leave)** to inspect the exact regression case; both shifts receive ₹78,000.00 in modeled pay but approve 16h and 0h of leave. The initial flawed scenario is already loaded. Choose **Apply benchmark repair** to compare the same inputs after restoring the reference rulebook. Edit the controls and run your own policy.

The application does not send data anywhere. It requires neither an AI account nor a provider API.

## Key findings and recommendations

On 26 December 2026, the reproducible test suite used **500 matched pairs**, giving **1,000 fictional cases**, with seed `20261226`.

| Measure | Flawed policy | Benchmark repair |
|---|---:|---:|
| Generated scenarios | 1,000 | 1,000 |
| Cases triggering one or more checks | 990 | 0 |
| Pairs with shift-only differences (pay or leave) | 427 / 500 | 0 / 500 |
| Pairs with unequal modeled pay | 393 / 500 | 0 / 500 |
| Pairs with equal pay but unequal leave | 34 / 500 | 0 / 500 |
| Pairs with unequal approved leave (includes overlapping pay differences) | 190 / 500 | 0 / 500 |
| Illustrative pay shortfall against benchmark | ₹91.89 lakh | ₹0 |
| Earned leave gap flags | 662 | 0 |
| Approved paid leave deducted | 190 | 0 |
| Overtime gap flags | 436 | 0 |
| Overtime rate below benchmark | 766 | 0 |
| Overlapping attendance penalty flags | 395 | 0 |

The shift-only check adds 854 flags (both members of 427 pairs), not 854 separate pairs. This check includes both unequal pay and unequal approved leave, so 427 must not be reported as unequal-pay pairs. Pair 0057 demonstrates the difference. For a real review, prioritize correcting overtime and leave/attendance collisions; reconcile sample pay and leave independently with HR and payroll before approval. A case may trigger several checks. Synthetic cases intentionally concentrate boundary conditions, so the high flag counts are **not** predictions of real-world prevalence or savings. The pay total is a scenario-model aggregate, not actual employee payroll.

The underlying results are in [example-report.json](example-report.json) and [example-evidence.csv](example-evidence.csv). Inspect or import the latter into your preferred BI tool.

## Business problem and solution: why a policy crash test instead of another chatbot?

- **Matched counterexamples:** two cases have identical tenure, pay rate, leave request, accrued leave, lateness, overlap and overtime; only their schedule group differs. The pair comparison identifies policy-driven differences independently of population composition.
- **Boundary testing:** the seeded generator includes edge cases with 89/90/91 days of tenure, overtime just below/on/above common thresholds, and leave/attendance overlap.
- **Rule collision detection:** detects when a rule described as paid leave also deducts approved paid leave, or when attendance deductions are applied to minutes already represented by leave.
- **Mutation analysis:** independently restores one rule family at a time, re-runs the exact same cases, and ranks the effect on issue flags and modeled pay shortfall. Effects are overlapping and intentionally not summed.
- **Audit evidence:** per-case pay computation is visible; matched comparison, failure counts, aggregate and individual evidence can be exported as JSON and CSV.
- **Human-supervised AI drafting:** an optional exported prompt asks an external model to translate a fictional policy into the exact JSON schema. Missing rules must be clarified and humans review every field before importing. No model invocation or automated policy decisions are implemented.

## Technology stack and architecture

```text
          typed proposed policy JSON  ←  editable browser form
                     │
       validated policy schema & fixed benchmark
                     │
 seeded generator →  matched day/night scenario pairs
                     │
        deterministic simulator (integer paise)
                     │
   invariants + matched differences + pay reconciliation
                     │
        independent repairs → evidence report
                     │
       browser dashboard · CSV · JSON · policy export
```

The core logic in `engine.js` is shared by both the browser and Node.js tests; the browser renders actual results, not hard-coded chart values. The app uses native DOM APIs, plain CSS, seeded generation, integer monetary arithmetic and no dependencies. Policy import validates all fields, types and limits, rejects extra fields, and requires a separate Run action. No real employee records are imported.

### Reference model (illustrative)

Regular pay assumes 160 monthly hours at an integer hourly rate in paise. Paid leave approval is bounded by accrued hours and requested hours, then the proposed rule's tenure and cap. Unapproved leave deducts regular pay. A deliberately defective switch may also deduct approved paid leave. Late penalties are calculated after the relevant schedule grace, with optional overlap removal. Overtime pay is capped by proposed hours and multiplied by the proposed rate. Net modeled pay equals base minus deductions plus overtime pay. The benchmark uses 15-minute equal shift grace, no minimum tenure restriction, up to 80 approved leave/paid overtime hours, and 150% overtime modeling.

The invariants are design goals for this demonstration, not universal legal requirements. Two scenarios may legitimately have different contractual outcomes in real systems; any production policy requires review by HR, payroll, legal and affected staff.

## Testing and validation

Optional developer tooling requires Node.js 18+.

```bash
node tests.js                 # 22 deterministic engine tests
node smoke-dom.js             # UI event/DOM contract smoke
STANDALONE=1 node smoke-dom.js # same checks against single-file build
node build-standalone.js       # rebuild single-file demo and sample exports
```

Verified locally: **22/22 engine tests**, source and standalone DOM-contract smoke tests, and a maximum-size 10,000-scenario calculation. Tests cover input validation, determinism, exact paired inputs, boundary thresholds, integer pay decomposition, overlap, overtime, aggregate reconciliation, independent repairs and spreadsheet-formula escaping, equal-pay / unequal-leave regression, independent pay/leave subtotals and explicit CSV measures. The UI smoke covers downloads, filter, pagination, case evidence, import and repair interactions with a lightweight DOM test double.

An optional `smoke-browser.js` uses Playwright and Chromium for a genuine browser test (developer-installed dependencies; no runtime dependency). The local environment did not have a working Chromium binary and its cloud browser could not reach the local test server, so that browser smoke script **has not yet been executed successfully** here. Use the standalone HTML manually to check the actual rendering in your browser.

## Dashboard images and evidence

![Pair 0057 computed evidence graphic](pair-0057.svg)

This is a labeled visualization generated from the actual deterministic case, not a browser screenshot. Open the standalone demo and click the pair example to inspect the live interactive UI.

## My actual contribution

I requested a distinctive, recruiter-friendly project that connects HR operations, analytics and AI, and approved the portfolio scope and exact publication approach. This is a new AI-assisted portfolio project: implementation, graphics, synthetic data, tests and verification were generated with AI assistance. It does not imply prior employer work, independent software authorship or commercial results.

## Files

| File | Purpose |
|---|---|
| `policycrash-standalone.html` | Self-contained downloadable offline app |
| `index.html`, `styles.css`, `app.js` | Readable interactive UI source |
| `engine.js` | Validated simulation, matched tests and independent repairs |
| `tests.js`, `smoke-dom.js`, `smoke-browser.js` | Verification and optional real-browser smoke |
| `build-standalone.js` | Deterministically rebuild packaged HTML/sample results |
| `example-policy.json` | Editable flawed-rule input |
| `example-report.json`, `example-evidence.csv` | Actual reproducible synthetic calculation |
| `preview.svg`, `pair-0057.svg` | Computed summary and exact case evidence (not browser screenshots) |

## Limitations and future improvements

The scenarios are synthetic and nonrepresentative, no real or protected employee data is used, no business-impact estimate should be generalized to a workplace, and the current rule schema is deliberately narrow. The benchmark is a chosen design reference, not legislation. A production version needs versioned business rules, structured approval and change-control, jurisdiction-specific human reviews, approved data protection and audit logging, multi-policy integration testing, and independent real-world validation.

**Portfolio focus:** HR operations, policy analysis, business analytics, software testing, reproducible simulation and AI-assisted implementation.
