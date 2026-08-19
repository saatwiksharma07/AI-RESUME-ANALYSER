# GO RESUME — AI Resume Analyzer 🚀

**GO RESUME** is a resume-intelligence and career-readiness platform designed to help students, developers, fresh graduates and professionals understand the strength of their resume and identify the highest-impact improvements.

The product goes beyond a single resume score. It combines **PDF resume parsing, ATS-oriented scoring, career-profile scoring, public GitHub evidence, project verification and job-description matching** in one workspace.

> **Development note:** the current resume analysis and scoring engine is primarily rule-based JavaScript. The Gemini/LLM layer is reserved for the next stage of the product, where it will provide deeper rewriting, recommendations and career-roadmap generation.

---

## ✨ Current Features

### 📄 Resume Upload & Structured Parsing

- Upload a PDF resume directly in the web application.
- Extract PDF text with **PDF.js**.
- Reconstruct PDF text into usable lines before parsing.
- Detect common resume sections.
- Extract structured candidate information instead of treating the resume as plain text.
- Current extractors cover:
  - Contact information
  - Summary
  - Skills
  - Education
  - Experience
  - Projects
  - Certifications
  - Languages
  - Achievements
  - Interests

### 🎯 ATS Resume Score

The ATS-oriented score focuses on the **quality of the resume document**, rather than pretending to predict whether a company will hire someone.

It evaluates signals such as:

- Contact information
- Resume structure
- Professional summary
- Skills
- Experience
- Projects
- Achievements
- Education
- Certifications

The scoring engine also produces section-level feedback and improvement recommendations.

### 🧠 Career Profile Score

GO RESUME separates resume-document quality from candidate evidence.

The **Career Profile Score** evaluates areas such as:

- Experience
- Projects
- Skills
- GitHub evidence
- LinkedIn presence
- Achievements
- Education + certifications

This prevents GitHub/profile evidence from being mixed into the core ATS document score.

### 🔗 Live GitHub Evidence

The project includes a live GitHub analysis layer that can use a public GitHub profile supplied by the resume.

The current GitHub analysis architecture includes:

- Public repository information
- Followers
- Repository stars
- README coverage
- Repository/project signals
- Resume ↔ GitHub project matching
- Evidence used to strengthen the Career Profile Score

GitHub evidence is intentionally kept separate from the ATS Resume Score.

### 💼 Job Description Matching

The current job-match engine compares a parsed resume against a pasted job description.

It considers:

- Technical evidence
- Experience relevance
- Project relevance
- GitHub evidence
- LinkedIn evidence
- Keyword / ATS coverage

The engine also identifies technical requirements that are **demonstrated, mentioned or missing** and produces recommendations for improvement.

### 📊 Analysis Report

After analysis, GO RESUME generates a dedicated report containing:

- ATS Resume Score
- Career Profile Score
- Resume section breakdown
- Career evidence breakdown
- Improvement recommendations
- GitHub evidence metrics when available
- Resume ↔ GitHub project verification

---

## 🏗️ Product Flow

```text
                    GO RESUME
                        │
                        ▼
               Login / Registration
                        │
                        ▼
                 Resume Workspace
                        │
                        ▼
                    PDF Upload
                        │
                        ▼
                 PDF.js Extraction
                        │
                        ▼
               PDF Line Reconstruction
                        │
                        ▼
                 Resume Section Parser
                        │
             ┌──────────┴──────────┐
             ▼                     ▼
       ATS Resume Score      Career Profile Score
             │                     │
             │              ┌──────┴──────┐
             │              ▼             ▼
             │          GitHub Evidence  LinkedIn
             │              │
             │              ▼
             │        Project Verification
             │
             └──────────────┬──────────────┘
                            ▼
                   Improvement Report
                            │
                            ▼
                    Job Description Match
```

---

## 🧩 Project Architecture

