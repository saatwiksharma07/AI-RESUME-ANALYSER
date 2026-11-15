# GO RESUME — Maintainer Guide

> This document preserves the detailed engineering, environment, rollout, security, and testing guidance from the earlier root README (archived November 15, 2026). Operational status statements are historical snapshots; cross-check the latest code, deployment settings, and [ROADMAP](../ROADMAP.md) before making changes.

**GO RESUME** is a resume-intelligence web application for PDF parsing, ATS-oriented resume review, career-role classification, job-description matching, optional external evidence checks and AI coaching.

> **Development-stage product.** Scores are project-specific estimates, **not actual employer ATS scores or hiring probabilities**. See [ROADMAP.md](../ROADMAP.md) for production-readiness work.

## Current functionality

| Capability | Implementation |
| --- | --- |
| PDF upload | Browser-side PDF.js extraction; PDF up to 5 MB and 25 pages, readable-text validation and conservative two-column reading order |
| Resume parsing | Contact, summary, skills, education, experience, projects, certifications, achievements, leadership and languages |
| ATS review | Adaptive rule-based resume score and separate career profile score |
| Career Intelligence | Multinomial Naive Bayes role classifier with required/preferred skill evidence |
| Job Match | Shared conservative JD parser for explicit required/preferred skills, separate Evidence Match and Intelligence Match; omits scores when requirements are insufficient |
| GitHub | Public repository/profile evidence and resume project matching |
| LinkedIn | OAuth/OpenID profile identity connection, not skills or employment verification |
| AI coaching | On-demand server-side Gemini feedback, bullet rewrites and action plans |
| Accounts/history | Authenticated sessions and compact Supabase report snapshots |
| Data controls | Individual and bulk history deletion, password-confirmed account deletion and [public data-handling page](../frontend/privacy.html) |
| PDF report export | Print / Save as PDF, including available Job Match and generated AI plan |
| CI | JavaScript, parser and API regressions, Python evaluation, plus real Chromium synthetic-PDF browser journeys |

The frontend uses vanilla HTML, CSS and JavaScript. Server endpoints run as Vercel functions. Supabase stores account and history records. The career classifier is a local Python-trained ML baseline, **not Gemini**.

## Analysis flow

1. The browser validates the PDF and extracts text using PDF.js.
2. The parser converts resume text to structured sections.
3. Adaptive scoring assesses resume quality and career-profile signals.
4. When relevant, GitHub/LinkedIn evidence checks and Career Intelligence predictions run.
5. The app renders a final report and can save a compact history snapshot.
6. An authenticated user can request structured AI coaching through the server-side Gemini endpoint.

Third-party evidence can be unavailable. Missing external evidence must not be treated as proof a claimed project or skill is false.

## Code map

| Path | Responsibility |
| --- | --- |
| `frontend/` | Workspace UI, authentication, history, AI coach and evidence panels |
| `js/script-v2.js` | Upload, PDF extraction and analysis orchestration |
| `parser/` | Resume text and section extraction |
| `ats/` | Adaptive scoring and LinkedIn evidence |
| `job/` | Job matching and presentation |
| `github/` | Public GitHub evidence and score bridge |
| `report/` | Analysis report UI |
| `ml/career_intelligence/` | Trainer, evaluation, datasets and model |
| `api/` | Auth, history, LinkedIn, career model and Gemini functions |
| `database/` | Supabase SQL schema |
| `tests/` | Synthetic parser cases, API, security, export and Chromium browser tests |
| `.github/workflows/` | Syntax/ML/API checks and Chromium browser journeys |

The active script graph is referenced from `frontend/home.html`. Some versioned files remain for compatibility; verify script references before deleting old implementations.

## Local development

**Prerequisites:** Node.js, Python 3, Vercel CLI, a Supabase project, and credentials for any optional integration you plan to test.

1. Clone the repository and enter its root directory.
2. Copy `.env.example` to `.env.local` and replace the placeholders with **server-only** credentials.
3. Run `database/schema.sql` in the intended Supabase project's SQL editor.
4. Link your project with Vercel CLI and run `vercel dev` at the repository root.
5. Open the local URL reported by Vercel. The root redirects to sign-in; the workspace lives at `frontend/home.html`.

LinkedIn OAuth requires an HTTPS callback matching the LinkedIn developer application's configured redirect URI. You can test browser parsing without optional integrations; authenticated API requests require Supabase.

### Environment variables

See [`.env.example`](../.env.example) for full comments and placeholders.

