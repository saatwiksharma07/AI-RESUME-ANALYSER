// ============================
// Structured Projects
// ============================

function extractProjects(text) {

    const lines = getSectionLines(text, "projects");

    if (!lines.length) {
        return [];
    }

    const projects = [];
    let currentProject = null;

    // ----------------------------
    // Helpers
    // ----------------------------

    function cleanProjectTitle(line) {

        return line
            .replace(/\s*(?:[-–—|]\s*)?github\s*$/i, "")
            .replace(/\s*(?:[-–—|]\s*)?live\s*demo\s*$/i, "")
            .replace(/\s{2,}/g, " ")
            .trim();
    }

    function isBullet(line) {

        return /^[•●▪◦o*\-]\s*/.test(line);
    }

    function isDateLine(line) {

        return (
            /\b(?:19|20)\d{2}\b/.test(line) &&
            !/,/.test(line) &&
            line.length < 60
        );
    }

    // ----------------------------
    // Detect Technology Lines
    // ----------------------------

    function isTechnologyLine(line) {

        // Examples:
        // Technologies: Python, React, MongoDB
        // Tech Stack: Python, FastAPI
        if (
            /^(technologies|technology|tech stack|stack|tools|built with)\s*:/i
                .test(line)
        ) {
            return true;
        }

        const commaParts = line
            .split(",")
            .map(part => part.trim())
            .filter(Boolean);

        // Technology lists are usually comma-separated.
        if (
            commaParts.length >= 3 &&
            line.length <= 250 &&
            !/[.!?]$/.test(line)
        ) {
            return true;
        }

        // Handles:
        // Python, FastAPI, CNNs, Librosa, WebRTC, LLMs
        if (
            commaParts.length >= 2 &&
            commaParts.every(
                part => part.split(/\s+/).length <= 4
            )
        ) {
            return true;
        }

        return false;
    }

    // ----------------------------
    // Detect Project Titles
    // ----------------------------

    function isLikelyProjectTitle(line) {

        if (
            !line ||
            isBullet(line) ||
            isDateLine(line) ||
            isTechnologyLine(line)
        ) {
            return false;
        }

        // URLs are not titles.
        if (/^https?:\/\//i.test(line)) {
            return false;
        }

        // Strong title separators:
        //
        // Zeno — AI Learning Platform
        // Project | Website
        // E-Commerce - Full Stack
        if (/[|—–-]/.test(line)) {
            return true;
        }

        // Normal short titles:
        //
        // Portfolio Website
        // E-Commerce Website
        // AI Resume Analyzer
        return (
            line.length <= 90 &&
            line.split(/\s+/).length <= 12 &&
            !/[.!?]$/.test(line)
        );
    }

    // ----------------------------
    // Extract Technologies
    // ----------------------------

    function extractTechnologyValues(line) {

        const value = line
            .replace(
                /^(technologies|technology|tech stack|stack|tools|built with)\s*:/i,
                ""
            )
            .trim();

        if (!value) {
            return [];
        }

        return value
            .split(/,|\s*\|\s*/)
            .map(item => item.trim())
            .filter(Boolean);
    }

    // ----------------------------
    // Save Current Project
    // ----------------------------

    function saveProject() {

        if (!currentProject) {
            return;
        }

        currentProject.title =
            cleanProjectTitle(currentProject.title);

        currentProject.description =
            currentProject.description.trim();

        currentProject.technologies =
            [...new Set(currentProject.technologies)];

        currentProject.highlights =
            [...new Set(currentProject.highlights)];

        if (!currentProject.title) {
            return;
        }

        projects.push(currentProject);
    }

    // ----------------------------
    // Start New Project
    // ----------------------------

    function startProject(title) {

        saveProject();

        currentProject = {

            title: cleanProjectTitle(title),

            description: "",

            technologies: [],

            github: "",

            live: "",

            duration: "",

            highlights: []

        };
    }

    // ============================
    // Parse Project Section
    // ============================

    lines.forEach(rawLine => {

        const line = rawLine.trim();

        if (!line) {
            return;
        }

        // -----------------------
        // GitHub URL
        // -----------------------

        const githubMatch = line.match(
            /https?:\/\/(?:www\.)?github\.com\/\S+/i
        );

        if (githubMatch && currentProject) {

            currentProject.github =
                githubMatch[0].replace(/[),.;]+$/, "");

            return;
        }

        // -----------------------
        // Live Website URL
        // -----------------------

        const urlMatch =
            line.match(/https?:\/\/\S+/i);

        if (
            urlMatch &&
            currentProject &&
            !githubMatch
        ) {

            currentProject.live =
                urlMatch[0].replace(/[),.;]+$/, "");

            return;
        }

        // -----------------------
        // Technologies
        // -----------------------

        if (isTechnologyLine(line)) {

            if (currentProject) {

                currentProject.technologies.push(
                    ...extractTechnologyValues(line)
                );
            }

            return;
        }

        // -----------------------
        // Duration / Year
        // -----------------------

        if (isDateLine(line)) {

            if (currentProject) {

                currentProject.duration = line;
            }

            return;
        }

        // -----------------------
        // Bullet Points
        // -----------------------

        if (isBullet(line)) {

            if (currentProject) {

                const point = line
                    .replace(/^[•●▪◦o*\-]\s*/, "")
                    .trim();

                if (point) {

                    currentProject.highlights.push(point);

                    currentProject.description +=
                        point + " ";
                }
            }

            return;
        }

        // -----------------------
        // New Project
        // -----------------------

        if (isLikelyProjectTitle(line)) {

            startProject(line);

            return;
        }

        // -----------------------
        // Description
        // -----------------------

        if (currentProject) {

            currentProject.description +=
                line + " ";
        }

    });

    // Save final project
    saveProject();

    return uniqueRecords(
        projects,
        project => project.title
    );
}