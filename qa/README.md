# CHEFNAVI evaluation checks

The dated HTML, PDF and CSV files are snapshots of this audit. These checks exercise the local application with isolated data. They are separate from the existing npm test suite.

Run from the project root with dependencies already installed, a local Chrome installation and MongoMemoryServer available. Use separate Node processes, in sequence.

```powershell
node qa/api-review.cjs
node qa/browser-review.cjs
node qa/legacy-start.cjs
```

| Run | Evidence | Scope |
| --- | --- | --- |
| API | T001-T125 | Accounts, customer, owner, admin, checkout, mocked provider flows, dispatch and handoff |
| Browser | T126-T195 | Chrome journeys, role tabs, mobile layout, special offers, missing-token responses and setup calls |
| Legacy Start | T196-T202 | Two signed-in browser sessions, a synthetic area-only order, failed geocoding and intercepted route destination |

Read the summaries printed by each command and the JSON results in `build/website-eval`. The scripts return a process error for an incomplete run. A completed run can have unmet product expectations. Check each result field and compare the row counts with the table. IDs follow the concatenated JSON order. They may change if scenarios are added or a prerequisite fails. The scripts do not regenerate the dated report.

The sandbox uses the existing test fixture on loopback with a fresh temporary database. Email, SMS, payment and address services are simulated for these additional tests. Nonlocal browser requests are blocked. The legacy scenario records the destination of the outbound route request before aborting it. Screen captures use synthetic data and fallback assets. Never import the sandbox or route logger into the application server.

The route logger appends method, route template and response code to TSV files under the same build folder. For fresh route counts, use a clean build folder for each run. The existing suite column in the published route index came from a separate instrumented run of the original tests with the route logger preloaded. Those tests can contact map services. Check the observed business outcome alongside the HTTP response.