```text
AI-RESUME-ANALYSER/
│
├── main/
│   ├── index.html          # Canonical login page
│   ├── register.html       # Registration page
│   ├── login.html           # Login compatibility page
│   ├── home.html            # Main resume workspace
│   ├── auth.css             # Authentication UI
│   ├── auth.js              # Authentication/demo session flow
│   └── home.css             # Workspace UI
│
├── parser/
│   ├── parser.js
│   ├── utils.js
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
│   └── insights.js
│
├── github/
│   ├── analyzer.js
│   ├── analyzer-v4.js
│   ├── analyzer-v6.js
│   └── bridge.js
│
├── job/
│   ├── job-ui.js
│   └── job-match.js
│
├── report/
│   └── report.js
│
├── ai/
│   ├── gemini-config.js
│   └── gemini.js
│
├── data/
├── js/
│   └── script.js
│
├── index.html             # Root redirect to canonical login
├── login.html             # Root login redirect
├── register.html          # Root registration redirect
├── auth.js                # Legacy/root auth compatibility
└── README.md
```

The project intentionally keeps parsing, scoring, GitHub analysis, job matching and reporting as separate modules so that each part can evolve without rewriting the entire application.

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| **HTML5** | Application structure |
| **CSS3** | Responsive UI, animations and visual design |
| **JavaScript** | Parsing, scoring, GitHub analysis and application logic |
| **PDF.js** | Reading uploaded PDF resumes in the browser |
| **GitHub REST API** | Public GitHub evidence and repository analysis |
| **Gemini / LLM layer** | Planned advanced AI recommendations and rewriting |
| **GitHub** | Source control and development |
| **Vercel / GitHub Pages** | Deployment targets |

---

## 🔐 Authentication Status

The current authentication pages are a **frontend/demo authentication layer**.

They provide:

- Login UI
- Registration UI
- Password visibility toggle
- Form validation
- Demo workspace access
- Session state for the current browser session

Passwords are **not stored in localStorage or sessionStorage**.

For production, authentication should be moved to a secure backend with hashed passwords, sessions/tokens, database storage and proper account recovery.

---

## 🤖 AI / LLM Roadmap

The repository contains the initial Gemini integration structure, but the current `ai/gemini.js` implementation is intentionally not the primary analysis engine yet.

The planned AI layer will add:

- AI-powered resume rewriting
- Action-verb improvements
- Context-aware skill recommendations
- Skill-gap analysis
- Job-specific resume suggestions
- Personalized career-roadmap generation
- More natural explanations of scoring results

The existing deterministic parser and scoring engine will remain the foundation so that AI recommendations are based on structured resume evidence rather than raw text alone.

---

## 🎯 Project Goals

GO RESUME is being developed toward a complete career-readiness platform that can:

1. Parse resumes automatically.
2. Produce a transparent ATS-oriented score.
3. Explain exactly where points are gained or lost.
4. Separate resume quality from candidate/profile evidence.
5. Verify public GitHub work when available.
6. Match resume projects to GitHub repositories.
7. Compare a resume against target job descriptions.
8. Identify technical skill gaps.
9. Recommend skills and projects to improve career readiness.
10. Generate AI-assisted career roadmaps.
11. Support real user accounts and saved analyses.
12. Provide a polished SaaS-style experience.

---

## 🔮 Planned Improvements

- [ ] Production authentication and database
- [ ] Secure backend/API architecture
- [ ] Gemini-powered resume rewriting
- [ ] AI-generated career roadmap
- [ ] AI skill-gap recommendations
- [ ] LinkedIn profile intelligence
- [ ] More job-specific ATS scoring
- [ ] Resume version comparison
- [ ] Saved analysis history
- [ ] Exportable professional reports
- [ ] Resume improvement tracking over time
- [ ] Production deployment and monitoring

---

## ⚠️ Important Scoring Note

ATS and Career Profile scores are **internal product signals**, not guarantees of interview selection or hiring outcomes.

A strong score should be interpreted together with the target job description, actual candidate experience and evidence.

---

## 👨‍💻 Author

**Saatwik Sharma**

GO RESUME is an evolving career-technology project focused on turning resume analysis into practical career improvement.

---

⭐ If you find the project interesting, consider starring the repository and following its development.
