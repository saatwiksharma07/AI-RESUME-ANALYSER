// ============================
// Structured Interests
// ============================
function extractInterests(text) {
    const lines = getSectionLines(text, "interests");
    if (!lines.length) {
        return [];
    }
    return lines
        .join(",")
        .split(/[,;|•]+/)
        .map(item => item.trim())
        .filter(Boolean);
}