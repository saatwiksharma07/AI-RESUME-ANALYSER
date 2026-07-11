// ============================
// Structured skills
// ============================
 function extractSkills(text) {
    const skillsSection = getSectionLines(text, "skills");
    if (!skillsSection.length) {
        return [];
    }
    const rawText = skillsSection.join(" ");
    const skills = [];
    // First extract parent-child groups like:
    // MS Office (Word, Excel, PowerPoint)
    const parentRegex = /([^,;|•]+?)\s*\(([^)]+)\)/g;
    let match;
    while ((match = parentRegex.exec(rawText)) !== null) {
        skills.push(match[1].trim());
        match[2]
            .split(",")
            .map(item => item.trim())
            .filter(Boolean)
            .forEach(item => skills.push(item));
    }
    // Remove already processed parenthesis groups
    const remaining = rawText.replace(parentRegex, "");
    remaining
        .split(/[,;|•]+/)
        .map(skill => skill.trim())
        .filter(Boolean)
        .forEach(skill => skills.push(skill));

    return [...new Set(skills)];
}
