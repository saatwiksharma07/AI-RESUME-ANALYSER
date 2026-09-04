    const text = ParserState.cleanedText;
    window.goResumeAnalysisProgress("Parsing resume", "Extracting contact details, skills, experience, projects, leadership and education...");
    resumeData.name = extractName(text); resumeData.email = extractEmail(text); resumeData.phone = extractPhone(text); resumeData.linkedin = extractLinkedIn(text); resumeData.github = extractGitHub(text); resumeData.summary = extractSummary(text); resumeData.skills = extractSkills(text); resumeData.education = extractEducation(text); resumeData.experience = extractExperience(text); resumeData.projects = extractProjects(text); resumeData.certifications = extractCertifications(text); resumeData.languages = extractLanguages(text); resumeData.achievements = extractAchievements(text); resumeData.positions = extractPositions(text); resumeData.interests = extractInterests(text);
}

async function runCareerIntelligence() {
    window.goResumeAnalysisProgress("Career Intelligence", "Running the trained career-role model against your resume signals...");
    const response = await fetch("/api/ml/predict.js", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resume: { summary: resumeData.summary, skills: resumeData.skills, experience: resumeData.experience, projects: resumeData.projects, education: resumeData.education, certifications: resumeData.certifications, achievements: resumeData.achievements, positions: resumeData.positions, languages: resumeData.languages } }) });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.detail || payload.error || "Career Intelligence is temporarily unavailable.");
    return payload;
}

async function runCompleteAnalysis() {
    const file = resumeInput && resumeInput.files[0];
    if (!file) { alert("Please select a resume first."); return; }
    if (analyzeBtn.disabled) return;
    analyzeBtn.disabled = true; analyzeBtn.textContent = "Analyzing..."; analyzeBtn.classList.add("analyzing"); clearPreviousReport(); window.latestATSResult = null; resetResumeData(); setAnalysisOverlay(true); window.goResumeAnalysisProgress("Reading resume", "Opening your PDF and reading every page...");
    const startedAt = performance.now();
    try {
        await readResumePDF(file); extractResumeData(); window.goResumeAnalysisProgress("Preparing analysis", "Calculating the ATS resume score and career profile...");
        if (typeof window.calculateFullATSScoreAsync !== "function") throw new Error("The final analysis engine is not available. Please refresh the page and try again.");
        const finalResult = await window.calculateFullATSScoreAsync(resumeData); window.latestATSResult = finalResult;
        try { finalResult.careerIntelligence = await runCareerIntelligence(); } catch (mlError) { console.warn("GO RESUME Career Intelligence unavailable:", mlError); finalResult.careerIntelligence = { available: false, error: mlError.message || "Career Intelligence unavailable." }; }
        window.latestATSResult = finalResult;
        window.dispatchEvent(new CustomEvent("goResume:analysis-complete", { detail: finalResult }));
        console.log("========================================"); console.log("GO RESUME — FINAL ANALYSIS COMPLETE"); console.log("Time:", `${((performance.now() - startedAt) / 1000).toFixed(1)}s`); console.log("ATS Resume Score:", finalResult.resumeScore); console.log("Career Profile Score:", finalResult.careerProfileScore); console.log("Predicted Career Roles:", finalResult.careerIntelligence?.predictions || []); console.log("GitHub Analysis:", finalResult.githubAnalysis); console.log("Parsed positions:", resumeData.positions); console.log("========================================");
        window.goResumeAnalysisProgress("Finalizing report", "All checks are complete. Preparing your final results...");
        const reportReady = await waitForFinalReport(); setAnalysisOverlay(false); analyzeBtn.textContent = "Analysis Complete ✓"; if (reportReady) showFinalReport();
    } catch (error) { console.error("GO RESUME analysis failed:", error); setAnalysisOverlay(false); analyzeBtn.textContent = "Analyze Resume"; alert(error.message || "Error analyzing the resume. Please try again."); }
    finally { analyzeBtn.disabled = false; analyzeBtn.classList.remove("analyzing"); }
}
if (analyzeBtn) analyzeBtn.addEventListener("click", runCompleteAnalysis);
if (removeFile) removeFile.addEventListener("click", () => { resumeInput.value = ""; fileName.textContent = ""; fileSize.textContent = ""; uploadBox.classList.remove("has-file", "drag-over"); analyzeBtn.textContent = "Analyze Resume"; analyzeBtn.disabled = false; resetResumeData(); resumeText = ""; window.latestATSResult = null; clearPreviousReport(); if (typeof ParserState !== "undefined") { ParserState.originalText = ""; ParserState.cleanedText = ""; ParserState.lines = []; ParserState.sections = {}; } });
if (uploadBox) { uploadBox.addEventListener("dragover", event => { event.preventDefault(); uploadBox.classList.add("drag-over"); }); uploadBox.addEventListener("dragleave", () => uploadBox.classList.remove("drag-over")); uploadBox.addEventListener("drop", event => { event.preventDefault(); uploadBox.classList.remove("drag-over"); const file = event.dataTransfer.files && event.dataTransfer.files[0]; if (!file) return; const dataTransfer = new DataTransfer(); dataTransfer.items.add(file); resumeInput.files = dataTransfer.files; resumeInput.dispatchEvent(new Event("change")); }); }