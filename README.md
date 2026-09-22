# GO RESUME — AI Resume Analyzer 🚀

GO RESUME is a resume-intelligence and career-readiness platform that turns a PDF resume into structured data, ATS-oriented scoring, career evidence signals, GitHub verification, LinkedIn evidence, career intelligence, AI coaching and job-description matching.

> **Current implementation:** PDF parsing and core scoring are primarily rule-based JavaScript. Career Intelligence uses a transparent Multinomial Naive Bayes baseline. Gemini is available as an authenticated, on-demand coaching layer for truthful rewriting and career planning. These ML/AI layers are assistive and are not hiring-probability models.

## ✨ Features

### Resume parsing
- PDF upload with a 5 MB client-side limit.
- PDF.js text extraction and line reconstruction.
- Structured extraction of contact details, summary, skills, education, experience, projects, certifications, languages, achievements, positions and interests.
- Section detection is designed to avoid treating ordinary resume sentences as headings.

### ATS Resume Score
Measures resume-document quality across contact, structure, summary, skills, experience, projects, achievements, education and certifications.

### Career Profile Score
Measures candidate strength and evidence across experience, projects, skills, GitHub evidence, LinkedIn evidence, achievements and education/certifications.

**LinkedIn's career-profile points are evidence-only.** A LinkedIn URL inside a resume does not create candidate evidence.

### GitHub evidence
The live GitHub layer analyzes public profile/repository signals and can verify resume projects against public repositories. GitHub evidence is kept separate from the ATS document score. Public GitHub API limits and inaccessible/private resources are treated as non-fatal evidence failures rather than analysis failures.

### LinkedIn evidence
GO RESUME uses LinkedIn OAuth with a server-side HttpOnly session cookie.

- **My Resume:** the connected LinkedIn identity can be checked against the resume owner.
- **Someone Else's Resume:** the connected LinkedIn account is treated as authenticated reviewer/source evidence; it is not presented as the candidate's identity.

### Persistent accounts
Normal user registration and login are server-side:
- PostgreSQL/Supabase stores user accounts.
- Passwords are hashed server-side with Node.js `scrypt` and per-password salts.
- Sessions use random opaque tokens stored only as SHA-256 hashes in the database.
- The browser receives only an HttpOnly session cookie; passwords and auth tokens are never stored in localStorage.
- The persistent schema is intentionally server-only and should be deployed to the same Supabase project referenced by `SUPABASE_URL`.

The demo workspace remains intentionally local and does not create a persistent account.

### Career Intelligence
A transparent Multinomial Naive Bayes baseline predicts up to three career directions and separately reports role-specific required/preferred skill evidence. The current model contains 16 roles and 180 curated training examples; it is explicitly documented as a development baseline rather than representative labor-market accuracy.

### AI Career Coach
Authenticated users can request an on-demand Gemini analysis using the parsed resume and existing GO RESUME evidence. The server validates and bounds the supplied data, keeps the Gemini key server-side, and instructs the model not to invent achievements, metrics, skills or experience.

### Job matching
A pasted job description can be compared with the parsed resume using required/preferred skills, evidence quality, experience fit and JD language coverage. Job Match Intelligence V2.5 is the visible result; the legacy matcher remains an internal compatibility calculation only.

### Analysis history
Authenticated users can save compact analysis snapshots, review past ATS/Career/Job Match results, and delete individual or all history records. Raw PDF text is not persisted by the history endpoint.

### Analysis report
The final report combines ATS score, Career Profile Score, section breakdowns, career evidence, recommendations, GitHub verification and LinkedIn evidence status.

## 🏗️ Architecture

