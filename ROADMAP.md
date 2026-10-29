# GO RESUME — Development Roadmap

Last reviewed: 2026-10-29.

This roadmap separates completed code changes from features that still need testing. It is not a declaration that the deployed product is production-ready. Prioritize reliability and data safety over new AI features.

## Completed reliability work

- [x] Fix the Job Match no-recognized-skills crash and show N/A for absent skill buckets ([PR #15](../../pull/15)).
- [x] Protect analysis-history updates by user ID, add handler-level security tests, and validate the parsed request size ([PR #14](../../pull/14)).
- [x] Share parsed-body size validation across history, Gemini coaching and career-role endpoints, including malformed-header regression tests ([PR #16](../../pull/16)).
- [x] Run all new regression tests in GitHub Actions.

## P0 — Validate the core experience

**Outcome:** A new user can reliably register, upload a real PDF, understand the report, compare it with a job description, and see the correct history entry.

- [ ] Build a checked-in set of **synthetic or permissioned, anonymized** PDF fixtures: single-column, multi-column, tables, page breaks, unusual headings and documents without embedded text. Include expected JSON for extracted fields.
- [ ] Add parser regression tests for correct section boundaries, explicit versus inferred skills, dates and project extraction. Quantify per-field extraction quality rather than just checking that the function ran.
- [ ] Detect image-only/scanned PDFs and show a clear message or add a privacy-reviewed OCR fallback; never silently score an empty extraction.
- [ ] Add real-browser end-to-end tests for registration, login, logout, resume upload, Job Match, saved history, deletion, and account switching.
- [ ] Test all Job Match edge cases: required-only/preferred-only skills, ambiguous acronyms, missing degrees, empty or unsupported job descriptions, duplicate requirements, stale results after edits, and evidence weighting.
- [ ] Validate a full deployed session with representative test accounts; verify unavailable GitHub/LinkedIn/Gemini providers degrade gracefully.

**Exit criteria:** CI catches parser regressions; no stale or fabricated match score; no history leakage between test accounts; core browser journeys pass.

## P1 — Secure and operate a public beta

- [ ] Add server-enforced rate limits and abuse protection to authentication, AI coaching and resource-intensive endpoints; log only non-sensitive operational metadata.
- [ ] Implement password reset securely (verified mailbox, single-use expiring reset token, rate limiting) and email verification if public registration is enabled.
- [ ] Publish privacy/retention expectations: what is extracted, stored, sent to Gemini, shown from GitHub/LinkedIn, and how a user can delete their data.
- [ ] Audit logs and provider requests for resume personal information; expand redaction beyond direct email/phone fields where needed.
- [ ] Add provider timeout, retry and quota handling with clear UI states. Test signed-out and demo behavior for API-only features.
- [ ] Configure production monitoring and alerts for errors, latency, provider failures and AI spend, without capturing raw resume data.
- [ ] Review dependency versions, response security headers and database permissions; verify Vercel environment keys and HTTPS OAuth callbacks.

**Exit criteria:** Repeatable deployment checklist; basic abuse protections; safe data deletion and recovery; documented operator response to service failures.

## P1 — Make results understandable and useful

- [ ] Consolidate Job Match's legacy renderer/fix/bridge modules into one tested canonical data contract. Keep Evidence Match and Intelligence Match separately labeled.
- [ ] Explain every scored component, omitted component and unavailable external signal. Never call a heuristic score a real ATS acceptance rate or hiring probability.
- [ ] Add an explicit export of the visible report as a PDF, including methodology and limitations.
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