| Key | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SECRET_KEY` | Server-side database key (legacy `SUPABASE_SERVICE_ROLE_KEY` fallback) |
| `GO_RESUME_SESSION_SECRET` | Signed OAuth state secret |
| `GO_RESUME_RATE_LIMIT_ENABLED` | Set `true` only after applying and verifying `database/rate-limits.sql`; disabled by default |
| `GO_RESUME_RATE_LIMIT_SALT` | Optional strong HMAC secret for privacy-preserving rate-limit keys; otherwise uses the existing session secret |
| `GO_RESUME_APP_URL` | Optional canonical production origin |
| `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | LinkedIn OAuth application |
| `LINKEDIN_REDIRECT_URI` | Exact LinkedIn callback URL |
| `GEMINI_API_KEY` | Server-side Gemini API key |
| `GEMINI_MODEL` | Primary Gemini model; defaults to low-latency `gemini-3.5-flash-lite` |
| `GEMINI_FALLBACK_MODEL` | Optional model used after transient Gemini 5xx errors or timeouts; defaults to `gemini-3.1-flash-lite` |

Do not expose database secret keys, Gemini keys or OAuth secrets to frontend JavaScript.

## Data privacy and account deletion

A public [Privacy & data controls](../frontend/privacy.html) page explains browser-side PDF analysis, compact stored report snapshots, optional Gemini evidence sharing, LinkedIn identity data and user actions. History records can be removed individually or all at once on the History page.

Signed-in users can also delete their account from that page by re-entering their current password and typing `DELETE`. The existing `DELETE /api/auth/me` endpoint verifies the active session, enforces same-origin and request-size checks, applies the distributed auth rate limiter when enabled, re-verifies the password, and deletes **only that authenticated account**. The database's existing `ON DELETE CASCADE` constraints remove session, report-history and linked-identity rows. No additional Vercel function, schema migration or secret is required.

Deleting GO RESUME records does not guarantee deletion of third-party provider logs or historical backups. Password verification and account deletion are never exposed to unauthenticated or demo sessions. Do not test this destructive action on a real user account.

## Email-verified accounts and password recovery (opt-in)

GO RESUME now supports six-digit email verification during signup, controlled resend, and email-OTP password recovery through the server-only Resend transactional email API. Until activated, the existing login/signup flow is unchanged. Existing accounts keep their saved history and sessions.

**Activation order:** Do not activate in production yet.

