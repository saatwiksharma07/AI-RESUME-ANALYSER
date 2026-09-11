# GO RESUME — AI Resume Analyzer 🚀 

GO RESUME is a  resume-intelligence and career-readiness platform that turns a PDF resume into structured data, ATS-oriented scoring, career evidence signals, GitHub verification, LinkedIn evidence and job-description matching.

> **Current implementation:** parsing and scoring are primarily rule-based JavaScript. The Gemini/LLM layer is planned for deeper rewriting, recommendations and career-roadmap generation.

## ✨ Features

### Resume parsing
- PDF upload with a 5 MB client-side limit.
- PDF.js text extraction and line reconstruction.
- Structured extraction of contact details, summary, skills, education, experience, projects, certifications, languages, achievements and interests.

### ATS Resume Score
Measures resume-document quality across contact, structure, summary, skills, experience, projects, achievements, education and certifications.

### Career Profile Score
Measures candidate strength and evidence across experience, projects, skills, GitHub evidence, LinkedIn evidence, achievements and education/certifications.

**LinkedIn's 10 career-profile points are evidence-only.** A LinkedIn URL inside a resume does not create candidate evidence.

### GitHub evidence
The live GitHub layer analyzes public profile/repository signals and can verify resume projects against public repositories. GitHub evidence is kept separate from the ATS document score.

### LinkedIn evidence
GO RESUME uses LinkedIn OAuth with a server-side HttpOnly session cookie.

- **My Resume:** the connected LinkedIn identity can be checked against the resume owner.
- **Someone Else's Resume:** the connected LinkedIn account is treated as authenticated reviewer/source evidence; it is not presented as the candidate's identity.

### Persistent accounts
Normal user registration and login are now server-side:
- PostgreSQL/Supabase stores user accounts.
- Passwords are hashed server-side with Node.js `scrypt` and a per-password salt.
- Sessions use random opaque tokens stored only as SHA-256 hashes in the database.
- The browser receives only an HttpOnly session cookie; passwords and auth tokens are never stored in localStorage.
- Sessions persist across browser restarts and devices until expiry or logout.

The demo workspace remains intentionally local and does not create a persistent account.

### Job matching
A pasted job description can be compared with the parsed resume using technical requirements, experience, projects, evidence and keyword coverage.

### Analysis report
The final report combines ATS score, Career Profile Score, section breakdowns, career evidence, recommendations, GitHub verification and LinkedIn evidence status.

## 🏗️ Architecture

```text
AI-RESUME-ANALYSER/
│
├── api/
│   ├── _auth.js              # Shared server-side auth/session helpers
│   ├── auth/
│   │   ├── register.js       # Create persistent account
│   │   ├── login.js          # Verify credentials + create session
│   │   ├── me.js             # Check current session
│   │   └── logout.js         # Revoke current session
│   └── linkedin/
│       ├── login.js          # LinkedIn OAuth start
│       ├── callback.js       # Code exchange + HttpOnly session
│       ├── me.js             # Authenticated profile/status endpoint
│       └── logout.js         # Clears LinkedIn session cookie
│
├── database/
│   └── schema.sql            # Supabase persistent auth schema
│
├── frontend/
│   ├── index.html            # Canonical entry/login page
│   ├── register.html         # Registration UI
│   ├── login.html            # Login UI
│   ├── home.html             # Main resume workspace
│   ├── account.js            # Account + LinkedIn controls
│   ├── auth.js               # Server-auth client
│   └── *.css                 # UI styles
│
├── parser/                   # PDF parsing + section extractors
├── ats/                      # ATS, scoring, LinkedIn evidence + insights
├── github/                   # GitHub evidence/analyzer layer
├── job/                      # Job matching
├── report/                   # Final analysis report
├── data/                     # Client-side analysis data/helpers
├── js/                       # Analysis controller
├── .env.example              # Required server environment variables
├── index.html
└── vercel.json
```

## 🔄 Analysis flow

```text
PDF upload
   ↓
PDF.js extraction
   ↓
Resume parser
   ↓
┌───────────────────────┬────────────────────────┐
│ ATS Resume Score      │ Career Profile Score   │
│ Document quality      │ Candidate evidence    │
│                       │ ├─ GitHub              │
│                       │ └─ LinkedIn evidence   │
└───────────────────────┴────────────────────────┘
              ↓
       Final analysis report
              ↓
       Job description match
```

## 🔐 Persistent authentication setup

1. Create a Supabase project.
2. Open the Supabase SQL Editor.
3. Run `database/schema.sql` once.
4. In Vercel project settings, add these **server-only** environment variables:

```text
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
```

Keep `SUPABASE_SERVICE_ROLE_KEY` private. Never put it in frontend code or expose it as a `NEXT_PUBLIC_*`/browser variable.

The existing LinkedIn variables remain required:

```text
LINKEDIN_CLIENT_ID
LINKEDIN_CLIENT_SECRET
LINKEDIN_REDIRECT_URI
GO_RESUME_SESSION_SECRET
```

After adding the variables, redeploy the Vercel project.

### Existing browser-local accounts
Accounts created by the old localStorage authentication system cannot be securely migrated because the server must receive the original password to create a new `scrypt` hash. Existing users should register once with the new system. Their new account will then persist normally across browsers/devices.

## 🧪 Testing checklist

1. Create an account and confirm registration succeeds.
2. Close/reopen the browser and sign in again.
3. Sign in from another browser/device to confirm persistence.
4. Upload a valid PDF under 5 MB.
5. Run analysis with LinkedIn disconnected.
6. Connect LinkedIn and repeat the analysis.
7. Test **Someone Else's Resume** with a different person's resume and the authenticated reviewer account.
8. Confirm LinkedIn evidence is shown separately from resume quality.
9. Test GitHub with a public profile and project repository.
10. Test job matching with a target job description.
11. Log out and confirm the account session is revoked.
12. Reconnect LinkedIn after account logout and confirm both sessions behave independently.
13. Check the browser console for unexpected errors.

## 🚀 Deployment

The application is deployed on Vercel. `main` is the deployment source.

## 📌 Project status

Core resume parsing, ATS scoring, persistent authentication, GitHub evidence, LinkedIn OAuth/evidence, reporting and job matching are implemented. The next major product layer is the AI/Gemini experience for richer recommendations and resume rewriting.
