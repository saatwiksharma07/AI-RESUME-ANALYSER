// ============================================
// Structured Skills
// ============================================

function extractSkills(text) {

    const skillsSection =
        getSectionLines(text, "skills");

    if (!skillsSection.length) {
        return [];
    }


    const skills = [];


    // ========================================
    // Extract every skill from the section
    // ========================================

    skillsSection.forEach(line => {

        let currentLine = line.trim().replace(/^(?:[•●▪◦*]|[-–—])\s+/, "");

        if (!currentLine) {
            return;
        }


        // Remove category labels
        currentLine = currentLine.replace(
            /^(?:languages|programming languages|frameworks(?:\s*(?:&|and)\s*backend)?|ai\s*(?:&|and)\s*machine learning|machine learning|libraries|databases(?:\s*(?:&|and)\s*deployment)?|relevant coursework|coursework|tools|technologies|software|platforms|cloud platforms)\s*:\s*/i,
            ""
        );

        if (!currentLine) {
            return;
        }


        // Split individual skills
        currentLine
            .split(/[,;|•●▪◦]+/)
            .map(skill => skill.trim())
            .filter(Boolean)
            .forEach(skill => {

                if (skill.length <= 100) {
                    skills.push(skill);
                }

            });

    });


    // ========================================
    // Remove duplicates
    // ========================================

    return [
        ...new Map(
            skills.map(skill => [
                skill.toLowerCase(),
                skill
            ])
        ).values()
    ];

}