```text
AI-RESUME-ANALYSER/
├── api/
│   ├── _auth.js              # Server auth/session + Supabase REST helpers
│   ├── auth/                 # Register, login, session check, logout
│   ├── ai/                   # Authenticated Gemini coaching endpoint
│   ├── analysis/             # Authenticated persistent history API
│   ├── linkedin/             # LinkedIn OAuth + evidence session
│   └── ml/                   # Career Intelligence API
├── database/                 # Supabase schema
├── frontend/                 # Login, register, workspace, history and UI controllers
├── parser/                   # PDF parser + structured extractors
├── ats/                      # ATS scoring, calibration, insights and LinkedIn evidence
├── github/                   # GitHub evidence/analyzer layer
├── job/                      # Job Match compatibility + visible Intelligence V2.5
├── report/                   # Final report renderer
├── ml/career_intelligence/   # Training data, model, trainer and evaluator
├── data/                     # Browser-side skills/degree vocabulary
├── js/                       # Main analysis controller
└── vercel.json               # Security headers
```

## 🔄 Analysis flow

```text
PDF upload
   ↓
PDF.js extraction
   ↓
Resume parser
   ↓
┌────────────────────────┬──────────────────────────┐
│ ATS Resume Score       │ Career Profile Score     │
│ Document quality       │ Candidate evidence       │
│                        │ ├─ GitHub                │
│                        │ └─ LinkedIn              │
└────────────────────────┴──────────────────────────┘
              ↓
       Career Intelligence
              ↓
       Final analysis report
              ↓
       Job description match
              ↓
       Optional Gemini coaching
```

## 🔐 Persistent authentication setup

1. Create a Supabase project.
2. Open the Supabase SQL Editor.
3. Run `database/schema.sql` once in that project.
4. In Vercel project settings, add these **server-only** environment variables:

```text
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SECRET_KEY=YOUR_SUPABASE_SECRET_KEY
```

For older Supabase projects, `SUPABASE_SERVICE_ROLE_KEY` is accepted as a fallback. Never expose either server key in frontend code or browser-visible variables.

The existing LinkedIn variables remain required for LinkedIn OAuth:

```text
LINKEDIN_CLIENT_ID
LINKEDIN_CLIENT_SECRET
LINKEDIN_REDIRECT_URI
GO_RESUME_SESSION_SECRET
```

For AI coaching:

```text
GEMINI_API_KEY
GEMINI_MODEL=gemini-2.5-flash
```

After adding or changing environment variables, redeploy the Vercel project.

### Important deployment requirement

The Supabase database used by `SUPABASE_URL` must contain the tables from `database/schema.sql`, especially `users`, `auth_sessions` and `analysis_history`. If these tables or server credentials are missing, registration/login/history will fail even though the frontend loads correctly.

## 🧪 Testing checklist

1. Create an account and confirm registration succeeds.
2. Close/reopen the browser and sign in again.
3. Upload a valid PDF under 5 MB.
4. Confirm parser sections and extracted skills.
5. Run analysis with LinkedIn disconnected.
6. Connect LinkedIn and repeat the analysis.
7. Test GitHub with a public profile and public/private project mix.
8. Confirm GitHub API failures do not abort the full analysis.
9. Verify Career Intelligence predictions and skill evidence.
10. Test Job Match before and after clicking Analyze Job Match.
11. Confirm only Job Match Intelligence V2.5 is visible.
12. Confirm required/preferred coverage counts match percentages.
13. Generate Gemini coaching while signed in and verify every rewrite against the resume.
14. Save an analysis, open Analysis History, and verify the visible Job Match score is preserved.
15. Delete one analysis and then clear all history.
16. Log out and confirm authenticated APIs reject the old session.
17. Check the browser console and Vercel function logs for unexpected application errors.

## 🚀 Deployment

The application is deployed on Vercel. `main` is the deployment source.

## 🔐 Security

Production security notes, deployment checks, data-minimization rules and secret-handling guidance are documented in `SECURITY.md`. The current API layer also applies no-store JSON responses, same-origin mutation checks, bounded request sizes, server-side session verification and server-side AI credentials.

## 📌 Project status

The core parsing, ATS scoring, career evidence, GitHub evidence, LinkedIn OAuth/evidence, persistent account system, final report, career-intelligence baseline, AI coaching layer, analysis history and Job Match Intelligence V2.5 are implemented. Authentication and account isolation have been hardened with regression coverage, and Job Match now uses a unified evidence finalization path. The remaining product work is primarily deeper AI/ML, broader end-to-end browser testing, UI polish, observability/rate limiting and production operations.
