// ============================
// Structured Languages
// ============================
function extractLanguages(text) {
    const lines = getSectionLines(text, "languages");
    if (!lines.length) {
        return [];
    }
    const languages = lines
        .join(",")
        .split(/[,;|•]+/)
        .map(language => language.trim())
        .filter(Boolean);
    return [...new Set(languages)];
}