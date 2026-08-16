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

        let currentLine = line.trim();

        if (!currentLine) {
            return;
        }


        // Remove category labels
        currentLine = currentLine.replace(
            /^(languages|frameworks\s*&\s*backend|frameworks\s+and\s+backend|ai\s*&\s*machine\s+learning|ai\s+and\s+machine\s+learning|libraries|databases\s*&\s*deployment|databases\s+and\s+deployment|relevant\s+coursework|coursework)\s*:\s*/i,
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