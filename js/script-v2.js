// ============================================
// GO RESUME — ANALYSIS CONTROLLER V2
// ============================================
// One analysis run = one final result.
// GitHub verification and Career Intelligence are awaited before the result is published.
// ============================================

pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

const resumeData = {
    name: "",
    email: "",
    phone: "",
    linkedin: "",
    github: "",
    summary: "",
    skills: [],
    education: [],
    experience: [],
    projects: [],
    certifications: [],
    languages: [],
    achievements: [],
    interests: []
};

let resumeText = "";
window.latestATSResult = null;
window.resumeData = resumeData;

const resumeInput = document.getElementById("resumeInput");
const fileName = document.getElementById("fileName");
const fileSize = document.getElementById("fileSize");
const uploadBox = document.getElementById("uploadBox");
const removeFile = document.getElementById("removeFile");
const analyzeBtn = document.getElementById("analyzeBtn");
const analysisOverlay = document.getElementById("analysisOverlay");
const analysisStage = document.getElementById("analysisStage");
const analysisDetail = document.getElementById("analysisDetail");
const analysisProgress = document.getElementById("analysisProgress");

function resetResumeData() {
    Object.keys(resumeData).forEach(key => {
        resumeData[key] = Array.isArray(resumeData[key]) ? [] : "";
    });
}

function setAnalysisOverlay(visible) {
    if (!analysisOverlay) return;
    analysisOverlay.classList.toggle("visible", visible);
    analysisOverlay.setAttribute("aria-busy", String(visible));
    document.body.classList.toggle("analysis-running", visible);
}

window.goResumeAnalysisProgress = function(stage, detail) {
    if (analysisStage) analysisStage.textContent = stage || "Analyzing";
    if (analysisDetail) analysisDetail.textContent = detail || "Please wait while GO RESUME completes the analysis.";

    const stages = [
        "Reading resume",
        "Parsing resume",
        "Preparing analysis",
        "Checking GitHub",
        "Verifying projects",
        "Career Intelligence",
        "Finalizing report"
    ];
    const index = Math.max(0, stages.findIndex(item => String(stage).toLowerCase().includes(item.toLowerCase())));
    const percent = Math.min(96, Math.max(8, ((index + 1) / stages.length) * 100));
    if (analysisProgress) analysisProgress.style.width = `${percent}%`;
};

function clearPreviousReport() {
    const report = document.getElementById("goResumeAnalysisReport");
    if (report) {
        report.classList.remove("visible");
        report.innerHTML = "";
    }
}

function waitForFinalReport(timeout = 5000) {
    return new Promise(resolve => {
        const started = Date.now();
        const timer = setInterval(() => {
            const report = document.getElementById("goResumeAnalysisReport");
            const ready = report && report.innerHTML.trim().length > 0;
            if (ready || Date.now() - started >= timeout) {
                clearInterval(timer);
                resolve(ready);
            }
        }, 80);
    });
}

function showFinalReport() {
    const report = document.getElementById("goResumeAnalysisReport");
    if (!report) return;
    report.classList.add("visible");
    report.scrollIntoView({ behavior: "smooth", block: "start" });
}

function revealCards() {
    document.querySelectorAll(".reveal").forEach(card => {
        if (card.getBoundingClientRect().top < window.innerHeight - 120) {
            card.classList.add("active");
        }
    });
}

window.addEventListener("scroll", revealCards);
revealCards();

if (resumeInput) {
    resumeInput.addEventListener("change", () => {
        const file = resumeInput.files[0];
        if (!file) return;

        const isPDF = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
        if (!isPDF) {
            alert("Please upload a PDF file.");
            resumeInput.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            alert("File size must be less than 5 MB.");
            resumeInput.value = "";
            return;
        }

        fileName.textContent = file.name;
        fileSize.textContent = `${(file.size / 1024).toFixed(2)} KB`;
        uploadBox.classList.add("has-file");
        analyzeBtn.textContent = "Analyze Resume";
        analyzeBtn.disabled = false;
    });
}

async function readResumePDF(file) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;

    resumeText = "";
    window.goResumeAnalysisProgress("Reading resume", `Reading ${pdf.numPages} page${pdf.numPages === 1 ? "" : "s"} from your PDF...`);

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        const pageText = reconstructPdfLines(textContent.items);
        resumeText += `${pageText}\n\n`;
    }

    return resumeText;
}

function extractResumeData() {
    initializeParser(resumeText);
    const text = ParserState.cleanedText;

    window.goResumeAnalysisProgress("Parsing resume", "Extracting contact details, skills, experience, projects and education...");

    resumeData.name = extractName(text);
    resumeData.email = extractEmail(text);
    resumeData.phone = extractPhone(text);
    resumeData.linkedin = extractLinkedIn(text);
    resumeData.github = extractGitHub(text);
    resumeData.summary = extractSummary(text);
    resumeData.skills = extractSkills(text);
    resumeData.education = extractEducation(text);
    resumeData.experience = extractExperience(text);
    resumeData.projects = extractProjects(text);
    resumeData.certifications = extractCertifications(text);
    resumeData.languages = extractLanguages(text);
    resumeData.achievements = extractAchievements(text);
    resumeData.interests = extractInterests(text);

    console.log("GO RESUME — Parsed resume data", resumeData);
}

