# GO RESUME — AI Resume Analyzer 🚀

GO RESUME is a resume-intelligence and career-readiness platform that turns a PDF resume into structured data, ATS-oriented scoring, career evidence signals, GitHub verification, LinkedIn evidence and job-description matching.

> **Current implementation:** parsing and scoring are primarily rule-based JavaScript. The Gemini/LLM layer is planned for deeper rewriting, recommendations and career-roadmap generation.

## ✨ Features

### Resume parsing
- PDF upload with a 5 MB client-side limit.
- PDF.js text extraction and line reconstruction.
- Structured extraction of contact details, summary, skills, education, experience, projects, certifications, languages, achievements and interests.

### ATS Resume Score
Measures resume-document quality across:
- Contact
- Structure
- Summary
- Skills
- Experience
- Projects
- Achievements
- Education
- Certifications

The ATS score is intentionally separate from external career evidence.

### Career Profile Score
Measures candidate strength and evidence across:
- Experience
- Projects
- Skills
- GitHub evidence
- LinkedIn evidence
- Achievements
- Education + certifications

**LinkedIn's 10 career-profile points are evidence-only.** A LinkedIn URL inside a resume does not create candidate evidence.

### GitHub evidence
The live GitHub layer can analyze public profile/repository signals and verify resume projects against public repositories. GitHub evidence is kept separate from the ATS document score.

### LinkedIn evidence
GO RESUME uses LinkedIn OAuth with a server-side HttpOnly session cookie. There are two intended analysis modes:

- **My Resume:** the connected LinkedIn identity can be checked against the resume owner.
- **Someone Else's Resume:** the connected LinkedIn account is treated as authenticated reviewer/source evidence; it is not presented as the candidate's identity.

### Job matching
A pasted job description can be compared with the parsed resume using technical requirements, experience, projects, evidence and keyword coverage.

### Analysis report
The final report combines:
- ATS Resume Score
- Career Profile Score
- Resume section breakdown
- Career evidence breakdown
- Improvement recommendations
- GitHub evidence and project verification
- LinkedIn evidence status

## 🏗️ Architecture

```text
AI-RESUME-ANALYSER/
│
├── api/
│   └── linkedin/
│       ├── login.js       # LinkedIn OAuth start
│       ├── callback.js    # Code exchange + signed HttpOnly session
│       ├── me.js          # Authenticated profile/status endpoint
│       └── logout.js      # Clears LinkedIn session cookie
│
├── frontend/
│   ├── index.html         # Canonical entry/login page
│   ├── register.html      # Registration UI
│   ├── login.html         # Login compatibility page
│   ├── home.html          # Main resume workspace
│   ├── account.js         # Account + LinkedIn controls
│   ├── auth.js            # Browser-local account/demo flow
│   ├── *.css              # UI styles
│   └── analysis.css
│
├── parser/
│   ├── parser.js
│   └── extractors/
│       ├── contact.js
│       ├── skills.js
│       ├── education.js
│       ├── experience.js
│       ├── projects.js
│       ├── certifications.js
│       ├── languages.js
│       ├── achievements.js
│       └── interests.js
│
├── ats/
│   ├── ats.js
│   ├── scoring.js
│   ├── insights.js
│   ├── linkedin-evidence.js
│   └── linkedin-report.js
│
├── github/
│   ├── analyzer.js
│   ├── analyzer-v4.js
│   ├── analyzer-v6.js
│   ├── bridge.js
│   └── network-guard.js
│
├── job/
│   ├── job-match.js
│   ├── job-match-v4.js
│   └── job-ui.js
│
├── report/
│   └── report.js
│
├── data/
├── js/
│   └── script-v2.js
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
│                       │                        │
│ Document quality      │ Candidate evidence    │
│                       │ ├─ GitHub              │
│                       │ └─ LinkedIn evidence   │
└───────────────────────┴────────────────────────┘
              ↓
       Final analysis report
              ↓
       Job description match
```

## 🔐 Security notes

- LinkedIn OAuth client credentials stay on the server through Vercel environment variables.
- LinkedIn identity sessions are stored in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie.
- OAuth state is signed and short-lived.
- The LinkedIn session is explicitly cleared by the server-side logout endpoint.
- Baseline security headers are configured in `vercel.json`.
- The current app account/login system is **browser-local**: account records and the login session are stored in browser storage. It should not be treated as production-grade server authentication until a real server-side identity/database system is added.

## ⚙️ Deployment configuration

Set these Vercel environment variables for LinkedIn OAuth:

```text
LINKEDIN_CLIENT_ID
LINKEDIN_CLIENT_SECRET
LINKEDIN_REDIRECT_URI
GO_RESUME_SESSION_SECRET
```

`LINKEDIN_REDIRECT_URI` must exactly match the callback URL configured in the LinkedIn application and must use HTTPS.

## 🧪 Testing checklist

1. Upload a valid PDF under 5 MB.
2. Confirm the parser extracts the expected sections.
3. Run analysis with LinkedIn disconnected.
4. Connect LinkedIn and repeat the analysis.
5. Test **Someone Else's Resume** with a different person's resume and the authenticated reviewer account.
6. Confirm LinkedIn evidence is shown separately from resume quality.
7. Test GitHub with a public profile and at least one project repository.
8. Test job matching with a target job description.
9. Test logout and confirm `/api/linkedin/me` reports the LinkedIn session as disconnected.
10. Check the browser console for unexpected errors after each flow.

## 🚀 Deployment

The application is deployed on Vercel. The latest `main` branch is configured as the deployment source.

## 📌 Project status

Core resume parsing, ATS scoring, GitHub evidence, LinkedIn OAuth/evidence, reporting and job matching are implemented. The next major product layer is the AI/Gemini experience for richer recommendations and resume rewriting.
