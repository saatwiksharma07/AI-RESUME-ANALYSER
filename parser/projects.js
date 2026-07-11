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
    lines.forEach(line => {
        const cleanLine = line.trim();
        if (!cleanLine) return;
        const isPossibleTitle =
            cleanLine.length < 80 &&
            !cleanLine.startsWith("•") &&
            !cleanLine.startsWith("-") &&
            !cleanLine.toLowerCase().startsWith("technologies") &&
            !cleanLine.endsWith(".") &&
            cleanLine.split(" ").length <= 8;
        if (isPossibleTitle) {
            if (currentProject) {
                currentProject.description =
                    currentProject.description.trim();
                currentProject.technologies =
                    extractTechnologies(currentProject.description);
                projects.push(currentProject);
            }
            currentProject = {
                title: cleanLine,
                description: "",
                technologies: []
            };
        }
         else if (currentProject) {
            currentProject.description += cleanLine + " ";
        }
    });
    if (currentProject) {
        currentProject.description =
            currentProject.description.trim();
        currentProject.technologies =
            extractTechnologies(currentProject.description);
        projects.push(currentProject);
    }
    return projects;
}
