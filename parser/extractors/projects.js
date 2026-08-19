// ============================
// Structured Projects V2
// ============================

function extractProjects(text) {
    const lines = getSectionLines(text, "projects");
    if (!lines.length) return [];

    const projects = [];
    let currentProject = null;
    let lastWasBullet = false;
    let projectHasBullets = false;

    function cleanProjectTitle(line) {
        return String(line || "")
            .replace(/\s*(?:[-–—|]\s*)?github\s*$/i, "")
            .replace(/\s*(?:[-–—|]\s*)?live\s*demo\s*$/i, "")
            .replace(/\s{2,}/g, " ")
            .trim();
    }

    function isBullet(line) {
        return /^[•●▪◦o*−-]\s*/.test(line);
    }

    function removeBullet(line) {
        return line.replace(/^[•●▪◦o*−-]\s*/, "").trim();
    }

    function isDateLine(line) {
        return /\b(?:19|20)\d{2}\b/.test(line) && line.length < 60;
    }

    function isTechnologyLine(line) {
        if (/^(technologies|technology|tech stack|stack|tools|built with)\s*:/i.test(line)) {
            return true;
        }

        const commaParts = line.split(",").map(x => x.trim()).filter(Boolean);
        return (
            (commaParts.length >= 3 && line.length <= 250 && !/[.!?]$/.test(line)) ||
            (commaParts.length >= 2 && commaParts.every(part => part.split(/\s+/).length <= 4))
        );
    }

    // PDF resume templates often put link labels on separate lines.
    // They are metadata for the preceding project, NOT new projects.
    function isProjectLinkLabel(line) {
        return /^(?:live\s+demo\s*(?:[-–—|]\s*)?github|github\s*(?:[-–—|]\s*)?live\s+demo|github|live\s+demo)$/i.test(line.trim());
    }

    function isLikelyProjectTitle(line) {
        if (!line || isBullet(line) || isDateLine(line) || isTechnologyLine(line)) return false;
        if (/^https?:\/\//i.test(line)) return false;
        if (isProjectLinkLabel(line)) return false;

        if (/[|—–]/.test(line)) return true;

        if (!currentProject) {
            return line.length <= 90 &&
                line.split(/\s+/).length <= 12 &&
                !/[.!?]$/.test(line);
        }

        return false;
    }

    function extractTechnologyValues(line) {
        const value = line
            .replace(/^(technologies|technology|tech stack|stack|tools|built with)\s*:/i, "")
            .trim();
        return value
            ? value.split(/,|\s*\|\s*/).map(x => x.trim()).filter(Boolean)
            : [];
    }

    function saveProject() {
        if (!currentProject) return;

        currentProject.title = cleanProjectTitle(currentProject.title);
        currentProject.description = currentProject.description.trim();
        currentProject.technologies = [...new Set(currentProject.technologies)];
        currentProject.highlights = [...new Set(currentProject.highlights)];

        if (currentProject.title) projects.push(currentProject);
    }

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

    lines.forEach(rawLine => {
        const line = rawLine.trim();
        if (!line) return;

        if (isBullet(line)) {
            if (currentProject) {
                const point = removeBullet(line);
                if (point) {
                    currentProject.highlights.push(point);
                    currentProject.description += point + " ";
                    lastWasBullet = true;
                    projectHasBullets = true;
                }
            }
            return;
        }

        if (
            currentProject &&
            lastWasBullet &&
            !isTechnologyLine(line) &&
            !isDateLine(line) &&
            !/[|—–]/.test(line)
        ) {
            currentProject.description += line + " ";
            lastWasBullet = true;
            return;
        }

        const githubMatch = line.match(/https?:\/\/(?:www\.)?github\.com\/\S+/i);
        if (githubMatch && currentProject) {
            currentProject.github = githubMatch[0].replace(/[),.;]+$/, "");
            lastWasBullet = false;
            return;
        }

        const urlMatch = line.match(/https?:\/\/\S+/i);
        if (urlMatch && currentProject && !githubMatch) {
            currentProject.live = urlMatch[0].replace(/[),.;]+$/, "");
            lastWasBullet = false;
            return;
        }

        if (currentProject && isProjectLinkLabel(line)) {
            // The uploaded PDF contains only the labels, not the URLs.
            // Do not fabricate a repository or create a fake project.
            lastWasBullet = false;
            return;
        }

        if (currentProject && !projectHasBullets && isTechnologyLine(line)) {
            currentProject.technologies.push(...extractTechnologyValues(line));
            lastWasBullet = false;
            return;
        }

        if (isDateLine(line)) {
            if (currentProject) currentProject.duration = line;
            lastWasBullet = false;
            return;
        }

        if (isLikelyProjectTitle(line)) {
            startProject(line);
            return;
        }

        if (currentProject) currentProject.description += line + " ";
        lastWasBullet = false;
    });

    saveProject();
    return uniqueRecords(projects, project => project.title);
}
