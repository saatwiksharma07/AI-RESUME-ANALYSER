<div align="center">

# GO RESUME

### Understand your resume. Find the gaps. Make your next move.

**An evidence-aware resume intelligence platform that turns a PDF into clear, actionable career guidance.**

Analyze resume quality, compare your experience with a job description, explore career-role signals, and get on-demand AI coaching—all in one workspace.

[**Open GO RESUME ↗**](https://ai-resume-analyser-two-drab.vercel.app/frontend/login.html) &nbsp;•&nbsp; [**Try the demo workspace**](https://ai-resume-analyser-two-drab.vercel.app/frontend/login.html) &nbsp;•&nbsp; [**View roadmap**](ROADMAP.md)

![Status](https://img.shields.io/badge/status-active%20development-5168bd)
![Frontend](https://img.shields.io/badge/frontend-HTML%20%7C%20CSS%20%7C%20JavaScript-253653)
![Platform](https://img.shields.io/badge/deployment-Vercel-111111)
![AI](https://img.shields.io/badge/AI-Gemini%20%2B%20local%20ML-7256c9)

</div>

---

## What is GO RESUME?

Most resume checkers stop at a percentage. **GO RESUME focuses on the evidence behind the result.**

Upload a PDF resume to see what the application could extract, what is strong or missing, how well your background aligns with a target job, and which improvements deserve attention first. Its analysis combines **deterministic resume parsing, explainable scoring, career-role machine learning, optional public-profile evidence, and Google Gemini coaching**.

GO RESUME is designed for **students, fresh graduates, developers, career switchers, and professionals** who want specific next steps—not just a generic score.

> **Important:** GO RESUME is a development-stage career guidance tool. Its ATS, career-profile, and job-match scores are project-specific estimates, **not employer ATS results, interview probabilities, or guarantees of being hired**.

## Features at a glance

| Feature | What you get |
| --- | --- |
| **PDF Resume Analysis** | Upload a text-readable PDF (up to **5 MB / 25 pages**) and extract contact details, skills, education, experience, projects, achievements, certifications, and more. |
| **ATS-Oriented Review** | An adaptive, rule-based review of resume completeness, structure, and other readable-document signals, with improvement feedback. |
| **Career Profile Score** | A separate assessment of skills, experience, projects, and supporting career evidence—distinct from the ATS-oriented score. |
| **Career Intelligence** | Machine-learning career-role suggestions, supporting skill signals, and gaps based on a locally trained **Multinomial Naive Bayes** baseline. |
| **Job Description Match** | Paste a job description to inspect required and preferred skills, see what your resume mentions versus demonstrates, and identify missing evidence. |
| **GitHub & LinkedIn Signals** | Optionally inspect **public GitHub** repositories for relevant project evidence; connect **LinkedIn identity** through OAuth. LinkedIn does **not** verify skills or employment history. |
| **Gemini Career Coach** | On-demand AI-generated strengths, priority fixes, summary and bullet rewrite suggestions, skill gaps, and an actionable **30-day improvement plan**. |
| **History & Report Export** | Signed-in users can save compact analysis snapshots, revisit or delete history, and **Print / Save as PDF** an available report with job-match and AI-coaching sections. |

### How to use the website

1. **Sign in, register, or explore the demo.** The demo is a non-persistent workspace; server-backed account features require a real session.
2. **Upload your resume.** Select or drag in a PDF with selectable text. The browser validates it and extracts its content.
3. **Review the analysis.** Explore the ATS-oriented score, career-profile assessment, parsed sections, and recommendations.
4. **Compare with a job.** Paste a complete job description to check recognized skills, demonstrated evidence, and missing requirements.
5. **Go further when available.** Add optional public-profile signals or, as a signed-in user, request Gemini coaching.
6. **Keep your results.** Save report history in an account, or use your browser's **Print / Save as PDF** option.

**PDF note:** Image-only or scanned PDFs without extractable text are detected and cannot currently be analyzed with OCR. Complex layouts may require manual checking.

## What makes the analysis different?

**Not every score answers the same question.** GO RESUME deliberately separates the signals:

| Result | Question it helps answer |
| --- | --- |
| **ATS-oriented score** | How well does this document meet GO RESUME's resume-readiness rules? |
| **Career Profile score** | How well does the available resume and career evidence support the candidate's profile? |
| **Job Match — Evidence Match** | Which job requirements are mentioned or supported by specific resume evidence? |
| **Job Match — Intelligence Match** | What additional career-context signals support alignment with the target role? |

A skill listed in a skills section is **not automatically treated as demonstrated experience**. When a job description is too ambiguous to score responsibly—such as unsupported alternative requirements—the application displays a limitation or manual-review state rather than inventing a precise match percentage.

Likewise, an unavailable GitHub or LinkedIn signal is **unknown**, not proof that a resume claim is false.

## How it works

```mermaid
flowchart TD
    A["PDF resume"] --> B["PDF.js · browser-side extraction"]
    B --> C["Structured resume parser"]
    C --> D["ATS and career-profile scoring"]
    C --> E["Career-role ML prediction"]
    D --> F["Analysis dashboard"]
    E --> F
    F --> G["Job-description matching"]
    F --> H["On-demand Gemini coaching"]
    F --> I["Print / Save as PDF"]
    F -. "Signed-in users" .-> J["Supabase report history"]
    K["Public GitHub data"] -. "Optional evidence" .-> F
    L["LinkedIn OAuth"] -. "Identity only" .-> F
```

The core PDF parsing and scoring happen in the browser. **Gemini is a separate, on-demand server-side integration**, while the career-role classifier is a **Python-trained ML baseline**—they are not the same model.

## Technology stack

| Area | Technologies |
| --- | --- |
| **Frontend** | HTML5, CSS3, vanilla JavaScript |
| **PDF processing** | PDF.js |
| **Resume analysis** | JavaScript section extractors, rule-based scoring, job-requirement parsing |
| **Career ML** | Python, scikit-learn-style Multinomial Naive Bayes pipeline, model evaluation |
| **AI coaching** | Google Gemini via server-side API |
| **Backend** | Node.js / JavaScript Vercel Functions |
| **Accounts & storage** | Supabase (PostgreSQL-backed account, session, and report data) |
| **External integrations** | GitHub public data; LinkedIn OAuth / OpenID Connect |
| **Tests & deployment** | Node.js regression tests, Playwright + Chromium, GitHub Actions, Vercel |

### Project structure

```text
frontend/                Sign-in, dashboard, report, history and coaching UI
js/                      Upload and analysis orchestration
parser/                  Resume text and section extractors
ats/                     ATS scoring, profile signals and evidence helpers
job/                     Job-description parsing and match presentation
github/                  Public GitHub evidence analysis
report/                  Final analysis report
ml/career_intelligence/  Career-role classifier, training and evaluation
api/                     Server-side auth, history, Gemini and integration APIs
database/                Supabase schema and optional SQL migrations
tests/                   Regression, privacy, API and browser tests
docs/                    Evaluation documentation and maintainer reference
```

## Run locally

**Prerequisites:** Node.js, the Vercel CLI, and a Supabase project for real authentication/history. Python 3 is needed for career-model training and evaluation. Gemini and LinkedIn credentials are optional unless you want to use those integrations.

**1. Clone the repository**

```bash
git clone https://github.com/saatwiksharma07/AI-RESUME-ANALYSER.git
cd AI-RESUME-ANALYSER
```

**2. Configure the environment**

Copy `.env.example` to `.env.local` and fill in your own server-side values. Apply `database/schema.sql` in your Supabase project's SQL editor before testing account and history flows.

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SECRET_KEY` | Server-only Supabase secret key |
| `GO_RESUME_SESSION_SECRET` | Strong secret for signed session/OAuth state |
| `GEMINI_API_KEY` | Optional Gemini coaching |
| `GEMINI_MODEL` | Optional Gemini model override |
| `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `LINKEDIN_REDIRECT_URI` | Optional LinkedIn sign-in/identity integration |

Read [`.env.example`](.env.example) for the complete settings and [the maintainer guide](docs/MAINTAINER-GUIDE.md) for database migrations, staging, rate limiting, and optional email-verification rollout. **Never commit credentials or expose them in frontend code.** Email OTP verification/recovery is feature-gated and should not be assumed active by default.

**3. Start the application**

```bash
npm install
npx vercel dev
```

Open the local address printed by Vercel. The root route directs you to the sign-in page; the analysis workspace is at `/frontend/home.html`. Running through Vercel locally also makes the `api/` functions available.

> The browser-based demo is useful for trying the analysis without a persistent account. Supabase-backed sessions, history, and authenticated Gemini requests require working server configuration.

## Tests and quality checks

The repository includes synthetic PDF browser journeys, parser and job-match regressions, API/security tests, model evaluation, and GitHub Actions workflows. A quick local starting point:

```bash
node tests/regression-smoke.js
node tests/parser-fixtures.test.js
node tests/job-match-evidence.test.js
node tests/ai-provider.test.js
python ml/career_intelligence/evaluate.py
```

To run the Chromium browser suite:

```bash
npm install
npx playwright install chromium
npm run test:browser
```

For the complete test matrix, isolated Supabase integration checks, and deployment procedures, see the **[maintainer guide](docs/MAINTAINER-GUIDE.md)**. For accuracy benchmarking, see **[Accuracy Evaluation](docs/ACCURACY-EVALUATION.md)**.

**Test transparency:** Synthetic fixtures and a small curated career-model dataset help catch regressions; they do **not** establish real-world resume parsing accuracy, independent model accuracy, or live employer ATS acceptance rates.

## Privacy and user control

- **Browser-first PDF processing:** The PDF is parsed client-side; the app saves compact report snapshots rather than raw uploaded PDF files.
- **Protected account sessions:** Authentication uses server-managed sessions, HttpOnly cookies, and hashed session tokens.
- **Explicit AI use:** Gemini coaching runs only when requested and sends bounded, structured resume evidence. Direct email and phone details are redacted on a best-effort basis—not a guarantee that all personal information is removed.
- **Optional third-party data:** GitHub analysis uses accessible public repositories; LinkedIn OAuth establishes identity, not professional-claim verification.
- **Data controls:** Signed-in users can remove individual history entries, clear history, and request password-confirmed account deletion.

Review the [Privacy & data controls page](frontend/privacy.html) and [Security policy](SECURITY.md) before using real or sensitive data.

## Project status and roadmap

**GO RESUME is under active development, not a certified ATS or production-validated hiring assessment.** Current engineering work includes regression coverage, account/data controls, and cautious scoring when evidence is insufficient. Remaining release-readiness work includes independent real-resume evaluation, broader job-description edge cases, authenticated production acceptance testing, accessibility improvements, and operational monitoring.

Follow **[ROADMAP.md](ROADMAP.md)** for the prioritized plan, documented limitations, and acceptance criteria.

## Creator

Built by **[Saatwik Sharma](https://github.com/saatwiksharma07)** as a full-stack project combining browser-based document analysis, explainable scoring, machine learning, secure backend APIs, and practical AI-assisted career guidance.

If you find a bug or have an idea for improving GO RESUME, use the repository's [Issues](https://github.com/saatwiksharma07/AI-RESUME-ANALYSER/issues) page.

---

<div align="center">

**GO RESUME** — *Better evidence. Clearer insights. Stronger applications.*

[Try GO RESUME](https://ai-resume-analyser-two-drab.vercel.app/frontend/login.html) · [Repository](https://github.com/saatwiksharma07/AI-RESUME-ANALYSER) · [Maintainer guide](docs/MAINTAINER-GUIDE.md)

</div>
