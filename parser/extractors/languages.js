// ============================
// Structured Languages
// ============================
//
// This extractor is ONLY for human/spoken languages.
// Programming languages such as Python, Java, JavaScript,
// SQL, C, HTML and CSS belong to Technical Skills.
// ============================

function extractLanguages(text) {

    const lines = normalizeResumeLines(text);

    // Look for a standalone Languages heading.
    // Do NOT treat "Languages: Python, Java..." inside
    // Technical Skills as a resume Languages section.
    const headingIndex = lines.findIndex(line =>
        /^languages$/i.test(line.trim()) ||
        /^language$/i.test(line.trim())
    );

    if (headingIndex === -1) {
        return [];
    }

    const languages = [];

    for (let i = headingIndex + 1; i < lines.length; i++) {

        const line = lines[i].trim();

        if (!line) continue;

        // Stop at another real section heading.
        if (isHeading(line, ALL_SECTION_HEADINGS)) {
            break;
        }

        line
            .split(/[,;|•●▪◦]+/)
            .map(language => language.trim())
            .filter(Boolean)
            .forEach(language => languages.push(language));
    }

    return [
        ...new Map(
            languages.map(language => [
                language.toLowerCase(),
                language
            ])
        ).values()
    ];
}
