// ============================
// Structured Projects V3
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

    function isBullet(line) { return /^[•●▪◦o*−-]\s*/.test(line); }
    function removeBullet(line) { return line.replace(/^[•●▪◦o*−-]\s*/, "").trim(); }
    function isDateLine(line) { return /\b(?:19|20)\d{2}\b/.test(line) && line.length < 60; }

    function isTechnologyLine(line) {
        if (/^(technologies|technology|tech stack|stack|tools|built with)\s*:/i.test(line)) return true;
        const commaParts = line.split(",").map(x => x.trim()).filter(Boolean);
        return (commaParts.length >= 3 && line.length <= 250 && !/[.!?]$/.test(line)) ||
            (commaParts.length >= 2 && commaParts.every(part => part.split(/\s+/).length <= 4));
    }

    function isProjectLinkLabel(line) {
        return /^(?:live\s+demo\s*(?:[-–—|]\s*)?github|github\s*(?:[-–—|]\s*)?live\s+demo|github|live\s+demo)$/i.test(line.trim());
    }

    function isLikelyProjectTitle(line) {
        if (!line || isBullet(line) || isDateLine(line) || isTechnologyLine(line)) return false;
        if (/^https?:\/\//i.test(line)) return false;
        if (isProjectLinkLabel(line)) return false;
        if (/[|—–]/.test(line)) return true;
        if (!currentProject) return line.length <= 90 && line.split(/\s+/).length <= 12 && !/[.!?]$/.test(line);
        return false;
    }

    function extractTechnologyValues(line) {
        const value = line.replace(/^(technologies|technology|tech stack|stack|tools|built with)\s*:/i, "").trim();
        return value ? value.split(/,|\s*\|\s*/).map(x => x.trim()).filter(Boolean) : [];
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
        currentProject = { title: cleanProjectTitle(title), description: "", technologies: [], github: "", live: "", duration: "", highlights: [] };
        lastWasBullet = false;
        projectHasBullets = false;
    }

    lines.forEach(rawLine => {
        const raw = rawLine.trim();
        if (!raw) return;

        // Links are parsed before bullet handling. PDF extraction frequently
        // produces "• https://github.com/..." and that URL must remain evidence.
        const lineWithoutBullet = removeBullet(raw);
        const githubMatch = lineWithoutBullet.match(/https?:\/\/(?:www\.)?github\.com\/\S+/i);
        const urlMatch = lineWithoutBullet.match(/https?:\/\/\S+/i);
        if (currentProject && githubMatch) {
            currentProject.github = githubMatch[0].replace(/[),.;]+$/, "");
            lastWasBullet = false;
            return;
        }
        if (currentProject && urlMatch) {
            currentProject.live = urlMatch[0].replace(/[),.;]+$/, "");
            lastWasBullet = false;
            return;
        }

        if (isBullet(raw)) {
            if (currentProject) {
                const point = removeBullet(raw);
                if (point) {
                    currentProject.highlights.push(point);
                    currentProject.description += point + " ";
                    lastWasBullet = true;
                    projectHasBullets = true;
                }
            }
            return;
        }

        if (currentProject && lastWasBullet && !isTechnologyLine(raw) && !isDateLine(raw) && !/[|—–]/.test(raw)) {
            currentProject.description += raw + " ";
            lastWasBullet = true;
            return;
        }

        if (currentProject && isProjectLinkLabel(raw)) {
            lastWasBullet = false;
            return;
        }

        if (currentProject && !projectHasBullets && isTechnologyLine(raw)) {
            currentProject.technologies.push(...extractTechnologyValues(raw));
            lastWasBullet = false;
            return;
        }

        if (isDateLine(raw)) {
            if (currentProject) currentProject.duration = raw;
            lastWasBullet = false;
            return;
        }

        if (isLikelyProjectTitle(raw)) {
            startProject(raw);
            return;
        }

        if (currentProject) currentProject.description += raw + " ";
        lastWasBullet = false;
    });

    saveProject();
    return uniqueRecords(projects, project => project.title);
}