async function runCareerIntelligence() {
    window.goResumeAnalysisProgress("Career Intelligence", "Running the trained career-role model against your resume signals...");

    const response = await fetch("/api/ml/predict", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            resume: {
                summary: resumeData.summary,
                skills: resumeData.skills,
                experience: resumeData.experience,
                projects: resumeData.projects,
                education: resumeData.education,
                certifications: resumeData.certifications,
                achievements: resumeData.achievements,
                languages: resumeData.languages
            }
        })
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(payload.error || "Career Intelligence is temporarily unavailable.");
    }

    return payload;
}

async function runCompleteAnalysis() {
    const file = resumeInput && resumeInput.files[0];
    if (!file) {
        alert("Please select a resume first.");
        return;
    }

    if (analyzeBtn.disabled) return;

    analyzeBtn.disabled = true;
    analyzeBtn.textContent = "Analyzing...";
    analyzeBtn.classList.add("analyzing");
    clearPreviousReport();
    window.latestATSResult = null;
    resetResumeData();
    setAnalysisOverlay(true);
    window.goResumeAnalysisProgress("Reading resume", "Opening your PDF and reading every page...");

    const startedAt = performance.now();

    try {
        await readResumePDF(file);
        extractResumeData();

        window.goResumeAnalysisProgress("Preparing analysis", "Calculating the ATS resume score and career profile...");

        if (typeof window.calculateFullATSScoreAsync !== "function") {
            throw new Error("The final analysis engine is not available. Please refresh the page and try again.");
        }

        // IMPORTANT: this promise does not resolve until GitHub profile/repository
        // analysis and project verification are finished.
        const finalResult = await window.calculateFullATSScoreAsync(resumeData);
        window.latestATSResult = finalResult;

        // Career Intelligence is additive. If the ML service is unavailable,
        // preserve the completed ATS/GitHub result rather than failing the whole run.
        try {
            finalResult.careerIntelligence = await runCareerIntelligence();
        } catch (mlError) {
            console.warn("GO RESUME Career Intelligence unavailable:", mlError);
            finalResult.careerIntelligence = {
                available: false,
                error: mlError.message || "Career Intelligence unavailable."
            };
        }

        window.latestATSResult = finalResult;

        // Let optional persistence/UI modules save the finalized result without
        // coupling the core analysis engine to the history feature.
        window.dispatchEvent(new CustomEvent("goResume:analysis-complete", { detail: finalResult }));

        console.log("========================================");
        console.log("GO RESUME — FINAL ANALYSIS COMPLETE");
        console.log("Time:", `${((performance.now() - startedAt) / 1000).toFixed(1)}s`);
        console.log("ATS Resume Score:", finalResult.resumeScore);
        console.log("Career Profile Score:", finalResult.careerProfileScore);
        console.log("Predicted Career Roles:", finalResult.careerIntelligence?.predictions || []);
        console.log("GitHub Analysis:", finalResult.githubAnalysis);
        console.log("========================================");

        window.goResumeAnalysisProgress("Finalizing report", "All checks are complete. Preparing your final results...");

        // report.js consumes latestATSResult. Wait for it to render before removing
        // the full-screen state, so the user never sees an intermediate score.
        const reportReady = await waitForFinalReport();
        setAnalysisOverlay(false);
        analyzeBtn.textContent = "Analysis Complete ✓";
        if (reportReady) showFinalReport();

    } catch (error) {
        console.error("GO RESUME analysis failed:", error);
        setAnalysisOverlay(false);
        analyzeBtn.textContent = "Analyze Resume";
        alert(error.message || "Error analyzing the resume. Please try again.");
    } finally {
        analyzeBtn.disabled = false;
        analyzeBtn.classList.remove("analyzing");
    }
}

if (analyzeBtn) {
    analyzeBtn.addEventListener("click", runCompleteAnalysis);
}

if (removeFile) {
    removeFile.addEventListener("click", () => {
        resumeInput.value = "";
        fileName.textContent = "";
        fileSize.textContent = "";
        uploadBox.classList.remove("has-file", "drag-over");
        analyzeBtn.textContent = "Analyze Resume";
        analyzeBtn.disabled = false;
        resetResumeData();
        resumeText = "";
        window.latestATSResult = null;
        clearPreviousReport();

        if (typeof ParserState !== "undefined") {
            ParserState.originalText = "";
            ParserState.cleanedText = "";
            ParserState.lines = [];
            ParserState.sections = {};
        }
    });
}

if (uploadBox) {
    uploadBox.addEventListener("dragover", event => {
        event.preventDefault();
        uploadBox.classList.add("drag-over");
    });

    uploadBox.addEventListener("dragleave", () => {
        uploadBox.classList.remove("drag-over");
    });

    uploadBox.addEventListener("drop", event => {
        event.preventDefault();
        uploadBox.classList.remove("drag-over");
        const file = event.dataTransfer.files && event.dataTransfer.files[0];
        if (!file) return;

        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);
        resumeInput.files = dataTransfer.files;
        resumeInput.dispatchEvent(new Event("change"));
    });
}
