# AI Resume Analyzer 🚀

An intelligent, modern resume analysis platform that helps students and job seekers understand how strong their resume is, identify missing information, and improve it for Applicant Tracking Systems (ATS).

The project is being built as a practical SaaS-style career tool rather than a simple resume parser. It combines structured PDF resume parsing, ATS-oriented checks, resume insights, skill analysis, and planned AI-powered career guidance into one platform.

## ✨ What It Does

### 📄 Resume Upload & Parsing
- Upload a PDF resume directly in the application.
- Extract text from the PDF using **PDF.js**.
- Reconstruct PDF text into meaningful lines before processing it.
- Detect and organize common resume sections such as Summary, Education, Experience, Skills, Projects, Certifications, and Achievements.
- Extract structured information from resume content instead of treating the document as plain text.

### 🎯 ATS Resume Analysis
The analyzer evaluates important resume signals that can affect ATS readability and completeness, including:
- Candidate name
- Email address
- Phone number
- LinkedIn profile
- GitHub profile
- Resume section structure
- Skills and technical keywords
- Projects and experience information
- Overall resume completeness

The ATS score is designed to provide actionable feedback rather than being presented as an absolute hiring probability.

### 🧠 Skill Intelligence
- Detect skills mentioned in the resume.
- Identify technical skills from resume content.
- Highlight areas where the candidate's skill profile can be strengthened.
- Recommend additional skills to learn through future AI-powered analysis.

### 💼 Experience Improvement
The project is designed to help improve resume experience descriptions by identifying weak or generic descriptions, encouraging stronger action verbs, improving impact, and making statements more professional.

### 🚀 AI Career Roadmap
A planned core feature is an AI-powered career roadmap that can turn resume analysis into a personalized development path, including skills to learn, skills to improve, suggested projects, career recommendations, and resume improvement priorities.

### 🔗 GitHub & LinkedIn Intelligence
The long-term architecture includes analyzing publicly available GitHub and LinkedIn information provided by the user to make the profile assessment more precise, rather than relying only on the uploaded PDF.

## 🛠️ Technology Stack

- **HTML5** — application structure
- **CSS3** — responsive, modern UI and animations
- **JavaScript** — application logic, parsing and analysis
- **PDF.js** — extracting text from uploaded PDF resumes
- **AI/LLM integration** — planned for advanced recommendations and career intelligence
- **GitHub** — source control and project development
- **Vercel / GitHub Pages** — planned deployment options

## 🏗️ How It Works

```text
Resume PDF
    ↓
PDF.js Text Extraction
    ↓
PDF Line Reconstruction
    ↓
Section Detection
    ↓
Structured Resume Parser
    ↓
Contact + Skills + Experience + Projects Analysis
    ↓
ATS / Resume Insights
    ↓
Improvement Recommendations
    ↓
AI Career Roadmap (planned)
```

## 📁 Project Architecture

The project uses separate parsing and analysis responsibilities so individual resume sections can be improved without rewriting the entire application.

```text
Parser
├── Contact
├── Education
├── Experience
├── Skills
├── Projects
├── Certifications
└── Achievements
```

The parser configuration includes rules for section headings, PDF line reconstruction, name detection, phone-number validation, and structured section extraction.

## 🎯 Project Goals

This project aims to evolve into a complete career-readiness platform that can:

1. Analyze a resume automatically.
2. Give a meaningful ATS-oriented score.
3. Explain why the score was given.
4. Detect missing or weak resume sections.
5. Recommend relevant skills to learn.
6. Improve experience descriptions using stronger language.
7. Analyze projects and technical skills.
8. Use GitHub and LinkedIn data for deeper profile analysis.
9. Generate a personalized AI career roadmap.
10. Provide a polished SaaS-style experience suitable for real users.

## 🔮 Future Improvements

- [ ] AI-powered resume rewriting
- [ ] Job-description vs. resume matching
- [ ] GitHub repository analysis
- [ ] LinkedIn profile analysis
- [ ] More accurate job-specific ATS scoring
- [ ] Skill-gap analysis against target roles
- [ ] Personalized career roadmap generation
- [ ] Resume improvement suggestions powered by an LLM
- [ ] User accounts and saved analyses
- [ ] Secure backend/API architecture for production AI features
- [ ] Resume version comparison
- [ ] Exportable analysis reports

## ⚠️ Current Development Status

This project is actively under development. The resume parser and ATS-oriented analysis are being improved continuously, while advanced AI, GitHub/LinkedIn intelligence, and career-roadmap functionality are being developed as the next stages of the product.

## 💡 Why This Project?

Most resume tools stop after giving a score or checking keywords. **AI Resume Analyzer** is being designed to go further: understand the structure of a candidate's resume, explain weaknesses, identify skill gaps, and eventually turn that information into a practical career-development plan.

The goal is to build a tool that is useful not only for checking a resume, but for helping a candidate become more job-ready.

## 👨‍💻 Author

**Saatwik Sharma**

Built as an evolving AI-powered career technology project.

---

⭐ If you find the project interesting, consider starring the repository and following its development.
