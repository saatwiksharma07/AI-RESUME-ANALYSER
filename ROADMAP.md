# GO RESUME — Development Roadmap

Last reviewed: 2026-11-07.

This roadmap separates completed code changes from features that still need testing. It is not a declaration that the deployed product is production-ready. Prioritize reliability and data safety over new AI features.

## Completed reliability work

- [x] Fix the Job Match no-recognized-skills crash and show N/A for absent skill buckets ([PR #15](../../pull/15)).
- [x] Protect analysis-history updates by user ID, add handler-level security tests, and validate the parsed request size ([PR #14](../../pull/14)).
- [x] Share parsed-body size validation across history, Gemini coaching and career-role endpoints, including malformed-header regression tests ([PR #16](../../pull/16)).
- [x] Run all new regression tests in GitHub Actions.
- [x] Fix inline headings so skills like C++, Node.js and comma-separated languages are parsed correctly; add 12 synthetic parser golden cases ([PR #22](../../pull/22)).
- [x] Enforce parsed-body limits on login and registration ([PR #23](../../pull/23)).
- [x] Add browser-native Print / Save as PDF for analysis, available Job Match and generated AI coaching ([PR #24](../../pull/24)).
- [x] Add Chromium browser tests for anonymous redirects, demo PDF upload/analysis, report printing and unreadable PDF handling ([PR #25](../../pull/25)).
- [x] Handle clearly separated two-column PDFs and PDF.js whitespace-gutter artifacts, including an actual synthetic PDF browser test ([PR #26](../../pull/26)).

## P0 — Validate the core experience

**Outcome:** A new user can reliably register, upload a real PDF, understand the report, compare it with a job description, and see the correct history entry.

- [ ] Expand the **existing synthetic parser and PDF fixtures** into a representative, permissioned benchmark: real multi-column variations, tables, page breaks, unusual headings and expected JSON field values. Current CI covers text-based, image-only and clearly separated two-column synthetic PDFs; more formats and accuracy measurement remain.
- [x] Add a local JSON-based accuracy evaluation CLI for labeled job descriptions and resumes, with synthetic CI fixtures and private-dataset safeguards. See [evaluation guide](docs/ACCURACY-EVALUATION.md). Independent real-world evaluation remains unfinished.
- [ ] Validate per-field precision/recall for skills, dates, experience, projects and education on **unseen, permissioned real resumes**. A labeled synthetic field-level benchmark is now included in CI, but synthetic fixtures are not a substitute for independent real-world evaluation.
- [x] Detect image-only/scanned PDFs without extractable text and show a clear message instead of scoring empty content ([PR #21](../../pull/21)). OCR remains optional future work.
- [x] Run the dedicated hosted staging `GO RESUME Isolated Supabase Integration` workflow with disposable accounts. **2026-11-06: GitHub Actions run #42267244976 passed**, verifying registration, login/logout, session revocation, bidirectional analysis-history isolation, and cleanup. Automatic pull-request CI also tests equivalent flows against a disposable local Supabase REST/PostgreSQL stack. Hosted Gemini/LinkedIn and Job Match E2E remain separate checks.
- [ ] Finish Job Match edge-case evaluation on **real, permissioned** job descriptions (alternative skills, acronyms, degree requirements, unsupported wording and evidence weighting). Shared requirements parsing and a synthetic edge-case benchmark now cover required/preferred/negated clauses, alias matching, unrelated benefits/responsibilities, and score omission when insufficient; this does not prove real-world JD accuracy.
- [ ] Validate a full deployed session with representative test accounts; verify unavailable GitHub/LinkedIn/Gemini providers degrade gracefully.

**Exit criteria:** CI catches parser regressions; no stale or fabricated match score; no history leakage between test accounts; core browser journeys pass.

## P1 — Secure and operate a public beta

- [x] **2026-11-07 — Production rate limiting enabled and verified.** The previously unreachable database became available; the atomic RPC and counter table were installed, privileges and RLS audited, and a synthetic SQL test verified excess requests are denied. Vercel production has a dedicated strong hashing salt and the active flag. Redeployment was READY and a bounded live GitHub Actions HTTP test observed twelve 401s followed by 429 and a positive Retry-After header. The hosted staging 429 test also passed (run 42272169939). No user accounts or saved analyses changed.
- [ ] **Deferred by product choice:** email-OTP verified-signup/password recovery activation. Code is merged and staging database schema is installed and tested, but production retains the requested normal email/password login with OTP disabled. A new product decision, production migration, verified email sender and end-to-end delivery verification would be needed before activation.
- [x] Publish [Privacy & data controls](frontend/privacy.html), including PDF handling, saved report retention, Gemini/LinkedIn disclosure, bulk/individual history removal and password-confirmed account deletion. Account-deletion API tests must remain green; provider backups and logs still follow their own retention. Production authenticated deletion requires dedicated synthetic-user acceptance before public-beta sign-off.
- [ ] Audit logs and provider requests for resume personal information; expand redaction beyond direct email/phone fields where needed.
- [ ] Add provider timeout, retry and quota handling with clear UI states. Test signed-out and demo behavior for API-only features.
- [ ] Configure production monitoring and alerts for errors, latency, provider failures and AI spend, without capturing raw resume data.
- [ ] Review dependency versions, response security headers and database permissions; verify Vercel environment keys and HTTPS OAuth callbacks.

**Exit criteria:** Repeatable deployment checklist; basic abuse protections; safe data deletion and recovery; documented operator response to service failures.

## P1 — Make results understandable and useful

- [ ] Consolidate Job Match's legacy renderer/fix/bridge modules into one tested canonical data contract. Keep Evidence Match and Intelligence Match separately labeled.
- [ ] Explain every scored component, omitted component and unavailable external signal. Never call a heuristic score a real ATS acceptance rate or hiring probability.
- [x] Add an explicit browser Print / Save as PDF action for the analysis, with job/coaching snapshots and methodology disclaimer ([PR #24](../../pull/24)).
- [ ] Improve mobile and keyboard accessibility (focus states, screen-reader status updates, loading/error controls, accessible charts).
- [ ] Validate suggested Gemini rewrites against source evidence; never manufacture employment achievements, outcomes or credentials.

**Exit criteria:** A user can trace each recommendation to resume or job evidence and can correct their resume without fabricating facts.

## P2 — Establish measurable ML quality

- [ ] Gather permissioned, anonymized role-labeled resumes with documented provenance, consent and data license.
- [ ] Freeze a representative, untouched test set and report per-role precision, recall, macro-F1, confusion patterns and uncertainty.
- [ ] Study adjacent-role confusion, out-of-distribution profiles, non-technical roles and jargon variations.
- [ ] Calibrate displayed confidence values; fall back to insufficient evidence when the model cannot support a confident role recommendation.
- [ ] Evaluate against transparent rule-based and embedding baselines before deciding to replace the Naive Bayes implementation.

**Exit criteria:** Independent evaluation that distinguishes development-set performance from real-world generalization. No misleading marketing claims.

## Product work after the beta is stable

- [ ] Guided improvement workflow: issue -> supporting evidence -> user edit -> rescore -> compare.
- [ ] Saved role-specific resume variants and before/after comparison.
- [ ] Better explanations for GitHub-only project relevance and confidence without assuming private repository absence is negative evidence.
- [ ] Optional job-targeted suggestions that preserve the user's original truthful claims.

## Working agreement

1. Every functional bug fix includes a regression test.
2. Every schema/API change documents user-visible behavior and privacy effects.
3. CI must pass before merging to `main`.
4. External evidence unavailable is **unknown**, not a zero-confidence accusation.
5. Never use the curated model's very small holdout result as a production accuracy claim.

This list should be updated as each issue or pull request is shipped.