1. Run `database/email-verification.sql` **in a disposable test project first**, then apply to the target database only after reviewing the migration. It adds an `email_verified_at` column, marks existing accounts as legacy-verified, and creates a private challenge table with service-role-only SQL RPCs. The existing-user backfill is performed only when the column is initially added.
2. Enable and verify the distributed rate-limiter RPC for the same database (`GO_RESUME_RATE_LIMIT_ENABLED=true`). **The email OTP feature fails closed unless this is enabled** so anonymous email requests have shared, durable throttling.
3. Verify a sending domain with [Resend](https://resend.com), create a server-side API key, and set `RESEND_API_KEY`, `GO_RESUME_EMAIL_FROM`, and a long random `GO_RESUME_OTP_SECRET` (or use a strong `GO_RESUME_SESSION_SECRET`). Never put keys in frontend files or GitHub commits.
4. Then set `GO_RESUME_EMAIL_VERIFICATION_ENABLED=true` in the desired Vercel environment and redeploy. Test actual inbox delivery with a permissioned email, OTP expiry (10 minutes), five incorrect attempts, resend limits (once/minute; up to five/hour), verification, session creation, reset and old-session revocation.
5. Roll back by removing the flag and redeploying; legacy signup/login behavior resumes. Do not set this flag until the migration and delivery service are ready.

When activated, **new** users stay unverified until they submit the emailed code, and **existing** accounts are preserved. Each OTP is HMAC-hashed server-side, single use, and consumed transactionally. Browser roles have no access to the challenge table or privileged RPCs. Sending emails requires an external provider with a verified sending domain; no live email is sent in CI.

## Distributed rate-limit activation

**Production status (2026-11-07): active and verified.** The production Supabase RPC and counter table are installed; RLS is enabled and browser roles cannot access either. Vercel production has GO_RESUME_RATE_LIMIT_ENABLED=true and a separate secret salt. The live HTTP test received twelve 401s and then 429 with Retry-After for a unique nonexistent synthetic email; the test used no real accounts. The normal login remains unchanged and email OTP is disabled.

For other environments, activate cautiously:

1. In your intended Supabase SQL editor, run `database/rate-limits.sql` **once**. It creates an atomic PostgreSQL RPC and grants execution exclusively to the service-role database key. Test in a non-production project first.
2. Confirm the Vercel project uses the matching Supabase URL/secret and a sufficiently strong `GO_RESUME_SESSION_SECRET` (or supply `GO_RESUME_RATE_LIMIT_SALT`).
3. Set `GO_RESUME_RATE_LIMIT_ENABLED=true` in the relevant Vercel environment(s), then redeploy and verify login and coaching with test accounts.
4. Confirm that excessive requests receive HTTP 429 and a `Retry-After` header. When the RPC is unreachable, guarded endpoints deliberately fail closed with HTTP 503. To roll back, remove/disable the flag and redeploy; no account data is affected.

Limits: 60 auth requests/IP/10 min, 12 auth requests/email/10 min, 30 Gemini requests/user/hour, 100 Gemini requests/IP/hour and 120 career predictions/user/hour. Counting buckets are SHA-256 HMAC values, not plaintext identifiers. Shared-IP NAT users may be affected by group limits. No raw resume data is stored in rate-limit records.

`tests/rate-limits.test.js` mocks the RPC and `GO RESUME Rate Limit Database Checks` launches a disposable PostgreSQL instance to verify atomic concurrent rate limiting and SQL permissions. A new dedicated GitHub Actions workflow, `GO RESUME Production Rate Limit Smoke`, now verifies the production endpoint using only a synthetic invalid email. It runs only on deliberate test/workflow changes in a pull request or manual dispatch. Counters automatically expire. Live Gemini and ML rate-limit behavior and successful user sign-ins should be verified separately with authorized test accounts.

## Local Supabase integration tests (automatic, isolated)

Every pull request runs `GO RESUME Disposable Local Supabase Integration`, which uses the official Supabase CLI with Docker on GitHub Actions. It prepares the current `database/schema.sql` and `database/rate-limits.sql` in a **fresh local PostgreSQL + PostgREST stack** (no hosted Supabase project, billing, user data or cloud secrets). The real API handlers create two synthetic users, verify login/logout and bidirectional report-history boundaries, and delete their own fixtures. A separate test verifies the actual SQL rate-limit RPC returns HTTP 429 after the configured threshold and confirms anonymous browser keys cannot query the account tables or privileged RPC.

Only `http://127.0.0.1:54321` is allowed in local mode; the cloud integration runner's strict production-ref checks remain unchanged for hosted testing. Supabase CLI is pinned to its stable v2 channel until CLI v3 migration is reviewed.

These checks verify the actual locally running Supabase Data API and SQL schema, **not the remotely hosted production database or its environment configuration**. The hosted manual test below is still needed as part of public-beta readiness.

## Real Supabase integration test (manual, isolated)

A separate **GO RESUME - INTEGRATION TEST** Supabase project was created on 2026-11-06 in the GO RESUME organization (region `ap-northeast-2`), quoted at $0/month. Its project ref is `ylltkxofujzhlnksiodv`; its public API origin is `https://ylltkxofujzhlnksiodv.supabase.co`. The separate production project is `htavdqeldtcepumdxetf`.

The staging project has `database/schema.sql` and `database/rate-limits.sql` installed. A SQL audit verified five tables have RLS enabled and no browser-role table access, the limiter RPC is service-role-only, and a synthetic SQL limiter test allowed two requests and rejected a third. **Hosted account/session/history integration passed on 2026-11-06:** [GitHub Actions run 42267244976](https://github.com/saatwiksharma07/AI-RESUME-ANALYSER/actions/runs/42267244976).

To run the real staging integration workflow, one credential needs configuring **in GitHub, not in the source code or this README**:

1. Open [Supabase staging project API keys](https://supabase.com/dashboard/project/ylltkxofujzhlnksiodv/settings/api-keys), and copy a **server-only secret key from that project**, never from production.
2. In the GitHub repository, open **Settings → Environments**. Create/select the `supabase-integration-test` environment, and add its **environment secret** named `GO_RESUME_TEST_SUPABASE_SECRET_KEY` with the *staging* secret key.
3. Run **Actions → GO RESUME Isolated Supabase Integration → Run workflow** on `main`. Confirm both the registration/session/history job step and the **hosted rate-limit HTTP 429 + Retry-After** step pass. The latter sends 13 invalid-login attempts against a randomized synthetic staging identity, verifies responses (401 for the first 12; 429 for the 13th), and cleans only its own hashed rate counters. It never creates production users or changes the Vercel rate-limit flag.

The workflow pins the staging **URL** and the production/test **project refs** in source; those values are nonsecret identifiers. No GitHub variables or URL secret are required. Its runner still rejects production refs, any mismatched URL, or missing test-only credentials; accounts created by the test use random addresses and are removed during cleanup. Keep the `supabase-integration-test` environment limited to this workflow and never add the production service-role key.

Normal pull-request CI already tests equivalent API flows and HTTP 429 enforcement against a disposable **local Supabase stack**; the manual workflow separately verifies the hosted staging project. **Status update (2026-11-07):** the earlier production database timeouts were resolved. Production RPC permissions, counter-table RLS and the dedicated HMAC salt were verified; Vercel has `GO_RESUME_RATE_LIMIT_ENABLED=true`, and an isolated live HTTP test observed 429 plus `Retry-After`. See **Distributed rate-limit activation** above. Continue to verify authenticated AI endpoints separately using permissioned test accounts.

## How to interpret experience, Job Match and GitHub signals

- Experience extraction supports employer–role–date and role–date–employer layouts, including employers on the following line. Missing employers are not invented; some unusual PDF layouts may still require manual confirmation.
- Job Match separates **recognized** (mentioned in the resume) from **demonstrated** (shown in experience/projects) skills. A recognized skill is not automatically fully demonstrated. Required and preferred technical skills are read only from explicit JD requirement sections; education/background and benefits text do not silently extend the previous category.
- Gemini coaching removes direct email and phone values before sending evidence to the provider, but retains booleans indicating whether the fields exist. The server guards against AI advice that wrongly treats existing details as absent.
- Public GitHub repository matches are based on repository identity and metadata. Even a high identity-similarity percentage does **not** verify every project claim or code behavior; private projects are not penalized.
- ATS, career fit, Intelligence Match and Evidence Match are distinct rubric-based estimates, **not** hiring probabilities or an employer ATS acceptance test.

## Tests and evaluation

From the repository root, run:

```bash
node tests/regression-smoke.js
node tests/job-match-evidence.test.js
node tests/pdf-extraction.test.js
node tests/parser-fixtures.test.js
node tests/evaluate-accuracy.js job tests/fixtures/job-descriptions.synthetic.json --strict
node tests/evaluate-accuracy.js resume tests/fixtures/resumes.synthetic.json --strict
node tests/history-api.test.js
node tests/request-size.test.js
node tests/auth-body-size.test.js
node tests/rate-limits.test.js
node tests/account-isolation.test.js
node tests/ai-provider.test.js
node tests/report-export.test.js
python ml/career_intelligence/train.py
python ml/career_intelligence/evaluate.py
```

GitHub Actions runs the checks and syntax validation on PRs and pushes to `main`. To run the separate Chromium browser journeys, install Node dependencies and the browser:

```bash
npm install
npx playwright install chromium
npm run test:browser
```

Browser tests use a local static file server, synthetic PDFs and mocked API responses. A separate dual-account test runs actual auth/history API handlers against an isolated fake PostgREST store; it tests isolation behavior but **not** live Supabase RLS, account lifecycle or actual provider responses. Production database verification still requires a dedicated test Supabase project and suitable test credentials.

For independent Job Match and parser evaluation, see [Accuracy Evaluation](../docs/ACCURACY-EVALUATION.md). The CLI reads labeled, permissioned local JSON and prints aggregate metrics only. Synthetic CI fixtures do **not** establish real-world accuracy.

The Career Intelligence model has 180 curated bootstrap examples across 16 roles. Its evaluation numbers reflect this small constructed dataset, **not real-world accuracy**. Validate using permissioned anonymized examples and an untouched test set before making performance claims.

## Security and privacy

- PDF extraction and Print / Save as PDF export happen in the browser; history stores compact report metadata instead of raw PDF files.
- Auth uses HttpOnly session cookies, hashed session tokens and server-side credentials.
- Gemini coaching is on-demand and receives bounded structured evidence instead of the PDF. Canonical direct email/phone fields are omitted, but users should still avoid unnecessary sensitive content in resumes.
- Auth and analysis APIs apply origin checks and request-size limits.
- LinkedIn verifies connected account identity; GitHub uses accessible public information.
- Follow [SECURITY.md](../SECURITY.md) before a public launch.

## Next steps

See [ROADMAP.md](../ROADMAP.md) for prioritized tasks, acceptance criteria and known limitations.