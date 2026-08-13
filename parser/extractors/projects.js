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
    let lastWasBullet = false;
    let projectHasBullets = false;


    // ============================
    // Helpers
    // ============================

    function cleanProjectTitle(line) {

        return line
            .replace(/\s*(?:[-–—|]\s*)?github\s*$/i, "")
            .replace(/\s*(?:[-–—|]\s*)?live\s*demo\s*$/i, "")
            .replace(/\s{2,}/g, " ")
            .trim();
    }


    function isBullet(line) {

        return /^[•●▪◦o*−-]\s*/.test(line);
    }


    function removeBullet(line) {

        return line
            .replace(/^[•●▪◦o*−-]\s*/, "")
            .trim();
    }


    function isDateLine(line) {

        return (
            /\b(?:19|20)\d{2}\b/.test(line) &&
            line.length < 60
        );
    }


    // ============================
    // Technology Detection
    // ============================

    function isTechnologyLine(line) {

        // Explicit technology labels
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


        // Example:
        // Python, FastAPI, React, Three.js, MongoDB
        if (
            commaParts.length >= 3 &&
            line.length <= 250 &&
            !/[.!?]$/.test(line)
        ) {
            return true;
        }


        // Example:
        // Python, FastAPI, CNNs, Librosa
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


    // ============================
    // Project Title Detection
    // ============================

    function isLikelyProjectTitle(line) {

        if (!line) {
            return false;
        }


        if (isBullet(line)) {
            return false;
        }


        if (isDateLine(line)) {
            return false;
        }


        if (isTechnologyLine(line)) {
            return false;
        }


        if (/^https?:\/\//i.test(line)) {
            return false;
        }


        // Strong project title separator
        //
        // Zeno — AI-Powered Learning Platform
        // SANA — AI-Powered Mental Health Platform
        if (/[|—–]/.test(line)) {
            return true;
        }


        // Allow a normal title only when
        // there is no project yet.
        if (!currentProject) {

            return (
                line.length <= 90 &&
                line.split(/\s+/).length <= 12 &&
                !/[.!?]$/.test(line)
            );
        }


        // Once a project exists, don't randomly
        // create another project from description text.
        return false;
    }


    // ============================
    // Extract Technologies
    // ============================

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


    // ============================
    // Save Project
    // ============================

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


    // ============================
    // Start Project
    // ============================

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


        lastWasBullet = false;
        projectHasBullets = false;
    }


    // ============================
    // Parse Project Lines
    // ============================

    lines.forEach(rawLine => {

        const line = rawLine.trim();


        if (!line) {
            return;
        }


        // ========================
        // 1. BULLET
        // ========================

        if (isBullet(line)) {

            if (currentProject) {

                const point = removeBullet(line);


                if (point) {

                    currentProject.highlights.push(point);


                    currentProject.description +=
                        point + " ";


                    lastWasBullet = true;


                    // Technologies are finished
                    // once bullets begin.
                    projectHasBullets = true;
                }
            }


            return;
        }


        // ========================
        // 2. WRAPPED BULLET
        // ========================

        if (
            currentProject &&
            lastWasBullet &&
            !isTechnologyLine(line) &&
            !isDateLine(line) &&
            !/[|—–]/.test(line)
        ) {

            currentProject.description +=
                line + " ";


            lastWasBullet = true;


            return;
        }


        // ========================
        // 3. GITHUB URL
        // ========================

        const githubMatch = line.match(
            /https?:\/\/(?:www\.)?github\.com\/\S+/i
        );


        if (githubMatch && currentProject) {

            currentProject.github =
                githubMatch[0]
                    .replace(/[),.;]+$/, "");


            lastWasBullet = false;


            return;
        }


        // ========================
        // 4. LIVE URL
        // ========================

        const urlMatch =
            line.match(/https?:\/\/\S+/i);


        if (
            urlMatch &&
            currentProject &&
            !githubMatch
        ) {

            currentProject.live =
                urlMatch[0]
                    .replace(/[),.;]+$/, "");


            lastWasBullet = false;


            return;
        }


        // ========================
        // 5. TECHNOLOGIES
        // ========================

        if (
            currentProject &&
            !projectHasBullets &&
            isTechnologyLine(line)
        ) {

            currentProject.technologies.push(
                ...extractTechnologyValues(line)
            );


            lastWasBullet = false;


            return;
        }


        // ========================
        // 6. DATE
        // ========================

        if (isDateLine(line)) {

            if (currentProject) {

                currentProject.duration = line;
            }


            lastWasBullet = false;


            return;
        }


        // ========================
        // 7. NEW PROJECT
        // ========================

        if (isLikelyProjectTitle(line)) {

            startProject(line);


            return;
        }


        // ========================
        // 8. DESCRIPTION
        // ========================

        if (currentProject) {

            currentProject.description +=
                line + " ";
        }


        lastWasBullet = false;

    });


    // ============================
    // Save Final Project
    // ============================

    saveProject();


    // ============================
    // Remove Duplicates
    // ============================

    return uniqueRecords(
        projects,
        project => project.title
    );
}