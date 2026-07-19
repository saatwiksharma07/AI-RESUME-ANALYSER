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

    function saveProject() {

        if (!currentProject) return;

        currentProject.description =
            currentProject.description.trim();

        currentProject.technologies =
            [...new Set(currentProject.technologies)];

        currentProject.highlights =
            [...new Set(currentProject.highlights)];

        projects.push(currentProject);

    }

    lines.forEach(line => {

        line = line.trim();

        if (!line) return;

        // -----------------------
        // GitHub
        // -----------------------

        const githubMatch =
            line.match(/https?:\/\/(?:www\.)?github\.com\/\S+/i);

        if (githubMatch && currentProject) {

            currentProject.github = githubMatch[0];

            return;

        }

        // -----------------------
        // Live Website
        // -----------------------

        const urlMatch =
            line.match(/https?:\/\/\S+/i);

        if (urlMatch &&
            currentProject &&
            !githubMatch) {

            currentProject.live = urlMatch[0];

            return;

        }

        // -----------------------
        // Technologies
        // -----------------------

        if (/^technologies/i.test(line)) {

            if (currentProject) {

                currentProject.technologies =
                    extractTechnologies(line);

            }

            return;

        }

        // -----------------------
        // Duration
        // -----------------------

        if (/\b(?:19|20)\d{2}\b/.test(line)) {

            if (currentProject) {

                currentProject.duration = line;

            }

            return;

        }

        // -----------------------
        // Bullet Points
        // -----------------------

        if (/^[•\-*]/.test(line)) {

            if (currentProject) {

                const point = line
                    .replace(/^[•\-*]\s*/, "")
                    .trim();

                currentProject.highlights.push(point);

                currentProject.description += point + " ";

            }

            return;

        }

        // -----------------------
        // New Project
        // -----------------------

        const isTitle =
            line.length < 80 &&
            !line.endsWith(".") &&
            line.split(" ").length <= 8;

        if (isTitle) {

            saveProject();

            currentProject = {

                title: line,

                description: "",

                technologies: [],

                github: "",

                live: "",

                duration: "",

                highlights: []

            };

            return;

        }

        // -----------------------
        // Description
        // -----------------------

        if (currentProject) {

            currentProject.description += line + " ";

        }

    });

    saveProject();

    return projects;

}