# GO RESUME

**GO RESUME** is a resume-intelligence web application for PDF parsing, ATS-oriented resume review, career-role classification, job-description matching, optional external evidence checks and AI coaching.

> **Development-stage product.** Scores are project-specific estimates, **not actual employer ATS scores or hiring probabilities**. See [ROADMAP.md](ROADMAP.md) for production-readiness work.

## Current functionality

| Capability | Implementation |
| --- | --- |
| PDF upload | Browser-side PDF.js text extraction; PDF, up to 5 MB and 25 pages |
| Resume parsing | Contact, summary, skills, education, experience, projects, certifications, achievements, leadership and languages |
| ATS review | Adaptive rule-based resume score and separate career profile score |
| Career Intelligence | Multinomial Naive Bayes role classifier with required/preferred skill evidence |
| Job Match | Job-description skills, separate Evidence Match and Intelligence Match |
| GitHub | Public repository/profile evidence and resume project matching |
| LinkedIn | OAuth/OpenID profile identity connection, not skills or employment verification |
| AI coaching | On-demand server-side Gemini feedback, bullet rewrites and action plans |
| Accounts/history | Authenticated sessions and compact Supabase report snapshots |
| CI | JavaScript syntax/regression checks plus Python model evaluation |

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
| `tests/` | Regression and API tests |
| `.github/workflows/` | CI smoke checks |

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

See [`.env.example`](.env.example) for full comments and placeholders.

| Key | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SECRET_KEY` | Server-side database key (legacy `SUPABASE_SERVICE_ROLE_KEY` fallback) |
| `GO_RESUME_SESSION_SECRET` | Signed OAuth state secret |
| `GO_RESUME_APP_URL` | Optional canonical production origin |
| `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | LinkedIn OAuth application |
| `LINKEDIN_REDIRECT_URI` | Exact LinkedIn callback URL |
| `GEMINI_API_KEY` | Server-side Gemini API key |
| `GEMINI_MODEL` | Primary Gemini model; defaults to low-latency `gemini-3.5-flash-lite` |
| `GEMINI_FALLBACK_MODEL` | Optional model used after transient Gemini 5xx errors or timeouts; defaults to `gemini-3.1-flash-lite` |

Do not expose database secret keys, Gemini keys or OAuth secrets to frontend JavaScript.

## Tests and evaluation

From the repository root, run:

```bash
node tests/regression-smoke.js
node tests/job-match-evidence.test.js
node tests/history-api.test.js
node tests/request-size.test.js
python ml/career_intelligence/train.py
python ml/career_intelligence/evaluate.py
```

GitHub Actions runs these checks and JavaScript/Python syntax checks on PRs and pushes to `main`. Passing smoke tests is **not** a substitute for end-to-end tests with real PDFs, real provider responses and multiple user accounts.

The Career Intelligence model has 180 curated bootstrap examples across 16 roles. Its evaluation numbers reflect this small constructed dataset, **not real-world accuracy**. Validate using permissioned anonymized examples and an untouched test set before making performance claims.

## Security and privacy

- PDF extraction is browser-side; analysis history stores compact report metadata instead of raw PDF files.
- Auth uses HttpOnly session cookies, hashed session tokens and server-side credentials.
- Gemini coaching is on-demand and receives bounded structured evidence instead of the PDF. Canonical direct email/phone fields are omitted, but users should still avoid unnecessary sensitive content in resumes.
- Auth and analysis APIs apply origin checks and request-size limits.
- LinkedIn verifies connected account identity; GitHub uses accessible public information.
- Follow [SECURITY.md](SECURITY.md) before a public launch.

## Next steps

See [ROADMAP.md](ROADMAP.md) for prioritized tasks, acceptance criteria and known limitations.